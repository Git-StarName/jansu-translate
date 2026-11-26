/// <reference types="@modyfi/vite-plugin-yaml/modules" />
import type { SupportedUiLocale } from "./locales"

export type { SupportedUiLocale } from "./locales"
export { DEFAULT_UI_LOCALE, SUPPORTED_UI_LOCALES } from "./locales"

interface LocaleTree {
  [key: string]: string | LocaleTree
}

/**
 * Locale bundles load on demand. Every entrypoint used to import all ten YAML
 * files, so each page paid for translations it would never show; a dynamic
 * import per locale turns them into separate chunks and only the active UI
 * locale (plus any preloaded content locale) is fetched.
 */
const LOCALE_LOADERS: Record<SupportedUiLocale, () => Promise<{ default: LocaleTree }>> = {
  az: () => import("@/locales/az.yml"),
  en: () => import("@/locales/en.yml"),
  es: () => import("@/locales/es.yml"),
  ja: () => import("@/locales/ja.yml"),
  ko: () => import("@/locales/ko.yml"),
  ru: () => import("@/locales/ru.yml"),
  tr: () => import("@/locales/tr.yml"),
  vi: () => import("@/locales/vi.yml"),
  "zh-CN": () => import("@/locales/zh-CN.yml"),
  "zh-TW": () => import("@/locales/zh-TW.yml"),
}

/**
 * Convert WXT-style positional substitutions to i18next interpolation, applied
 * to every string leaf at build time:
 *   - `$$`      → literal `$`   (WXT escape; none currently in the YAML, handled anyway)
 *   - `$1`..`$9`→ `{{0}}`..`{{8}}` (0-indexed to match the facade's array mapping)
 *
 * Intentionally left untouched:
 *   - existing named tokens like `{{targetLanguage}}` (LLM prompt templates; no `$`)
 *   - Chrome context-menu placeholders like `%s`
 */
function convertPlaceholders(value: string): string {
  return value.replace(/\$\$|\$(\d)/g, (_match, digit: string | undefined) =>
    digit === undefined ? "$" : `{{${Number(digit) - 1}}}`,
  )
}

function convertTree(node: LocaleTree): LocaleTree {
  const out: LocaleTree = {}
  for (const [key, val] of Object.entries(node)) {
    out[key] = typeof val === "string" ? convertPlaceholders(val) : convertTree(val)
  }
  return out
}

const loadedTrees = new Map<SupportedUiLocale, LocaleTree>()
const pendingTrees = new Map<SupportedUiLocale, Promise<LocaleTree>>()

/** Load one locale's translation tree, at most once per JS context. */
export async function loadLocaleTree(locale: SupportedUiLocale): Promise<LocaleTree> {
  const loaded = loadedTrees.get(locale)
  if (loaded) return loaded

  const pending = pendingTrees.get(locale)
  if (pending) return pending

  const promise = LOCALE_LOADERS[locale]().then(
    ({ default: tree }) => {
      const converted = convertTree(tree)
      loadedTrees.set(locale, converted)
      pendingTrees.delete(locale)
      return converted
    },
    (error) => {
      pendingTrees.delete(locale)
      throw error
    },
  )
  pendingTrees.set(locale, promise)
  return promise
}
