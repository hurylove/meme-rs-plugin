import { checkUserAccess } from '../models/generator.js'
import { getConfig } from '../models/config.js'
import { resolveListPage } from '../models/list-pager.js'
import { renderTemplate } from '../models/render.js'
import { onRegistryRefresh, registry } from '../models/runtime.js'

const listCache = new Map()
const MAX_CACHE_ENTRIES = 30

onRegistryRefresh(() => {
  listCache.clear()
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
          reg: /^#?(?:表情|meme)(?:列表|大全)(?:\s*(\d+))?$/i,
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

    const match = (e.msg || '').trim().match(this.rule[0].reg)
    const requestedPage = match?.[1]
    const pageSize = Number(cfg.render?.listPageSize) || 48
    const paging = resolveListPage(requestedPage, visibleInfos.length, pageSize)

    const pageInfos = visibleInfos.slice(paging.start, paging.end)
    const memeList = pageInfos.map((info, idx) => {
      const p = info.params || {}
      const tags = []
      if ((p.min_images || 0) > 0) tags.push('图')
      if ((p.min_texts || 0) > 0) tags.push('文')
      if (Array.isArray(p.options) && p.options.length > 0) tags.push('参')
      return {
        index: paging.start + idx + 1,
        key: info.key,
        name: info.keywords[0],
        aliases: (info.keywords || []).slice(1, 3).join(' / '),
        hasImg: (p.min_images || 0) > 0,
        hasText: (p.min_texts || 0) > 0,
        hasOpt: Array.isArray(p.options) && p.options.length > 0,
        badgeText: tags.join('/')
      }
    })

    const signature = `${registry.version}:${paging.page}:${pageSize}:${memeList.map((m) => m.key).join(',')}`
    const cached = listCache.get(signature)
    if (cached) {
      await e.reply(cached)
      return true
    }

    const img = await renderTemplate('list', {
      memeList,
      total: visibleInfos.length,
      page: paging.page,
      totalPages: paging.totalPages,
      pageSize: paging.pageSize,
      hasPrev: paging.hasPrev,
      hasNext: paging.hasNext,
      prevPage: paging.prevPage,
      nextPage: paging.nextPage,
      version: registry.version || '0.2.3',
      forceSharp: Boolean(cfg.meme?.forceSharp)
    })

    if (img) {
      if (listCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = listCache.keys().next().value
        listCache.delete(oldestKey)
      }
      listCache.set(signature, img)
      await e.reply(img)
      return true
    }

    const pageNames = memeList.map((m) => m.name).join('、')
    await e.reply(`表情列表 (第 ${paging.page}/${paging.totalPages} 页 · 共 ${visibleInfos.length} 个 · v${registry.version || '?'}):\n${pageNames}${paging.hasNext ? `\n...发送 #表情列表 ${paging.nextPage} 查看下一页` : ''}`, true)
    return true
  }
}
