import type { LanguageTag } from "@read-frog/definitions"
import type { FeatureUsageContext } from "@/types/analytics"
import type {
  BackgroundGenerateTextPayload,
  BackgroundGenerateTextResponse,
} from "@/types/background-generate-text"
import type { Config } from "@/types/config/config"
import type { TranslationTextFormat } from "@/types/config/translate"
import type {
  EdgeTTSHealthStatus,
  EdgeTTSSynthesizeRequest,
  EdgeTTSSynthesizeWireResponse,
} from "@/types/edge-tts"
import type { ProviderRequestRouting } from "@/types/hosted-request"
import type { ProxyRequest, ProxyResponse } from "@/types/proxy-fetch"
import type {
  TTSPlaybackStartRequest,
  TTSPlaybackStartResponse,
  TTSPlaybackStopRequest,
} from "@/types/tts-playback"
import type { FreeTranslateProviderId } from "@/utils/config/free-translate-provider"
import type { DiagnosticsReport } from "@/utils/diagnostics/report"
import type { GlossarySnapshot } from "@/utils/glossary/active-matcher"
import type { MatchedTerm } from "@/utils/glossary/types"
import type { LogRecord } from "@/utils/logging/logger"
import type { ForwardingLogContext } from "@/utils/logging/stored-record"
import type { PromptableProviderRef, SerializableProviderRef } from "@/utils/providers/provider-ref"
import type { EdgeTTSVoice } from "@/utils/server/edge-tts/types"
import { defineExtensionMessaging } from "@webext-core/messaging"

