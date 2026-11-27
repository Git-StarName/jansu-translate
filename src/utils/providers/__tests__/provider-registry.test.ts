import { describe, expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import {
  doesProviderSupportsCapability,
  getProviderIdsForCapability,
  getSelectableProvidersForCapability,
  resolveProviderRefForCapability,
} from "../provider-registry"

const providersConfig = DEFAULT_CONFIG.providersConfig
const GOOGLE_ID = "google-translate-default"
const OPENAI_ID = "openai-default"

describe("local provider capabilities", () => {
  it("lets a translate provider serve translation features", () => {
    expect(doesProviderSupportsCapability("pageTranslation", providersConfig, GOOGLE_ID)).toBe(true)
    expect(doesProviderSupportsCapability("selectionTranslation", providersConfig, GOOGLE_ID)).toBe(
      true,
    )
  })

  it("refuses a translate provider for a prompt-only feature", () => {
    expect(doesProviderSupportsCapability("customAction", providersConfig, GOOGLE_ID)).toBe(false)
  })

  it("refuses an LLM provider for a translation-only route it can still translate", () => {
    expect(doesProviderSupportsCapability("pageTranslation", providersConfig, OPENAI_ID)).toBe(true)
    expect(doesProviderSupportsCapability("customAction", providersConfig, OPENAI_ID)).toBe(true)
  })

  it("ignores ids that are not in the user's provider list", () => {
    expect(doesProviderSupportsCapability("pageTranslation", providersConfig, "missing")).toBe(
      false,
    )
  })

  it("honours requireEnable", () => {
    const disabled = providersConfig.map((provider) =>
      provider.id === GOOGLE_ID ? { ...provider, enabled: false } : provider,
    )
    expect(
      doesProviderSupportsCapability("pageTranslation", providersConfig, GOOGLE_ID, {
        requireEnable: true,
      }),
    ).toBe(true)
    expect(
      doesProviderSupportsCapability("pageTranslation", disabled, GOOGLE_ID, {
        requireEnable: true,
      }),
    ).toBe(false)
  })
})

describe("provider lists", () => {
  it("lists user providers that can serve the capability", () => {
    expect(getProviderIdsForCapability("customAction", providersConfig)).toContain(OPENAI_ID)
    expect(getProviderIdsForCapability("customAction", providersConfig)).not.toContain(GOOGLE_ID)
  })

  it("omits disabled providers when asked", () => {
    const disabled = providersConfig.map((provider) =>
      provider.id === OPENAI_ID ? { ...provider, enabled: false } : provider,
    )
    expect(
      getProviderIdsForCapability("customAction", disabled, { requireEnable: true }),
    ).not.toContain(OPENAI_ID)
  })

  it("offers enabled providers to menus", () => {
    const options = getSelectableProvidersForCapability("pageTranslation", providersConfig)
    expect(options.every((option) => option.enabled)).toBe(true)
    expect(options.map((option) => option.id)).toContain(GOOGLE_ID)
  })
})

describe("resolution", () => {
  it("wraps a compatible provider in a local ref", () => {
    expect(
      resolveProviderRefForCapability("selectionTranslation", providersConfig, GOOGLE_ID),
    ).toMatchObject({ kind: "local", id: GOOGLE_ID })
  })

  it("returns null for an unknown or incompatible provider", () => {
    expect(
      resolveProviderRefForCapability("pageTranslation", providersConfig, "missing"),
    ).toBeNull()
    expect(resolveProviderRefForCapability("customAction", providersConfig, GOOGLE_ID)).toBeNull()
  })
})
