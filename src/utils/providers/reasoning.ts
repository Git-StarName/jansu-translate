import type {
  AISDKReasoning,
  LLMProviderConfig,
  TopLevelReasoningProviderTypes,
} from "@/types/config/provider"
import {
  isLLMProviderConfig,
  isTopLevelReasoningProviderConfig,
  supportsTopLevelReasoning,
} from "@/types/config/provider"
import { resolveModelId } from "./model-id"

export function getTopLevelReasoning(
  providerConfig: LLMProviderConfig,
): AISDKReasoning | undefined {
  if (!isTopLevelReasoningProviderConfig(providerConfig)) {
    return undefined
  }

  return providerConfig.reasoning
}

const PROVIDER_DEFAULT_ONLY: readonly AISDKReasoning[] = ["provider-default"]

const OPENAI_NONE_TO_XHIGH: readonly AISDKReasoning[] = [
  "provider-default",
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
]

const OPENAI_NO_MINIMAL: readonly AISDKReasoning[] = [
  "provider-default",
  "none",
  "low",
  "medium",
  "high",
  "xhigh",
]

const OPENAI_LOW_TO_XHIGH: readonly AISDKReasoning[] = [
  "provider-default",
  "low",
  "medium",
  "high",
  "xhigh",
]

const OPENAI_MINIMAL_TO_HIGH: readonly AISDKReasoning[] = [
  "provider-default",
  "minimal",
  "low",
  "medium",
  "high",
]

const GENERIC_LOW_TO_HIGH: readonly AISDKReasoning[] = ["provider-default", "low", "medium", "high"]

const GENERIC_MINIMAL_TO_HIGH: readonly AISDKReasoning[] = [
  "provider-default",
  "minimal",
  "low",
  "medium",
  "high",
]

const PROVIDER_FALLBACK_LEVELS: Partial<
  Record<TopLevelReasoningProviderTypes, readonly AISDKReasoning[]>
> = {
  openai: OPENAI_NONE_TO_XHIGH,
  anthropic: GENERIC_LOW_TO_HIGH,
  google: GENERIC_MINIMAL_TO_HIGH,
  xai: GENERIC_LOW_TO_HIGH,
  groq: GENERIC_LOW_TO_HIGH,
  deepseek: ["provider-default", "none", "high"],
  fireworks: GENERIC_LOW_TO_HIGH,
  bedrock: GENERIC_LOW_TO_HIGH,
}

interface ModelReasoningRule {
  pattern: RegExp
  levels: readonly AISDKReasoning[]
}

/**
 * Model-level reasoning ranges, mirroring the catalog notes in
 * `LLM_MODEL_OPTIONS`. The list is deliberately conservative: an option is
 * offered only when the provider documents accepting it. `provider-default`
 * is always available and means "let the provider/model decide".
 */
