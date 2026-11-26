import type { LLMProviderConfig } from "@/types/config/provider"
import { describe, expect, it } from "vitest"
import { getSupportedReasoningLevels } from "../reasoning"

function config(
  provider: LLMProviderConfig["provider"],
  model: string,
  isCustomModel = false,
): LLMProviderConfig {
  return {
    id: "test",
    name: "Test",
    provider,
    model: {
      isCustomModel,
      model: isCustomModel ? "" : model,
      customModel: isCustomModel ? model : "",
    },
  } as unknown as LLMProviderConfig
}

describe("getSupportedReasoningLevels", () => {
  it("returns an empty list for providers without top-level reasoning", () => {
    expect(getSupportedReasoningLevels(config("azure", "gpt-4.1-mini"))).toEqual([])
    expect(getSupportedReasoningLevels(config("openai-compatible", "custom-model"))).toEqual([])
  })

  it("hides the control for models that do not accept a reasoning option", () => {
    expect(getSupportedReasoningLevels(config("openai", "gpt-4o"))).toEqual(["provider-default"])
    expect(getSupportedReasoningLevels(config("google", "gemini-2.0-flash"))).toEqual([
      "provider-default",
    ])
  })

  it("offers the documented levels for reasoning models", () => {
    expect(getSupportedReasoningLevels(config("openai", "gpt-6.1-sol"))).toEqual([
      "provider-default",
      "low",
      "medium",
      "high",
      "xhigh",
    ])
    expect(getSupportedReasoningLevels(config("openai", "gpt-6.1-terra"))).toContain("none")
    expect(getSupportedReasoningLevels(config("openai", "gpt-6.1-terra"))).not.toContain("minimal")
    expect(getSupportedReasoningLevels(config("google", "gemini-4-neon"))).toEqual([
      "provider-default",
      "low",
      "medium",
      "high",
    ])
    expect(getSupportedReasoningLevels(config("deepseek", "deepseek-flash"))).toEqual([
      "provider-default",
      "none",
      "high",
    ])
  })

  it("matches models regardless of provider namespaces", () => {
    expect(getSupportedReasoningLevels(config("bedrock", "us.anthropic.claude-opus-5-5"))).toEqual([
      "provider-default",
      "low",
      "medium",
      "high",
      "xhigh",
    ])
  })

  it("falls back to the provider range for unknown and custom models", () => {
    expect(getSupportedReasoningLevels(config("openai", "some-future-model"))).toEqual([
      "provider-default",
      "none",
      "minimal",
      "low",
      "medium",
      "high",
      "xhigh",
    ])
    expect(getSupportedReasoningLevels(config("anthropic", "my-private-model", true))).toEqual([
      "provider-default",
      "low",
      "medium",
      "high",
    ])
  })

  it("always offers provider-default first", () => {
    for (const levels of [
      getSupportedReasoningLevels(config("openai", "gpt-5.4")),
      getSupportedReasoningLevels(config("google", "gemini-3.5-flash-lite")),
      getSupportedReasoningLevels(config("openai", "unknown")),
    ]) {
      expect(levels[0]).toBe("provider-default")
    }
  })
})
