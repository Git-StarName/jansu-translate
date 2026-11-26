/**
 * A call to action carried alongside an error, described as data rather than a
 * callback so the layer that raises the error stays free of UI concerns.
 */
export interface ErrorAction {
  /** Already localized. */
  label: string
  /** Absolute URL, opened through the background worker on click. */
  url: string
}
