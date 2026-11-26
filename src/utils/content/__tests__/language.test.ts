import { franc } from "franc"
import { data as francData } from "franc/data.js"
import { expressions as francScripts } from "franc/expressions.js"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("franc", () => ({
  franc: vi.fn<(...args: any[]) => any>(),
}))

const { detectLanguageWithSource } = await import("../language")

const mockFranc = vi.mocked(franc)

describe("detectLanguageWithSource", () => {
  beforeEach(() => {
    mockFranc.mockReset()
  })

  it("returns franc result when it is a supported language code", async () => {
    mockFranc.mockReturnValue("eng")

    await expect(
      detectLanguageWithSource("This is enough text to detect language."),
    ).resolves.toEqual({
      code: "en",
      source: "franc",
    })
  })

  it("reads franc's ISO 639-3 answer as the language's tag", async () => {
    mockFranc.mockReturnValue("cmn")
    await expect(detectLanguageWithSource("这是一段足够长的中文文本。")).resolves.toEqual({
      code: "zh-Hans",
      source: "franc",
    })

    // franc's Albanian, which the ISO 639-3 list never matched.
    mockFranc.mockReturnValue("als")
    await expect(detectLanguageWithSource("Përshëndetje, si jeni sot?")).resolves.toEqual({
      code: "sq",
      source: "franc",
    })
  })

  it("falls back when franc returns an unsupported language code", async () => {
    mockFranc.mockReturnValue("vmw")

    await expect(
      detectLanguageWithSource("Eyi je oro ni ede Yoruba fun idanwo wiwa ede."),
    ).resolves.toEqual({
      code: "und",
      source: "fallback",
    })
  })

  it("reads every language franc can answer with", async () => {
    // franc names a script it reads as one language by that language's code,
    // and lists the languages of every other script in its trigram data.
    const francCodes = [
      ...new Set([
        ...Object.keys(francScripts).filter((script) => !(script in francData)),
        ...Object.values(francData).flatMap((languages) => Object.keys(languages)),
      ]),
    ].toSorted()

    const lines: string[] = []
    for (const francCode of francCodes) {
      mockFranc.mockReturnValue(francCode)
      const { code } = await detectLanguageWithSource("This is enough text to detect language.")
      lines.push(`${francCode} -> ${code}`)
    }

    await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot("./__snapshots__/franc-languages.txt")
  })

})
