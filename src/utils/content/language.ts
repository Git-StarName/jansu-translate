import type { LanguageTag } from "@read-frog/definitions"
import type { PromptableProviderRef } from "@/utils/providers/provider-ref"
import { resolveLanguage } from "@read-frog/definitions"
import { franc } from "franc"
import { toastManager } from "@/components/ui/base-ui/toast"
import { getLocalConfig } from "@/utils/config/storage"
import { getRandomUUID } from "@/utils/crypto-polyfill"
import { i18n } from "@/utils/i18n"
import { createLogger } from "@/utils/logging/logger"
import { sendMessage } from "@/utils/message"
import {
  getLanguageDetectionSystemPrompt,
  parseDetectedLanguageCode,
} from "@/utils/prompts/language-detection"
import { serializeProviderRef } from "@/utils/providers/provider-ref"
import { resolveProviderRefForCapability } from "@/utils/providers/provider-registry"
import { cleanText } from "./utils"

const log = createLogger("content/language")

const DEFAULT_MIN_LENGTH = 10
const DEFAULT_MAX_LENGTH_FOR_LLM = 500
const LLM_DETECTION_FALLBACK_TOAST_ID = "llm-detection-fallback"

export type DetectionSource = "llm" | "franc" | "fallback"

export interface DetectLanguageOptions {
  /** Minimum text length to attempt detection (default: 10) */
  minLength?: number
  /** Enable LLM detection */
  enableLLM?: boolean
  /** Use a speaking-specific warning when LLM voice detection falls back. */
  llmFallbackToastContext?: "speak"
  /** Provider to run LLM detection on; resolved from config when omitted. */
  providerRef?: PromptableProviderRef
  /** Max text length for LLM detection (default: 500) */
  maxLengthForLLM?: number
}

export interface DetectLanguageResult {
  code: LanguageTag | "und"
  source: DetectionSource
}

/**
 * Detect language of text using franc, with optional LLM enhancement.
 */
export async function detectLanguageWithSource(
  text: string,
  options?: DetectLanguageOptions,
): Promise<DetectLanguageResult> {
  const trimmedText = text.trim()
  const minLength = options?.minLength ?? DEFAULT_MIN_LENGTH

  if (trimmedText.length < minLength) {
    return { code: "und", source: "fallback" }
  }

  if (options?.enableLLM) {
    try {
      const maxLength = options.maxLengthForLLM ?? DEFAULT_MAX_LENGTH_FOR_LLM
      const textForLLM = cleanText(trimmedText, maxLength)
      const llmResult = await detectLanguageWithLLM(textForLLM, options?.providerRef)
      if (llmResult && llmResult !== "und") {
        return { code: llmResult, source: "llm" }
      }
    } catch (error) {
      log.warn("LLM detection failed, falling back to franc", { error })
      const isSpeaking = options.llmFallbackToastContext === "speak"
      toastManager.add({
        type: "warning",
        title: isSpeaking
          ? i18n.t("speak.languageDetectionFallback")
          : i18n.t("languageDetection.llmFailed"),
        description: isSpeaking ? i18n.t("speak.languageDetectionSettingsHint") : undefined,
        id: LLM_DETECTION_FALLBACK_TOAST_ID,
      })
    }
  }

  const francResult = franc(trimmedText)
  if (francResult === "und") {
    return { code: "und", source: "fallback" }
  }

  const francLanguage = resolveLanguage(francResult)
  if (!francLanguage) {
    return { code: "und", source: "fallback" }
  }

  return { code: francLanguage, source: "franc" }
}

export async function detectLanguage(
  text: string,
  options?: DetectLanguageOptions,
): Promise<LanguageTag | null> {
  const result = await detectLanguageWithSource(text, options)
  return result.code === "und" ? null : result.code
}

/**
 * Detect language using the user's own LLM provider.
 */
export async function detectLanguageWithLLM(
  text: string,
  providerRef?: PromptableProviderRef,
): Promise<LanguageTag | "und" | null> {
  const MAX_ATTEMPTS = 3

  if (!text.trim()) {
    log.warn("No text provided for language detection")
    return null
  }

  let ref: PromptableProviderRef | undefined = providerRef

  if (!ref) {
    try {
      const globalConfig = await getLocalConfig()
      if (!globalConfig) {
        log.warn("No config found for language detection")
        return null
      }
      const ldProviderId = globalConfig.languageDetection.providerId
      if (!ldProviderId) {
        log.info("No provider configured for language detection")
        return null
      }
      const resolved = resolveProviderRefForCapability(
        "languageDetection",
        globalConfig.providersConfig,
        ldProviderId,
      )
      if (!resolved) {
        log.info("Provider cannot run language detection", { providerId: ldProviderId })
        return null
      }
      ref = await serializeProviderRef(resolved, "languageDetection")
    } catch (error) {
      log.error("Failed to resolve the language detection provider", { error })
      return null
    }
  }

  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const response = await sendMessage("backgroundGenerateText", {
          providerRef: ref,
          hostedFeature: "languageDetection",
          instructions: getLanguageDetectionSystemPrompt(),
          prompt: text,
          requestId: getRandomUUID(),
          maxRetries: 0,
        })
        const detectedCode = parseDetectedLanguageCode(response.text)

        if (detectedCode) {
          log.debug("LLM language detection succeeded", { attempt, detectedCode })
          return detectedCode
        }
        log.warn("LLM returned an invalid language code", { attempt, text: response.text })
      } catch (error) {
        log.warn("LLM language detection attempt failed", { attempt, error })
      }

      if (attempt === MAX_ATTEMPTS) {
        log.warn("All LLM language detection attempts failed")
        return null
      }
    }
  } catch (error) {
    log.error("Language detection failed", { error })
    return null
  }

  return null
}
