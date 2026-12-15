import { getConfig } from '../models/config.js'
import { MemeApiError } from '../models/client.js'
import { checkUserAccess, generateFromMatch } from '../models/generator.js'
import { MemeInputError } from '../models/parser.js'
import { onRegistryRefresh, registry } from '../models/runtime.js'

const ADMIN_OR_META_CMD = /^#?(?:表情|meme)(?:列表|详情|搜索|帮助|菜单|说明|功能|指令|版本|更新|重载|刷新|统计)|^#?随机(?:表情|meme)/i

export class MemeGenerate extends plugin {
  constructor () {
    super({
      name: 'meme-rs:表情生成',
      dsc: '基于 meme-generator-rs 的表情包生成',
      event: 'message',
      priority: -500,
      rule: []
    })
    this._syncRules()
    onRegistryRefresh(() => this._syncRules())
  }

  _syncRules () {
    const cfg = getConfig()
    const forceSharp = Boolean(cfg.meme?.forceSharp)
    const kwRegex = registry.buildKeywordRegex(forceSharp)
    const rules = []
    if (kwRegex) {
      rules.push({ reg: kwRegex, fnc: 'handleMeme' })
    }
    if (registry.shortcuts.length > 0) {
      rules.push({ reg: forceSharp ? /^#.+/s : /^.+/s, fnc: 'handleShortcut', log: false })
    }
    this.rule = rules
  }

  async handleMeme (e) {
    return await this._dispatch(e)
  }

  async handleShortcut (e) {
    return await this._dispatch(e, { shortcutOnly: true })
  }

  async _dispatch (e, { shortcutOnly = false } = {}) {
    const cfg = getConfig()
    if (!cfg.meme?.enable) return false
    const msg = (e.msg || '').trim()
    if (!msg || ADMIN_OR_META_CMD.test(msg)) return false

    const match = registry.matchMessage(msg, { forceSharp: Boolean(cfg.meme.forceSharp) })
    if (!match) return false
    if (shortcutOnly && match.type !== 'shortcut') return false

    if (!checkUserAccess(e.user_id, cfg.access)) return false
    if (cfg.access?.blackListEnable && registry.isBlacklisted(match.info, cfg.access.blackList)) {
      return false
    }

    try {
      const { buffer } = await generateFromMatch(e, match)
      await e.reply(globalThis.segment.image(buffer), Boolean(cfg.meme.reply))
      return true
    } catch (err) {
      if (err instanceof MemeInputError || err instanceof MemeApiError) {
        if (cfg.meme.errorReply) {
          await e.reply(err.message, true)
        }
        return true
      }
      globalThis.logger?.error?.(`[meme-rs-plugin] 生成表情 ${match.info.key} 失败:`, err)
      if (cfg.meme.errorReply) {
        await e.reply(`表情生成失败: ${err.message}`, true)
      }
      return true
    }
  }
}
