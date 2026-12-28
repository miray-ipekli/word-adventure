// The shop of decorations. No browser code here, so it can be tested on its own.
//
// profile.village.decor = { [id]: { kind, price, at, x, z, turn, out, moved } }
//   out    true while it stands on the island, false while it is kept in the storage
//   moved  when it was last put somewhere or put away; the latest move wins between two devices
//
// A bought thing is never lost and never sold, so the coins always follow from what was bought.
import { isWinter } from '../winter/season.js'
import { coinsOf } from './village.js'

export const DECOR_GROUPS = [
  { id: 'garden', name: 'Garden' },
  { id: 'street', name: 'Street' },
  { id: 'fun', name: 'Fun' },
  { id: 'animals', name: 'Animals' },
  { id: 'winter', name: 'Winter' },
]
// The winter shelf is only there in winter. What was bought stays all year.
export const onSale = (d, now = Date.now()) => d.price > 0 && (d.group !== 'winter' || isWinter(new Date(now)))

// `r` is how much room it needs. The words are part of the game: the English name is shown and read aloud.
export const DECOR = [
  { id: 'flowers', group: 'garden', en: 'flowers', tr: 'çiçekler', price: 5, r: 0.28 },
  { id: 'plant', group: 'garden', en: 'potted plant', tr: 'saksı bitkisi', price: 5, r: 0.24 },
  { id: 'rock', group: 'garden', en: 'rock', tr: 'kaya', price: 6, r: 0.3 },
  { id: 'sunflower', group: 'garden', en: 'sunflower', tr: 'ayçiçeği', price: 8, r: 0.18 },
  { id: 'tree', group: 'garden', en: 'tree', tr: 'ağaç', price: 10, r: 0.45 },
  { id: 'palm', group: 'garden', en: 'palm tree', tr: 'palmiye', price: 15, r: 0.5 },
  { id: 'mushrooms', group: 'garden', en: 'mushrooms', tr: 'mantarlar', price: 12, r: 0.28 },
  { id: 'vegetables', group: 'garden', en: 'vegetable garden', tr: 'sebze bahçesi', price: 18, r: 0.55 },
  { id: 'appletree', group: 'garden', en: 'apple tree', tr: 'elma ağacı', price: 25, r: 0.5 },
  { id: 'beehive', group: 'garden', en: 'beehive', tr: 'arı kovanı', price: 40, r: 0.28 },
  { id: 'fence', group: 'street', en: 'fence', tr: 'çit', price: 8, r: 0.3 },
  { id: 'barrel', group: 'street', en: 'barrel', tr: 'varil', price: 6, r: 0.22 },
  { id: 'crate', group: 'street', en: 'crate', tr: 'kasa', price: 6, r: 0.22 },
  { id: 'hydrant', group: 'street', en: 'fire hydrant', tr: 'yangın musluğu', price: 10, r: 0.18 },
  { id: 'wheelbarrow', group: 'street', en: 'wheelbarrow', tr: 'el arabası', price: 12, r: 0.32 },
  { id: 'flag', group: 'street', en: 'flag', tr: 'bayrak', price: 12, r: 0.2 },
  { id: 'bench', group: 'street', en: 'bench', tr: 'bank', price: 15, r: 0.4 },
  { id: 'lamp', group: 'street', en: 'street lamp', tr: 'sokak lambası', price: 20, r: 0.2 },
  { id: 'sandcastle', group: 'fun', en: 'sandcastle', tr: 'kumdan kale', price: 18, r: 0.4 },
  { id: 'campfire', group: 'fun', en: 'campfire', tr: 'kamp ateşi', price: 25, r: 0.35 },
  { id: 'picnic', group: 'fun', en: 'picnic blanket', tr: 'piknik örtüsü', price: 28, r: 0.55 },
  { id: 'umbrella', group: 'fun', en: 'beach umbrella', tr: 'plaj şemsiyesi', price: 30, r: 0.5 },
  { id: 'gazebo', group: 'fun', en: 'gazebo', tr: 'çardak', price: 40, r: 0.6 },
  { id: 'swing', group: 'fun', en: 'swing', tr: 'salıncak', price: 60, r: 0.6 },
  { id: 'taxi', group: 'fun', en: 'taxi', tr: 'taksi', price: 80, r: 0.6 },
  { id: 'boat', group: 'fun', en: 'sailboat', tr: 'yelkenli', price: 90, r: 1, sea: true },
  { id: 'balloon', group: 'fun', en: 'hot-air balloon', tr: 'sıcak hava balonu', price: 110, r: 0.6 },
  { id: 'fountain', group: 'fun', en: 'fountain', tr: 'çeşme', price: 120, r: 0.7 },
  { id: 'treehouse', group: 'fun', en: 'tree house', tr: 'ağaç ev', price: 150, r: 0.7 },
  { id: 'carousel', group: 'fun', en: 'carousel', tr: 'atlıkarınca', price: 200, r: 0.85 },
  { id: 'ferris', group: 'fun', en: 'Ferris wheel', tr: 'dönme dolap', price: 250, r: 0.95 },
  { id: 'rabbit', group: 'animals', en: 'rabbit', tr: 'tavşan', price: 40, r: 0.24 },
  { id: 'duck', group: 'animals', en: 'duck', tr: 'ördek', price: 45, r: 0.24 },
  { id: 'cat', group: 'animals', en: 'cat', tr: 'kedi', price: 55, r: 0.26 },
  { id: 'dog', group: 'animals', en: 'dog', tr: 'köpek', price: 70, r: 0.3 },
  { id: 'snowman', group: 'winter', en: 'snowman', tr: 'kardan adam', price: 25, r: 0.35 },
  { id: 'sled', group: 'winter', en: 'sled', tr: 'kızak', price: 30, r: 0.35 },
  { id: 'xmastree', group: 'winter', en: 'Christmas tree', tr: 'yılbaşı ağacı', price: 45, r: 0.5 },
  { id: 'igloo', group: 'winter', en: 'igloo', tr: 'buzdan ev', price: 60, r: 0.7 },
]
// Presents of the residents (see residents.js). They are not sold.
export const GIFTS = [
  { id: 'mailbox', en: 'mailbox', tr: 'posta kutusu', r: 0.2 },
  { id: 'icecream', en: 'giant ice cream', tr: 'dev dondurma', r: 0.3 },
  { id: 'signpost', en: 'signpost', tr: 'yön tabelası', r: 0.22 },
  { id: 'plane', en: 'plane', tr: 'uçak', r: 0.7 },
  { id: 'clock', en: 'street clock', tr: 'sokak saati', r: 0.22 },
  { id: 'trophy', en: 'trophy', tr: 'kupa', r: 0.3 },
  { id: 'globe', en: 'globe', tr: 'yerküre', r: 0.35 },
  { id: 'robot', en: 'robot', tr: 'robot', r: 0.3 },
  { id: 'easel', en: 'easel', tr: 'ressam sehpası', r: 0.32 },
  { id: 'birdhouse', en: 'birdhouse', tr: 'kuş evi', r: 0.22 },
  { id: 'doghouse', en: 'doghouse', tr: 'köpek kulübesi', r: 0.42 },
  { id: 'heart', en: 'heart statue', tr: 'kalp heykeli', r: 0.35 },
  { id: 'piano', en: 'piano', tr: 'piyano', r: 0.45 },
  { id: 'goal', en: 'football goal', tr: 'futbol kalesi', r: 0.6 },
  { id: 'camera', en: 'film camera', tr: 'film kamerası', r: 0.32 },
  { id: 'giftbox', en: 'gift box', tr: 'hediye kutusu', r: 0.35 },
]
export const ALL_DECOR = [...DECOR, ...GIFTS] // the order of the pictures in src/assets/decor.webp
export const DECOR_MAX = 80 // so many may stand on the island, which keeps it quick on a phone

