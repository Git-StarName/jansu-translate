import type { Config } from "@/types/config/config"
import type { FeatureTag } from "@/utils/features"
import { getSelectionToolbarActions } from "@/utils/custom-actions"
import { isShown } from "@/utils/features"
import { i18n } from "@/utils/i18n"

export const MENU_ID_TRANSLATE = "jansu-translate"
export const MENU_ID_SELECTION_TRANSLATE = "jansu-selection-translate"
export const MENU_ID_SELECTION_READ_ALOUD = "jansu-selection-read-aloud"
export const MENU_ID_SELECTION_CUSTOM_ACTION_PREFIX = "jansu-selection-custom-action:"

/**
 * Chrome rejects a menu item whose title is empty. `i18n.t` returns "" when the
 * i18next instance has not initialized yet (or a locale is missing the key), so
 * every built-in menu title needs a literal fallback: a menu in English beats
 * no context menu at all.
 */
const MENU_TITLE_FALLBACKS = {
  translate: "Translate",
  showOriginal: "Show Original",
  translateSelection: 'Translate "%s"',
  readAloudSelection: 'Read aloud "%s"',
} as const

const MENU_TITLE_KEYS = {
  translate: "contextMenu.translate",
  showOriginal: "contextMenu.showOriginal",
  translateSelection: "contextMenu.translateSelection",
  readAloudSelection: "contextMenu.readAloudSelection",
} as const satisfies Record<keyof typeof MENU_TITLE_FALLBACKS, string>

export function getContextMenuItemTitle(key: keyof typeof MENU_TITLE_FALLBACKS): string {
  return i18n.t(MENU_TITLE_KEYS[key]) || MENU_TITLE_FALLBACKS[key]
}

export interface SelectionContextMenuItem {
  id: string
  /** `%s` stands for the selected text; the browser fills it in. */
  title: string
}

/**
 * What the page item, "Translate", needs on in simple mode: the context menu, and page
 * translation, which it toggles.
 */
export const PAGE_CONTEXT_MENU_ITEM_FEATURES = [
  "contextMenu",
  "pageTranslation",
] as const satisfies FeatureTag

/**
 * The items Jansu Translate adds to the right-click menu of a text selection, in
 * order: translate, read aloud, then every enabled action. The background
 * creates the menu from this list and the settings page previews it, so the
 * two can't drift apart. The actions go while simple mode has custom AI
 * actions off; translate and read aloud answer to the context menu's own
 * switch only, not to the toolbar buttons of the same name.
 */
export function getSelectionContextMenuItems(config: Config): SelectionContextMenuItem[] {
  const items: (SelectionContextMenuItem & { feature?: FeatureTag })[] = [
    { id: MENU_ID_SELECTION_TRANSLATE, title: getContextMenuItemTitle("translateSelection") },
    { id: MENU_ID_SELECTION_READ_ALOUD, title: getContextMenuItemTitle("readAloudSelection") },
    ...getSelectionToolbarActions(config.selectionToolbar)
      .filter((action) => action.enabled !== false)
      .map((action) => ({
        id: `${MENU_ID_SELECTION_CUSTOM_ACTION_PREFIX}${action.id}`,
        title: action.name || action.id,
        feature: "customActions" as const,
      })),
  ]
  return items
    .filter((item) => isShown(config, item.feature))
    .map(({ id, title }) => ({ id, title }))
}
