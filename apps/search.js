import { getConfig } from '../models/config.js'
import { checkUserAccess } from '../models/generator.js'
import { registry } from '../models/runtime.js'
import { searchInfos } from '../models/search.js'

export class MemeSearch extends plugin {
  constructor () {
    super({
      name: 'meme-rs:表情搜索',
      dsc: '按关键词或标签搜索表情包',
      event: 'message',
      priority: -1000,
      rule: [
        {
          reg: /^(?:#?(?:表情|meme)\s*(?:搜索|查找)|#?找表情)\s*(.*)$/i,
          fnc: 'search'
        }
      ]
    })
  }

  async search (e) {
    const cfg = getConfig()
    if (!cfg.meme?.enable) return false
    if (!checkUserAccess(e.user_id, cfg.access)) return false

    const m = (e.msg || '').trim().match(this.rule[0].reg)
    const query = m?.[1]?.trim()
    if (!query) {
      await e.reply('请提供搜索关键词，例如：#表情查找 猫、#表情搜索 doro 或 #找表情 搓', true)
      return true
    }

    const filterOut = (info) => Boolean(cfg.access?.blackListEnable && registry.isBlacklisted(info, cfg.access.blackList))
    const results = searchInfos(registry.infos, query, { includeTags: true, filterOut })

    if (results.length === 0) {
      await e.reply(`未找到与 "${query}" 相关的表情，可尝试 #表情列表 或 #表情搜索 关键词`, true)
      return true
    }

    const limit = 35
    const lines = results.slice(0, limit).map((info, idx) => {
      const main = info.keywords?.[0] || info.key
      const aliases = (info.keywords || []).slice(1, 4).join('/')
      const keyTag = /^[a-zA-Z0-9_]+$/.test(info.key) ? ` [${info.key}]` : ''
      return aliases ? `${idx + 1}. ${main}${keyTag} (${aliases})` : `${idx + 1}. ${main}${keyTag}`
    })
    if (results.length > limit) {
      lines.push(`...共匹配 ${results.length} 个结果，仅展示前 ${limit} 个；可输入更精确的关键词`)
    }
    lines.push('发 #表情详情 表情名 查看参数与预览图')
    await e.reply(lines.join('\n'), true)
    return true
  }
}
