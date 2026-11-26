import type { GeneratedI18nStructure } from "#i18n"
import type { SupportedUiLocale } from "./resources"
import type { UiLanguage } from "@/types/config/config"
import i18next, { changeLanguage, getFixedT, init, t as translate } from "i18next"
import { resolveUiLocale } from "./locale-map"
import { DEFAULT_UI_LOCALE, loadLocaleTree, SUPPORTED_UI_LOCALES } from "./resources"

/**
 * Runtime-switchable i18n facade.
 *
 * Replaces `@wxt-dev/i18n`'s `browser.i18n.getMessage` resolution (hard-locked to the
 * browser UI language) with a single i18next instance whose language is driven by the
 * `uiLanguage` config field. Preserves the exact `i18n.t('key')` / `i18n.t('key', subs)`
 * call signature so ~800 existing call sites only change their import path.
 *
 *   config.uiLanguage ──resolveUiLocale──▶ i18next.language
 *        │ 'auto' → browser locale                     ▲
 *        │ explicit → passthrough                      │
 *        └───────── initI18n() / setUiLanguage() ──────┘
 *
 * Resources load lazily per locale (see `resources.ts`), so `initI18n` awaits
 * the active bundle before the first render; a locale switch loads the next
 * bundle before `changeLanguage` paints it.
 */

type Substitution = string | number

/** Build an N-length tuple of `Substitution` (positional `$1..$9` → array of N values). */
type SubstitutionTuple<N extends number, Acc extends Substitution[] = []> = Acc["length"] extends N
  ? Acc
  : SubstitutionTuple<N, [...Acc, Substitution]>

export type I18nKey = keyof GeneratedI18nStructure

/**
 * Typed `t` for the facade. Keyed off WXT's generated positional `substitutions` count
 * only — it intentionally IGNORES WXT's `namedSubstitutions`. WXT flags the LLM
 * prompt-template keys (the repo's only `namedSubstitutions` keys) because its parser
 * matches the inner `{token}` of a literal `{{token}}`, but those tokens are NOT i18n
 * substitutions: they must survive verbatim to be filled later at prompt-execution time
 * (see `replaceSelectionToolbarCustomActionPromptTokens`). i18next leaves them intact via
 * `skipOnVariables`, so those keys correctly take no args here.
 */
type FacadeT = <K extends I18nKey>(
  key: K,
  ...args: GeneratedI18nStructure[K]["substitutions"] extends 0
    ? []
    : [substitutions: SubstitutionTuple<GeneratedI18nStructure[K]["substitutions"]>]
) => string

let initialized = false

const I18NEXT_OPTIONS = {
  fallbackLng: DEFAULT_UI_LOCALE,
  supportedLngs: false as const, // we always pass a resolved, supported locale
  keySeparator: ".",
  nsSeparator: false as const,
  // Preserve the pre-migration `browser.i18n.getMessage` behaviour of returning "" for
  // a key missing in *all* locales, so guards like `i18n.t(key) || fallback` keep working.
  parseMissingKeyHandler: () => "",
  // Count "" in a locale file as a translation, not a missing key. Some languages leave
  // a sentence fragment empty (ru `noAPIKeyConfig.warningWithLink.page`, ja
  // `...iconField.helpStepBrowsePrefix`); without this, i18next fills it in from English.
  // (Default true in i18next 26, false since 27; pinned here.)
  returnEmptyString: true,
  interpolation: {
    escapeValue: false,
    // Leave `{{token}}` untouched when no matching value is passed. This keeps literal
    // prompt-template tokens (`{{selection}}` etc.) intact so `i18n.t(key)` with no args
    // returns them verbatim for later filling. (Default true in i18next 26; pinned here.)
    skipOnVariables: true,
  },
  initImmediate: false as const,
} as const

/**
 * Add a loaded locale to the running i18next instance. `addResourceBundle` is
 * a no-op when the bundle is already there, so repeated calls are cheap.
 */
async function ensureResourceBundle(locale: SupportedUiLocale): Promise<void> {
  if (i18next.hasResourceBundle(locale, "translation")) return
  const tree = await loadLocaleTree(locale)
  i18next.addResourceBundle(locale, "translation", tree, true, true)
}

/**
 * Initialize the i18next singleton for the current JS context. Call once per
 * entrypoint (background, popup, options, each content script) after config is
 * loaded, before render. Idempotent — a second call just switches the language
 * if it differs.
 *
 * `preloadLocales` covers text that follows a language setting rather than the
 * UI language (a result card's labels follow the target language); loading it
 * here keeps those synchronous lookups from falling back to English.
 */
export async function initI18n(
  uiLanguage: UiLanguage = "auto",
  preloadLocales: readonly SupportedUiLocale[] = [],
): Promise<void> {
  const lng = resolveUiLocale(uiLanguage)
  if (initialized) {
    await Promise.all([lng, ...preloadLocales].map(ensureResourceBundle))
    if (i18next.language !== lng) {
      await changeLanguage(lng)
    }
    return
  }
  initialized = true

  const localesToLoad = [...new Set([DEFAULT_UI_LOCALE, lng, ...preloadLocales])]
  const bundles = await Promise.all(
    localesToLoad.map(async (locale) => [locale, await loadLocaleTree(locale)] as const),
  )
  const resources = Object.fromEntries(
    bundles.map(([locale, tree]) => [locale, { translation: tree }]),
  )
  await init({ ...I18NEXT_OPTIONS, resources, lng })
}

/** Switch the active UI language, loading its bundle first. */
export async function setUiLanguage(uiLanguage: UiLanguage): Promise<void> {
  const lng = resolveUiLocale(uiLanguage)
  await ensureResourceBundle(lng)
  await changeLanguage(lng)
}

/**
 * Delegate for every `i18n.t(...)` call. Positional substitutions (`$1..$9`, converted to
 * `{{0}}..{{8}}` at resource-load time) arrive as an array and map to i18next's
 * interpolation object. No key uses plurals or named substitutions, so no other arg
 * shapes exist.
 */
function rawT(key: string, substitutions: Substitution[] = []): string {
  const options = Object.fromEntries(substitutions.map((value, index) => [String(index), value]))
  return translate(key, options)
}

export const i18n: { t: FacadeT } = { t: rawT }

/** The locale `i18n.t` translates into; the default one before `initI18n` has run. */
export function getUiLocale(): SupportedUiLocale {
  const language = i18next.language
  return (SUPPORTED_UI_LOCALES as readonly string[]).includes(language)
    ? (language as SupportedUiLocale)
    : DEFAULT_UI_LOCALE
}

/** Names joined as a list in the UI language: "A、B、C" in Chinese, "A, B, C" in English. */
export function formatUiList(items: readonly string[]): string {
  return new Intl.ListFormat(getUiLocale(), { type: "conjunction", style: "narrow" }).format(items)
}

/** Names offered as a choice in the UI language: "A, B, or C" in English, "A、B或C" in Chinese. */
export function formatUiAlternatives(items: readonly string[]): string {
  return new Intl.ListFormat(getUiLocale(), { type: "disjunction" }).format(items)
}

/**
 * `i18n.t` in `locale` instead of the UI language, for text that follows another
 * language setting: a result card's words follow the target language, like the
 * model's notes on it. For keys without substitutions.
 */
export function translateIn(locale: SupportedUiLocale, key: I18nKey): string {
  return getFixedT(locale)(key)
}
