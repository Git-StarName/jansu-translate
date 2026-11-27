import { describe, expect, it } from "vitest"
import { getLanguageModelForConfig } from "@/utils/providers/model"

/**
 * The node test environment has no `document`, exactly like the MV3 background
 * service worker. A provider SDK that reaches for the DOM while its model is
 * constructed breaks every LLM translation in the background.
 */
function providerConfig(provider: string, model: string, extra: Record<string, unknown> = {}) {
  return {
    id: `${provider}-default`,
    name: provider,
    enabled: true,
    provider,
    apiKey: "sk-test",
    model: { model, isCustomModel: false, customModel: null },
    ...extra,
  }
}

describe("provider model construction without a DOM", () => {
  it("runs in an environment without a document", () => {
    expect(typeof document).toBe("undefined")
  })

  for (const { provider, model, extra } of [
    { provider: "openai", model: "gpt-4.1-mini" },
    { provider: "anthropic", model: "claude-haiku-4-5" },
    { provider: "google", model: "gemini-2.5-flash" },
    { provider: "deepseek", model: "deepseek-chat" },
    { provider: "groq", model: "llama-3.3-70b-versatile" },
    {
      provider: "openai-compatible",
      model: "glm-5.3-flash",
      extra: { baseURL: "https://example.com/v1" },
    },
    {
      provider: "open-responses",
      model: "gpt-oss-120b",
      extra: { url: "https://example.com/v1/responses" },
    },
  ] as const) {
    it(`builds a ${provider} model`, async () => {
      const languageModel = await getLanguageModelForConfig(
        providerConfig(provider, model, extra) as never,
      )
      expect(languageModel).toBeTruthy()
    })
  }
})
