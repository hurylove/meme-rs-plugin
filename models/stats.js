import fs from 'node:fs/promises'
import path from 'node:path'
import { DATA_DIR } from './config.js'

const STATS_FILE = path.join(DATA_DIR, 'stats.json')

let cache = null
let writeTimer = null

async function load () {
  if (cache) return cache
  try {
    const raw = await fs.readFile(STATS_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    cache = parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    cache = {}
  }
  return cache
}

function scheduleFlush () {
  if (writeTimer) return
  writeTimer = setTimeout(async () => {
    writeTimer = null
    try {
      await fs.mkdir(DATA_DIR, { recursive: true })
      await fs.writeFile(STATS_FILE, JSON.stringify(cache || {}, null, 2), 'utf8')
    } catch (err) {
      globalThis.logger?.warn?.(`[meme-rs-plugin] 写入统计失败: ${err.message}`)
    }
  }, 1000)
}

export const Stats = {
  async record (key) {
    if (!key) return
    const data = await load()
    data[key] = (Number(data[key]) || 0) + 1
    scheduleFlush()
  },

  async getAll () {
    const data = await load()
    return { ...data }
  },

  async getTop (limit = 15) {
    const data = await load()
    return Object.entries(data)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key, count]) => ({ key, count }))
  }
}
