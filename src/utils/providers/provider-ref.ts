import type { ResolvedProviderRef } from "./provider-registry"
import type { Config } from "@/types/config/config"
import type { LLMProviderConfig, TranslateProviderConfig } from "@/types/config/provider"
import type { ErrorAction } from "@/utils/error-action"
import { isLLMProviderConfig } from "@/types/config/provider"
import { resolveProviderRefForCapability } from "./provider-registry"

/**
 * A provider flattened for structured-clone transport to the background. Only
 * the user's own providers exist in this build; there is no server-hosted
 * provider catalog.
 */
export type SerializableProviderRef = { kind: "local"; config: TranslateProviderConfig }

export type PromptableProviderRef = { kind: "local"; config: LLMProviderConfig }

/**
 * The provider page translation runs on in this document instead of the configured one, or
 * null to follow the config. Set for each page-translation run; see `PageTranslationManager`.
 */
let pageTranslationProviderIdOverride: string | null = null

export function setPageTranslationProviderIdOverride(providerId: string | null): void {
  pageTranslationProviderIdOverride = providerId
}

/** The provider page translation runs on: the override, or the configured one. */
export function getPageTranslationProviderId(config: Config): string {
  return pageTranslationProviderIdOverride ?? config.pageTranslation.providerId
}

export function resolvePageTranslationProvider(
  config: Config,
): ResolvedProviderRef<TranslateProviderConfig> {
  const providerId = getPageTranslationProviderId(config)
  const resolved = resolveProviderRefForCapability(
    "pageTranslation",
    config.providersConfig,
    providerId,
  )
  if (!resolved) {
    throw new Error(`No page translation provider for id "${providerId}"`)
  }
  return resolved
}

export function resolvePageTranslationProviderOrNull(
  config: Config,
): ResolvedProviderRef<TranslateProviderConfig> | null {
  try {
    return resolvePageTranslationProvider(config)
  } catch {
    return null
  }
}

/**
 * Cache identity for a provider. The whole config is hashed, so a changed key,
 * model, temperature or provider option invalidates entries.
 */
export function getProviderCacheIdentity(ref: SerializableProviderRef): string {
  return JSON.stringify(ref.config)
}

/**
 * Whether this ref can be prompted for free-form text. Translation-only
 * providers (Google, Microsoft, DeepLX) have no model to prompt.
 */
export function canProviderRefGenerateText(
  ref: SerializableProviderRef,
): ref is PromptableProviderRef {
  return isLLMProviderConfig(ref.config)
}

/** Pre-serialization twin of `canProviderRefGenerateText`. */
export function canResolvedProviderRefGenerateText(
  ref: ResolvedProviderRef,
): ref is ResolvedProviderRef<LLMProviderConfig> {
  return isLLMProviderConfig(ref.config)
}

export async function serializeProviderRef(
  provider: ResolvedProviderRef<LLMProviderConfig>,
  _route?: string,
): Promise<PromptableProviderRef>
export async function serializeProviderRef(
  provider: ResolvedProviderRef<TranslateProviderConfig>,
  _route?: string,
): Promise<SerializableProviderRef>
export async function serializeProviderRef(
  provider: ResolvedProviderRef<TranslateProviderConfig>,
  _route?: string,
): Promise<SerializableProviderRef> {
  return { kind: "local", config: provider.config }
}

export type ProviderAvailability<Ref extends SerializableProviderRef = SerializableProviderRef> =
  | { available: true; providerRef: Ref }
  | {
      available: false
      message: string
      action?: ErrorAction
      reason?: string
      error: Error
    }

export async function checkProviderAvailability(
  provider: ResolvedProviderRef<LLMProviderConfig>,
  route?: string,
): Promise<ProviderAvailability<PromptableProviderRef>>
export async function checkProviderAvailability(
  provider: ResolvedProviderRef<TranslateProviderConfig>,
  route?: string,
): Promise<ProviderAvailability>
export async function checkProviderAvailability(
  provider: ResolvedProviderRef<TranslateProviderConfig>,
  route?: string,
): Promise<ProviderAvailability> {
  return { available: true, providerRef: await serializeProviderRef(provider, route) }
}
