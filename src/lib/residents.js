// The people of the buildings: every day three of them have a wish, and they become friends.
// No browser code here, so it can be tested on its own.
//
// profile.village.wishes = { day, list: [{ topic, ask, what, at }] }   the wishes of one day
// profile.village.friends = { [topic]: { [day]: coins } }              every wish that was fulfilled
//
// Whether a wish is fulfilled is read from the progress itself (a lesson finished after `at`, a bench that
// stands on the island), so it does not matter on which device it happened. Hearts and coins follow from
// `friends`, which only grows.
import { decorKind, DECOR, onSale, standing } from './decor.js'
import { canPlay, gameWords } from './games.js'
import { islandState } from './islands.js'
import { canPlayMemory } from './memory.js'
import { isRepaired } from './places.js'
import { todayKey } from './progress.js'
import { layout } from './village.js'

export const PER_DAY = 3
export const HEARTS = 5 // wishes until the friendship is full and the present comes
export const WISH_COINS = { lesson: 8, story: 10, talk: 10, game: 5, decor: 10 }
const DEAREST = 20 // nobody wishes for something that takes days to earn

// `gift` is the decoration that only this resident gives; `words` says what they like to learn.
export const RESIDENTS = {
  daily: { name: 'Deniz', gift: 'mailbox', words: ['home', 'ev'] },
  food: { name: 'Selin', gift: 'icecream', words: ['food', 'yemek'] },
  travel: { name: 'Kaan', gift: 'signpost', words: ['travel', 'seyahat'] },
  airport: { name: 'Elif', gift: 'plane', words: ['airport', 'havaalanı'] },
  office: { name: 'Defne', gift: 'clock', words: ['office', 'ofis'] },
  interviews: { name: 'Zeynep', gift: 'trophy', words: ['job', 'iş'] },
  school: { name: 'Aylin', gift: 'globe', words: ['school', 'okul'] },
  tech: { name: 'Emre', gift: 'robot', words: ['computer', 'bilgisayar'] },
  hobbies: { name: 'Burak', gift: 'easel', words: ['hobby', 'hobi'] },
  nature: { name: 'Lale', gift: 'birdhouse', words: ['nature', 'doğa'] },
  animals: { name: 'Mert', gift: 'doghouse', words: ['animal', 'hayvan'] },
  feelings: { name: 'Nehir', gift: 'heart', words: ['feeling', 'duygu'] },
  music: { name: 'Leyla', gift: 'piano', words: ['music', 'müzik'] },
  sports: { name: 'Arda', gift: 'goal', words: ['sports', 'spor'] },
  movies: { name: 'Ada', gift: 'camera', words: ['movie', 'film'] },
  shopping: { name: 'Mina', gift: 'giftbox', words: ['shopping', 'alışveriş'] },
}

