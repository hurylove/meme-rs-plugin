export class MemeInputError extends Error {
  constructor (message) {
    super(message)
    this.name = 'MemeInputError'
  }
}

function buildOptionLookup (memeOptions = []) {
  const map = new Map()
  for (const opt of memeOptions) {
    if (!opt || !opt.name) continue
    map.set(opt.name.toLowerCase(), opt)
    const flags = opt.parser_flags || {}
    if (flags.short && opt.name.length > 0) {
      map.set(opt.name[0].toLowerCase(), opt)
    }
    for (const a of flags.short_aliases || []) {
      map.set(String(a).toLowerCase(), opt)
    }
    for (const a of flags.long_aliases || []) {
      map.set(String(a).toLowerCase(), opt)
    }
  }
  return map
}

function parseBooleanValue (raw) {
  if (raw === undefined || raw === null || raw === '') return true
  const v = String(raw).trim().toLowerCase()
  if (['true', '1', 'yes', 'y', 'on', '真', '是', '开'].includes(v)) return true
  if (['false', '0', 'no', 'n', 'off', '假', '否', '关'].includes(v)) return false
  return null
}

function coerceOptionValue (opt, rawValue) {
  switch (opt.type) {
    case 'boolean': {
      const parsed = parseBooleanValue(rawValue)
      if (parsed === null) {
        throw new MemeInputError(`参数 ${opt.name} 需要布尔值 (true/false)，收到: ${rawValue}`)
      }
      return parsed
    }
    case 'integer': {
      if (rawValue === undefined || rawValue === '') {
        throw new MemeInputError(`参数 ${opt.name} 需要整数值`)
      }
      const num = Number(rawValue)
      if (!Number.isInteger(num)) {
        throw new MemeInputError(`参数 ${opt.name} 需要整数，收到: ${rawValue}`)
      }
      if (opt.minimum !== null && opt.minimum !== undefined && num < opt.minimum) {
        throw new MemeInputError(`参数 ${opt.name} 不能小于 ${opt.minimum}`)
      }
      if (opt.maximum !== null && opt.maximum !== undefined && num > opt.maximum) {
        throw new MemeInputError(`参数 ${opt.name} 不能大于 ${opt.maximum}`)
      }
      return num
    }
    case 'float': {
      if (rawValue === undefined || rawValue === '') {
        throw new MemeInputError(`参数 ${opt.name} 需要数值`)
      }
      const num = Number(rawValue)
      if (!Number.isFinite(num)) {
        throw new MemeInputError(`参数 ${opt.name} 需要浮点数，收到: ${rawValue}`)
      }
      if (opt.minimum !== null && opt.minimum !== undefined && num < opt.minimum) {
        throw new MemeInputError(`参数 ${opt.name} 不能小于 ${opt.minimum}`)
      }
      if (opt.maximum !== null && opt.maximum !== undefined && num > opt.maximum) {
        throw new MemeInputError(`参数 ${opt.name} 不能大于 ${opt.maximum}`)
      }
      return num
    }
    case 'string':
    default: {
      if (rawValue === undefined || rawValue === '') {
        throw new MemeInputError(`参数 ${opt.name} 需要文本值`)
      }
      const str = String(rawValue)
      if (Array.isArray(opt.choices) && opt.choices.length > 0 && !opt.choices.includes(str)) {
        throw new MemeInputError(`参数 ${opt.name} 可选值仅限: ${opt.choices.join(', ')}`)
      }
      return str
    }
  }
}

function tokenizeKeepingQuotes (input) {
  const tokens = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m
  while ((m = re.exec(input)) !== null) {
    tokens.push({
      raw: m[0],
      value: m[1] ?? m[2] ?? m[3],
      quoted: m[1] !== undefined || m[2] !== undefined
    })
  }
  return tokens
}

