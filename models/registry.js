function escapeRegExp (str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function convertPythonRegexToJs (pattern) {
  if (!pattern) return null
  try {
    const jsPattern = pattern.replace(/\(\?P<([a-zA-Z0-9_]+)>/g, '(?<$1>')
    return new RegExp(jsPattern, 'i')
  } catch {
    return null
  }
}

export class MemeRegistry {
  constructor (client) {
    this.client = client
    this.infos = []
    this.byKey = new Map()
    this.keywordMap = new Map()
    this.sortedKeywords = []
    this.shortcuts = []
    this.version = ''
    this.lastLoadedAt = 0
  }

  loadFromInfos (infos = [], version = '') {
    this.infos = Array.isArray(infos) ? infos : []
    this.byKey.clear()
    this.keywordMap.clear()
    this.shortcuts = []
    if (version) this.version = version

    const keywordSet = new Map()
    for (const info of this.infos) {
      if (!info || !info.key) continue
      this.byKey.set(info.key, info)
      const keywords = Array.isArray(info.keywords) ? info.keywords : []
      for (const kw of keywords) {
        const trimmed = String(kw || '').trim()
        if (!trimmed) continue
        const lower = trimmed.toLowerCase()
        if (!this.keywordMap.has(lower)) {
          this.keywordMap.set(lower, [])
          keywordSet.set(lower, trimmed)
        }
        this.keywordMap.get(lower).push(info.key)
      }
      if (Array.isArray(info.shortcuts)) {
        for (const sc of info.shortcuts) {
          const regex = convertPythonRegexToJs(sc?.pattern)
          if (regex) {
            this.shortcuts.push({ info, shortcut: sc, regex })
          }
        }
      }
    }

    this.sortedKeywords = Array.from(keywordSet.values()).sort((a, b) => {
      if (b.length !== a.length) return b.length - a.length
      return a.localeCompare(b)
    })
    this.lastLoadedAt = Date.now()
    return this.infos.length
  }

  async refresh () {
    const [infos, version] = await Promise.all([
      this.client.getInfos('key', false),
      this.client.getVersion().catch(() => this.version || '')
    ])
    return this.loadFromInfos(infos, version)
  }

  get size () {
    return this.infos.length
  }

  getAllKeys () {
    return Array.from(this.byKey.keys())
  }

  getAllKeywords () {
    return this.sortedKeywords
  }

  getByKey (key) {
    return this.byKey.get(key) || null
  }

  resolve (keyOrKeyword) {
    const query = String(keyOrKeyword || '').trim()
    if (!query) return null
    if (this.byKey.has(query)) return this.byKey.get(query)
    const keys = this.keywordMap.get(query.toLowerCase())
    if (keys && keys.length > 0) return this.byKey.get(keys[0]) || null
    return null
  }

  isBlacklisted (info, blackList = []) {
    if (!info || !Array.isArray(blackList) || blackList.length === 0) return false
    const lowerSet = new Set(blackList.map((x) => String(x).trim().toLowerCase()).filter(Boolean))
    if (lowerSet.has(info.key.toLowerCase())) return true
    return (info.keywords || []).some((kw) => lowerSet.has(String(kw).toLowerCase()))
  }

  buildKeywordRegex (forceSharp = true) {
    if (this.sortedKeywords.length === 0) return null
    const prefix = forceSharp ? '^#' : '^#?'
    const body = this.sortedKeywords.map(escapeRegExp).join('|')
    return new RegExp(`${prefix}(${body})(.*)$`, 'is')
  }

  matchMessage (rawMsg, { forceSharp = true } = {}) {
    const msg = String(rawMsg || '').trim()
    if (!msg) return null
    if (forceSharp && !msg.startsWith('#')) return null

    const stripped = msg.startsWith('#') ? msg.slice(1).trimStart() : msg
    if (!stripped) return null
    const lowerStripped = stripped.toLowerCase()

    for (const kw of this.sortedKeywords) {
      const lowerKw = kw.toLowerCase()
      if (!lowerStripped.startsWith(lowerKw)) continue
      const rest = stripped.slice(kw.length)
      if (/^[a-z0-9_-]+$/i.test(kw) && rest.length > 0 && !/^[\s/@#-]/u.test(rest)) {
        continue
      }
      const info = this.resolve(kw)
      if (info) {
        return {
          type: 'keyword',
          matchedKeyword: kw,
          info,
          userText: rest.trim(),
          presetTexts: null,
          presetOptions: null
        }
      }
    }

    for (const entry of this.shortcuts) {
      const m = stripped.match(entry.regex)
      if (!m || m.index !== 0) continue
      const groups = m.groups || {}
      const substitute = (tpl) =>
        String(tpl).replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => groups[k] ?? '')
      const presetTexts = (entry.shortcut.texts || []).map(substitute)
      const presetNames = (entry.shortcut.names || []).map(substitute)
      const rest = stripped.slice(m[0].length).trim()
      return {
        type: 'shortcut',
        matchedKeyword: entry.shortcut.humanized || entry.info.keywords?.[0] || entry.info.key,
        info: entry.info,
        userText: rest,
        presetTexts,
        presetNames,
        presetOptions: entry.shortcut.options ? { ...entry.shortcut.options } : {}
      }
    }

    return null
  }

  search (query, { includeTags = true } = {}) {
    const q = String(query || '').trim().toLowerCase()
    if (!q) return []
    const results = []
    for (const info of this.infos) {
      const inKey = info.key.toLowerCase().includes(q)
      const inKw = (info.keywords || []).some((kw) => String(kw).toLowerCase().includes(q))
      const inTag = includeTags && (info.tags || []).some((t) => String(t).toLowerCase().includes(q))
      if (inKey || inKw || inTag) {
        results.push(info)
      }
    }
    return results
  }
}
