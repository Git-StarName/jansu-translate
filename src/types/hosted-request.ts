import type { HostedAiTextStreamRoute } from "./background-stream"
import type { SerializableProviderRef } from "@/utils/providers/provider-ref"

/**
 * The provider plus an optional legacy route name. Local providers ignore the
 * route; it remains on the wire so older callers keep compiling.
 */
export type ProviderRequestRouting<Ref extends SerializableProviderRef = SerializableProviderRef> =
  {
    providerRef: Ref
    hostedFeature?: HostedAiTextStreamRoute
  }
