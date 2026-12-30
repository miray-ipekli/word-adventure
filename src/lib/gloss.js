// Finds the Turkish meaning of every word in an English text.
import { ALL_ITEMS } from '../data/topics.js'
import { GLOSSARY, NAMES } from '../data/glossary.js'

const WORD = /[\p{L}\d]+(?:['’-][\p{L}\d]+)*/gu
const clean = (s) => s.toLowerCase().replace(/’/g, "'")

const singles = new Map()
const phrases = new Map() // first word → [{ words, tr }], longest first
for (const item of ALL_ITEMS) {
  const words = clean(item.en).match(WORD) ?? []
  if (words.length === 1) singles.has(words[0]) || singles.set(words[0], item.tr)
  else if (words.length) phrases.set(words[0], [...(phrases.get(words[0]) ?? []), { words, tr: item.tr }])
}
for (const list of phrases.values()) list.sort((a, b) => b.words.length - a.words.length)

function meaningOf(word) {
  const direct = GLOSSARY.get(word) ?? singles.get(word)
  if (direct) return direct
  if (/^\d+$/.test(word)) return word
  if (NAMES.has(word)) return 'özel isim'
  if (word.endsWith("'s")) {
    const base = meaningOf(word.slice(0, -2))
    return base && `${base} (-in, -nin)`
  }
  if (word.includes('-')) {
    const parts = word.split('-').map(meaningOf)
    return parts.every(Boolean) ? parts.join(' + ') : null
  }
  return null
}

// Splits a text into parts: { text } for spaces and punctuation, { text, word, tr } for words.
// A game phrase ("wake up") is one part with its own meaning. `prefer` is the game word the sentence
// was written for, so its meaning wins when a word has several.
export function glossParts(text, prefer = null) {
  const found = [...text.matchAll(WORD)].map((m) => ({ at: m.index, end: m.index + m[0].length, key: clean(m[0]) }))
  const target = prefer ? (clean(prefer.en).match(WORD) ?? []) : []
  const starts = (i, words) => words.length > 0 && words.every((w, k) => found[i + k]?.key === w)
  const joined = (i, n) => /^[\s-]*$/.test(found.slice(i, i + n - 1).map((f, k) => text.slice(f.end, found[i + k + 1].at)).join(''))
  const out = []
  let pos = 0
  for (let i = 0; i < found.length; ) {
    let count = 1
    let tr = null
    if (starts(i, target) && joined(i, target.length)) [count, tr] = [target.length, prefer.tr]
    else {
      const phrase = phrases.get(found[i].key)?.find((p) => starts(i, p.words) && joined(i, p.words.length))
      if (phrase) [count, tr] = [phrase.words.length, phrase.tr]
      // the music group, not the list of a plane
      else if (text.slice(found[i].at, found[i].end) === 'Manifest') tr = 'özel isim'
      else tr = meaningOf(found[i].key)
    }
    const { at } = found[i]
    const { end } = found[i + count - 1]
    if (at > pos) out.push({ text: text.slice(pos, at) })
    out.push({ text: text.slice(at, end), word: found.slice(i, i + count).map((f) => f.key).join(' '), tr })
    pos = end
    i += count
  }
  if (pos < text.length) out.push({ text: text.slice(pos) })
  return out
}
