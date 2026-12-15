import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { initRuntime } from './models/runtime.js'

await initRuntime()

const appsDir = fileURLToPath(new URL('./apps/', import.meta.url))
export const apps = {}

for (const file of fs.readdirSync(appsDir).filter((f) => f.endsWith('.js')).sort()) {
  try {
    const mod = await import(pathToFileURL(path.join(appsDir, file)).href)
    for (const [key, klass] of Object.entries(mod)) {
      if (typeof klass === 'function') {
        apps[key] = klass
      }
    }
  } catch (err) {
    globalThis.logger?.error?.(`[meme-rs-plugin] 载入 ${file} 失败:`, err)
  }
}

globalThis.logger?.info?.(`[meme-rs-plugin] 已注册 ${Object.keys(apps).length} 个功能模块`)
