import { describe, expect, it } from "vitest"
import { CONFIG_SCHEMA_VERSION, DEFAULT_CONFIG } from "@/utils/constants/config"
import { ConfigVersionTooNewError } from "../errors"
import { migrateConfig } from "../migration"

describe("migrateConfig", () => {
  it("throws ConfigVersionTooNewError when the schema version is newer than this build", async () => {
    await expect(migrateConfig({}, CONFIG_SCHEMA_VERSION + 1)).rejects.toThrow(
      ConfigVersionTooNewError,
    )
  })

  it("uses an older config as-is when the current schema can parse it", async () => {
    const config = { ...DEFAULT_CONFIG, contextMenu: { ...DEFAULT_CONFIG.contextMenu } }

    await expect(migrateConfig(config, CONFIG_SCHEMA_VERSION - 1)).resolves.toEqual(
      expect.objectContaining({ contextMenu: config.contextMenu }),
    )
  })

  it("rejects a config the current schema cannot parse", async () => {
    await expect(migrateConfig({ language: "nonsense" }, 1)).rejects.toThrow(
      "options.configMigration.validationError",
    )
  })
})
