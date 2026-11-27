// The MV3 background is a module service worker: Chrome loads its entire static
// import graph when the worker registers, and a runtime `import()` there is a
// platform error that Vite's preload helper reports through `window` — which
// hides the real failure behind "window is not defined". Guard the built worker
// so a lazy import cannot silently come back.

import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DEFAULT_BUILD_DIR = join(ROOT, ".output", "chrome-mv3")
const ENTRY = "background.js"

/**
 * `@ai-sdk/mistral` loads its optional peer `livekit-client` on demand for
 * realtime voice, a path translation never takes. That single import is the
 * only runtime import the worker may contain.
 */
const ALLOWED_RUNTIME_IMPORT = {
  target: /(^|\/)mistral-[^/]*\.js$/,
  context: "livekit-client",
}

/**
 * A statement-level `import`/`export … from "…"` in minified output. The clause
 * between the keyword and `from` is unbounded on purpose: a chunk re-exporting many
 * names puts more than a kilobyte there (the emitted content-runtime analytics chunk
 * already does), and a bounded quantifier would silently skip the edge and hide a
 * whole subtree from the walk.
 */
const STATIC_EDGE =
  /(?:^|[;}])\s*(?:import|export)\s*[^;]*?\bfrom\s*["']([^"']+)["']|(?:^|[;}])\s*import\s*["']([^"']+)["']/g
const RUNTIME_IMPORT = /\bimport\s*\(/g
const RUNTIME_IMPORT_TARGET = /\bimport\s*\(\s*[`"']([^`"']+)[`"']/

interface Chunk {
  file: string
  code: string
}

function toPosix(file: string) {
  return relative(ROOT, file).split("\\").join("/")
}

function readChunk(file: string): Chunk {
  return { file, code: readFileSync(file, "utf8") }
}

function staticSpecifiers(code: string) {
  const specifiers: string[] = []
  for (const match of code.matchAll(STATIC_EDGE)) {
    const specifier = match[1] ?? match[2]
    if (specifier) specifiers.push(specifier)
  }
  return specifiers
}

function walkClosure(entry: Chunk, violations: string[]) {
  const visited = new Map<string, Chunk>()
  const queue = [entry]

  while (queue.length > 0) {
    const chunk = queue.pop()!
    if (visited.has(chunk.file)) continue
    visited.set(chunk.file, chunk)

    for (const specifier of staticSpecifiers(chunk.code)) {
      if (/^(?:https?:|data:|chrome-extension:)/.test(specifier)) continue
      if (!specifier.startsWith(".")) {
        violations.push(`${toPosix(chunk.file)}: non-relative import "${specifier}"`)
        continue
      }
      const target = resolve(dirname(chunk.file), specifier)
      if (!existsSync(target)) {
        violations.push(`${toPosix(chunk.file)}: missing chunk "${specifier}"`)
        continue
      }
      queue.push(readChunk(target))
    }
  }

  return visited
}

function checkRuntimeImports(chunk: Chunk, allowed: string[], violations: string[]) {
  for (const match of chunk.code.matchAll(RUNTIME_IMPORT)) {
    const index = match.index ?? 0
    const target = RUNTIME_IMPORT_TARGET.exec(chunk.code.slice(index))?.[1] ?? "?"
    const context = chunk.code.slice(Math.max(0, index - 400), index + 400)
    if (
      ALLOWED_RUNTIME_IMPORT.target.test(target) &&
      context.includes(ALLOWED_RUNTIME_IMPORT.context)
    ) {
      allowed.push(
        `${toPosix(chunk.file)} -> ${target} (optional ${ALLOWED_RUNTIME_IMPORT.context})`,
      )
      continue
    }
    violations.push(`${toPosix(chunk.file)}: runtime import(${target})`)
  }
}

function checkPreloadHelper(chunk: Chunk) {
  if (!chunk.code.includes("vite:preloadError")) return null
  return {
    file: chunk.file,
    usesWindow: chunk.code.includes("window.dispatchEvent"),
    usesGlobalThis: chunk.code.includes("globalThis.dispatchEvent"),
  }
}

function main() {
  const buildDir = resolve(process.argv[2] ?? DEFAULT_BUILD_DIR)
  const entryFile = join(buildDir, ENTRY)
  const violations: string[] = []
  const allowed: string[] = []

  if (!existsSync(entryFile)) {
    console.error(`background bundle guard: ${toPosix(entryFile)} not found — run the build first`)
    process.exitCode = 1
    return
  }

  const manifest = JSON.parse(readFileSync(join(buildDir, "manifest.json"), "utf8")) as {
    background?: { service_worker?: string; type?: string }
  }
  if (manifest.background?.service_worker !== ENTRY || manifest.background?.type !== "module") {
    violations.push(
      `manifest.json: background must be the module service worker "${ENTRY}" (got ${JSON.stringify(manifest.background)})`,
    )
  }

  const entry = readChunk(entryFile)
  const closure = walkClosure(entry, violations)
  const helpers: { file: string; usesWindow: boolean; usesGlobalThis: boolean }[] = []

  // A worker always pulls in its own runtime and shared chunks. A one-digit
  // closure means the walk lost edges rather than the build getting smaller, and
  // passing on it would turn this guard into a no-op.
  if (closure.size < 10) {
    violations.push(
      `closure has only ${closure.size} file(s): the import walk is probably truncated`,
    )
  }

  for (const chunk of closure.values()) {
    checkRuntimeImports(chunk, allowed, violations)
    const helper = checkPreloadHelper(chunk)
    if (helper) helpers.push(helper)
  }

  for (const helper of helpers) {
    if (helper.usesWindow) {
      violations.push(`${toPosix(helper.file)}: preload helper dispatches through window`)
    } else if (!helper.usesGlobalThis) {
      violations.push(`${toPosix(helper.file)}: preload helper no longer dispatches on globalThis`)
    }
  }

  const bytes = [...closure.keys()].reduce((total, file) => total + statSync(file).size, 0)
  const helperReport =
    helpers.length === 0
      ? "none (no dynamic import in the worker)"
      : helpers
          .map(
            (helper) =>
              `${toPosix(helper.file)} (${helper.usesWindow ? "window" : "globalThis"}.dispatchEvent)`,
          )
          .join(", ")

  console.log("background bundle guard")
  console.log(`  build: ${toPosix(buildDir)}`)
  console.log(`  entry: ${ENTRY} (${statSync(entryFile).size} B)`)
  console.log(`  closure: ${closure.size} files, ${bytes} B`)
  console.log(`  preload helper: ${helperReport}`)
  console.log(`  runtime imports: ${allowed.length} allowed, ${violations.length} violation(s)`)
  for (const item of allowed.sort()) console.log(`    allowed: ${item}`)
  for (const item of violations.sort()) console.log(`    violation: ${item}`)

  if (violations.length > 0) {
    process.exitCode = 1
    return
  }

  console.log("OK")
}

main()
