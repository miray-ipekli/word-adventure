import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_ITEMS } from '../src/data/topics.js'
import { newProgress, mergeProgress, todayKey } from '../src/lib/progress.js'
import { activeWords, buildSession, applyAnswer, discoverCard, dueCount, stagesOf } from '../src/lib/srs.js'
import { buildExam, chestProgress, EXAM_SIZE, islandKey, islandState, legacyOpenCount, passMark } from '../src/lib/islands.js'

const DAY = 24 * 60 * 60 * 1000
const caps = { tts: true, mic: true }
const topics = ['travel', 'tech', 'music', 'hobbies', 'animals']

function explorer(level = 'intermediate') {
  return { ...newProgress({ id: 'p', name: 'T', avatar: 'x', color: '#000', level, topics }), openIslands: {} }
}

// Puts every item of an island into the given box, due far in the future.
function withBoxes(p, topicId, box, filter = () => true) {
  const cards = { ...p.cards }
  for (const w of activeWords(p, topicId).filter(filter)) cards[w.id] = { box, due: Date.now() + 99 * DAY, lapses: 0, right: 0, wrong: 0, at: 1 }
  return { ...p, cards }
}

const conquer = (p, topicId) => ({ ...p, islands: { ...p.islands, [islandKey(p.level, topicId)]: { storyAt: 1, roleplayAt: 1, examPassedAt: 1 } } })

test('only the first island is open for a new explorer', () => {
  const p = explorer()
  assert.equal(islandState(p, 'travel', 0).unlocked, true)
  assert.equal(islandState(p, 'tech', 1).unlocked, false)
})

test('the next island opens once every stage of the previous one has a star', () => {
  let p = withBoxes(explorer(), 'travel', 1)
  assert.equal(islandState(p, 'tech', 1).unlocked, false)
  p = withBoxes(p, 'travel', 2)
  assert.equal(islandState(p, 'tech', 1).unlocked, true)
  assert.equal(islandState(p, 'music', 2).unlocked, false)
  assert.equal(islandState(conquer(explorer(), 'travel'), 'tech', 1).unlocked, true, 'conquering still opens it')
})

test('conquered islands stay open, even if the island before them is changed', () => {
  let p = conquer(explorer(), 'music')
  assert.equal(islandState(p, 'music', 2).unlocked, true)
})

test('every stage is short and mixes in a phrase or a new word', () => {
  for (const level of ['beginner', 'intermediate', 'advanced'])
    for (const topic of topics) {
      const stages = stagesOf(explorer(level), topic)
      assert.ok(stages.length >= 5 && stages.length <= 6)
      const all = stages.flatMap((s) => s.words.map((w) => w.id))
      assert.deepEqual([...all].sort(), activeWords(explorer(level), topic).map((w) => w.id).sort())
      for (const s of stages) {
        assert.ok(s.words.length >= 4 && s.words.length <= 5)
        assert.ok(s.words.some((w) => w.extra || w.kind === 'phrase'))
      }
    }
})

test('one session without a miss earns the first star', () => {
  let p = explorer()
  const steps = buildSession(p, { mode: 'island', topicId: 'travel', caps })
  assert.equal(steps.filter((s) => s.kind === 'discover').length, 5)
  for (const s of steps) p.cards[s.wordId] = s.kind === 'discover' ? discoverCard(false) : applyAnswer(p.cards[s.wordId], true)
  const s = islandState(p, 'travel', 0)
  assert.equal(s.stages[0].stars, 1)
  assert.equal(s.current, 1)
  assert.ok(s.progress > 0.05)
  // Right away again: only new words, nothing from the first session.
  const next = buildSession(p, { mode: 'island', topicId: 'travel', caps })
  assert.ok(next.every((x) => !p.cards[x.wordId]))
})

test('a pile of due reviews never crowds out new words', () => {
  let p = explorer()
  const words = activeWords(p, 'travel').slice(0, 15)
  for (const w of words) p.cards[w.id] = { box: 3, due: 0, lapses: 0, right: 2, wrong: 0, at: 1 }
  const steps = buildSession(p, { mode: 'island', topicId: 'travel', caps })
  assert.equal(steps.filter((s) => s.kind === 'discover').length, 5)
  assert.equal(steps.filter((s) => s.kind === 'quiz' && p.cards[s.wordId]).length, 4)
})

test('a wrong answer drops one box and never takes a star away', () => {
  let p = withBoxes(explorer(), 'travel', 5)
  assert.ok(stagesOf(p, 'travel').every((s) => s.stars === 3))
  for (const w of activeWords(p, 'travel')) p.cards[w.id] = applyAnswer(p.cards[w.id], false)
  assert.equal(p.cards[activeWords(p, 'travel')[0].id].box, 4)
  assert.ok(stagesOf(p, 'travel').every((s) => s.stars === 3))
})

