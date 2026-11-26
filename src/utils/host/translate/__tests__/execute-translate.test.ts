import type { PromptResolver } from "../api/ai"
import type { Config } from "@/types/config/config"
import type { ProviderConfig } from "@/types/config/provider"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"

const microsoftTranslateMock = vi.fn<(...args: any[]) => any>()
const googleTranslateMock = vi.fn<(...args: any[]) => any>()

vi.mock("../api/microsoft", () => ({
  microsoftTranslate: microsoftTranslateMock,
}))

vi.mock("../api/google", () => ({
  googleTranslate: googleTranslateMock,
}))

const microsoftProvider: ProviderConfig = {
  id: "microsoft-translate-default",
  name: "Microsoft Translator",
  provider: "microsoft-translate",
  enabled: true,
}

const promptResolver: PromptResolver = async () => ({
  systemPrompt: "",
  prompt: "",
})

const langConfig = DEFAULT_CONFIG.language satisfies Config["language"]

describe("executeTranslateBatch", () => {
  beforeEach(() => {
    microsoftTranslateMock.mockReset()
    googleTranslateMock.mockReset()
  })

  it("sends non-empty Microsoft items in one request and keeps their positions", async () => {
    const { executeTranslateBatch } = await import("../execute-translate")
    microsoftTranslateMock.mockResolvedValue(["你好", "世界 & more"])

    const result = await executeTranslateBatch(
      ["  hello  ", "\u200B", "world"],
      langConfig,
      microsoftProvider,
      promptResolver,
      { textFormat: "plain" },
    )

    expect(microsoftTranslateMock).toHaveBeenCalledOnce()
    expect(microsoftTranslateMock.mock.calls[0]![0]).toEqual(["hello", "world"])
    expect(result).toEqual(["你好", "", "世界 & more"])
  })

  it("skips the network request when every item is blank", async () => {
    const { executeTranslateBatch } = await import("../execute-translate")

    await expect(
      executeTranslateBatch(["   ", "\u200B"], langConfig, microsoftProvider, promptResolver),
    ).resolves.toEqual(["", ""])
    expect(microsoftTranslateMock).not.toHaveBeenCalled()
  })

  it("falls back to Google when Microsoft rejects a batch", async () => {
    const { executeTranslateBatch } = await import("../execute-translate")
    microsoftTranslateMock.mockRejectedValue(new Error("fetch failed"))
    googleTranslateMock.mockResolvedValueOnce("你好").mockResolvedValueOnce("世界")

    await expect(
      executeTranslateBatch(["hello", "world"], langConfig, microsoftProvider, promptResolver),
    ).resolves.toEqual(["你好", "世界"])
    expect(googleTranslateMock).toHaveBeenCalledTimes(2)
  })

  it("falls back to Google for HTML that Microsoft rejects", async () => {
    const { executeTranslateBatch } = await import("../execute-translate")
    microsoftTranslateMock.mockRejectedValue(
      new Error("Microsoft translator does not support HTML fragments"),
    )
    googleTranslateMock.mockResolvedValue("你好")

    await expect(
      executeTranslateBatch(["<b>hello</b>"], langConfig, microsoftProvider, promptResolver, {
        textFormat: "html",
      }),
    ).resolves.toEqual(["你好"])
    expect(googleTranslateMock).toHaveBeenCalledOnce()
  })

  it("falls back to Google for a single Microsoft request", async () => {
    const { executeTranslate } = await import("../execute-translate")
    microsoftTranslateMock.mockRejectedValue(
      Object.assign(new Error("fetch failed"), { kind: "network", isRetryable: true }),
    )
    googleTranslateMock.mockResolvedValue("你好")

    await expect(
      executeTranslate("hello", langConfig, microsoftProvider, promptResolver),
    ).resolves.toBe("你好")
    expect(googleTranslateMock).toHaveBeenCalledOnce()
  })
})
