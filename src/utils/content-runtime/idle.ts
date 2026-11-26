/**
 * Run a content-UI mount once the browser is idle, so a page's own startup
 * (fonts, hydration, first paint) is not competing with a React tree that may
 * not be needed yet. Falls back to a short timeout where `requestIdleCallback`
 * is unavailable.
 */
export function runWhenIdle(task: () => void, timeoutMs = 2_000): void {
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(() => task(), { timeout: timeoutMs })
    return
  }
  setTimeout(task, 200)
}
