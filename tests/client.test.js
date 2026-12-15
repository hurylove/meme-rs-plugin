import assert from 'node:assert/strict'
import test from 'node:test'
import { MemeApiError, MemeClient, formatApiError } from '../models/client.js'

test('formatApiError maps meme-generator-rs error codes to Chinese messages', () => {
  assert.match(formatApiError({ code: 550, message: 'err', data: { min: 1, max: 2, actual: 0 } }), /图片数量不符.*1 ~ 2.*0/)
  assert.match(formatApiError({ code: 551, message: 'err', data: { min: 1, max: 1, actual: 0 } }), /文字数量不符.*1 ~ 1.*0/)
  assert.match(formatApiError({ code: 560, message: 'err', data: { text: 'too long' } }), /文字过长.*too long/)
  assert.match(formatApiError({ code: 570, message: 'err', data: { feedback: '图片太小' } }), /图片太小/)
})

test('MemeClient.generateMeme uploads image buffers then fetches generated image', async () => {
  const calls = []
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : null })
    if (url.endsWith('/image/upload')) {
      return new Response(JSON.stringify({ image_id: 'img_123' }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    }
    if (url.endsWith('/memes/petpet')) {
      return new Response(JSON.stringify({ image_id: 'out_456' }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    }
    if (url.endsWith('/image/out_456')) {
      return new Response(Uint8Array.from([137, 80, 78, 71]), {
        status: 200,
        headers: { 'content-type': 'image/gif' }
      })
    }
    throw new Error(`Unexpected URL: ${url}`)
  }

  const client = new MemeClient({ url: 'http://127.0.0.1:2233/', fetchImpl: fakeFetch })
  const result = await client.generateMeme('petpet', {
    images: [{ name: 'Alice', buffer: Buffer.from('abc') }],
    texts: ['hello'],
    options: { circle: true }
  })

  assert.equal(calls.length, 3)
  assert.deepEqual(calls[0].body, { type: 'data', data: Buffer.from('abc').toString('base64') })
  assert.deepEqual(calls[1].body, {
    images: [{ name: 'Alice', id: 'img_123' }],
    texts: ['hello'],
    options: { circle: true }
  })
  assert.equal(result.contentType, 'image/gif')
  assert.deepEqual(result.buffer, Buffer.from([137, 80, 78, 71]))
})

test('MemeClient throws MemeApiError on 500 JSON response', async () => {
  const fakeFetch = async () => new Response(
    JSON.stringify({ code: 551, message: 'TextNumberMismatch', data: { min: 1, max: 1, actual: 2 } }),
    { status: 500, headers: { 'content-type': 'application/json' } }
  )
  const client = new MemeClient({ fetchImpl: fakeFetch, retry: 0 })
  await assert.rejects(
    () => client.generateMeme('say', { texts: ['a', 'b'] }),
    (err) => err instanceof MemeApiError && err.code === 551
  )
})
