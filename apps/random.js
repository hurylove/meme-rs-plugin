import { getConfig } from '../models/config.js'
import { checkUserAccess, generateFromMatch } from '../models/generator.js'
import { registry } from '../models/runtime.js'

export class MemeRandom extends plugin {
  constructor () {
    super({
      name: 'meme-rs:随机表情',
      dsc: '随机生成一个表情包',
      event: 'message',
      priority: -1000,
      rule: [
        {
          reg: /^#?随机(?:表情|meme)(?:包)?$/i,
          fnc: 'random'
        }
      ]
    })
  }

  async random (e) {
    const cfg = getConfig()
    if (!cfg.meme?.enable) return false
    if (!checkUserAccess(e.user_id, cfg.access)) return false

    const candidates = registry.infos.filter((info) => {
      if (cfg.access?.blackListEnable && registry.isBlacklisted(info, cfg.access.blackList)) {
        return false
      }
      const p = info.params || {}
      const imgOk = (p.min_images || 0) <= 1 && (p.max_images || 0) >= (p.min_images || 0)
      const textOk = (p.min_texts || 0) === 0 || (Array.isArray(p.default_texts) && p.default_texts.length > 0)
      return imgOk && textOk
    })

    if (candidates.length === 0) {
      await e.reply('暂无可用的随机表情', true)
      return true
    }

    const shuffled = [...candidates]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }

    let lastErr = null
    for (const info of shuffled.slice(0, 8)) {
      try {
        const { buffer } = await generateFromMatch(e, {
          type: 'random',
          matchedKeyword: info.keywords?.[0] || info.key,
          info,
          userText: '',
          presetTexts: null,
          presetOptions: null
        })
        const kwText = (info.keywords || []).map((k) => `[${k}]`).join(' ') || info.key
        await e.reply([`随机表情: ${info.key}\n别名: ${kwText}\n`, globalThis.segment.image(buffer)])
        return true
      } catch (err) {
        lastErr = err
      }
    }

    if (cfg.meme.errorReply) {
      await e.reply(`随机表情生成失败: ${lastErr?.message || '未知错误'}`, true)
    }
    return true
  }
}
