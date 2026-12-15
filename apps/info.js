import { getConfig } from '../models/config.js'
import { checkUserAccess } from '../models/generator.js'
import { client, registry } from '../models/runtime.js'

function formatOptionLine (opt) {
  const parts = [`${opt.name} (${opt.type})`]
  if (opt.default !== null && opt.default !== undefined) parts.push(`默认=${opt.default}`)
  if (Array.isArray(opt.choices) && opt.choices.length > 0) parts.push(`可选=[${opt.choices.join('/')}]`)
  if (opt.minimum !== null && opt.minimum !== undefined) parts.push(`最小=${opt.minimum}`)
  if (opt.maximum !== null && opt.maximum !== undefined) parts.push(`最大=${opt.maximum}`)
  if (opt.description) parts.push(opt.description)
  return `  - ${parts.join(' | ')}`
}

export class MemeInfo extends plugin {
  constructor () {
    super({
      name: 'meme-rs:表情详情',
      dsc: '查看指定表情包参数与预览',
      event: 'message',
      priority: -1000,
      rule: [
        {
          reg: /^#?(?:表情|meme)\s*详情\s*(.+)$/i,
          fnc: 'info'
        }
      ]
    })
  }

  async info (e) {
    const cfg = getConfig()
    if (!cfg.meme?.enable) return false
    if (!checkUserAccess(e.user_id, cfg.access)) return false

    const m = (e.msg || '').trim().match(this.rule[0].reg)
    const query = m?.[1]?.trim()
    if (!query) {
      await e.reply('请指定要查询的表情名称或 key，例如：#表情详情 摸头', true)
      return true
    }

    const info = registry.resolve(query)
    if (!info) {
      await e.reply(`未找到表情 "${query}"，可尝试 #表情搜索 ${query}`, true)
      return true
    }

    const p = info.params || {}
    const lines = [
      `标识: ${info.key}`,
      `关键词: ${(info.keywords || []).map((k) => `[${k}]`).join(' ') || '[无]'}`,
      `图片数量: ${p.min_images ?? 0} ~ ${p.max_images ?? 0}`,
      `文字数量: ${p.min_texts ?? 0} ~ ${p.max_texts ?? 0}`,
      `默认文字: ${(p.default_texts || []).length ? p.default_texts.map((t) => `[${t}]`).join(' ') : '[无]'}`,
      `标签: ${(info.tags || []).length ? info.tags.map((t) => `[${t}]`).join(' ') : '[无]'}`
    ]

    if (Array.isArray(p.options) && p.options.length > 0) {
      lines.push('可选参数 (支持 #参数名 值 或 --参数名 值):')
      for (const opt of p.options) {
        lines.push(formatOptionLine(opt))
      }
    }

    if (Array.isArray(info.shortcuts) && info.shortcuts.length > 0) {
      const scList = info.shortcuts.map((s) => s.humanized || s.pattern).filter(Boolean)
      if (scList.length > 0) {
        lines.push(`快捷触发: ${scList.join(' / ')}`)
      }
    }

    const replyMsg = [lines.join('\n')]
    try {
      const { buffer } = await client.generatePreview(info.key)
      replyMsg.push('\n', globalThis.segment.image(buffer))
    } catch {}

    await e.reply(replyMsg, true)
    return true
  }
}
