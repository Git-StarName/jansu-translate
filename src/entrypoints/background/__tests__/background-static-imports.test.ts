import { existsSync, readFileSync } from "node:fs"
import { dirname, extname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

// An MV3 background is a service worker, and Chrome forbids runtime `import()`
// there: the whole module graph must be known when the worker registers. Vite
// compiles a dynamic import into its preload helper, whose failure path touches
// `window`, so in the worker a lazy import surfaces as "window is not defined"
// and hides the real error. Walk every static import from the background entry
// so a reintroduced lazy import fails here instead of in a translation request.

const SRC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../..")
const BACKGROUND_ENTRY = join(SRC_DIR, "entrypoints", "background", "index.ts")
const CODE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]

/**
 * `import("x").Type` is a type query and emits no runtime import, but
 * `import("x").then(...)` / `.catch(...)` / `.finally(...)` is a real promise
 * chain, so the type-query skip must not swallow a trailing method call.
 */
const TYPE_QUERY_IMPORT = /^import\s*\(\s*["'][^"']+["']\s*\)\s*\.(?!\s*(?:then|catch|finally)\b)/

/**
 * Comment text is not code, but a real dynamic import can sit on the same line
 * as a trailing comment, so only the comment spans are removed.
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ""))
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1")
}

const PROJECT_DIR = resolve(SRC_DIR, "..")

// The same aliases as .wxt/tsconfig.json; `#i18n` is generated type-only.
const ALIAS_ROOTS = [
  { prefix: "@/", root: SRC_DIR },
  { prefix: "~/", root: SRC_DIR },
  { prefix: "@@/", root: PROJECT_DIR },
  { prefix: "~~/", root: PROJECT_DIR },
] as const

function resolveAlias(specifier: string): string | null {
  if (specifier === "@" || specifier === "~") return SRC_DIR
  if (specifier === "@@" || specifier === "~~") return PROJECT_DIR
  for (const { prefix, root } of ALIAS_ROOTS) {
    if (specifier.startsWith(prefix)) return join(root, specifier.slice(prefix.length))
  }
  return null
}

function resolveModule(specifier: string, fromFile: string): string | null {
  const specifierPath = specifier.split("?")[0]!
  const base = specifierPath.startsWith(".")
    ? resolve(dirname(fromFile), specifierPath)
    : resolveAlias(specifierPath)
  if (!base) return null

  if (CODE_EXTENSIONS.includes(extname(base)) && existsSync(base)) return base
  for (const extension of CODE_EXTENSIONS) {
    if (existsSync(base + extension)) return base + extension
  }
  for (const extension of CODE_EXTENSIONS) {
    const indexFile = join(base, `index${extension}`)
    if (existsSync(indexFile)) return indexFile
  }
  return null
}

function scanBackgroundGraph(): { files: string[]; runtimeImports: string[] } {
  const runtimeImports: string[] = []
  const visited = new Set<string>()
  const queue = [BACKGROUND_ENTRY]

  while (queue.length > 0) {
    const file = queue.pop()!
    if (visited.has(file)) continue
    visited.add(file)

    const source = stripComments(readFileSync(file, "utf8"))
    const specifiers = source.matchAll(
      /^\s*(?:import|export)\s+(?:type\s+)?(?:[^"']*?\sfrom\s+)?["']([^"']+)["']/gm,
    )
    for (const match of specifiers) {
      const target = resolveModule(match[1]!, file)
      if (target) queue.push(target)
    }

    for (const match of source.matchAll(/\bimport\s*\(/g)) {
      if (TYPE_QUERY_IMPORT.test(source.slice(match.index))) continue
      const line = source.slice(0, match.index).split("\n").length
      runtimeImports.push(`${file.slice(SRC_DIR.length + 1)}:${line}`)
    }
  }

  return { files: [...visited], runtimeImports }
}

describe("background static import graph", () => {
  const graph = scanBackgroundGraph()

  it("reaches the model and AI translation modules", () => {
    // Guards the walk itself: a broken import regex would otherwise pass the
    // check below by never visiting the files that hold the lazy imports.
    expect(graph.files.some((file) => file.endsWith(join("providers", "model.ts")))).toBe(true)
    expect(graph.files.some((file) => file.endsWith(join("translate", "api", "ai.ts")))).toBe(true)
  })

  it("contains no runtime import()", () => {
    expect(graph.runtimeImports).toEqual([])
  })
})