const MODEL_REASONING_RULES: readonly ModelReasoningRule[] = [
  // OpenAI — most specific first.
  {
    pattern: /^(?:openai\/)?gpt-6\.(?:1-sol|2-(?:sol|astra))$/i,
    levels: OPENAI_LOW_TO_XHIGH,
  },
  {
    pattern: /^(?:openai\/)?gpt-6\.1-terra$/i,
    levels: OPENAI_NO_MINIMAL,
  },
  {
    pattern: /^(?:openai\/)?gpt-6-(?:astra)$/i,
    levels: OPENAI_LOW_TO_XHIGH,
  },
  {
    pattern: /^(?:openai\/)?gpt-6-(?:sol|luna)$/i,
    levels: OPENAI_NO_MINIMAL,
  },
  {
    pattern: /^(?:openai\/)?gpt-5\.6(?:-(?:luna|terra|sol))?$/i,
    levels: OPENAI_NO_MINIMAL,
  },
  {
    pattern: /^gpt-5\.[24]-pro$/i,
    levels: ["provider-default", "medium", "high", "xhigh"],
  },
  {
    pattern: /^gpt-5-pro$/i,
    levels: ["provider-default", "high"],
  },
  {
    pattern: /^(?:gpt-5\.5|gpt-5\.4|gpt-5\.4-mini|gpt-5\.4-nano|gpt-5\.2)$/i,
    levels: OPENAI_NONE_TO_XHIGH,
  },
  {
    pattern: /^(?:gpt-5\.1|gpt-5\.1-codex|gpt-5\.1-codex-mini)$/i,
    levels: ["provider-default", "none", "minimal", "low", "medium", "high"],
  },
  {
    pattern: /^(?:gpt-5|gpt-5-mini|gpt-5-nano|gpt-5-codex)$/i,
    levels: OPENAI_MINIMAL_TO_HIGH,
  },
  {
    pattern: /^(?:o1|o3|o4-mini)(?:-|$)/i,
    levels: OPENAI_MINIMAL_TO_HIGH,
  },
  {
    pattern: /^(?:openai\/)?gpt-4(?:\.1|o)/i,
    levels: PROVIDER_DEFAULT_ONLY,
  },

  // Google Gemini.
  {
    pattern: /^gemini-4(?:\.\d+)?-/i,
    levels: GENERIC_LOW_TO_HIGH,
  },
  {
    pattern:
      /^(?:gemini-pro-latest|gemini-3(?:\.1)?-pro-preview(?:-customtools)?|gemini-3\.[78]-flash|gemini-flash-latest)$/i,
    levels: GENERIC_LOW_TO_HIGH,
  },
  {
    pattern: /^gemini-flash(?:-lite)?-latest$/i,
    levels: GENERIC_MINIMAL_TO_HIGH,
  },
  {
    pattern: /^gemini-3(?:\.\d+)?-/i,
    levels: GENERIC_MINIMAL_TO_HIGH,
  },
  {
    pattern: /^gemini-2\.5-/i,
    levels: ["provider-default", "none", "low", "medium", "high"],
  },
  {
    pattern: /^gemini-/i,
    levels: PROVIDER_DEFAULT_ONLY,
  },

  // Anthropic Claude.
  {
    pattern: /^claude-(?:opus-5-5|fable-5(?:-[12])?)$/i,
    levels: ["provider-default", "low", "medium", "high", "xhigh"],
  },
  {
    pattern: /^claude-sonnet-5-5$/i,
    levels: GENERIC_LOW_TO_HIGH,
  },
  {
    pattern: /^claude-/i,
    levels: GENERIC_LOW_TO_HIGH,
  },

  // xAI Grok.
  {
    pattern: /^grok-4\.3$/i,
    levels: ["provider-default", "none", "low", "medium", "high"],
  },
  {
    pattern: /^grok-4\.[567]$/i,
    levels: GENERIC_LOW_TO_HIGH,
  },
  {
    pattern: /^grok-4\.20-0309-reasoning$/i,
    levels: GENERIC_LOW_TO_HIGH,
  },
  {
    pattern: /grok-.*(?:non-reasoning|code-fast)/i,
    levels: PROVIDER_DEFAULT_ONLY,
  },

  // Open-weight reasoning models commonly served by Groq, Fireworks, Bedrock,
  // DeepInfra and compatible providers.
  {
    pattern: /gpt-oss-(?:20|120)b/i,
    levels: GENERIC_LOW_TO_HIGH,
  },
  {
    pattern: /(?:^|\/)deepseek-(?:reasoner|flash|v4(?:\.\d+)?-(?:flash|pro)(?:-\d{4})?)/i,
    levels: ["provider-default", "none", "high"],
  },
  {
    pattern: /(?:^|\/)qwen3/i,
    levels: ["provider-default", "none", "low", "medium", "high"],
  },
  {
    pattern: /(?:^|\/)kimi-k2/i,
    levels: ["provider-default", "none", "low", "medium", "high"],
  },
  {
    pattern: /(?:^|\/)glm-/i,
    levels: ["provider-default", "none", "low", "medium", "high"],
  },
  {
    pattern: /(?:^|\/)minimax-m/i,
    levels: GENERIC_LOW_TO_HIGH,
  },
]

function normalizeModelName(model: string): string {
  return model
    .trim()
    .toLowerCase()
    .replace(/^us\.anthropic\./, "")
    .replace(/^anthropic\./, "")
    .replace(/^accounts\/fireworks\/models\//, "")
    .replace(/^openai\./, "")
    .replace(/^[^/]+\//, "")
}

function cloneLevels(levels: readonly AISDKReasoning[]): AISDKReasoning[] {
  return [...levels]
}

function providerFallbackLevels(
  provider: TopLevelReasoningProviderTypes,
): readonly AISDKReasoning[] {
  return PROVIDER_FALLBACK_LEVELS[provider] ?? PROVIDER_DEFAULT_ONLY
}

/**
 * The reasoning levels the selected model can accept.
 *
 * `provider-default` means "do not send a reasoning option"; the rest map to
 * AI SDK's top-level `reasoning` option. Providers that do not expose that
 * option return an empty list, which hides the control in the model editor.
 *
 * Custom model ids cannot be checked against a catalog, so the provider's
 * conservative fallback range is offered. The UI labels the control as
 * auto-detected rather than claiming a server-side lookup.
 */
export function getSupportedReasoningLevels(providerConfig: LLMProviderConfig): AISDKReasoning[] {
  if (!isLLMProviderConfig(providerConfig) || !supportsTopLevelReasoning(providerConfig.provider)) {
    return []
  }

  const model = resolveModelId(providerConfig.model) ?? ""
  if (!model.trim()) {
    return cloneLevels(providerFallbackLevels(providerConfig.provider))
  }

  if (providerConfig.model.isCustomModel) {
    return cloneLevels(providerFallbackLevels(providerConfig.provider))
  }

  const normalized = normalizeModelName(model)
  const rule = MODEL_REASONING_RULES.find(({ pattern }) => pattern.test(normalized))
  if (rule) {
    return cloneLevels(rule.levels)
  }

  return cloneLevels(providerFallbackLevels(providerConfig.provider))
}
