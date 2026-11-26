import type { ComponentProps } from "react"
import type { Theme } from "@/types/config/theme"
import type { ProviderSelectorOption } from "@/utils/providers/provider-display"
import ProviderIcon from "@/components/provider-icon"
import { getProviderLogo, getProviderName } from "@/utils/providers/provider-display"

type ModelIconSize = "sm" | "base"

/** A provider menu option's icon: the provider's own logo. */
export function ProviderOptionIcon({
  provider,
  theme,
  size = "sm",
  ...props
}: {
  provider: ProviderSelectorOption
  theme: Theme
  size?: ModelIconSize
} & Pick<ComponentProps<typeof ProviderIcon>, "className" | "textClassName">) {
  return (
    <ProviderIcon
      logo={getProviderLogo(provider, theme)}
      name={getProviderName(provider)}
      size={size}
      {...props}
    />
  )
}
