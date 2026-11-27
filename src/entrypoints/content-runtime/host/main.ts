import type { ContentScriptContext } from "#imports"
import { getLocalConfig } from "@/utils/config/storage"
import { initI18n } from "@/utils/i18n"
import { createLogger } from "@/utils/logging/logger"
import {
  clearEffectiveSiteControlUrl,
  getEffectiveSiteControlUrl,
  isSiteEnabled,
} from "@/utils/site-control"
import { ensureRemoteSiteRulesLoaded } from "@/utils/site-rules/active"
import { bootstrapHostContent } from "./runtime"

const log = createLogger("content-runtime/host")

declare global {
  interface Window {
    __JANSU_HOST_INJECTED__?: boolean
  }
}

// Page translation. Runs inside the shared content runtime, which the loader
// content script imports (see entrypoints/content-runtime).
export async function runHostContent(ctx: ContentScriptContext) {
  // Prevent double injection (manifest-based + programmatic injection)
  if (window.__JANSU_HOST_INJECTED__) return
  window.__JANSU_HOST_INJECTED__ = true

  const initialConfig = await getLocalConfig()
  const siteControlUrl = getEffectiveSiteControlUrl(window.location.href)

  if (!isSiteEnabled(siteControlUrl, initialConfig)) {
    window.__JANSU_HOST_INJECTED__ = false
    clearEffectiveSiteControlUrl()
    return
  }

  // Site rules resolve synchronously during translation, so the remote ones
  // must be in place before anything can start it. A failed i18n init must not
  // take page translation down with it: the UI falls back to key strings, which
  // is still usable, while no translation at all is not.
  await Promise.all([
    initI18n(initialConfig?.uiLanguage).catch((error) => {
      log.error("Failed to initialize i18n; continuing with page translation", { error })
    }),
    ensureRemoteSiteRulesLoaded(),
  ])

  await bootstrapHostContent(ctx, initialConfig)
}
