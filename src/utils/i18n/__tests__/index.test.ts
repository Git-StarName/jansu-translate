import { beforeEach, describe, expect, it, vi } from "vitest"

// vitest.setup.ts swaps the facade for a key-echoing stub. This file tests the real one,
// against a few hand-written resources because vitest can't load the .yml locale files.
vi.unmock("@/utils/i18n")

vi.mock("@/utils/i18n/resources", async () => ({
  ...(await vi.importActual<typeof import("@/utils/i18n/locales")>("@/utils/i18n/locales")),
  resources: {
    en: {
      translation: {
        noAPIKeyConfig: { warningWithLink: { page: "page" } },
        options: {
          apiProviders: {
            form: { providerInUseCannotDisable: "Used by {{0}} in {{1}} places" },
          },
          selectionToolbar: {
            customActions: {
              templates: {
                dictionary: { prompt: "Explain {{selection}} in {{targetLanguage}}." },
              },
            },
          },
        },
      },
    },
    ru: {
      translation: {
        noAPIKeyConfig: { warningWithLink: { page: "" } },
      },
    },
  },
}))

const { i18n, initI18n, setUiLanguage } = await import("@/utils/i18n")

describe("i18n.t", () => {
  beforeEach(async () => {
    await initI18n("en")
    await setUiLanguage("en")
  })

  it("keeps a sentence fragment a locale leaves empty instead of filling it in from English", async () => {
    await setUiLanguage("ru")
    expect(i18n.t("noAPIKeyConfig.warningWithLink.page")).toBe("")
  })

  it("fills positional substitutions in order", () => {
    expect(i18n.t("options.apiProviders.form.providerInUseCannotDisable", ["OpenAI", "2"])).toBe(
      "Used by OpenAI in 2 places",
    )
  })

  it("leaves prompt-template tokens untouched when called without substitutions", () => {
    expect(i18n.t("options.selectionToolbar.customActions.templates.dictionary.prompt")).toBe(
      "Explain {{selection}} in {{targetLanguage}}.",
    )
  })

  it("returns an empty string for a key missing in every locale", () => {
    expect(i18n.t("noAPIKeyConfig.warning")).toBe("")
  })

  it("survives concurrent entrypoints initializing at the same time", async () => {
    vi.resetModules()
    const { i18n: freshI18n, initI18n: freshInitI18n } = await import("@/utils/i18n")

    // The content runtime boots host, selection and side parts together; before
    // the shared init promise they raced into addResourceBundle before init and
    // the losers crashed, taking page translation down with them.
    await expect(
      Promise.all([freshInitI18n("en"), freshInitI18n("en"), freshInitI18n("zh-CN")]),
    ).resolves.toEqual([undefined, undefined, undefined])
    expect(freshI18n.t("noAPIKeyConfig.warningWithLink.page")).toBe("page")
  })
})
