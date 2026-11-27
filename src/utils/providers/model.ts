import type { LanguageModel } from "ai"
import type { Config } from "@/types/config/config"
import type {
  AzureApiMode,
  DedicatedLLMProviderTypes,
  LLMProviderConfig,
} from "@/types/config/provider"
import { createAlibaba } from "@ai-sdk/alibaba"
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock"
import { createAnthropic } from "@ai-sdk/anthropic"
import { createAzure } from "@ai-sdk/azure"
import { createCerebras } from "@ai-sdk/cerebras"
import { createCohere } from "@ai-sdk/cohere"
import { createDeepInfra } from "@ai-sdk/deepinfra"
import { createDeepSeek } from "@ai-sdk/deepseek"
import { createFireworks } from "@ai-sdk/fireworks"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { createGroq } from "@ai-sdk/groq"
import { createHuggingFace } from "@ai-sdk/huggingface"
import { createMistral } from "@ai-sdk/mistral"
import { createMoonshotAI } from "@ai-sdk/moonshotai"
import { createOpenResponses } from "@ai-sdk/open-responses"
import { createOpenAI } from "@ai-sdk/openai"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { createPerplexity } from "@ai-sdk/perplexity"
import { createReplicate } from "@ai-sdk/replicate"
import { createTogetherAI } from "@ai-sdk/togetherai"
import { createXai } from "@ai-sdk/xai"
import { createOllama } from "ai-sdk-ollama"
import { storage } from "#imports"
import {
  DEFAULT_AZURE_API_MODE,
  isDedicatedLLMProviderConfig,
  isOpenAICompatibleLLMProviderConfig,
  isOpenResponsesLLMProviderConfig,
} from "@/types/config/provider"
import { compactObject } from "@/types/utils"
import { getLLMProvidersConfig, getProviderConfigById } from "../config/helpers"
import { CONFIG_STORAGE_KEY } from "../constants/config"
import { getProviderHeadersWithOverride } from "./headers"
import { resolveModelId } from "./model-id"
import { ProviderSetupError } from "./provider-setup-error"

/**
 * A service worker cannot call `import()`: MV3 requires the whole module graph
 * to be known when the worker registers, and Vite's lazy-load helper reports a
 * failed import through `window`, which turns the real error into
 * "window is not defined". The factories are therefore bundled into the
 * background entry instead of loaded on demand. Their shapes differ per
 * package; `ProviderFactory` is the common surface this module actually uses.
 */
type ProviderFactory = (options: Record<string, unknown>) => {
  languageModel: (modelId: string, options?: Record<string, unknown>) => LanguageModel
  chat?: (modelId: string) => LanguageModel
}

const DEDICATED_PROVIDER_FACTORIES = {
  openai: createOpenAI,
  azure: createAzure,
  deepseek: createDeepSeek,
  google: createGoogleGenerativeAI,
  anthropic: createAnthropic,
  xai: createXai,
  bedrock: createAmazonBedrock,
  groq: createGroq,
  deepinfra: createDeepInfra,
  mistral: createMistral,
  togetherai: createTogetherAI,
  cohere: createCohere,
  fireworks: createFireworks,
  cerebras: createCerebras,
  replicate: createReplicate,
  perplexity: createPerplexity,
  ollama: createOllama,
  alibaba: createAlibaba,
  moonshotai: createMoonshotAI,
  huggingface: createHuggingFace,
} as const satisfies Record<DedicatedLLMProviderTypes, unknown>

function getProviderSpecificSettings(providerConfig: LLMProviderConfig) {
  const settings =
    "providerSpecificSettings" in providerConfig
      ? compactObject(providerConfig.providerSpecificSettings ?? {})
      : {}

  if (providerConfig.provider !== "azure") {
    return settings
  }

  const { apiMode: _apiMode, ...azureSettings } = settings as Record<string, unknown>
  return azureSettings
}

function getAzureApiMode(providerConfig: LLMProviderConfig): AzureApiMode {
  if (providerConfig.provider !== "azure") {
    return DEFAULT_AZURE_API_MODE
  }

  const apiMode = (providerConfig.providerSpecificSettings as { apiMode?: unknown } | undefined)
    ?.apiMode
  return apiMode === "chat" ? "chat" : DEFAULT_AZURE_API_MODE
}

async function getLanguageModelById(providerId: string) {
  const config = await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`)
  if (!config) {
    throw new ProviderSetupError("Config not found")
  }

  const LLMProvidersConfig = getLLMProvidersConfig(config.providersConfig)
  const providerConfig = getProviderConfigById(LLMProvidersConfig, providerId)
  if (!providerConfig) {
    throw new ProviderSetupError(`Provider ${providerId} not found`)
  }

  return getLanguageModelForConfig(providerConfig)
}

/**
 * Build a model from a config the caller already holds.
 *
 * Callers that were handed a provider config — a transported `providerRef`, say
 * — must use this rather than looking the id up again: re-reading storage picks
 * up edits made after the ref was captured, so the model would come from the
 * new row while the params derived from the ref came from the old one.
 */
export async function getLanguageModelForConfig(
  providerConfig: LLMProviderConfig,
): Promise<LanguageModel> {
  const headers = getProviderHeadersWithOverride(providerConfig.provider, providerConfig.headers)
  const providerSpecificSettings = getProviderSpecificSettings(providerConfig)
  const modelId = resolveModelId(providerConfig.model)

  if (!modelId) {
    throw new ProviderSetupError("Model is undefined")
  }

  if (isOpenAICompatibleLLMProviderConfig(providerConfig)) {
    return createOpenAICompatible({
      name: providerConfig.provider,
      baseURL: providerConfig.baseURL,
      supportsStructuredOutputs: true,
      ...(providerConfig.apiKey && { apiKey: providerConfig.apiKey }),
      ...(headers && { headers }),
    }).languageModel(modelId)
  }

  if (isOpenResponsesLLMProviderConfig(providerConfig)) {
    return createOpenResponses({
      name: providerConfig.provider,
      url: providerConfig.url,
      ...(providerConfig.apiKey && { apiKey: providerConfig.apiKey }),
      ...(headers && { headers }),
    }).languageModel(modelId)
  }

  if (isDedicatedLLMProviderConfig(providerConfig)) {
    const factory = DEDICATED_PROVIDER_FACTORIES[
      providerConfig.provider
    ] as unknown as ProviderFactory
    const provider = factory({
      ...providerSpecificSettings,
      ...(providerConfig.baseURL && { baseURL: providerConfig.baseURL }),
      ...(providerConfig.apiKey && { apiKey: providerConfig.apiKey }),
      ...(headers && { headers }),
    })

    if (providerConfig.provider === "azure" && getAzureApiMode(providerConfig) === "chat") {
      if (!provider.chat) {
        throw new ProviderSetupError("Azure chat completions are unavailable")
      }
      return provider.chat(modelId)
    }

    if (providerConfig.provider === "ollama") {
      return provider.languageModel(modelId, { think: false })
    }

    return provider.languageModel(modelId)
  }

  throw new ProviderSetupError("Unsupported provider configuration")
}

export async function getModelById(providerId: string) {
  return getLanguageModelById(providerId)
}
