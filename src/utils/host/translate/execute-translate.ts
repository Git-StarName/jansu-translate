import type { Config } from "@/types/config/config"
import type { ProviderConfig } from "@/types/config/provider"
import type { TranslationTextFormat } from "@/types/config/translate"
import type { MatchedTerm } from "@/utils/glossary/types"
import { LANGUAGE_ENGLISH_NAMES } from "@read-frog/definitions"
import { isLLMProviderConfig, isNonAPIProvider, isPureAPIProvider } from "@/types/config/provider"
import { DEFAULT_PROVIDER_CONFIG } from "@/utils/constants/providers"
import { createLogger } from "@/utils/logging/logger"
import { isPermanentRequestError } from "@/utils/request/retry-policy"
import { aiTranslate, type PromptResolver } from "./api/ai"
import { deeplTranslate } from "./api/deepl"
import { deeplxTranslate } from "./api/deeplx"
import { googleTranslate } from "./api/google"
import {
  toGoogleLanguageCode,
  toGoogleSourceCode,
  toMicrosoftLanguageCode,
  toMicrosoftSourceCode,
} from "./api/language-codes"
import { microsoftTranslate } from "./api/microsoft"
import { prepareTranslationText } from "./text-preparation"
import { normalizeTranslationOutput } from "./translation-output-normalization"

const log = createLogger("host/translate")

type FreeTranslateProvider = "google-translate" | "microsoft-translate"

interface FreeTranslateOptions {
  textFormat?: TranslationTextFormat
  preserveLineBreaks?: boolean
  signal?: AbortSignal
}

async function translateWithFreeProvider(
  text: string,
  provider: FreeTranslateProvider,
  langConfig: Config["language"],
  options?: FreeTranslateOptions,
): Promise<string> {
  if (provider === "google-translate") {
    return googleTranslate(
      text,
      toGoogleSourceCode(langConfig.sourceCode),
      toGoogleLanguageCode(langConfig.targetCode),
      {
        textFormat: options?.textFormat,
        preserveLineBreaks: options?.preserveLineBreaks,
        signal: options?.signal,
      },
    )
  }

  return microsoftTranslate(
    text,
    toMicrosoftSourceCode(langConfig.sourceCode),
    toMicrosoftLanguageCode(langConfig.targetCode),
    { textFormat: options?.textFormat, signal: options?.signal },
  )
}

/**
 * Whether the other free provider can stand in for a failed one.
 *
 * Nothing is gained by retrying a permanent failure (a retired endpoint, a
 * malformed request) against the second service, and an aborted request must
 * stay aborted. Microsoft also cannot accept HTML at all, so it is never a
 * substitute there.
 */
function canUseFreeFallback(
  error: unknown,
  fallback: FreeTranslateProvider,
  options?: FreeTranslateOptions,
): boolean {
  if (options?.signal?.aborted) return false
  if (isPermanentRequestError(error)) return false
  if (fallback === "microsoft-translate" && options?.textFormat === "html") return false
  return true
}

async function translateFreeWithFallback(
  text: string,
  provider: FreeTranslateProvider,
  langConfig: Config["language"],
  options?: FreeTranslateOptions,
): Promise<string> {
  const fallback: FreeTranslateProvider =
    provider === "microsoft-translate" ? "google-translate" : "microsoft-translate"
  try {
    return await translateWithFreeProvider(text, provider, langConfig, options)
  } catch (error) {
    if (!canUseFreeFallback(error, fallback, options)) throw error
    log.warn("Free translation failed; trying the other free provider", {
      provider,
      fallback,
      error,
    })
    return await translateWithFreeProvider(text, fallback, langConfig, options)
  }
}

