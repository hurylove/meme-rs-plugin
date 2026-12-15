import { getConfig } from '../models/config.js'
import { renderTemplate } from '../models/render.js'
import { registry } from '../models/runtime.js'

export class MemeHelp extends plugin {
  constructor () {
    super({
      name: 'meme-rs:表情帮助',
      dsc: '查看 meme-rs-plugin 使用说明与版本信息',
      event: 'message',
      priority: -1000,
      rule: [
        {
          reg: /^#?(?:表情|meme)(?:命令|帮助|菜单|help|说明|功能|指令|使用说明)$/i,
          fnc: 'help'
        },
        {
          reg: /^#?(?:表情|meme)(?:版本|版本信息|version)$/i,
          fnc: 'version'
        }
      ]
    })
  }

  async help (e) {
    const cfg = getConfig()
    const prefix = cfg.meme?.forceSharp ? '#' : ''
    const img = await renderTemplate('help', {
      version: registry.version || '0.2.3',
      total: registry.size,
      prefix,
      forceSharp: Boolean(cfg.meme?.forceSharp)
    })
    if (img) {
      await e.reply(img)
      return true
    }
    const lines = [
      `meme-rs-plugin (后端 v${registry.version || '?'} | 共 ${registry.size} 个表情)`,
      `1. 生成表情: ${prefix}关键词 [@某人] [图片] [文字1/文字2] [#参数 值 或 --参数 值]`,
      '2. 查看列表: #表情列表',
      '3. 搜索表情: #表情搜索 关键词',
      '4. 表情详情: #表情详情 关键词（含参数说明与预览图）',
      '5. 随机表情: #随机表情',
      '6. 调用统计: #表情统计',
      '7. 重载数据: #表情更新（主人可用）'
    ]
    await e.reply(lines.join('\n'), true)
    return true
  }

  async version (e) {
    await e.reply(`meme-rs-plugin v1.0.0\n后端 meme-generator-rs: v${registry.version || '未连接'}\n已加载表情数量: ${registry.size}`, true)
    return true
  }
}
