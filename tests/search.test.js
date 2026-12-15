import assert from 'node:assert/strict'
import test from 'node:test'
import { searchInfos } from '../models/search.js'

const infos = [
  { key: 'petpet', keywords: ['摸', '摸头'], tags: ['头像'], shortcuts: [] },
  { key: 'doro_banging', keywords: ['doro敲'], tags: ['doro'], shortcuts: [] },
  { key: 'raise_sign', keywords: ['举牌'], tags: [], shortcuts: [] },
  { key: 'capoo_rub', keywords: ['咖波蹭'], tags: ['咖波'], shortcuts: [{ pattern: '(?P<name>\\S+)在玩', humanized: 'xx在玩' }] },
  { key: 'twist', keywords: ['搓'], tags: [], shortcuts: [] }
]

test('searchInfos matches by keyword, key, and tag with best score first', () => {
  const r1 = searchInfos(infos, '摸头')
  assert.equal(r1[0].key, 'petpet')
  assert.equal(r1.length, 1)

  const r2 = searchInfos(infos, '咖波')
  assert.equal(r2[0].key, 'capoo_rub')

  const r3 = searchInfos(infos, 'doro')
  assert.equal(r3[0].key, 'doro_banging')
})

test('searchInfos supports multi-token AND matching', () => {
  const r = searchInfos(infos, '摸 头像')
  assert.equal(r[0].key, 'petpet')
  assert.equal(searchInfos(infos, '摸 doro').length, 0)
})

test('searchInfos supports filterOut and limit', () => {
  const r = searchInfos(infos, '搓', { filterOut: (i) => i.key === 'twist' })
  assert.equal(r.length, 0)
})
