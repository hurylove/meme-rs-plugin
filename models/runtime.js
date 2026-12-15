import { MemeClient } from './client.js'
import { getConfig, reloadConfig } from './config.js'
import { MemeRegistry } from './registry.js'

const cfg = getConfig()
export const client = new MemeClient(cfg.server)
export const registry = new MemeRegistry(client)

const refreshListeners = new Set()

export function onRegistryRefresh (fn) {
  refreshListeners.add(fn)
  return () => refreshListeners.delete(fn)
}

function notifyListeners () {
  for (const fn of refreshListeners) {
    try {
      fn(registry, getConfig())
    } catch (err) {
      globalThis.logger?.warn?.(`[meme-rs-plugin] refresh listener error: ${err.message}`)
    }
  }
}

export async function refreshRegistry ({ reloadCfg = false } = {}) {
  if (reloadCfg) {
    const nextCfg = reloadConfig()
    client.updateOptions(nextCfg.server)
  }
  const count = await registry.refresh()
  notifyListeners()
  return count
}

let retryTimer = null

export async function initRuntime () {
  try {
    const count = await refreshRegistry({ reloadCfg: false })
    globalThis.logger?.info?.(`[meme-rs-plugin] 已连接 meme-generator-rs (${registry.version || 'unknown'})，加载 ${count} 个表情`)
    return count
  } catch (err) {
    globalThis.logger?.warn?.(`[meme-rs-plugin] 初始化连接 meme-generator-rs 失败，将于 5 秒后重试: ${err.message}`)
    if (!retryTimer) {
      retryTimer = setInterval(async () => {
        try {
          const count = await refreshRegistry({ reloadCfg: false })
          clearInterval(retryTimer)
          retryTimer = null
          globalThis.logger?.info?.(`[meme-rs-plugin] 重连成功 (${registry.version || 'unknown'})，加载 ${count} 个表情`)
        } catch {}
      }, 5000)
      retryTimer.unref?.()
    }
    return 0
  }
}
