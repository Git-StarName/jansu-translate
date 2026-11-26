import type {
  AnalyticsFeature,
  FeatureUsageContext,
  SurfaceByFeature,
} from "@/types/analytics"

/**
 * Compatibility surface for callers that still build feature context.
 * This build does not send telemetry anywhere.
 */
export function createFeatureUsageContext<F extends AnalyticsFeature>(
  feature: F,
  surface: SurfaceByFeature[F],
  startedAt: number = Date.now(),
): FeatureUsageContext<F> {
  return { feature, surface, startedAt }
}

export async function trackFeatureUsed(..._args: unknown[]): Promise<void> {}

export async function trackFeatureAttempt(..._args: unknown[]): Promise<void> {}

export async function trackBuiltInAiPromptShown(..._args: unknown[]): Promise<void> {}

export async function trackBuiltInAiPromptAction(..._args: unknown[]): Promise<void> {}