// What they say, [English, Turkish], from easy to harder for the three levels.
const SAY = {
  lesson: [
    ['Please teach me some {en} words!', 'Lütfen bana biraz {tr} kelimesi öğret!'],
    ['I want to learn new {en} words. Can you help me?', 'Yeni {tr} kelimeleri öğrenmek istiyorum. Bana yardım eder misin?'],
    ['Would you mind going over some {en} words with me?', 'Benimle biraz {tr} kelimesi tekrar eder misin?'],
  ],
  story: [
    ['I have a story for you. Come and listen!', 'Sana bir hikâyem var. Gel ve dinle!'],
    ['I just remembered a good story. Do you want to hear it?', 'Az önce güzel bir hikâye hatırladım. Duymak ister misin?'],
    ['There is a story I have been wanting to tell you.', 'Sana anlatmak istediğim bir hikâye var.'],
  ],
  talk: [
    ['Hello! Can we talk?', 'Merhaba! Konuşabilir miyiz?'],
    ['Do you have a minute? I want to talk to you.', 'Bir dakikan var mı? Seninle konuşmak istiyorum.'],
    ['Could you spare a few minutes for a chat?', 'Sohbet için birkaç dakika ayırabilir misin?'],
  ],
  dive: [
    ['Can you find treasure in the sea?', 'Denizde hazine bulabilir misin?'],
    ['There is treasure under the pier. Can you dive for it?', 'İskelenin altında hazine var. Onun için dalabilir misin?'],
    ['Would you dive for the treasure under the pier?', 'İskelenin altındaki hazine için dalar mısın?'],
  ],
  falling: [
    ['Help! Please catch the crates!', 'İmdat! Lütfen kasaları yakala!'],
    ['The crates are falling. Can you help me catch them?', 'Kasalar düşüyor. Onları yakalamama yardım eder misin?'],
    ['Could you give me a hand with the falling crates?', 'Düşen kasalar için bana yardım edebilir misin?'],
  ],
  memory: [
    ['Let’s play cards!', 'Haydi kart oynayalım!'],
    ['I am a bit bored. Shall we play cards?', 'Biraz sıkıldım. Kart oynayalım mı?'],
    ['How about a game of cards at the picnic table?', 'Piknik masasında bir kart oyununa ne dersin?'],
  ],
  decor: [
    ['I would like {a} on our island.', 'Adamızda {tr} isterim.'],
    ['Our island needs {a}. Can you put one up?', 'Adamıza {tr} lazım. Bir tane koyabilir misin?'],
    ['Wouldn’t {a} look lovely on our island?', 'Adamızda {tr} çok hoş durmaz mı?'],
  ],
}
const LEVEL_AT = { beginner: 0, intermediate: 1, advanced: 2 }
const PLURAL = { flowers: ['some flowers', 'Our island needs some flowers. Can you plant them?'], mushrooms: ['some mushrooms', 'Our island needs some mushrooms. Can you plant them?'] }

// The words of a wish: { en, tr }.
export function wishText(wish, level) {
  const i = LEVEL_AT[level] ?? 0
  const kind = wish.ask === 'decor' ? decorKind(wish.what) : null
  let [en, tr] = SAY[wish.ask === 'game' ? wish.what : wish.ask][i]
  if (kind) {
    const many = PLURAL[wish.what]
    if (many && i === 1) en = many[1]
    en = en.replace('{a}', many?.[0] ?? `${/^[aeiou]/.test(kind.en) ? 'an' : 'a'} ${kind.en}`)
    tr = tr.replace('{tr}', kind.tr)
  } else {
    const [word, wordTr] = RESIDENTS[wish.topic].words
    en = en.replace('{en}', word)
    tr = tr.replace('{tr}', wordTr)
  }
  return { en, tr }
}

