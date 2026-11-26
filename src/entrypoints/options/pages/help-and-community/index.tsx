import { IconFileExport, IconInfoCircle } from "@tabler/icons-react"
import {
  FluidCard,
  FluidCardDescription,
  FluidCardGroup,
  FluidCardHeader,
  FluidCardMedia,
  FluidCardTitle,
} from "@/components/ui/base-ui/fluid-card"
import { useExportDiagnostics } from "@/hooks/use-export-diagnostics"
import { i18n } from "@/utils/i18n"
import { version } from "../../../../../package.json"
import { ConfigSection } from "../../components/config-section"
import { PageLayout } from "../../components/page-layout"

export function HelpAndCommunityPage() {
  const exportDiagnostics = useExportDiagnostics()

  return (
    <PageLayout
      title={i18n.t("options.helpAndCommunity.title")}
      description={i18n.t("options.helpAndCommunity.pageDescription")}
      innerClassName="flex flex-col gap-10"
    >
      <ConfigSection
        title={i18n.t("options.helpAndCommunity.troubleshooting.title")}
        titleClassName="border-b-0"
      >
        <FluidCardGroup columns={1}>
          <FluidCard
            onClick={() => exportDiagnostics.mutate()}
            disabled={exportDiagnostics.isPending}
            label={i18n.t("options.helpAndCommunity.diagnostics.title")}
          >
            <FluidCardHeader>
              <FluidCardMedia icon={IconFileExport} />
              <FluidCardTitle>
                {i18n.t("options.helpAndCommunity.diagnostics.title")}
              </FluidCardTitle>
              <FluidCardDescription>
                {i18n.t("options.helpAndCommunity.diagnostics.description")}
              </FluidCardDescription>
            </FluidCardHeader>
          </FluidCard>
        </FluidCardGroup>
      </ConfigSection>

      <ConfigSection
        title={i18n.t("options.helpAndCommunity.about.title")}
        titleClassName="border-b-0"
      >
        <FluidCardGroup columns={1}>
          <FluidCard label={i18n.t("options.helpAndCommunity.about.title")}>
            <FluidCardHeader>
              <FluidCardMedia icon={IconInfoCircle} />
              <FluidCardTitle>{i18n.t("options.helpAndCommunity.about.title")}</FluidCardTitle>
              <FluidCardDescription>
                {`${i18n.t("options.helpAndCommunity.about.version")}: ${version}`}
              </FluidCardDescription>
            </FluidCardHeader>
          </FluidCard>
        </FluidCardGroup>
      </ConfigSection>
    </PageLayout>
  )
}
