import type { FeatureProviderAnalytics } from "@/types/analytics"
import type { ResolvedProviderRef } from "@/utils/providers/provider-registry"

/** Compatibility constants for callers that still build provider context. */
export const UNKNOWN_FEATURE_PROVIDER: FeatureProviderAnalytics = {
  provider: "unknown",
  backend_kind: "unknown",
}
export const EDGE_TTS_FEATURE_PROVIDER: FeatureProviderAnalytics = {
  provider: "edge-tts",
  backend_kind: "unknown",
}

const UNKNOWN: FeatureProviderAnalytics = {
  provider: "unknown",
  backend_kind: "unknown",
}

export function classifyResolvedProvider(
  _provider: ResolvedProviderRef | null | undefined,
): FeatureProviderAnalytics {
  return UNKNOWN
}

export function classifySerializedProvider(
  _provider: unknown,
): FeatureProviderAnalytics {
  return UNKNOWN
}

export function classifyProviderConfig(_provider: unknown): FeatureProviderAnalytics {
  return UNKNOWN
}

export function normalizeFeatureProviderAnalytics(
  _provider: unknown,
  _backendKind?: unknown,
  _builtInAiModel?: unknown,
): FeatureProviderAnalytics {
  return UNKNOWN
}
