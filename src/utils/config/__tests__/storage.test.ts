import { beforeEach, describe, expect, it, vi } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"

const storageMock = vi.hoisted(() => ({
  getItem: vi.fn<(...args: any[]) => any>(),
  setItem: vi.fn<(...args: any[]) => any>(),
  setMeta: vi.fn<(...args: any[]) => any>(),
  watch: vi.fn<(...args: any[]) => any>(),
}))

vi.mock("#imports", () => ({ storage: storageMock }))

vi.mock("wxt/utils/storage", () => ({ storage: storageMock }))

function configWithFloatingButton(enabled: boolean) {
  return {
    ...DEFAULT_CONFIG,
    floatingButton: { ...DEFAULT_CONFIG.floatingButton, enabled },
  }
}

describe("config storage cache", () => {
  beforeEach(() => {
    vi.resetModules()
    storageMock.getItem.mockReset().mockResolvedValue(DEFAULT_CONFIG)
    storageMock.setItem.mockReset().mockResolvedValue(undefined)
    storageMock.setMeta.mockReset().mockResolvedValue(undefined)
    storageMock.watch.mockReset().mockReturnValue(vi.fn())
  })

  it("parses once and serves the same object to later callers", async () => {
    const { getLocalConfig } = await import("../storage")

    const first = await getLocalConfig()
    const second = await getLocalConfig()

    expect(first).not.toBe(DEFAULT_CONFIG)
    expect(second).toBe(first)
    expect(storageMock.getItem).toHaveBeenCalledTimes(1)
  })

  it("collapses concurrent reads into one storage access", async () => {
    const { getLocalConfig } = await import("../storage")

    const [first, second] = await Promise.all([getLocalConfig(), getLocalConfig()])

    expect(second).toBe(first)
    expect(storageMock.getItem).toHaveBeenCalledTimes(1)
  })

  it("does not pin a config that was missing during startup", async () => {
    const { getLocalConfig } = await import("../storage")
    storageMock.getItem.mockResolvedValueOnce(null)

    await expect(getLocalConfig()).resolves.toBeNull()

    storageMock.getItem.mockResolvedValueOnce(DEFAULT_CONFIG)
    await expect(getLocalConfig()).resolves.not.toBeNull()
    expect(storageMock.getItem).toHaveBeenCalledTimes(2)
  })

  it("drops the cached value when another context writes the config", async () => {
    const { getLocalConfig } = await import("../storage")
    await getLocalConfig()

    const invalidate = storageMock.watch.mock.calls[0]![1] as () => void
    storageMock.getItem.mockResolvedValue(configWithFloatingButton(false))
    invalidate()

    const updated = await getLocalConfig()

    expect(updated?.floatingButton.enabled).toBe(false)
    expect(storageMock.getItem).toHaveBeenCalledTimes(2)
  })

  it("refreshes the cache from a write in this context", async () => {
    const { getLocalConfig, setLocalConfig } = await import("../storage")
    await getLocalConfig()

    await setLocalConfig(configWithFloatingButton(false))
    const updated = await getLocalConfig()

    expect(updated?.floatingButton.enabled).toBe(false)
    expect(storageMock.getItem).toHaveBeenCalledTimes(1)
  })

  it("stops caching when the context cannot watch storage", async () => {
    storageMock.watch.mockImplementation(() => {
      throw new Error("watch unsupported")
    })
    const { getLocalConfig } = await import("../storage")

    await getLocalConfig()
    await getLocalConfig()

    expect(storageMock.getItem).toHaveBeenCalledTimes(2)
  })
})
