import type { ProxyResponse } from "@/types/proxy-fetch"
import { DEFAULT_PROXY_CACHE_TTL_MS } from "@/utils/constants/proxy-fetch"
import { createLogger } from "@/utils/logging/logger"
import { onMessage } from "@/utils/message"
import { SessionCacheGroupRegistry } from "../../utils/session-cache/session-cache-group-registry"

const log = createLogger("background/proxy-fetch")

function encodeArrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ""
  const chunkSize = 0x8000

  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize)
    binary += String.fromCharCode(...chunk)
  }

  return btoa(binary)
}

export function proxyFetch() {
  async function getSessionCache(groupKey: string) {
    return await SessionCacheGroupRegistry.getCacheGroup(groupKey)
  }

  // Proxy cross-origin fetches for content scripts and other contexts.
  onMessage("backgroundFetch", async (message): Promise<ProxyResponse> => {
    log.debug("Background fetch", { data: message.data })

    const {
      url,
      method,
      headers,
      body,
      credentials,
      redirect,
      cacheConfig,
      responseType = "text",
    } = message.data

    const {
      enabled: cacheEnabled = false,
      groupKey: cacheGroupKey = "default",
      ttl: cacheTtl = DEFAULT_PROXY_CACHE_TTL_MS,
    } = cacheConfig ?? {}

    const sessionCache = await getSessionCache(cacheGroupKey)

    async function getCached(reqMethod: string, targetUrl: string) {
      if (!cacheEnabled) return undefined
      return await sessionCache.get(reqMethod, targetUrl, cacheTtl)
    }

    async function setCached(reqMethod: string, targetUrl: string, resp: ProxyResponse) {
      if (!cacheEnabled) return
      await sessionCache.set(reqMethod, targetUrl, resp)
    }

    async function invalidateCache() {
      if (!cacheEnabled) return
      await sessionCache.clear()
    }

    const finalMethod = (method ?? "GET").toUpperCase()

    if (finalMethod === "GET" && cacheEnabled) {
      const cached = await getCached(finalMethod, url)
      if (cached) return cached
    }

    // Pre-clear before mutations to avoid a race with subsequent GETs.
    if (finalMethod !== "GET") {
      await invalidateCache()
    }

    const response = await fetch(url, {
      method: finalMethod,
      headers: headers ? new Headers(headers) : undefined,
      body,
      credentials: credentials ?? "include",
      redirect,
    })

    const responseHeaders: [string, string][] = [...response.headers.entries()]
    const responseBody =
      responseType === "base64"
        ? encodeArrayBufferToBase64(await response.arrayBuffer())
        : await response.text()

    const result = {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
      body: responseBody,
      bodyEncoding: responseType,
    }

    log.debug("Response without cache", { result })

    if (cacheEnabled) {
      if (finalMethod === "GET") {
        if (result.status >= 200 && result.status < 300) {
          await setCached(finalMethod, url, result)
        }
      } else if (result.status >= 200 && result.status < 300) {
        await invalidateCache()
      }
    }

    return result
  })
}
