import type { Config } from "@/types/config/config"
import { configSchema } from "@/types/config/config"
import { i18n } from "@/utils/i18n"
import { CONFIG_SCHEMA_VERSION } from "../constants/config"
import { ConfigVersionTooNewError } from "./errors"

export const LATEST_SCHEMA_VERSION = CONFIG_SCHEMA_VERSION

/**
 * Jansu Translate is a standalone fork and does not carry Read Frog's
 * historical migration chain. A config from this build's schema — a backup, a
 * manual import — is validated and used as-is; anything older is still tried
 * against the current schema, whose defaults fill missing sections. Only a
 * config from a newer build is refused, because this build cannot know what
 * its fields mean.
 */
export async function migrateConfig(
  originalConfig: unknown,
  originalConfigSchemaVersion: number,
): Promise<Config> {
  if (originalConfigSchemaVersion > CONFIG_SCHEMA_VERSION) {
    throw new ConfigVersionTooNewError(i18n.t("options.configMigration.versionTooNew"))
  }

  const parseResult = configSchema.safeParse(originalConfig)
  if (!parseResult.success) {
    throw new Error(
      `${i18n.t("options.configMigration.validationError")}: ${parseResult.error.message}`,
    )
  }

  return parseResult.data
}
