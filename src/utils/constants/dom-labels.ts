export const CONTENT_WRAPPER_CLASS = "jansu-translated-content-wrapper"
export const INLINE_CONTENT_CLASS = "jansu-translated-inline-content"
export const BLOCK_CONTENT_CLASS = "jansu-translated-block-content"
export const FLOAT_WRAP_ATTRIBUTE = "data-jansu-float-wrap"

export const WALKED_ATTRIBUTE = "data-jansu-walked"
// paragraph means you need to trigger translation on this element (i.e. we have inline children in it)
export const PARAGRAPH_ATTRIBUTE = "data-jansu-paragraph"
export const BLOCK_ATTRIBUTE = "data-jansu-block-node"
export const INLINE_ATTRIBUTE = "data-jansu-inline-node"

export const TRANSLATION_MODE_ATTRIBUTE = "data-jansu-translation-mode"
export const VIRTUAL_PARAGRAPH_ATTRIBUTE = "data-jansu-virtual-paragraph"
// Marks an element whose own text nodes hold translated values (in-place swap,
// translationOnly mode) — the queryable handle for restore, since no wrapper
// remains in the DOM after a successful swap.
export const TRANSLATION_ONLY_ATTRIBUTE = "data-jansu-translation-only"

export const MARK_ATTRIBUTES = new Set([
  WALKED_ATTRIBUTE,
  PARAGRAPH_ATTRIBUTE,
  BLOCK_ATTRIBUTE,
  INLINE_ATTRIBUTE,
])

export const NOTRANSLATE_CLASS = "notranslate"

// Marks a formula element cloned into a bilingual translation (an "inline
// atom"). The preset stylesheet excludes these subtrees from its wrapper-wide
// typography rules so the page's own math CSS keeps rendering them.
export const INLINE_ATOM_CLASS = "jansu-inline-atom"

export const REACT_SHADOW_HOST_CLASS = "jansu-react-shadow-host"

export const SPINNER_CLASS = "jansu-spinner"

export const TRANSLATION_ERROR_CONTAINER_CLASS = "jansu-translation-error-container"
