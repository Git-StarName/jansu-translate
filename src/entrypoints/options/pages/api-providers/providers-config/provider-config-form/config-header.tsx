import type { APIProviderTypes } from "@/types/config/provider"
import ProviderIcon from "@/components/provider-icon"
import { useTheme } from "@/components/providers/theme-provider"
import { PROVIDER_ITEMS, getProviderItemName } from "@/utils/constants/providers"

export function ConfigHeader({
  providerType,
}: {
  providerType: APIProviderTypes
  apiKey?: string
}) {
  const { theme } = useTheme()
  const providerItem = PROVIDER_ITEMS[providerType]
  const name = getProviderItemName(providerType)

  const content = (
    <ProviderIcon
      logo={providerItem.logo(theme)}
      name={name}
      size="base"
      className="group hover:cursor-pointer"
      textClassName="font-medium group-hover:text-link"
    />
  )

  return (
    <div className="flex items-start justify-between">
      {providerItem.website ? (
        <a
          href={providerItem.website}
          className="flex items-center gap-2"
          target="_blank"
          rel="noreferrer"
        >
          {content}
        </a>
      ) : (
        <div className="flex items-center gap-2">{content}</div>
      )}
    </div>
  )
}
