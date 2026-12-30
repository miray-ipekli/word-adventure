import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_ITEMS, TOPICS, islandContent } from '../src/data/topics.js'
import { GLOSSARY } from '../src/data/glossary.js'
import { glossParts } from '../src/lib/gloss.js'

function* texts() {
  for (const w of ALL_ITEMS) if (w.ex) yield [w.ex, w]
  for (const topic of TOPICS)
    for (const level of ['beginner', 'intermediate', 'advanced']) {
      const { story, roleplay } = islandContent(topic.id, level)
      const q = story.questions.flatMap(([ask, options]) => [ask, ...options])
      for (const s of [story.title, ...story.lines, ...story.build, ...q, roleplay.title, roleplay.scene, ...roleplay.lines.map((l) => l[1])]) yield [s, null]
    }
}
const tr = (text, prefer) => glossParts(text, prefer).filter((p) => p.word).map((p) => [p.word, p.tr])

test('every word in every story, scene and example sentence has a Turkish meaning', () => {
  const missing = new Map()
  for (const [text, item] of texts()) {
    const parts = glossParts(text, item)
    assert.equal(parts.map((p) => p.text).join(''), text)
    for (const p of parts) if (p.word && !p.tr) missing.set(p.word, text)
  }
  assert.deepEqual([...missing], [], 'Add these to src/data/glossary.js')
})

test('glossary entries are complete', () => {
  for (const [en, t] of GLOSSARY) assert.ok(en && t?.trim(), `${en} = ${t}`)
})

test('phrases stay together, the sentence\'s own word wins, and names are not translated', () => {
  assert.deepEqual(tr('I wake up at seven.')[1], ['wake up', 'uyanmak'])
  assert.deepEqual(tr("Ada’s house")[0][0], "ada's")
  assert.match(tr('Ada lives')[0][1], /isim/)
  assert.deepEqual(tr('We live in a small house.', { en: 'house', tr: 'konut' }).at(-1), ['house', 'konut'])
  assert.deepEqual(tr('Manifest'), [['manifest', 'özel isim']])
  assert.match(tr('the passenger manifest').at(-1)[1], /liste/)
  assert.deepEqual(tr('Wake. Up!').map((x) => x[0]), ['wake', 'up'])
})
