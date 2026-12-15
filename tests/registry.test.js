import assert from 'node:assert/strict'
import test from 'node:test'
import { MemeRegistry } from '../models/registry.js'

const sampleInfos = [
  {
    key: 'petpet',
    keywords: ['摸', '摸头'],
    shortcuts: [],
    tags: ['头像'],
    params: { min_images: 1, max_images: 1, min_texts: 0, max_texts: 0, default_texts: [], options: [] }
  },
  {
    key: 'capoo_rub',
    keywords: ['capoo', '咖波蹭'],
    shortcuts: [],
    tags: ['咖波'],
    params: { min_images: 1, max_images: 1, min_texts: 0, max_texts: 0, default_texts: [], options: [] }
  },
  {
    key: 'dont_press',
    keywords: ['不要按'],
    shortcuts: [{ pattern: '不要(?P<text>.+)', humanized: '不要xx', names: [], texts: ['{text}'], options: {} }],
    tags: [],
    params: { min_images: 0, max_images: 0, min_texts: 1, max_texts: 1, default_texts: [], options: [] }
  }
]

test('MemeRegistry matches longest keyword first and respects ASCII boundaries', () => {
  const reg = new MemeRegistry(null)
  reg.loadFromInfos(sampleInfos, '0.2.3')

  const m1 = reg.matchMessage('#摸头 你好', { forceSharp: true })
  assert.equal(m1.matchedKeyword, '摸头')
  assert.equal(m1.userText, '你好')

  const m2 = reg.matchMessage('#capoo-extra', { forceSharp: true })
  assert.equal(m2.info.key, 'capoo_rub')

  const m3 = reg.matchMessage('#capooxxx', { forceSharp: true })
  assert.equal(m3, null)

  assert.equal(reg.matchMessage('摸头', { forceSharp: true }), null)
  assert.equal(reg.matchMessage('摸头', { forceSharp: false }).info.key, 'petpet')
})

test('MemeRegistry supports Python-style named shortcut regexes', () => {
  const reg = new MemeRegistry(null)
  reg.loadFromInfos(sampleInfos, '0.2.3')
  const m = reg.matchMessage('#不要熬夜', { forceSharp: true })
  assert.equal(m.type, 'shortcut')
  assert.equal(m.info.key, 'dont_press')
  assert.deepEqual(m.presetTexts, ['熬夜'])
  assert.deepEqual(m.presetNames, [])
})

test('MemeRegistry search matches key, keyword, and tag', () => {
  const reg = new MemeRegistry(null)
  reg.loadFromInfos(sampleInfos, '0.2.3')
  assert.equal(reg.search('咖波')[0].key, 'capoo_rub')
  assert.equal(reg.search('头像')[0].key, 'petpet')
})
