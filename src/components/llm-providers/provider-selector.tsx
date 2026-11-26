import type { ComponentProps } from "react"
import type { Theme } from "@/types/config/theme"
import type { ProviderSelectorOption } from "@/utils/providers/provider-display"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/base-ui/select"
import { isLLMProviderConfig, isPureTranslateProviderConfig } from "@/types/config/provider"
import { i18n } from "@/utils/i18n"
import { useTheme } from "../providers/theme-provider"
import { ProviderOptionIcon } from "./model-icon"

type ProviderSelectorLabelKey = "translateService.llmModels" | "translateService.normalTranslator"
type ProviderSelectorTriggerSize = ComponentProps<typeof SelectTrigger>["size"]

export interface ProviderSelectorGroup {
  labelKey: ProviderSelectorLabelKey
  providers: ProviderSelectorOption[]
}

interface ProviderSelectorProps {
  providers: ProviderSelectorOption[]
  value: string
  onChange: (id: string) => void
  placeholder?: string
  className?: string
  /** Applied to the selected provider's name in the trigger, not to the list items. */
  triggerNameClassName?: string
  triggerSize?: ProviderSelectorTriggerSize
  selectContentProps?: Pick<
    ComponentProps<typeof SelectContent>,
    "container" | "positionerClassName" | "align"
  >
}

export function getProviderSelectorGroups(
  providers: ProviderSelectorOption[],
): ProviderSelectorGroup[] {
  const pureTranslateProviders = providers.filter(isPureTranslateProviderConfig)
  const llmProviders = providers.filter(isLLMProviderConfig)

  const groups: ProviderSelectorGroup[] = [
    { labelKey: "translateService.normalTranslator", providers: pureTranslateProviders },
    { labelKey: "translateService.llmModels", providers: llmProviders },
  ]

  return groups.filter((group) => group.providers.length > 0)
}

/** One option's row in a provider menu: its icon and name. */
export function ProviderOptionContent({
  provider,
  theme,
}: {
  provider: ProviderSelectorOption
  providers?: readonly ProviderSelectorOption[]
  theme: Theme
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
      <ProviderOptionIcon provider={provider} theme={theme} />
    </div>
  )
}

function ProviderSelectValue({
  placeholder,
  theme,
  triggerNameClassName,
}: {
  providers: readonly ProviderSelectorOption[]
  placeholder?: string
  theme: Theme
  triggerNameClassName?: string
}) {
  return (
    <SelectValue placeholder={placeholder} className="min-w-0 overflow-visible!">
      {(provider: ProviderSelectorOption | null) => {
        if (!provider) {
          return placeholder
        }
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <ProviderOptionIcon
              provider={provider}
              theme={theme}
              textClassName={triggerNameClassName}
            />
          </span>
        )
      }}
    </SelectValue>
  )
}

export default function ProviderSelector({
  providers,
  value,
  onChange,
  placeholder,
  className,
  triggerNameClassName,
  triggerSize = "default",
  selectContentProps,
}: ProviderSelectorProps) {
  const { theme } = useTheme()
  const currentProvider = providers.find((p) => p.id === value)
  const providerGroups = getProviderSelectorGroups(providers)

  if (providerGroups.length > 1) {
    return (
      <GroupedSelect
        providers={providers}
        providerGroups={providerGroups}
        currentProvider={currentProvider}
        onChange={onChange}
        placeholder={placeholder}
        className={className}
        triggerNameClassName={triggerNameClassName}
        triggerSize={triggerSize}
        selectContentProps={selectContentProps}
        theme={theme}
      />
    )
  }

  return (
    <UngroupedSelect
      providers={providers}
      currentProvider={currentProvider}
      onChange={onChange}
      placeholder={placeholder}
      className={className}
      triggerNameClassName={triggerNameClassName}
      triggerSize={triggerSize}
      selectContentProps={selectContentProps}
      theme={theme}
    />
  )
}

function GroupedSelect({
  providers,
  providerGroups,
  currentProvider,
  onChange,
  placeholder,
  className,
  triggerNameClassName,
  triggerSize,
  theme,
  selectContentProps,
}: {
  providers: ProviderSelectorOption[]
  providerGroups: ProviderSelectorGroup[]
  currentProvider: ProviderSelectorOption | undefined
  onChange: (id: string) => void
  placeholder?: string
  className?: string
  triggerNameClassName?: string
  triggerSize: ProviderSelectorTriggerSize
  selectContentProps?: Pick<
    ComponentProps<typeof SelectContent>,
    "container" | "positionerClassName" | "align"
  >
  theme: Theme
}) {
  return (
    <Select<ProviderSelectorOption>
      value={currentProvider}
      onValueChange={(provider) => {
        if (!provider) return
        onChange(provider.id)
      }}
      itemToStringValue={(p) => p.id}
    >
      <SelectTrigger className={className} size={triggerSize}>
        <ProviderSelectValue
          providers={providers}
          placeholder={placeholder}
          theme={theme}
          triggerNameClassName={triggerNameClassName}
        />
      </SelectTrigger>
      <SelectContent {...selectContentProps}>
        {providerGroups.map((group) => (
          <SelectGroup key={group.labelKey}>
            <SelectLabel>{i18n.t(group.labelKey)}</SelectLabel>
            {group.providers.map((provider) => (
              <SelectItem key={provider.id} value={provider}>
                <ProviderOptionContent provider={provider} providers={providers} theme={theme} />
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  )
}

function UngroupedSelect({
  providers,
  currentProvider,
  onChange,
  placeholder,
  className,
  triggerNameClassName,
  triggerSize,
  theme,
  selectContentProps,
}: {
  providers: ProviderSelectorOption[]
  currentProvider: ProviderSelectorOption | undefined
  onChange: (id: string) => void
  placeholder?: string
  className?: string
  triggerNameClassName?: string
  triggerSize: ProviderSelectorTriggerSize
  selectContentProps?: Pick<
    ComponentProps<typeof SelectContent>,
    "container" | "positionerClassName" | "align"
  >
  theme: Theme
}) {
  return (
    <Select<ProviderSelectorOption>
      value={currentProvider}
      onValueChange={(provider) => {
        if (!provider) return
        onChange(provider.id)
      }}
      itemToStringValue={(p) => p.id}
      disabled={providers.length === 0}
    >
      <SelectTrigger className={className} size={triggerSize}>
        <ProviderSelectValue
          providers={providers}
          placeholder={placeholder}
          theme={theme}
          triggerNameClassName={triggerNameClassName}
        />
      </SelectTrigger>
      <SelectContent {...selectContentProps}>
        <SelectGroup>
          {providers.map((provider) => (
            <SelectItem key={provider.id} value={provider}>
              <ProviderOptionContent provider={provider} providers={providers} theme={theme} />
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