test('reviews leave out words below the level and words that are too easy now', () => {
  const p = explorer()
  const low = ALL_ITEMS.find((w) => w.level === 'beginner' && w.topic === 'travel')
  const easy = ALL_ITEMS.find((w) => w.easy && w.topic === 'travel' && w.level === 'intermediate')
  const good = activeWords(p, 'travel')[0]
  for (const w of [low, easy, good]) p.cards[w.id] = { box: 2, due: 0, lapses: 0, right: 1, wrong: 0, at: 1 }
  assert.equal(dueCount(p), 1)
  assert.deepEqual(buildSession(p, { mode: 'review', caps }).map((s) => s.wordId), [good.id])
})

test('the Story Tower opens after the first three stages have a star', () => {
  let p = explorer()
  const stages = stagesOf(p, 'travel')
  const upTo = (n) => new Set(stages.slice(0, n).flatMap((s) => s.words.map((w) => w.id)))
  assert.equal(islandState(withBoxes(p, 'travel', 2, (w) => upTo(2).has(w.id)), 'travel', 0).towerOpen, false)
  assert.equal(islandState(withBoxes(p, 'travel', 2, (w) => upTo(3).has(w.id)), 'travel', 0).towerOpen, true)
})

test('the Castle needs two stars in every stage and the story read', () => {
  const story = { islands: { [islandKey('intermediate', 'travel')]: { storyAt: 1 } } }
  assert.equal(islandState({ ...withBoxes(explorer(), 'travel', 2), ...story }, 'travel', 0).castleOpen, false)
  assert.equal(islandState(withBoxes(explorer(), 'travel', 3), 'travel', 0).castleOpen, false, 'story not read yet')
  assert.equal(islandState({ ...withBoxes(explorer(), 'travel', 3), ...story }, 'travel', 0).castleOpen, true)
  // Ready before the second set of words came: stays open.
  assert.equal(islandState({ ...withBoxes(explorer(), 'travel', 5, (w) => !w.extra), ...story }, 'travel', 0).castleOpen, true)
})

test('a failed exam blocks the castle until tomorrow', () => {
  let p = withBoxes(explorer(), 'travel', 5)
  p = { ...p, islands: { [islandKey('intermediate', 'travel')]: { storyAt: 1, roleplayAt: 1, examFailedOn: todayKey() } } }
  assert.equal(islandState(p, 'travel', 0).examBlocked, true)
  p = { ...p, islands: { [islandKey('intermediate', 'travel')]: { storyAt: 1, roleplayAt: 1, examFailedOn: '2020-01-01' } } }
  assert.equal(islandState(p, 'travel', 0).examBlocked, false)
})

test('the exam asks by recall, without speaking for beginners', () => {
  const adv = buildExam(explorer('intermediate'), 'travel', caps)
  assert.equal(adv.length, EXAM_SIZE)
  assert.ok(adv.every((s) => s.exam && ['type', 'speak'].includes(s.type)))
  const kid = buildExam(explorer('beginner'), 'travel', caps)
  assert.ok(kid.every((s) => s.type !== 'speak'))
  assert.equal(passMark('beginner'), 0.7)
  assert.equal(passMark('advanced'), 0.85)
})

test('the treasure chest opens when all five islands are conquered', () => {
  let p = explorer()
  for (const t of topics.slice(0, 4)) p = conquer(p, t)
  assert.equal(chestProgress(p).ready, false)
  p = conquer(p, 'animals')
  assert.deepEqual(chestProgress(p), { total: 5, conquered: 5, ready: true })
})

test('explorers from before keep the islands the old rule had opened', () => {
  let p = { ...explorer() }
  delete p.openIslands
  assert.equal(legacyOpenCount(p), 2, 'the first two islands were always open')
  let n = 0
  p = withBoxes(p, 'tech', 2, (w) => w.kind === 'word' && n++ < 3)
  assert.equal(legacyOpenCount(p), 3)
  p.openIslands = { intermediate: 3 }
  assert.equal(islandState(p, 'music', 2).unlocked, true)
  assert.equal(islandState(p, 'hobbies', 3).unlocked, false)
})

test('island records from two devices merge, keeping each step that was reached', () => {
  const key = islandKey('intermediate', 'travel')
  const phone = { ...explorer(), islands: { [key]: { storyAt: 100, examFailedOn: '2026-10-30' } } }
  const web = { ...explorer(), islands: { [key]: { roleplayAt: 200, examFailedOn: '2026-10-31', examPassedAt: 300 } } }
  const m = mergeProgress(phone, web)
  assert.deepEqual(m.islands[key], { storyAt: 100, roleplayAt: 200, examFailedOn: '2026-10-31', examPassedAt: 300 })
  assert.deepEqual(mergeProgress(web, phone).islands[key], m.islands[key])
})

test('a missing openIslands value is never written as undefined', () => {
  const a = explorer()
  const b = explorer()
  delete a.openIslands
  delete b.openIslands
  assert.equal('openIslands' in mergeProgress(a, b), false)
  assert.deepEqual(mergeProgress(a, { ...b, openIslands: { beginner: 3 } }).openIslands, { beginner: 3 })
})
