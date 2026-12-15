import { checkUserAccess } from '../models/generator.js'
import { getConfig } from '../models/config.js'
import { renderTemplate } from '../models/render.js'
import { onRegistryRefresh, registry } from '../models/runtime.js'

const listCache = {
  signature: '',
  img: null,
  count: 0
}

onRegistryRefresh(() => {
  listCache.signature = ''
  listCache.img = null
})

export class MemeList extends plugin {
  constructor () {
    super({
      name: 'meme-rs:表情列表',
      dsc: '查看可用表情包列表',
      event: 'message',
      priority: -1000,
      rule: [
        {
          reg: /^#?(?:表情|meme)(?:列表|大全)$/i,
          fnc: 'list'
        }
      ]
    })
  }

  async list (e) {
    const cfg = getConfig()
    if (!cfg.meme?.enable) return false
    if (!checkUserAccess(e.user_id, cfg.access)) return false

    if (registry.size === 0) {
      await e.reply('表情列表尚未加载，请稍后或执行 #表情更新 重试', true)
      return true
    }

    const visibleInfos = registry.infos.filter((info) => {
      if (cfg.access?.blackListEnable && registry.isBlacklisted(info, cfg.access.blackList)) {
        return false
      }
      return Array.isArray(info.keywords) && info.keywords.length > 0
    })

    const signature = `${registry.version}:${visibleInfos.map((i) => i.key).join(',')}`
    if (listCache.signature === signature && listCache.img) {
      await e.reply(listCache.img)
      return true
    }

    const memeList = visibleInfos.map((info, idx) => {
      const p = info.params || {}
      const tags = []
      if ((p.min_images || 0) > 0) tags.push('图')
      if ((p.min_texts || 0) > 0) tags.push('文')
      if (Array.isArray(p.options) && p.options.length > 0) tags.push('参')
      return {
        index: idx + 1,
        key: info.key,
        name: info.keywords[0],
        hasImg: (p.min_images || 0) > 0,
        hasText: (p.min_texts || 0) > 0,
        hasOpt: Array.isArray(p.options) && p.options.length > 0,
        badgeText: tags.join('/')
      }
    })

    const img = await renderTemplate('list', {
      memeList,
      total: memeList.length,
      version: registry.version || '0.2.3',
      forceSharp: Boolean(cfg.meme?.forceSharp)
    })

    if (img) {
      listCache.signature = signature
      listCache.img = img
      listCache.count = memeList.length
      await e.reply(img)
      return true
    }

    const previewNames = memeList.slice(0, 60).map((m) => m.name).join('、')
    await e.reply(`当前共收录 ${memeList.length} 个表情 (v${registry.version || '?'}):\n${previewNames}${memeList.length > 60 ? '\n...(可使用 #表情搜索 关键词 查找)' : ''}`, true)
    return true
  }
}
