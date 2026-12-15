function tokenize (query) {
  return String(query || '').trim().split(/\s+/).filter(Boolean)
}

function scoreInfo (info, tokens, includeTags) {
  if (tokens.length === 0) return 0
  const key = String(info.key || '').toLowerCase()
  const keywords = (info.keywords || []).map((k) => String(k).toLowerCase())
  const tags = includeTags ? (info.tags || []).map((t) => String(t).toLowerCase()) : []
  const shortcuts = (info.shortcuts || []).flatMap((s) => [
    String(s.pattern || '').toLowerCase(),
    String(s.humanized || '').toLowerCase()
  ]).filter(Boolean)

  let total = 0
  for (const token of tokens) {
    let best = 0
    const matched = (text, weight) => {
      if (!text) return 0
      const idx = text.indexOf(token)
      if (idx === -1) return 0
      const exact = text === token
      const prefix = idx === 0
      return weight + (exact ? 100 : prefix ? 40 : 0) + Math.max(0, 20 - idx)
    }
    best = Math.max(best, matched(key, 30))
    for (const kw of keywords) {
      best = Math.max(best, matched(kw, 60))
    }
    for (const tag of tags) {
      best = Math.max(best, matched(tag, 25))
    }
    for (const sc of shortcuts) {
      best = Math.max(best, matched(sc, 35))
    }
    if (best === 0) return 0
    total += best
  }
  return total
}

export function searchInfos (infos, query, { includeTags = true, limit = 0, filterOut = null } = {}) {
  const tokens = tokenize(query).map((t) => t.toLowerCase())
  if (tokens.length === 0) return []
  const scored = []
  for (const info of infos || []) {
    if (filterOut && filterOut(info)) continue
    const score = scoreInfo(info, tokens, includeTags)
    if (score > 0) scored.push({ info, score })
  }
  scored.sort((a, b) => b.score - a.score || a.info.key.localeCompare(b.info.key))
  const list = scored.map((x) => x.info)
  return limit > 0 ? list.slice(0, limit) : list
}

export function formatSearchLine (info, index) {
  const main = info.keywords?.[0] || info.key
  const aliases = (info.keywords || []).slice(1, 4).join('/')
  const parts = [`${index}. ${main}`]
  if (aliases) parts.push(`别名: ${aliases}`)
  if (/^[a-zA-Z0-9_]+$/.test(info.key)) parts.push(`[${info.key}]`)
  return parts.join(' ')
}
