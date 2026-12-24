// Island conquest. An island is a path of short stages with the Story Tower and the Castle on it:
//   Stages        up to five words and phrases each, for 1-3 stars (see stagesOf in srs.js)
//   Story Tower   a story to read and listen to, opens after the third stage's first star
//   Castle        a role-play scene and a final exam, opens once every stage has two stars
//                 and the story is done
// The next island opens when every stage here has a star; the exam plants the flag. Islands stay
// open forever.
import { CUSTOM_TOPIC } from '../data/topics.js'
import { activeWords, bestBox, isDue, stagesOf, STRONG_BOX } from './srs.js'
import { todayKey } from './progress.js'

export const TOWER_STAGE = 3
export const CASTLE_STARS = 2
export const EXAM_SIZE = 18

export const islandKey = (level, topicId) => `${level}:${topicId}`

export function passMark(level) {
  return level === 'beginner' ? 0.7 : 0.85
}

export function islandRecord(profile, topicId, level = profile.level) {
  return profile.islands?.[islandKey(level, topicId)] ?? {}
}

export function isConquered(profile, topicId) {
  return !!islandRecord(profile, topicId).examPassedAt
}

const starred = (stages, n) => stages.length > 0 && stages.every((s) => s.stars >= n)

// How far a word is along the island, by the best box it reached. The first right answers count
// the most, so the map moves from the first session on.
const WORD_PROGRESS = [0, 0.2, 0.5, 0.75, 0.85, 1]

export function islandState(profile, topicId, order, now = Date.now()) {
  const items = activeWords(profile, topicId)
  const words = items.filter((w) => w.kind !== 'phrase')
  const phrases = items.filter((w) => w.kind === 'phrase')
  const box = (w) => profile.cards[w.id]?.box ?? 0
  const count = (list, min) => list.filter((w) => box(w) >= min).length
  const rec = islandRecord(profile, topicId)

  const conquered = !!rec.examPassedAt
  const previous = order > 0 ? profile.topics[order - 1] : null
  const grandfathered = order < (profile.openIslands?.[profile.level] ?? 0)
  const unlocked = topicId === CUSTOM_TOPIC.id || order <= 0 || conquered || grandfathered || isConquered(profile, previous) || starred(stagesOf(profile, previous), 1)

  const stages = stagesOf(profile, topicId)
  const storyDone = !!rec.storyAt
  const towerOpen = storyDone || (stages.length > 0 && stages.slice(0, TOWER_STAGE).every((s) => s.stars >= 1))
  // Explorers who had the castle open before the second set of words came keep it open.
  const first = items.filter((w) => !w.extra)
  const wasReady = first.length > 0 && first.every((w) => box(w) >= STRONG_BOX)
  const castleOpen = !!rec.roleplayAt || (storyDone && (starred(stages, CASTLE_STARS) || wasReady))

  return {
    unlocked,
    conquered,
    previous,
    words: { total: words.length, seen: count(words, 1), strong: count(words, STRONG_BOX) },
    phrases: { total: phrases.length, seen: count(phrases, 1), strong: count(phrases, STRONG_BOX) },
    stages,
    stars: stages.reduce((n, s) => n + s.stars, 0),
    // the stage being played: the first one without a star, or -1
    current: stages.findIndex((s) => !s.stars),
    towerOpen,
    storyDone,
    roleplayDone: !!rec.roleplayAt,
    castleOpen,
    examBlocked: !conquered && rec.examFailedOn === todayKey(new Date(now)),
    due: items.filter((w) => isDue(profile.cards[w.id], now)).length,
    fresh: items.filter((w) => !profile.cards[w.id]).length,
    // 0..1 for the progress bar under the island on the map
    progress: items.length
      ? (items.reduce((sum, w) => sum + WORD_PROGRESS[Math.min(bestBox(profile.cards[w.id]), STRONG_BOX)], 0) / items.length) * 0.8 +
        (storyDone ? 0.1 : 0) +
        (conquered ? 0.1 : 0)
      : 0,
  }
}

// The final exam: a random pick of the island's words and phrases, asked so the answer has to be produced.
export function buildExam(profile, topicId, caps) {
  const canSpeak = caps.mic && profile.micOn !== false && profile.level !== 'beginner'
  const items = activeWords(profile, topicId).sort(() => Math.random() - 0.5).slice(0, EXAM_SIZE)
  return items.map((w, i) => {
    let type
    if (profile.level === 'beginner') type = i % 2 ? 'gap' : w.kind === 'phrase' ? 'order' : 'build'
    else type = canSpeak && i % 3 === 2 ? 'speak' : 'type'
    return { kind: 'quiz', wordId: w.id, type, exam: true }
  })
}

// Playing the stages of one island.
export function islandSessionOptions(profile, topicId) {
  return { mode: 'island', topicId }
}

export function chestProgress(profile) {
  const conquered = profile.topics.filter((t) => isConquered(profile, t)).length
  return { total: profile.topics.length, conquered, ready: conquered === profile.topics.length }
}

// Under the first version islands opened after 3 words on the previous one were answered
// once. Explorers who already got further keep those islands open.
export function legacyOpenCount(profile) {
  let open = Math.min(2, profile.topics.length)
  while (open < profile.topics.length) {
    const prev = profile.topics[open - 1]
    const answered = activeWords(profile, prev).filter((w) => (profile.cards[w.id]?.box ?? 0) >= 2).length
    if (answered < 3) break
    open += 1
  }
  return open
}

