import type { Config } from "@/types/config/config"
import type { ConfigMeta, ConfigValueAndMeta } from "@/types/config/meta"
import { storage } from "#imports"
import { configSchema } from "@/types/config/config"
import { createLogger } from "@/utils/logging/logger"
import { CONFIG_SCHEMA_VERSION, CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "../constants/config"

const log = createLogger("config/storage")

/**
 * Parsed-config cache. The schema parse decodes a large, mostly-static tree
 * and every translation batch asks for it, so doing it once per document is
 * worth a tiny amount of state. Callers must treat the returned object as
 * immutable; config updates replace the cache rather than mutate it.
 *
 * A storage watcher drops the cache when another context (options page,
 * background, another tab) writes the config.
 */
let cachedConfig: { value: Config | null } | null = null
let pendingConfig: Promise<Config | null> | null = null
let cacheEnabled = true
let watchRegistered = false

function registerCacheInvalidation() {
  if (watchRegistered) return
  watchRegistered = true
  try {
    storage.watch<Config>(`local:${CONFIG_STORAGE_KEY}`, () => {
      cachedConfig = null
    })
  } catch {
    // A context that cannot watch must not serve stale config forever.
    cacheEnabled = false
  }
}

async function readLocalConfig(): Promise<Config | null> {
  const config = await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`)
  if (!config) {
    log.warn("No config found in storage")
    return null
  }
  const parsedConfig = configSchema.safeParse(config)
  if (!parsedConfig.success) {
    log.error("Config is invalid, using default config")
    return DEFAULT_CONFIG
  }
  return parsedConfig.data
}

export async function getLocalConfig(): Promise<Config | null> {
  if (cachedConfig) return cachedConfig.value
  if (pendingConfig) return pendingConfig

  registerCacheInvalidation()
  pendingConfig = readLocalConfig()
    .then((value) => {
      // A missing config is a real state (fresh install before the background
      // writes it), but caching it would pin every later reader to null until
      // a storage event arrives. Leave null uncached so the next call retries.
      if (cacheEnabled && value) cachedConfig = { value }
      return value
    })
    .finally(() => {
      pendingConfig = null
    })
  return pendingConfig
}

export async function setLocalConfig(config: Config) {
  const parsedConfig = configSchema.safeParse(config)
  if (!parsedConfig.success) {
    throw new Error("Config is invalid")
  }
  await storage.setItem<Config>(`local:${CONFIG_STORAGE_KEY}`, parsedConfig.data)
  if (cacheEnabled) cachedConfig = { value: parsedConfig.data }
  await storage.setMeta<Partial<ConfigMeta>>(`local:${CONFIG_STORAGE_KEY}`, {
    lastModifiedAt: Date.now(),
  })
}

export async function getLocalConfigAndMeta(): Promise<ConfigValueAndMeta> {
  try {
    const [config, meta] = await Promise.all([
      storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`),
      storage.getMeta<ConfigMeta>(`local:${CONFIG_STORAGE_KEY}`),
    ])

    if (!config) {
      throw new Error("Local config not found")
    }

    const parsedConfig = configSchema.safeParse(config)
    if (!parsedConfig.success) {
      throw new Error("Local config is invalid")
    }

    return {
      value: parsedConfig.data,
      meta: {
        schemaVersion: meta?.schemaVersion ?? CONFIG_SCHEMA_VERSION,
        lastModifiedAt: meta?.lastModifiedAt ?? Date.now(),
      },
    }
  } catch (error) {
    log.error("Failed to get local config", { error })
    throw error
  }
}

export async function setLocalConfigAndMeta(config: Config, meta: Partial<ConfigMeta>) {
  const lastModifiedAt = meta.lastModifiedAt ?? Date.now()
  const parsedConfig = configSchema.safeParse(config)
  if (!parsedConfig.success) {
    throw new Error("Config is invalid")
  }
  await storage.setItem<Config>(`local:${CONFIG_STORAGE_KEY}`, parsedConfig.data)
  if (cacheEnabled) cachedConfig = { value: parsedConfig.data }
  await storage.setMeta<Partial<ConfigMeta>>(`local:${CONFIG_STORAGE_KEY}`, {
    ...meta,
    lastModifiedAt,
  })
}
