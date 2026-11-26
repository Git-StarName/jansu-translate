import type { APIProviderConfig } from "@/types/config/provider"
import { useSelector } from "@tanstack/react-store"
import { useEffect } from "react"
import {
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/base-ui/select"
import { isLLMProviderConfig, isTopLevelReasoningProviderConfig } from "@/types/config/provider"
import { i18n } from "@/utils/i18n"
import { getSupportedReasoningLevels } from "@/utils/providers/reasoning"
import { withForm } from "./form"

export const ReasoningField = withForm({
  ...{ defaultValues: {} as APIProviderConfig },
  render: function Render({ form }) {
    const providerConfig = useSelector(form.store, (state) => state.values)

    // The levels are derived from the selected provider and model, so a value
    // saved for a previous model can become unsupported. Reset it to
    // "provider-default" instead of silently sending an option the new model
    // rejects.
    const reasoningLevels = isLLMProviderConfig(providerConfig)
      ? getSupportedReasoningLevels(providerConfig)
      : []
    const selectedReasoning =
      isLLMProviderConfig(providerConfig) && isTopLevelReasoningProviderConfig(providerConfig)
        ? providerConfig.reasoning
        : undefined
    const hasUnsupportedReasoning =
      selectedReasoning !== undefined && !reasoningLevels.includes(selectedReasoning)

    useEffect(() => {
      if (!hasUnsupportedReasoning) return
      form.setFieldValue("reasoning", "provider-default")
    }, [hasUnsupportedReasoning, form])

    // No control for models that do not reason: a lone "provider-default"
    // choice would only add noise.
    if (reasoningLevels.length <= 1) {
      return null
    }

    return (
      <form.AppField name="reasoning">
        {(field) => (
          <field.SelectFieldAutoSave label={i18n.t("options.apiProviders.form.reasoning.title")}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="provider-default" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {reasoningLevels.map((reasoning) => (
                  <SelectItem key={reasoning} value={reasoning}>
                    {reasoning}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </field.SelectFieldAutoSave>
        )}
      </form.AppField>
    )
  },
})