interface ProtocolMap {
  // navigation
  openPage: (data: { url: string; active?: boolean }) => void
  openOptionsPage: (data?: { route?: `/${string}` }) => void
  toggleSidePanel: (data?: { source?: "content-script" | "extension-user-action" }) => Promise<
    | { ok: true; action: "opened" | "closed" }
    | {
        ok: false
        reason:
          | "missing-window"
          | "unsupported"
          | "toggle-failed"
          | "requires-extension-user-action"
      }
  >
  // config
  getInitialConfig: () => Config | null
  // The machine translator a fresh install can use: Google where this network
  // reaches it, Microsoft otherwise. Probed in the background, once a session.
  getFreeTranslateProviderId: () => FreeTranslateProviderId
  // glossary — the terms live in IndexedDB, which a content script cannot open,
  // so it asks the background once per page and compiles a matcher locally.
  getGlossarySnapshot: (data: {
    url: string | undefined
    targetLang: LanguageTag
  }) => Promise<GlossarySnapshot>
  // translation state
  getEnablePageTranslationByTabId: (data: { tabId: number }) => boolean | undefined
  getEnablePageTranslationFromContentScript: () => Promise<boolean>
  tryToSetEnablePageTranslationByTabId: (data: {
    tabId: number
    enabled: boolean
    analyticsContext?: FeatureUsageContext<"page_translation">
  }) => void
  tryToSetEnablePageTranslationOnContentScript: (data: {
    enabled: boolean
    analyticsContext?: FeatureUsageContext<"page_translation">
  }) => void
  setAndNotifyPageTranslationStateChangedByManager: (data: {
    enabled: boolean
    url?: string
    userInitiated?: boolean
  }) => void
  notifyTranslationStateChanged: (data: { enabled: boolean }) => void
  ensureIframeHostContentInjected: (data: { tabId?: number }) => void
  injectCurrentIframesAfterTopFrameNodeTranslation: () => void
  activateSameOriginIframeSelectionRuntime: () => boolean
  getSenderTabUrl: () => string | null
  reportDetectedPageLanguage: (data: {
    detectedCodeOrUnd: LanguageTag | "und"
    url: string
  }) => void
  refreshDetectedPageLanguage: () => void
  getDetectedCode: () => LanguageTag
  detectedPageLanguageChanged: (data: { detectedCode: LanguageTag }) => void
  // ask host to start page translation
  askManagerToTogglePageTranslation: (data: {
    enabled: boolean
    analyticsContext?: FeatureUsageContext<"page_translation">
  }) => void
  openSelectionTranslationFromContextMenu: (data: {
    selectionText: string
    fromEbookSection?: boolean
  }) => void
  openSelectionCustomActionFromContextMenu: (data: {
    actionId: string
    selectionText: string
    fromEbookSection?: boolean
  }) => void
  readAloudSelectionFromContextMenu: (data: {
    selectionText: string
    fromEbookSection?: boolean
  }) => void
  // The selection toolbar's "Until I reload this page", kept for the whole tab
  hideSelectionToolbarUntilReload: () => void
  isSelectionToolbarHiddenUntilReload: () => boolean
  selectionToolbarHiddenUntilReload: () => void
  // popup → the tab's top frame: open or close the "Diagnose this page" panel
  togglePageTranslationDiagnostics: () => void
  // request
  enqueueTranslateRequest: (
    data: ProviderRequestRouting & {
      text: string
      langConfig: Config["language"]
      scheduleAt: number
      hash: string
      textFormat?: TranslationTextFormat
      preserveLineBreaks?: boolean
      webTitle?: string | null
      webDescription?: string | null
      webContent?: string | null
      webSummary?: string | null
      sessionId?: string
      forceRetranslation?: boolean
      glossaryTerms?: MatchedTerm[]
      glossaryRevision?: number
    },
  ) => Promise<string>
  cancelPageTranslationRequests: (data: { sessionId: string }) => void
  getOrGenerateWebPageSummary: (
    data: ProviderRequestRouting<PromptableProviderRef> & {
      webTitle: string
      webContent: string
    },
  ) => Promise<string | null>
  enqueueSubtitlesTranslateRequest: (data: {
    text: string
    langConfig: Config["language"]
    providerRef: SerializableProviderRef
    scheduleAt: number
    hash: string
    webTitle?: string | null
    webDescription?: string | null
    summary?: string | null
    glossaryTerms?: MatchedTerm[]
    glossaryRevision?: number
  }) => Promise<string>
  translateSubtitleWithMachine: (data: {
    text: string
    langConfig: Config["language"]
    hash: string
  }) => Promise<string>
  getSubtitlesSummary: (data: {
    videoTitle: string
    subtitlesContext: string
    providerRef: PromptableProviderRef
  }) => Promise<string | null>
  getCachedVideoSummary: (data: {
    transcript: string
    targetLanguage: string
    providerRef: PromptableProviderRef
  }) => Promise<string | null>
  saveVideoSummary: (data: {
    transcript: string
    targetLanguage: string
    providerRef: PromptableProviderRef
    summary: string
  }) => Promise<void>
  backgroundGenerateText: (
    data: BackgroundGenerateTextPayload,
  ) => Promise<BackgroundGenerateTextResponse>
  aiSegmentSubtitles: (data: {
    jsonContent: string
    providerRef: PromptableProviderRef
  }) => Promise<string>
  // network proxy
  backgroundFetch: (data: ProxyRequest) => Promise<ProxyResponse>
  // local log — the background owns it; every other context hands it its
  // records (utils/logging/sinks/forward.ts)
  storeLogRecords: (data: { context: ForwardingLogContext; records: LogRecord[] }) => void
  getDiagnosticsReport: () => Promise<DiagnosticsReport>
  // cache management
  clearAllTranslationRelatedCache: () => Promise<void>
  clearAiSegmentationCache: () => Promise<void>
  // edge tts
  edgeTtsSynthesize: (data: EdgeTTSSynthesizeRequest) => Promise<EdgeTTSSynthesizeWireResponse>
  edgeTtsListVoices: () => Promise<EdgeTTSVoice[]>
  edgeTtsHealthCheck: () => Promise<EdgeTTSHealthStatus>
  // tts playback
  ttsPlaybackPrepare: () => Promise<{ ok: true }>
  ttsPlaybackStart: (data: TTSPlaybackStartRequest) => Promise<TTSPlaybackStartResponse>
  ttsPlaybackStop: (data: TTSPlaybackStopRequest) => Promise<{ ok: true }>
  // offscreen internal
  ttsOffscreenPlay: (data: TTSPlaybackStartRequest) => Promise<TTSPlaybackStartResponse>
  ttsOffscreenStop: (data: TTSPlaybackStopRequest) => Promise<{ ok: true }>
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>()