const byId = new Map(ALL_DECOR.map((d) => [d.id, d]))
export const decorKind = (id) => byId.get(id)

// Everything that was bought, oldest first. A kind this version does not know yet is left alone.
export const decorOf = (profile) =>
  Object.entries(profile.village?.decor ?? {})
    .filter(([, d]) => byId.has(d.kind))
    .map(([id, d]) => ({ id, ...d }))
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
export const standing = (profile) => decorOf(profile).filter((d) => d.out)
export const stored = (profile) => decorOf(profile).filter((d) => !d.out)

const round = (n) => Math.round(n * 100) / 100
const put = (profile, id, d) => ({ ...profile, village: { ...profile.village, decor: { ...profile.village.decor, [id]: d } } })
const place = ({ x, z, turn }) => ({ x: round(x), z: round(z), turn: round(turn), out: true })

// Buys one and puts it at `spot` ({ x, z, turn }). Returns the same object when that is not possible.
export function buyDecor(profile, id, kind, spot, now = Date.now()) {
  const d = byId.get(kind)
  if (!profile.village || !d || !onSale(d, now) || profile.village.decor?.[id] || d.price > coinsOf(profile) || standing(profile).length >= DECOR_MAX) return profile
  return put(profile, id, { kind, price: d.price, at: now, ...place(spot), moved: now })
}

export function moveDecor(profile, id, spot, now = Date.now()) {
  const d = profile.village?.decor?.[id]
  if (!d || (!d.out && standing(profile).length >= DECOR_MAX)) return profile
  return put(profile, id, { ...d, ...place(spot), moved: now })
}

export function storeDecor(profile, id, now = Date.now()) {
  const d = profile.village?.decor?.[id]
  return d?.out ? put(profile, id, { ...d, out: false, moved: now }) : profile
}
