import { refreshRegistry, registry } from '../models/runtime.js'
import { Stats } from '../models/stats.js'

export class MemeAdmin extends plugin {
  constructor () {
    super({
      name: 'meme-rs:管理与统计',
      dsc: '重载表情列表与查看统计',
      event: 'message',
      priority: -1000,
      rule: [
        {
          reg: /^#?(?:表情|meme)(?:更新|重载|刷新)$/i,
          fnc: 'reload'
        },
        {
          reg: /^#?(?:表情|meme)统计$/i,
          fnc: 'stats'
        }
      ]
    })
  }

  async reload (e) {
    if (!e.isMaster) {
      await e.reply('仅主人可执行表情重载', true)
      return true
    }
    try {
      const count = await refreshRegistry({ reloadCfg: true })
      await e.reply(`表情库重载成功：meme-generator-rs v${registry.version || '?'}，共 ${count} 个表情`, true)
    } catch (err) {
      await e.reply(`表情库重载失败：${err.message}`, true)
    }
    return true
  }

  async stats (e) {
    const top = await Stats.getTop(15)
    if (top.length === 0) {
      await e.reply('暂无表情调用统计记录', true)
      return true
    }
    const lines = top.map((item, idx) => {
      const info = registry.getByKey(item.key)
      const label = info?.keywords?.[0] ? `${info.keywords[0]} (${item.key})` : item.key
      return `${idx + 1}. ${label} — ${item.count} 次`
    })
    await e.reply(`表情调用排行 Top ${top.length}:\n${lines.join('\n')}`, true)
    return true
  }
}
