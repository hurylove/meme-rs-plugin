export class MemeApiError extends Error {
  constructor (message, { status = 500, code = 0, data = null } = {}) {
    super(message)
    this.name = 'MemeApiError'
    this.status = status
    this.code = code
    this.data = data
  }
}

export function formatApiError (payload, status = 500) {
  if (!payload || typeof payload !== 'object') {
    return `后端返回错误 (HTTP ${status})`
  }
  const { code, message, data } = payload
  switch (code) {
    case 550:
      return `图片数量不符: 需要 ${data?.min ?? '?'} ~ ${data?.max ?? '?'} 张，当前 ${data?.actual ?? '?'} 张`
    case 551:
      return `文字数量不符: 需要 ${data?.min ?? '?'} ~ ${data?.max ?? '?'} 段，当前 ${data?.actual ?? '?'} 段`
    case 560:
      return `文字过长: ${data?.text ?? message ?? ''}`
    case 570:
      return data?.feedback || message || '表情生成被拒绝'
    case 530:
      return `缺少表情素材资源: ${data?.path ?? message ?? ''}`
    case 540:
      return `参数反序列化失败: ${data?.error ?? message ?? ''}`
    case 510:
    case 520:
      return `图片编解码失败: ${data?.error ?? message ?? ''}`
    default:
      return message || `后端错误 (code=${code}, status=${status})`
  }
}

export class MemeClient {
  constructor ({ url = 'http://127.0.0.1:2233', timeout = 15000, retry = 2, fetchImpl = globalThis.fetch } = {}) {
    this.baseUrl = String(url || 'http://127.0.0.1:2233').replace(/\/+$/, '')
    this.timeout = Number(timeout) > 0 ? Number(timeout) : 15000
    this.retry = Number.isFinite(Number(retry)) ? Math.max(0, Number(retry)) : 2
    this.fetch = fetchImpl
  }

  updateOptions ({ url, timeout, retry } = {}) {
    if (url) this.baseUrl = String(url).replace(/\/+$/, '')
    if (Number(timeout) > 0) this.timeout = Number(timeout)
    if (Number.isFinite(Number(retry))) this.retry = Math.max(0, Number(retry))
  }

  async _request (method, path, { jsonBody = undefined, responseType = 'json', retries = 0 } = {}) {
    const url = `${this.baseUrl}${path}`
    let lastErr = null
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const init = {
          method,
          signal: AbortSignal.timeout(this.timeout),
          headers: {}
        }
        if (jsonBody !== undefined) {
          init.headers['Content-Type'] = 'application/json'
          init.body = JSON.stringify(jsonBody)
        }
        const res = await this.fetch(url, init)
        if (!res.ok) {
          const contentType = res.headers.get('content-type') || ''
          if (contentType.includes('application/json')) {
            const errJson = await res.json().catch(() => null)
            throw new MemeApiError(formatApiError(errJson, res.status), {
              status: res.status,
              code: errJson?.code || res.status,
              data: errJson?.data ?? null
            })
          }
          const errText = await res.text().catch(() => '')
          throw new MemeApiError(errText || `HTTP ${res.status}`, { status: res.status, code: res.status })
        }
        if (responseType === 'text') return await res.text()
        if (responseType === 'buffer') {
          const ab = await res.arrayBuffer()
          return {
            buffer: Buffer.from(ab),
            contentType: res.headers.get('content-type') || 'image/png'
          }
        }
        return await res.json()
      } catch (err) {
        lastErr = err
        if (err instanceof MemeApiError && err.status >= 400 && err.status < 500) throw err
        if (err instanceof MemeApiError && err.code >= 500) throw err
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 200 * (attempt + 1)))
        }
      }
    }
    throw lastErr
  }

  async getVersion () {
    return (await this._request('GET', '/meme/version', { responseType: 'text', retries: this.retry })).trim()
  }

  async getKeys (sortBy = 'key', sortReverse = false) {
    const qs = new URLSearchParams({ sort_by: sortBy, sort_reverse: String(sortReverse) })
    return await this._request('GET', `/meme/keys?${qs}`, { retries: this.retry })
  }

  async getInfos (sortBy = 'key', sortReverse = false) {
    const qs = new URLSearchParams({ sort_by: sortBy, sort_reverse: String(sortReverse) })
    return await this._request('GET', `/meme/infos?${qs}`, { retries: this.retry })
  }

  async getInfo (key) {
    return await this._request('GET', `/memes/${encodeURIComponent(key)}/info`, { retries: this.retry })
  }

  async search (query, includeTags = true) {
    const qs = new URLSearchParams({ query, include_tags: String(includeTags) })
    return await this._request('GET', `/meme/search?${qs}`, { retries: this.retry })
  }

  async uploadImageData (buffer) {
    const data = Buffer.isBuffer(buffer) ? buffer.toString('base64') : String(buffer)
    const res = await this._request('POST', '/image/upload', {
      jsonBody: { type: 'data', data }
    })
    return res.image_id
  }

  async uploadImageUrl (url, headers = undefined) {
    const payload = { type: 'url', url }
    if (headers) payload.headers = headers
    const res = await this._request('POST', '/image/upload', { jsonBody: payload })
    return res.image_id
  }

  async getImage (imageId) {
    return await this._request('GET', `/image/${encodeURIComponent(imageId)}`, {
      responseType: 'buffer',
      retries: this.retry
    })
  }

  async generatePreview (key, options = undefined) {
    const path = `/memes/${encodeURIComponent(key)}/preview`
    const res = options && Object.keys(options).length > 0
      ? await this._request('POST', path, { jsonBody: { options } })
      : await this._request('GET', path, { retries: this.retry })
    return await this.getImage(res.image_id)
  }

  async generateMeme (key, { images = [], texts = [], options = {} } = {}) {
    const uploadedImages = []
    for (const img of images) {
      const id = img.id || await this.uploadImageData(img.buffer)
      uploadedImages.push({ name: img.name || '', id })
    }
    const res = await this._request('POST', `/memes/${encodeURIComponent(key)}`, {
      jsonBody: {
        images: uploadedImages,
        texts,
        options
      }
    })
    return await this.getImage(res.image_id)
  }
}
