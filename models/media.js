import fs from 'node:fs/promises'
import path from 'node:path'
import { DATA_DIR } from './config.js'

const AVATAR_CACHE_DIR = path.join(DATA_DIR, 'avatar')

async function fetchBuffer (url, timeoutMs = 10000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`)
  return Buffer.from(await res.arrayBuffer())
}

export async function getNickname (e, qq) {
  if (!e || !qq) return '未知'
  try {
    const bot = globalThis.Bot?.[e.self_id] || globalThis.Bot
    if (e.isGroup && bot?.pickMember) {
      const info = await bot.pickMember(e.group_id, qq)?.getInfo?.()
      return info?.card || info?.nickname || String(qq)
    }
    if (bot?.pickFriend) {
      const info = await bot.pickFriend(qq)?.getInfo?.()
      return info?.nickname || String(qq)
    }
  } catch {}
  return String(qq)
}

export async function getAvatarUrl (e, qq) {
  try {
    const bot = globalThis.Bot?.[e.self_id] || globalThis.Bot
    if (e.isGroup && bot?.pickMember) {
      const url = await bot.pickMember(e.group_id, qq)?.getAvatarUrl?.()
      if (url) return url
    }
    if (bot?.pickFriend) {
      const url = await bot.pickFriend(qq)?.getAvatarUrl?.()
      if (url) return url
    }
  } catch {}
  return `https://q1.qlogo.cn/g?b=qq&nk=${encodeURIComponent(qq)}&s=640`
}

export async function getAvatarBuffer (e, qq, { cacheAvatar = true, cacheTtlSeconds = 3600 } = {}) {
  const cachePath = path.join(AVATAR_CACHE_DIR, `avatar_${qq}.png`)
  if (cacheAvatar) {
    try {
      const st = await fs.stat(cachePath)
      if ((Date.now() - st.mtimeMs) / 1000 < cacheTtlSeconds) {
        return await fs.readFile(cachePath)
      }
    } catch {}
  }
  const url = await getAvatarUrl(e, qq)
  const buf = await fetchBuffer(url)
  if (cacheAvatar) {
    try {
      await fs.mkdir(AVATAR_CACHE_DIR, { recursive: true })
      await fs.writeFile(cachePath, buf)
    } catch {}
  }
  return buf
}

export async function getQuotedSource (e) {
  try {
    if (e.reply_id && typeof e.getReply === 'function') {
      return await e.getReply()
    }
    if (e.source) {
      const bot = globalThis.Bot?.[e.self_id] || globalThis.Bot
      if (e.isGroup && bot?.pickGroup) {
        return await bot.pickGroup(e.group_id)?.getChatHistory?.(e.source.seq || e.reply_id, 1)
      }
      if (e.isPrivate && bot?.pickFriend) {
        return await bot.pickFriend(e.user_id)?.getChatHistory?.(e.source.time || e.reply_id, 1)
      }
    }
  } catch {}
  return null
}

export async function collectMessageImages (e, source, memeCfg) {
  const tasks = []
  const msgUrls = memeCfg.imagesInMessage
    ? (e.message || []).filter((m) => m?.type === 'image' && m.url).map((m) => m.url)
    : []

  let quotedUrls = []
  let quotedUserId = ''
  if (memeCfg.quotedImages && source) {
    const list = Array.isArray(source) ? source : [source]
    quotedUrls = list
      .flatMap((item) => item?.message || [])
      .filter((m) => m?.type === 'image' && m.url)
      .map((m) => m.url)
    quotedUserId = String(list[0]?.sender?.user_id || '')
  }

  if (quotedUrls.length === 0 && msgUrls.length === 0 && quotedUserId) {
    tasks.push(
      getAvatarBuffer(e, quotedUserId, memeCfg)
        .then(async (buffer) => ({ buffer, name: await getNickname(e, quotedUserId) }))
    )
  } else {
    for (const url of quotedUrls) {
      tasks.push(fetchBuffer(url).then((buffer) => ({ buffer, name: '' })))
    }
    for (const url of msgUrls) {
      tasks.push(fetchBuffer(url).then((buffer) => ({ buffer, name: '' })))
    }
  }

  const settled = await Promise.allSettled(tasks)
  return settled.filter((r) => r.status === 'fulfilled' && r.value?.buffer).map((r) => r.value)
}