export function parseOptionsAndText (rawText, memeOptions = [], presetOptions = null) {
  const options = presetOptions ? { ...presetOptions } : {}
  const textInput = String(rawText || '').trim()
  if (!textInput || !Array.isArray(memeOptions) || memeOptions.length === 0) {
    return { options, text: textInput }
  }

  const lookup = buildOptionLookup(memeOptions)
  const tokens = tokenizeKeepingQuotes(textInput)
  const remaining = []

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    if (tok.quoted) {
      remaining.push(tok.raw)
      continue
    }

    let flagName = null
    let inlineValue = undefined
    const eqMatch = tok.value.match(/^(?:--|#)([^\s=]+)=(.+)$/u)
    if (eqMatch) {
      flagName = eqMatch[1]
      inlineValue = eqMatch[2]
    } else if (/^(?:--|#)([^\s=]+)$/u.test(tok.value)) {
      flagName = tok.value.replace(/^(?:--|#)/, '')
    } else if (/^-([^\s=-])$/u.test(tok.value)) {
      flagName = tok.value.slice(1)
    }

    if (!flagName) {
      remaining.push(tok.raw)
      continue
    }

    const opt = lookup.get(flagName.toLowerCase())
    if (!opt) {
      remaining.push(tok.raw)
      continue
    }

    if (inlineValue !== undefined) {
      options[opt.name] = coerceOptionValue(opt, inlineValue)
      continue
    }

    if (opt.type === 'boolean') {
      const next = tokens[i + 1]
      if (next && !next.quoted && parseBooleanValue(next.value) !== null) {
        options[opt.name] = coerceOptionValue(opt, next.value)
        i++
      } else {
        options[opt.name] = true
      }
      continue
    }

    const next = tokens[i + 1]
    if (!next) {
      throw new MemeInputError(`参数 ${opt.name} 缺少参数值`)
    }
    options[opt.name] = coerceOptionValue(opt, next.value)
    i++
  }

  return {
    options,
    text: remaining.join(' ').trim()
  }
}

export function resolveTexts (rawText, params = {}, { useUserName = false, fallbackNames = [], presetTexts = null } = {}) {
  const minTexts = Number(params.min_texts || 0)
  const maxTexts = Number(params.max_texts || 0)
  const defaultTexts = Array.isArray(params.default_texts) ? params.default_texts : []
  if (maxTexts === 0) return []

  let texts = []
  if (Array.isArray(presetTexts) && presetTexts.length > 0 && !String(rawText || '').trim()) {
    texts = presetTexts.slice(0, maxTexts)
  } else if (String(rawText || '').trim()) {
    texts = String(rawText)
      .split('/')
      .map((s) => s.trim())
      .slice(0, maxTexts)
  }

  if (texts.length === 0 && useUserName && fallbackNames.length > 0) {
    texts.push(fallbackNames[0])
  }

  if (texts.length < minTexts && defaultTexts.length > 0) {
    let idx = texts.length
    while (texts.length < minTexts) {
      texts.push(defaultTexts[idx % defaultTexts.length])
      idx++
    }
  }

  if (texts.length < minTexts) {
    throw new MemeInputError(`该表情需要 ${minTexts} ~ ${maxTexts} 段文字`)
  }

  return texts.slice(0, maxTexts)
}

export function extractMentionIds (message = [], rawText = '', quotedUserId = '') {
  const ids = []
  const seen = new Set()
  const pushId = (id) => {
    const s = String(id || '').trim()
    if (!s || s === String(quotedUserId || '') || seen.has(s)) return
    seen.add(s)
    ids.push(s)
  }
  for (const seg of message || []) {
    if (seg?.type === 'at' && seg.qq !== undefined && seg.qq !== 'all') {
      pushId(seg.qq)
    }
  }
  for (const match of String(rawText || '').matchAll(/@\s*(\d{5,15})/g)) {
    pushId(match[1])
  }
  return ids
}

export function stripAtDigits (rawText = '') {
  return String(rawText || '').replace(/@\s*\d{5,15}/g, '').trim()
}

export function applyProtectOrder (avatars, { protectConfig, memeInfo, mentionedUsers = [], isMaster = false, masterQQs = [], senderAvatar = null } = {}) {
  if (!protectConfig?.enable || !memeInfo) return avatars
  const list = Array.isArray(protectConfig.list) ? protectConfig.list : []
  if (list.length === 0) return avatars

  const lowerSet = new Set(list.map((x) => String(x).toLowerCase()))
  const isProtectedMeme = lowerSet.has(memeInfo.key.toLowerCase()) ||
    (memeInfo.keywords || []).some((kw) => lowerSet.has(String(kw).toLowerCase()))
  if (!isProtectedMeme || mentionedUsers.length === 0) return avatars

  const targetUser = String(mentionedUsers.length === 1 ? mentionedUsers[0] : mentionedUsers[1])
  const masterSet = new Set((masterQQs || []).map(String))
  const protectUsers = new Set((protectConfig.user || []).map(String))

  const hitMaster = protectConfig.master && !isMaster && masterSet.has(targetUser)
  const hitUser = protectConfig.userEnable && protectUsers.has(targetUser)
  if (!hitMaster && !hitUser) return avatars

  if (avatars.length >= 2) {
    const swapped = [...avatars]
    swapped.reverse()
    return swapped
  }
  if (avatars.length === 1 && senderAvatar) {
    return [senderAvatar]
  }
  return avatars
}
