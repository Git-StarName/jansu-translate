import type { ProviderConfig } from "@/types/config/provider"
import { describe, expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { buildFeatureProviderPatch } from "@/utils/constants/feature-providers"
import {
  computeLanguageDetectionFallbackAfterDeletion,
  computeProviderFallbacksAfterDeletion,
  computeSelectionToolbarCustomActionFallbacksAfterDeletion,
  findFeatureMissingProvider,
  resolveLanguageDetectionConfigForModeChange,
} from "../helpers"

function getProviderById(id: string): ProviderConfig {
  const provider = DEFAULT_CONFIG.providersConfig.find((item) => item.id === id)
  if (!provider) throw new Error(`Provider "${id}" not found in DEFAULT_CONFIG.providersConfig`)
  return provider
}

describe("feature providers", () => {
  describe("buildFeatureProviderPatch", () => {
    it("builds patch for a single feature assignment", () => {
      expect(buildFeatureProviderPatch({ pageTranslation: "openai-default" })).toEqual({
        pageTranslation: { providerId: "openai-default" },
      })
    })

    it("builds patch for multiple feature assignments", () => {
      expect(
        buildFeatureProviderPatch({
          pageTranslation: "google-translate-default",
          selectionTranslation: "openai-default",
        }),
      ).toEqual({
        pageTranslation: { providerId: "google-translate-default" },
        selectionToolbar: {
          features: { translate: { providerId: "openai-default" } },
        },
      })
    })
  })

  describe("computeProviderFallbacksAfterDeletion", () => {
    it("returns fallback assignments for every affected feature when candidates exist", () => {
      const config = {
        ...DEFAULT_CONFIG,
        pageTranslation: { ...DEFAULT_CONFIG.pageTranslation, providerId: "deleted-provider" },
        videoSubtitles: { ...DEFAULT_CONFIG.videoSubtitles, providerId: "deleted-provider" },
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          features: {
            ...DEFAULT_CONFIG.selectionToolbar.features,
            translate: { enabled: true, providerId: "deleted-provider", shortcut: "Alt+T" },
          },
        },
        inputTranslation: { ...DEFAULT_CONFIG.inputTranslation, providerId: "deleted-provider" },
      }

      const fallbacks = computeProviderFallbacksAfterDeletion("deleted-provider", config, [
        getProviderById("google-translate-default"),
        getProviderById("openai-default"),
      ])

      expect(fallbacks).toEqual({
        pageTranslation: "google-translate-default",
        videoSubtitles: "google-translate-default",
        selectionTranslation: "google-translate-default",
        inputTranslation: "google-translate-default",
      })
    })

    it("leaves a feature unassigned when no compatible provider remains", () => {
      const config = {
        ...DEFAULT_CONFIG,
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          features: {
            ...DEFAULT_CONFIG.selectionToolbar.features,
            translate: { enabled: true, providerId: "deleted-provider", shortcut: "Alt+T" },
          },
        },
      }

      const fallbacks = computeProviderFallbacksAfterDeletion("deleted-provider", config, [])

      expect(fallbacks).toEqual({})
    })
  })

  describe("findFeatureMissingProvider", () => {
    it("returns null when all features have at least one compatible provider", () => {
      expect(findFeatureMissingProvider([getProviderById("google-translate-default")])).toBeNull()
    })

    it("reports the first feature left with no compatible provider", () => {
      expect(findFeatureMissingProvider([])).toBe("pageTranslation")
    })

    it("reports language detection only when llm mode has no provider", () => {
      const config = {
        ...DEFAULT_CONFIG,
        languageDetection: { mode: "llm" as const, providerId: "missing" },
      }
      const providers = [getProviderById("google-translate-default")]

      expect(findFeatureMissingProvider(providers, config)).toBe("languageDetection")
      expect(findFeatureMissingProvider(providers)).toBeNull()
    })
  })

  describe("computeSelectionToolbarCustomActionFallbacksAfterDeletion", () => {
    it("reassigns the built-in Dictionary provider without changing custom actions", () => {
      const config = {
        ...DEFAULT_CONFIG,
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          builtInActions: {
            ...DEFAULT_CONFIG.selectionToolbar.builtInActions,
            dictionary: {
              ...DEFAULT_CONFIG.selectionToolbar.builtInActions.dictionary,
              providerId: "deleted-provider",
            },
          },
        },
      }

      const result = computeSelectionToolbarCustomActionFallbacksAfterDeletion(
        "deleted-provider",
        config,
        [getProviderById("deepseek-default")],
      )

      expect(result?.builtInActions.dictionary.providerId).toBe("deepseek-default")
      expect(result?.customActions).toEqual([])
    })

    it("reassigns affected custom actions to the first enabled llm provider", () => {
      const config = {
        ...DEFAULT_CONFIG,
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          customActions: [
            {
              id: "action-a",
              name: "Action A",
              enabled: true,
              icon: "tabler:sparkles",
              providerId: "deleted-provider",
              systemPrompt: "",
              prompt: "{{selection}}",
              outputSchema: [
                { id: "field-a", name: "summary", type: "string" as const, description: "" },
              ],
            },
          ],
        },
      }

      const result = computeSelectionToolbarCustomActionFallbacksAfterDeletion(
        "deleted-provider",
        config,
        [
          { ...getProviderById("openai-default"), enabled: false },
          getProviderById("deepseek-default"),
        ],
      )

      expect(result?.customActions).toEqual([
        expect.objectContaining({ id: "action-a", providerId: "deepseek-default" }),
      ])
    })

    it("returns null when no enabled llm provider remains", () => {
      const config = {
        ...DEFAULT_CONFIG,
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          customActions: [
            {
              id: "action-a",
              name: "Action A",
              enabled: true,
              icon: "tabler:sparkles",
              providerId: "deleted-provider",
              systemPrompt: "",
              prompt: "{{selection}}",
              outputSchema: [
                { id: "field-a", name: "summary", type: "string" as const, description: "" },
              ],
            },
          ],
        },
      }

      const result = computeSelectionToolbarCustomActionFallbacksAfterDeletion(
        "deleted-provider",
        config,
        [{ ...getProviderById("openai-default"), enabled: false }],
      )

      expect(result).toBeNull()
    })
  })

  describe("resolveLanguageDetectionConfigForModeChange", () => {
    it("assigns the first enabled llm provider when switching from basic to llm", () => {
      expect(
        resolveLanguageDetectionConfigForModeChange(
          DEFAULT_CONFIG.languageDetection,
          "llm",
          DEFAULT_CONFIG.providersConfig,
        ),
      ).toEqual({ mode: "llm", providerId: "openai-default" })
    })

    it("keeps the current provider when it is already an enabled llm provider", () => {
      expect(
        resolveLanguageDetectionConfigForModeChange(
          { mode: "basic", providerId: "deepseek-default" },
          "llm",
          DEFAULT_CONFIG.providersConfig,
        ),
      ).toEqual({ mode: "llm", providerId: "deepseek-default" })
    })

    it("returns null when no enabled local llm provider remains", () => {
      expect(
        resolveLanguageDetectionConfigForModeChange(DEFAULT_CONFIG.languageDetection, "llm", [
          { ...getProviderById("openai-default"), enabled: false },
          { ...getProviderById("deepseek-default"), enabled: false },
        ]),
      ).toBeNull()
    })
  })

  describe("computeLanguageDetectionFallbackAfterDeletion", () => {
    it("reassigns language detection to the first enabled llm provider", () => {
      const config = {
        ...DEFAULT_CONFIG,
        languageDetection: { mode: "llm" as const, providerId: "deleted-provider" },
      }

      expect(
        computeLanguageDetectionFallbackAfterDeletion("deleted-provider", config, [
          { ...getProviderById("openai-default"), enabled: false },
          getProviderById("deepseek-default"),
        ]),
      ).toBe("deepseek-default")
    })
  })
})
