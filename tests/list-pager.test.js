import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveListPage } from '../models/list-pager.js'

test('resolveListPage calculates pages and clamps invalid inputs', () => {
  const p1 = resolveListPage(undefined, 864, 48)
  assert.equal(p1.page, 1)
  assert.equal(p1.totalPages, 18)
  assert.equal(p1.start, 0)
  assert.equal(p1.end, 48)
  assert.equal(p1.hasNext, true)
  assert.equal(p1.hasPrev, false)

  const p2 = resolveListPage('2', 864, 48)
  assert.equal(p2.page, 2)
  assert.equal(p2.start, 48)
  assert.equal(p2.end, 96)
  assert.equal(p2.prevPage, 1)
  assert.equal(p2.nextPage, 3)

  const pLast = resolveListPage('999', 864, 48)
  assert.equal(pLast.page, 18)
  assert.equal(pLast.start, 816)
  assert.equal(pLast.end, 864)
  assert.equal(pLast.hasNext, false)
  assert.equal(pLast.hasPrev, true)

  const pInvalid = resolveListPage('-3', 864, 48)
  assert.equal(pInvalid.page, 1)
})