export async function executeTranslate<TContext>(
  text: string,
  langConfig: Config["language"],
  providerConfig: ProviderConfig,
  promptResolver: PromptResolver<TContext>,
  options?: {
    isBatch?: boolean
    context?: TContext
    textFormat?: TranslationTextFormat
    // Only Google needs protection: its translateHtml transport collapses
    // "\n" as HTML whitespace. Microsoft preserves newlines in both textTypes
    // (live-verified); LLM prompts already mandate format preservation.
    preserveLineBreaks?: boolean
    signal?: AbortSignal
    glossaryTerms?: readonly MatchedTerm[]
  },
) {
  const preparedText = prepareTranslationText(text)
  if (preparedText === "") {
    return ""
  }

  const { provider } = providerConfig
  let translatedText = ""

  if (isNonAPIProvider(provider)) {
    translatedText = await translateFreeWithFallback(preparedText, provider, langConfig, {
      textFormat: options?.textFormat,
      preserveLineBreaks: options?.preserveLineBreaks,
      signal: options?.signal,
    })
  } else if (isPureAPIProvider(provider)) {
    const { sourceCode, targetCode } = langConfig
    if (provider === "deeplx") {
      translatedText = await deeplxTranslate(preparedText, sourceCode, targetCode, providerConfig, {
        textFormat: options?.textFormat,
        signal: options?.signal,
      })
    } else if (provider === "deepl") {
      translatedText = await deeplTranslate(text, sourceCode, targetCode, providerConfig, {
        textFormat: options?.textFormat,
        signal: options?.signal,
      })
    }
  } else if (isLLMProviderConfig(providerConfig)) {
    const targetLangName = LANGUAGE_ENGLISH_NAMES[langConfig.targetCode]
    // Static on purpose: the background is an MV3 service worker, where a
    // runtime `import()` is disallowed and Vite's lazy-load helper masks the
    // failure with "window is not defined".
    translatedText = await aiTranslate(
      preparedText,
      targetLangName,
      providerConfig,
      promptResolver,
      options,
    )
  } else {
    throw new Error(`Unknown provider: ${provider}`)
  }

  return normalizeTranslationOutput(providerConfig, translatedText).trim()
}

/**
 * Translate several independent strings in one request where the provider
 * supports it. Only Microsoft's free endpoint accepts a text array; every
 * other provider is served by calling `executeTranslate` per item, which keeps
 * the same options and output normalization as the single-item path.
 */
export async function executeTranslateBatch<TContext>(
  texts: readonly string[],
  langConfig: Config["language"],
  providerConfig: ProviderConfig,
  promptResolver: PromptResolver<TContext>,
  options?: {
    context?: TContext
    textFormat?: TranslationTextFormat
    preserveLineBreaks?: boolean
    signal?: AbortSignal
    glossaryTerms?: readonly MatchedTerm[]
  },
): Promise<string[]> {
  if (texts.length === 0) {
    return []
  }

  if (providerConfig.provider === "microsoft-translate") {
    const preparedTexts = texts.map((text) => prepareTranslationText(text))
    const translatedIndexes: number[] = []
    const sources: string[] = []
    preparedTexts.forEach((text, index) => {
      if (text === "") return
      translatedIndexes.push(index)
      sources.push(text)
    })

    if (sources.length === 0) {
      return texts.map(() => "")
    }

    try {
      const translations = await microsoftTranslate(
        sources,
        toMicrosoftSourceCode(langConfig.sourceCode),
        toMicrosoftLanguageCode(langConfig.targetCode),
        { textFormat: options?.textFormat, signal: options?.signal },
      )

      const result = texts.map(() => "")
      translations.forEach((translation, index) => {
        const targetIndex = translatedIndexes[index]!
        result[targetIndex] = normalizeTranslationOutput(providerConfig, translation).trim()
      })
      return result
    } catch (error) {
      if (!canUseFreeFallback(error, "google-translate", options)) throw error
      log.warn("Microsoft batch failed; retrying its items with Google", {
        count: texts.length,
        error,
      })

      const result: string[] = []
      for (const text of texts) {
        result.push(
          await executeTranslate(
            text,
            langConfig,
            DEFAULT_PROVIDER_CONFIG["google-translate"],
            promptResolver,
            options,
          ),
        )
      }
      return result
    }
  }

  const results: string[] = []
  for (const text of texts) {
    results.push(
      await executeTranslate(text, langConfig, providerConfig, promptResolver, {
        context: options?.context,
        textFormat: options?.textFormat,
        preserveLineBreaks: options?.preserveLineBreaks,
        signal: options?.signal,
        glossaryTerms: options?.glossaryTerms,
      }),
    )
  }
  return results
}
