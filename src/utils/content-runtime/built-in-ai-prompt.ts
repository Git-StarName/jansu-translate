/**
 * Hosted AI no longer exists in this build, so there is nothing to ask the
 * reader to log in or upgrade for. The function stays as a typed no-op for
 * callers that still report provider failures.
 */
export type BuiltInAiRefusalPromptOptions = Record<string, unknown>

export function closeBuiltInAiPrompt(): void {}

export function useBuiltInAiPrompt(): null {
  return null
}

export async function promptForBuiltInAiRefusal(
  _error: unknown,
  _options: BuiltInAiRefusalPromptOptions,
): Promise<boolean> {
  return false
}
