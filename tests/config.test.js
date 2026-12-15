import assert from 'node:assert/strict'
import test from 'node:test'
import { deepMerge } from '../models/config.js'
import { checkUserAccess } from '../models/generator.js'

test('deepMerge preserves nested defaults while applying overrides', () => {
  const merged = deepMerge(
    { server: { url: 'http://127.0.0.1:2233', timeout: 15000 }, meme: { enable: true } },
    { server: { timeout: 5000 } }
  )
  assert.deepEqual(merged, {
    server: { url: 'http://127.0.0.1:2233', timeout: 5000 },
    meme: { enable: true }
  })
})

test('checkUserAccess enforces whitelist (mode 0) and blacklist (mode 1)', () => {
  assert.equal(checkUserAccess('123', { enable: false }), true)
  assert.equal(checkUserAccess('123', { enable: true, mode: 0, userWhiteList: ['123'] }), true)
  assert.equal(checkUserAccess('456', { enable: true, mode: 0, userWhiteList: ['123'] }), false)
  assert.equal(checkUserAccess('123', { enable: true, mode: 1, userBlackList: ['123'] }), false)
  assert.equal(checkUserAccess('456', { enable: true, mode: 1, userBlackList: ['123'] }), true)
})
