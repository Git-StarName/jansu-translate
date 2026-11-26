import type { SiteRule } from "@/types/config/site-rules"
import { BUILT_IN_SITE_RULES } from "./built-in"

/**
 * The built-in rules bundled with this build. There is no remote rules
 * endpoint: site adaptations ship with the extension version.
 */
export function getActiveBuiltInSiteRules(): SiteRule[] {
  return BUILT_IN_SITE_RULES
}

export function subscribeActiveBuiltInSiteRules(_listener: () => void): () => void {
  return () => {}
}

export function ensureRemoteSiteRulesLoaded(): Promise<void> {
  return Promise.resolve()
}
