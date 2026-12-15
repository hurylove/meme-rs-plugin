import { getConfig } from './config.js'
import {
  collectMessageImages,
  getAvatarBuffer,
  getNickname,
  getQuotedSource
} from './media.js'
import {
  MemeInputError,
  applyProtectOrder,
  extractMentionIds,
  parseOptionsAndText,
  resolveTexts,
  stripAtDigits
} from './parser.js'
import { client } from './runtime.js'
import { Stats } from './stats.js'

let yunzaiCfgPromise = null
async function getMasterQQs () {
  if (!yunzaiCfgPromise) {
    yunzaiCfgPromise = import('../../../lib/config/config.js')
      .then((m) => m.default || m)
      .catch(() => null)
  }
  const yCfg = await yunzaiCfgPromise
  const raw = yCfg?.masterQQ ?? []
  return Array.isArray(raw) ? raw.map(String) : [String(raw)]
}

export function checkUserAccess (userId, accessCfg) {
  if (!accessCfg?.enable) return true
  const uid = String(userId || '')
  if (Number(accessCfg.mode) === 0) {
    return (accessCfg.userWhiteList || []).map(String).includes(uid)
  }
  return !(accessCfg.userBlackList || []).map(String).includes(uid)
}

export async function generateFromMatch (e, match) {
  const cfg = getConfig()
  const { info, userText: rawUserText, presetTexts, presetNames, presetOptions } = match
  const params = info.params || {}
  const minImages = Number(params.min_images || 0)
  const maxImages = Number(params.max_images || 0)

  const source = await getQuotedSource(e)
  const sourceList = source ? (Array.isArray(source) ? source : [source]) : []
  const quotedUserId = sourceList[0]?.sender?.user_id ? String(sourceList[0].sender.user_id) : ''

  const mentionedUsers = extractMentionIds(e.message, rawUserText, quotedUserId)
  const cleanTextWithoutAt = stripAtDigits(rawUserText)

  const { options, text: cleanText } = parseOptionsAndText(
    cleanTextWithoutAt,
    params.options || [],
    presetOptions
  )

  let finalImages = []
  const targetNames = []

  if (maxImages > 0 || cfg.meme.userName) {
    for (const qq of mentionedUsers) {
      targetNames.push(await getNickname(e, qq))
    }
  }

  if (maxImages > 0) {
    const msgImages = await collectMessageImages(e, source, cfg.meme)
    const avatarEntries = []
    for (let i = 0; i < mentionedUsers.length; i++) {
      const qq = mentionedUsers[i]
      try {
        const buf = await getAvatarBuffer(e, qq, cfg.meme)
        avatarEntries.push({ buffer: buf, name: targetNames[i] || qq })
      } catch {}
    }

    let senderAvatar = null
    const ensureSenderAvatar = async () => {
      if (senderAvatar) return senderAvatar
      try {
        const buf = await getAvatarBuffer(e, e.user_id, cfg.meme)
        const name = await getNickname(e, e.user_id)
        senderAvatar = { buffer: buf, name }
      } catch {}
      return senderAvatar
    }

    if (minImages === 1 && msgImages.length === 0 && avatarEntries.length === 0) {
      const sa = await ensureSenderAvatar()
      if (sa) avatarEntries.push(sa)
    } else if (msgImages.length + avatarEntries.length < minImages) {
      const sa = await ensureSenderAvatar()
      if (sa) avatarEntries.unshift(sa)
    }

    const masterQQs = await getMasterQQs()
    const saForProtect = cfg.protect?.enable ? await ensureSenderAvatar() : null
    const protectedAvatars = applyProtectOrder(avatarEntries, {
      protectConfig: cfg.protect,
      memeInfo: info,
      mentionedUsers,
      isMaster: Boolean(e.isMaster),
      masterQQs,
      senderAvatar: saForProtect
    })

    finalImages = [...protectedAvatars, ...msgImages].slice(0, maxImages)
    if (Array.isArray(presetNames) && presetNames.length > 0) {
      finalImages = finalImages.map((img, idx) => ({
        ...img,
        name: presetNames[idx] || img.name
      }))
    }
    if (finalImages.length < minImages) {
      throw new MemeInputError(`该表情需要 ${minImages} ~ ${maxImages} 张图片`)
    }
  }

  if (targetNames.length === 0 && cfg.meme.userName) {
    targetNames.push(await getNickname(e, e.user_id))
  }

  const texts = resolveTexts(cleanText, params, {
    useUserName: Boolean(cfg.meme.userName),
    fallbackNames: targetNames,
    presetTexts
  })

  const result = await client.generateMeme(info.key, {
    images: finalImages,
    texts,
    options
  })

  if (cfg.stat?.enable) {
    await Stats.record(info.key)
  }

  return result
}
