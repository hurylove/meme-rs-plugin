import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MemeInputError,
  applyProtectOrder,
  extractMentionIds,
  parseOptionsAndText,
  resolveTexts
} from '../models/parser.js'

const sampleOptions = [
  {
    type: 'boolean',
    name: 'circle',
    default: false,
    parser_flags: { short: true, long: true, short_aliases: ['c'], long_aliases: ['圆形'] }
  },
  {
    type: 'integer',
    name: 'mode',
    default: 1,
    minimum: 1,
    maximum: 3,
    parser_flags: { short: false, long: true, short_aliases: [], long_aliases: ['模式'] }
  },
  {
    type: 'string',
    name: 'position',
    default: 'left',
    choices: ['left', 'right'],
    parser_flags: { short: false, long: true, short_aliases: [], long_aliases: [] }
  }
]

test('parseOptionsAndText handles #opt, --opt=val, short flags, and preserves non-option text', () => {
  const r1 = parseOptionsAndText('#圆形 #模式 2 hello / world', sampleOptions)
  assert.deepEqual(r1.options, { circle: true, mode: 2 })
  assert.equal(r1.text, 'hello / world')

  const r2 = parseOptionsAndText('--position=right -c false foo', sampleOptions)
  assert.deepEqual(r2.options, { position: 'right', circle: false })
  assert.equal(r2.text, 'foo')

  const r3 = parseOptionsAndText('#unknown test', sampleOptions)
  assert.deepEqual(r3.options, {})
  assert.equal(r3.text, '#unknown test')
})

test('parseOptionsAndText validates numeric bounds and string choices', () => {
  assert.throws(() => parseOptionsAndText('--mode 9', sampleOptions), MemeInputError)
  assert.throws(() => parseOptionsAndText('--position center', sampleOptions), MemeInputError)
})

test('resolveTexts splits /, fills default_texts, and supports userName fallback', () => {
  const t1 = resolveTexts('a / b', { min_texts: 1, max_texts: 2, default_texts: ['def'] })
  assert.deepEqual(t1, ['a', 'b'])

  const t2 = resolveTexts('', { min_texts: 2, max_texts: 2, default_texts: ['one', 'two'] })
  assert.deepEqual(t2, ['one', 'two'])

  const t3 = resolveTexts('', { min_texts: 1, max_texts: 1, default_texts: ['def'] }, {
    useUserName: true,
    fallbackNames: ['Alice']
  })
  assert.deepEqual(t3, ['Alice'])
})

test('extractMentionIds & applyProtectOrder handle protected master targets', () => {
  const ids = extractMentionIds([{ type: 'at', qq: 123456 }], '@789012 hi', '')
  assert.deepEqual(ids, ['123456', '789012'])

  const swapped = applyProtectOrder(['sender', 'master'], {
    protectConfig: { enable: true, master: true, list: ['摸头'] },
    memeInfo: { key: 'petpet', keywords: ['摸头'] },
    mentionedUsers: ['111', '999'],
    isMaster: false,
    masterQQs: ['999']
  })
  assert.deepEqual(swapped, ['master', 'sender'])
})
