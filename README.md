# meme-rs-plugin

适配 [MemeCrafters/meme-generator-rs](https://github.com/MemeCrafters/meme-generator-rs)（`v0.2.x` HTTP API）的 TRSS-Yunzai V3 独立表情插件。

## 特性

- 完整适配 `meme-generator-rs` JSON API（`/meme/infos`、`/image/upload`、`/memes/{key}`、`/memes/{key}/preview`、`/image/{id}`）
- 支持 `MemeInfo` 关键词最长优先匹配与 Rust `MemeShortcut`（`(?P<...>)`）快捷触发
- 同时兼容 `#参数 值`、`--参数 值`、`--参数=值`、`-短参数` 选项语法，并按 `MemeOption` 类型与范围校验
- 支持 `@` 头像、消息内图片、引用消息图片/发送者头像、`/` 多段文字拆分、默认文本补全与表情保护
- 内置 Puppeteer `#表情列表` / `#表情帮助` 渲染（含文本回退）与轻量 JSON 调用统计

## 安装与使用

1. 确保已部署并运行 `meme-generator-rs` 服务端（默认监听 `http://127.0.0.1:2233`）。
2. 将本仓库放入 Yunzai 的 `plugins/meme-rs-plugin` 目录：
   ```bash
   git clone git@github.com:hurylove/meme-rs-plugin.git plugins/meme-rs-plugin
   pnpm install
   ```
3. 首次启动会自动从 `config/default_config.yaml` 生成 `config/config.yaml`（已被 `.gitignore` 忽略），可按需修改服务地址或 `forceSharp`。

## 常用指令

| 指令 | 说明 |
|---|---|
| `#关键词 [@某人] [图片] [文字1/文字2] [#参数 值 / --参数 值]` | 触发表情生成（将 `meme.forceSharp` 设为 `false` 时可省略 `#`） |
| `#表情列表` / `#meme列表` | 渲染全部可用表情列表图片 |
| `#表情详情 关键词` | 查看参数说明、别名与实时预览图 |
| `#表情查找 关键词` / `#表情搜索 关键词` / `#找表情 关键词` | 按名称、别名、key 或标签检索表情（支持空格多关键词） |
| `#随机表情` | 随机选择一个可用表情生成 |
| `#表情统计` / `#表情版本` | 查看调用排行与后端版本信息 |
| `#表情帮助` | 查看使用指南 |
| `#表情更新` | 主人命令：重载配置并刷新后端表情库 |

## 测试

```bash
npm test
```
