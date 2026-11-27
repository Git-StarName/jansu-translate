// Loads the built extension in a real Chromium and checks the parts no unit test
// can reach: that the MV3 service worker registers and stays up, that its message
// listeners are registered in the first turn of that worker, and that the version
// the browser reports matches package.json. A worker that throws while its module
// graph evaluates — the class of failure this repository shipped in v2.1.0-v2.1.2 —
// fails here, where the unit tests pass.
//
// Usage: node scripts/smoke-extension.mjs [--chrome <path>] [--extension <dir>]
//        [--headed] [--no-sandbox] [--timeout <ms>]

import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DEFAULT_EXTENSION = join(ROOT, ".output", "chrome-mv3")

function readArgument(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}

const chromePath = readArgument("chrome", process.env.CHROME_PATH ?? "")
const extensionDir = resolve(readArgument("extension", DEFAULT_EXTENSION))
const headed = process.argv.includes("--headed")
const sandboxDisabled = process.argv.includes("--no-sandbox")
const timeoutMs = Number(readArgument("timeout", "60000"))

const failures = []
const checks = []

function check(name, ok, detail = "") {
  checks.push({ name, ok, detail })
  if (!ok) failures.push(detail ? `${name}: ${detail}` : name)
}

function failAll(message) {
  console.error(`smoke: ${message}`)
  process.exitCode = 1
}

if (!chromePath || !existsSync(chromePath)) {
  failAll(`no Chromium binary at "${chromePath || "(unset)"}" — pass --chrome or set CHROME_PATH`)
  process.exit(1)
}
if (!existsSync(join(extensionDir, "manifest.json"))) {
  failAll(`${extensionDir} has no manifest.json — run the build first`)
  process.exit(1)
}

const expectedVersion = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version
const profileDir = mkdtempSync(join(tmpdir(), "jansu-smoke-"))

/** Minimal CDP client over the browser websocket; one message id counter. */
class Cdp {
  #socket
  #nextId = 0
  #pending = new Map()
  #listeners = new Map()

