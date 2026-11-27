import { describe, expect, it } from "vitest"
import { getLanguageModelForConfig } from "@/utils/providers/model"

/**
 * The node test environment has no `document`, exactly like the MV3 background
 * service worker. A provider SDK that reaches for the DOM while its model is
 * constructed breaks every LLM translation in the background.
 */
function providerConfig(provider: string, model: string) {
  return {
    id: `${provider}-default`,
    name: provider,
    enabled: true,
    provider,
    apiKey: "sk-test",
    model: { model, isCustomModel: false, customModel: null },
  }
}

describe("provider model construction without a DOM", () => {
  it("runs in an environment without a document", () => {
    expect(typeof document).toBe("undefined")
  })

  for (const [provider, model] of [
    ["openai", "gpt-4.1-mini"],
    ["anthropic", "claude-haiku-4-5"],
    ["google", "gemini-2.5-flash"],
    ["deepseek", "deepseek-chat"],
    ["groq", "llama-3.3-70b-versatile"],
  ] as const) {
    it(`builds a ${provider} model`, async () => {
      const languageModel = await getLanguageModelForConfig(
        providerConfig(provider, model) as never,
      )
      expect(languageModel).toBeTruthy()
    })
  }
})
