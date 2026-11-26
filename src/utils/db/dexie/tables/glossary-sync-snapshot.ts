import type { SyncedGlossary, SyncedTerm } from "@/utils/glossary/sync/document"
import { Entity } from "dexie"

/**
 * Legacy local snapshots kept for database schema compatibility. This build
 * does not sync glossaries to a cloud account; the table remains so existing
 * databases open without a destructive upgrade.
 */
export default class GlossarySyncSnapshot extends Entity {
  id!: string
  email!: string
  source?: "sync" | "import"
  fingerprintAfter?: string
  capturedAt!: Date
  glossaries!: SyncedGlossary[]
  terms!: SyncedTerm[]
}

export const GLOSSARY_SYNC_BASE_ID = "base"
export const GLOSSARY_SYNC_UNDO_ID = "undo"