  static async connect(url) {
    const client = new Cdp()
    client.#socket = new WebSocket(url)
    await new Promise((resolveOpen, rejectOpen) => {
      client.#socket.addEventListener("open", resolveOpen, { once: true })
      client.#socket.addEventListener("error", () => rejectOpen(new Error("cdp socket failed")), {
        once: true,
      })
    })
    client.#socket.addEventListener("message", (event) => client.#onMessage(event.data))
    return client
  }

  #onMessage(raw) {
    const message = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw))
    if (message.id !== undefined) {
      const pending = this.#pending.get(message.id)
      if (!pending) return
      this.#pending.delete(message.id)
      if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`))
      else pending.resolve(message.result)
      return
    }
    // Carry `sessionId` into the params so a session-scoped listener (a worker's
    // exceptions) can tell its own events from another target's.
    for (const listener of this.#listeners.get(message.method) ?? []) {
      listener({ ...message.params, sessionId: message.sessionId })
    }
  }

  send(method, params = {}, sessionId) {
    const id = ++this.#nextId
    const payload = { id, method, params }
    if (sessionId) payload.sessionId = sessionId
    this.#socket.send(JSON.stringify(payload))
    return new Promise((resolveSend, rejectSend) => {
      this.#pending.set(id, { resolve: resolveSend, reject: rejectSend, method })
    })
  }

  on(method, listener) {
    const listeners = this.#listeners.get(method) ?? []
    listeners.push(listener)
    this.#listeners.set(method, listeners)
  }

  close() {
    this.#socket.close()
  }
}

const chromeArguments = [
  `--load-extension=${extensionDir}`,
  `--disable-extensions-except=${extensionDir}`,
  // Edge and Chrome both ship background extensions; without this the worker
  // search can attach to theirs instead of the one under test.
  "--disable-component-extensions-with-background-pages",
  `--user-data-dir=${profileDir}`,
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--remote-debugging-port=0",
  // A fresh profile per run; the extension is the only thing under test.
  "about:blank",
]
if (!headed) chromeArguments.unshift("--headless=new")
if (sandboxDisabled) chromeArguments.unshift("--no-sandbox")

const chrome = spawn(chromePath, chromeArguments, { stdio: ["ignore", "pipe", "pipe"] })
let chromeLog = ""
chrome.stdout.on("data", (chunk) => (chromeLog += chunk))
chrome.stderr.on("data", (chunk) => (chromeLog += chunk))

const deadline = Date.now() + timeoutMs
const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))

async function waitForPort() {
  const portFile = join(profileDir, "DevToolsActivePort")
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      const [port] = readFileSync(portFile, "utf8").split("\n")
      if (port) return Number(port)
    }
    await sleep(100)
  }
  throw new Error("Chromium never opened its debugging port")
}

async function waitForWorker(cdp) {
  // Without discovery, service worker targets are not reported at all.
  await cdp.send("Target.setDiscoverTargets", { discover: true })
  while (Date.now() < deadline) {
    const { targetInfos } = await cdp.send("Target.getTargets")
    // The browser ships extension workers of its own (Edge's `thunk.js` among
    // them); ours is the one the manifest declares: background.js at the root.
    const worker = targetInfos.find((target) => {
      if (target.type !== "service_worker" || !target.url.startsWith("chrome-extension://")) {
        return false
      }
      return new URL(target.url).pathname === "/background.js"
    })
    if (worker) return worker
    await sleep(100)
  }
  throw new Error("the extension service worker never registered")
}

let cdp
try {
  const port = await waitForPort()
  const { webSocketDebuggerUrl } = await (
    await fetch(`http://127.0.0.1:${port}/json/version`)
  ).json()
  cdp = await Cdp.connect(webSocketDebuggerUrl)

  const worker = await waitForWorker(cdp)
  check("the MV3 service worker registers", true, worker.url)

  const { sessionId } = await cdp.send("Target.attachToTarget", {
    targetId: worker.targetId,
    flatten: true,
  })

  // Listen BEFORE the worker is allowed to run: enable afterwards and an exception
  // thrown while its module graph evaluates — the v2.1.0-v2.1.2 failure — is gone
  // before anything is listening.
  const exceptions = []
  cdp.on("Runtime.exceptionThrown", (params) => {
    if (params.sessionId === sessionId) {
      exceptions.push(
        params.exceptionDetails.exception?.description ?? params.exceptionDetails.text,
      )
    }
  })
  await cdp.send("Runtime.enable", {}, sessionId)

  // Attaching a debugger to a service worker pauses it before its first line, so
  // the script has not run and its globals (`chrome`, `self`) do not exist yet.
  await cdp.send("Runtime.runIfWaitingForDebugger", {}, sessionId)

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await cdp.send(
      "Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true },
      sessionId,
    )
    if (exceptionDetails) {
      const { text, exception } = exceptionDetails
      throw new Error(
        `${expression} -> ${text}${exception?.description ? `: ${exception.description}` : ""}`,
      )
    }
    return result.value
  }

  // The execution context is announced before the worker's own bindings are
  // installed, so `chrome` exists at an unpredictable moment after it. Poll for
  // the binding rather than sleeping a fixed amount: too early reads an empty
  // global, too late pays a second on every run.
  let workerGlobalsReady = false
  for (let waited = 0; waited < 15000; waited += 100) {
    try {
      if ((await evaluate("typeof chrome")) === "object") {
        workerGlobalsReady = true
        break
      }
    } catch {
      // the context may not exist yet; keep polling
    }
    await sleep(100)
  }
  check("the worker's extension bindings are installed", workerGlobalsReady)

  const version = await evaluate("chrome.runtime.getManifest().version")
  check("the worker reports the packaged version", version === expectedVersion, `got ${version}`)

  // Listeners must be registered in the first turn of the worker: a message that
  // wakes the worker has nothing to deliver to otherwise.
  const hasListeners = await evaluate("chrome.runtime.onMessage.hasListeners()")
  check("the worker has message listeners at startup", hasListeners === true, String(hasListeners))

  const storage = await evaluate("chrome.storage.local.get(null).then((all) => typeof all)")
  check("the worker can reach extension storage", storage === "object", String(storage))

  // Give the worker a moment to log anything it threw after the checks above.
  await sleep(1000)
  check("the worker logged no uncaught exception", exceptions.length === 0, exceptions.join("; "))
} catch (error) {
  check("smoke run", false, error instanceof Error ? error.message : String(error))
} finally {
  cdp?.close()
  chrome.kill("SIGKILL")
  // Windows keeps a handle on the profile for a moment after the process dies;
  // a leftover temp directory is not worth failing an otherwise passing run.
  try {
    rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  } catch {
    // leave it to the OS temp cleanup
  }
}

for (const { name, ok, detail } of checks) {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`)
}
if (failures.length > 0) {
  console.error(`\nsmoke: ${failures.length} check(s) failed`)
  console.error(chromeLog.slice(-4000))
  process.exitCode = 1
} else {
  console.log("\nsmoke: the extension loads and its worker answers")
}