// The same day brings the same choice, whatever is opened and closed.
function dice(text) {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = (list, roll) => list[Math.floor(roll() * list.length)]

export const hearts = (profile, topic) => Math.min(HEARTS, Object.keys(profile.village?.friends?.[topic] ?? {}).length)

const ASKS = {
  learn(profile, topic, roll) {
    const s = islandState(profile, topic, 0)
    return { ask: pick(['lesson', ...(s.towerOpen ? ['story'] : []), ...(s.castleOpen ? ['talk'] : [])], roll) }
  },
  game(profile, topic, roll) {
    const words = gameWords(profile)
    const games = [...(canPlay(words) ? ['dive', 'falling'] : []), ...(canPlayMemory(words) ? ['memory'] : [])].filter((id) => isRepaired(profile, id))
    return games.length ? { ask: 'game', what: pick(games, roll) } : null
  },
  // Only what does not stand on the island yet, so putting it up is what fulfils the wish.
  decor(profile, topic, roll) {
    const there = new Set(standing(profile).map((d) => d.kind))
    const kinds = DECOR.filter((d) => d.price <= DEAREST && onSale(d) && !there.has(d.id))
    return kinds.length ? { ask: 'decor', what: pick(kinds, roll).id } : null
  },
}

// Makes the wishes of a new day, and adds one when a building was put up and there are fewer than three.
// `world: false` is a device without the 3D island, where nothing can be placed.
export function withWishes(profile, { day = todayKey(), now = Date.now(), world = true } = {}) {
  const { village } = profile
  if (!village || village.wishes?.day > day) return profile
  const list = village.wishes?.day === day ? [...village.wishes.list] : []
  const roll = dice(`${profile.id}/${day}/${list.length}`)
  const first = Math.floor(dice(`${profile.id}/${day}`)() * 3)
  const waiting = Object.values(layout(profile))
    .filter((topic) => RESIDENTS[topic] && !list.some((w) => w.topic === topic))
    // friends whose heart is full let the others go first
    .map((topic) => ({ topic, order: roll() + (hearts(profile, topic) >= HEARTS ? 1 : 0) }))
    .sort((a, b) => a.order - b.order)
  const before = list.length
  while (list.length < PER_DAY && waiting.length) {
    const { topic } = waiting.shift()
    const type = ['learn', 'decor', 'game'][(first + list.length) % 3]
    const wish = (type !== 'decor' || world ? ASKS[type](profile, topic, roll) : null) ?? ASKS.learn(profile, topic, roll)
    list.push({ topic, ...wish, at: now })
  }
  return list.length === before ? profile : { ...profile, village: { ...village, wishes: { day, list } } }
}

const DONE_FIELD = { lesson: 'lessonAt', story: 'storyAt', talk: 'roleplayAt' }
function fulfilled(profile, { topic, ask, what, at }) {
  if (ask === 'decor') return standing(profile).some((d) => d.kind === what)
  if (ask === 'game') return (profile.games?.[what]?.at ?? 0) >= at
  return Object.entries(profile.islands ?? {}).some(([key, rec]) => key.endsWith(`:${topic}`) && (rec[DONE_FIELD[ask]] ?? 0) >= at)
}

// Today's wishes: `done` was paid already, `ready` is fulfilled and waits for the thanks.
export function wishesOf(profile, day = todayKey()) {
  const { wishes, friends } = profile.village ?? {}
  if (wishes?.day !== day) return []
  return wishes.list
    .filter((w) => RESIDENTS[w.topic] && WISH_COINS[w.ask] && (w.ask !== 'decor' || decorKind(w.what)))
    .map((w) => {
      const done = friends?.[w.topic]?.[day] !== undefined
      return { ...w, coins: WISH_COINS[w.ask], done, ready: !done && fulfilled(profile, w) }
    })
}

// Residents whose friendship is full and who still have their present.
const giving = (profile) => Object.keys(RESIDENTS).filter((topic) => hearts(profile, topic) >= HEARTS && !profile.village.decor?.[`gift-${topic}`])

// Pays for every fulfilled wish and hands out the presents, which wait in the storage of the shop.
// Returns { profile, thanks: [wish], gifts: [topic] }; the profile is the same object when nothing happened.
export function settle(profile, { day = todayKey(), now = Date.now() } = {}) {
  if (!profile.village) return { profile, thanks: [], gifts: [] }
  const thanks = wishesOf(profile, day).filter((w) => w.ready)
  let next = profile
  if (thanks.length) {
    const friends = { ...profile.village.friends }
    for (const w of thanks) friends[w.topic] = { ...friends[w.topic], [day]: w.coins }
    next = { ...profile, village: { ...profile.village, friends } }
  }
  const gifts = giving(next)
  if (gifts.length) {
    const decor = { ...next.village.decor }
    for (const topic of gifts) decor[`gift-${topic}`] = { kind: RESIDENTS[topic].gift, price: 0, at: now, x: 0, z: 0, turn: 0, out: false, moved: now }
    next = { ...next, village: { ...next.village, decor } }
  }
  return { profile: next, thanks, gifts }
}
