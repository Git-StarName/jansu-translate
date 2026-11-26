export const TRANSLATION_STATE_KEY_PREFIX = "session:jansu-translation-state" as const

export function getTranslationStateKey(tabId: number): `session:jansu-translation-state.${number}` {
  return `${TRANSLATION_STATE_KEY_PREFIX}.${tabId}` as const
}

export function parseTabIdFromStorageKey(key: string): number {
  const parts = key.split(".")
  return Number.parseInt(parts[1] ?? "", 10)
}

export const DETECTED_CODE_STATE_KEY_PREFIX = "session:jansu-detected-code" as const

export function getDetectedCodeStateKey(tabId: number): `session:jansu-detected-code.${number}` {
  return `${DETECTED_CODE_STATE_KEY_PREFIX}.${tabId}` as const
}

export const SELECTION_TOOLBAR_HIDDEN_KEY_PREFIX =
  "session:jansu-selection-toolbar-hidden-until-reload" as const

export function getSelectionToolbarHiddenKey(
  tabId: number,
): `session:jansu-selection-toolbar-hidden-until-reload.${number}` {
  return `${SELECTION_TOOLBAR_HIDDEN_KEY_PREFIX}.${tabId}` as const
}
