// How the explorer's own character looks, saved as one short text like "@213040021100000".
// It is used as the avatar, so everybody sees it on the start screen and in the family, and it fits the
// 16 characters the database allows for one. Each letter is a number (0-9, a-z) for one line of LOOK.
// Only ever add choices at the end of a list, or saved characters change their looks. The text is full now:
// there is no room for another line.
const SIGN = '@'

export const SKINS = ['#ffe0c7', '#fbd0ae', '#f0b98d', '#dba070', '#c08254', '#9a6440', '#74482f', '#54331f']
export const HAIRS = ['#2b211e', '#4a2f22', '#74472a', '#a56a36', '#d59a45', '#f1cf77', '#c4502c', '#8d2f2a', '#a9a6a8', '#f08bb4', '#4f8fe0', '#8a62d6']
export const EYES = ['#5b3a24', '#8a6a35', '#3f7a45', '#2f74b8', '#6b7a88', '#6a4fa3']
export const DYES = ['#e5533d', '#f28c28', '#f6c02c', '#5fb548', '#1f9e8f', '#2f86d6', '#28407f', '#7f5bd0', '#e8649c', '#8a5a3a', '#4b4f5c', '#f4efe6']

// `parts` are names of models in public/models/hero.glb; null means nothing.
// `colors` is the list of colours for a line.
export const LOOK = [
  { id: 'skin', tab: 'face', name: 'Skin', colors: SKINS },
  { id: 'eyes', tab: 'face', name: 'Eyes', colors: EYES },
  { id: 'face', tab: 'face', name: 'On the face', parts: [null, 'face_freckles', 'face_glasses', 'face_shades', 'face_hearts'], names: ['Nothing', 'Freckles', 'Glasses', 'Sunglasses', 'Heart glasses'] },
  { id: 'hair', tab: 'hair', name: 'Hair', parts: [null, 'hair_short', 'hair_messy', 'hair_bob', 'hair_long', 'hair_ponytail', 'hair_buns', 'hair_curly', 'hair_braids', 'hair_side', 'hair_wavy', 'hair_pigtails', 'hair_topbun', 'hair_spiky', 'hair_afro'], names: ['No hair', 'Short', 'Messy', 'Bob', 'Long', 'Ponytail', 'Buns', 'Curly', 'Braids', 'Side parting', 'Wavy', 'Pigtails', 'Top bun', 'Spiky', 'Afro'] },
  { id: 'hairColor', tab: 'hair', name: 'Hair colour', colors: HAIRS },
  { id: 'top', tab: 'clothes', name: 'Top', parts: ['top_tee', 'top_stripes', 'top_hoodie', 'top_jacket', 'top_dress', 'top_raincoat', 'top_shirt', 'top_jumper', 'top_football'], names: ['T-shirt', 'Striped shirt', 'Hoodie', 'Jacket', 'Dress', 'Raincoat', 'Shirt', 'Jumper', 'Football shirt'] },
  { id: 'topColor', tab: 'clothes', name: 'Colour of the top', colors: DYES },
  { id: 'bottom', tab: 'clothes', name: 'Bottom', parts: ['bottom_trousers', 'bottom_shorts', 'bottom_skirt', 'bottom_dungarees', 'bottom_jeans', 'bottom_leggings'], names: ['Trousers', 'Shorts', 'Skirt', 'Dungarees', 'Jeans', 'Leggings'] },
  { id: 'bottomColor', tab: 'clothes', name: 'Colour of the bottom', colors: DYES },
  { id: 'shoesColor', tab: 'clothes', name: 'Colour of the shoes', colors: DYES },
  { id: 'hat', tab: 'extras', name: 'On the head', parts: [null, 'hat_cap', 'hat_beanie', 'hat_scarf', 'hat_bow', 'hat_straw', 'hat_crown', 'hat_pirate', 'hat_headphones', 'hat_flowers', 'hat_cat'], names: ['Nothing', 'Cap', 'Woolly hat', 'Headscarf', 'Bow', 'Straw hat', 'Crown', 'Pirate hat', 'Headphones', 'Flower crown', 'Cat ears'] },
  { id: 'hatColor', tab: 'extras', name: 'Colour of the extras', colors: DYES },
  { id: 'back', tab: 'extras', name: 'On the back', parts: [null, 'back_backpack', 'back_cape', 'back_wings', 'back_guitar', 'back_balloon'], names: ['Nothing', 'Backpack', 'Cape', 'Butterfly wings', 'Guitar', 'Balloon'] },
  { id: 'mood', tab: 'face', name: 'Mood', parts: ['mood_smile', 'mood_grin', 'mood_laugh', 'mood_wink', 'mood_surprised', 'mood_cheeky', 'mood_cool', 'mood_sleepy'], names: ['Smiling', 'Very happy', 'Laughing', 'Winking', 'Surprised', 'Cheeky', 'Cool', 'Sleepy'] },
  { id: 'shoes', tab: 'clothes', name: 'Shoes', parts: ['shoes', 'shoes_boots', 'shoes_wellies', 'shoes_sandals', 'shoes_slippers'], names: ['Trainers', 'Boots', 'Wellies', 'Sandals', 'Bunny slippers'] },
]
export const LOOK_TABS = [
  { id: 'face', name: 'Face', icon: '🙂', lines: ['mood', 'skin', 'eyes', 'face'] },
  { id: 'hair', name: 'Hair', icon: '💇', lines: ['hair', 'hairColor'] },
  { id: 'clothes', name: 'Clothes', icon: '👕', lines: ['top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoesColor'] },
  { id: 'extras', name: 'Extras', icon: '🎒', lines: ['hat', 'hatColor', 'back'] },
]
export const linesOf = (tab) => LOOK_TABS.find((x) => x.id === tab).lines.map((id) => LOOK.find((l) => l.id === id))

const choices = (line) => (line.colors ?? line.parts).length

export const isLook = (avatar) => typeof avatar === 'string' && avatar.startsWith(SIGN)

// The numbers of a saved look. Anything unknown (from a newer version) becomes the first choice.
export function readLook(text) {
  return Object.fromEntries(
    LOOK.map((line, i) => {
      const n = isLook(text) ? parseInt(text[i + 1], 36) : 0
      return [line.id, n < choices(line) ? n : 0]
    }),
  )
}

export const writeLook = (look) => SIGN + LOOK.map((line) => (look[line.id] ?? 0).toString(36)).join('')

export const changeLook = (text, id, n) => writeLook({ ...readLook(text), [id]: n })

// The same look with one more part on, and the tab where that part is found.
const lineOf = (part) => LOOK.find((l) => l.parts?.includes(part))
export const wearing = (text, part) => changeLook(text, lineOf(part).id, lineOf(part).parts.indexOf(part))
export const tabOf = (part) => lineOf(part).tab

// `has` tells which parts may be used.
export function randomLook(rnd = Math.random, has = () => true) {
  const pick = (n) => Math.floor(rnd() * n)
  const some = (line) => {
    const list = [...Array(choices(line)).keys()].filter((n) => !line.parts?.[n] || has(line.parts[n]))
    return list[pick(list.length)]
  }
  const look = Object.fromEntries(LOOK.map((line) => [line.id, some(line)]))
  // Mostly natural hair colours, always some hair, and not everything at once.
  look.hair = 1 + pick(LOOK.find((l) => l.id === 'hair').parts.length - 1)
  look.hairColor = pick(rnd() < 0.85 ? 9 : 12)
  if (rnd() < 0.6) look.face = 0
  if (rnd() < 0.6) look.hat = 0
  while (look.bottomColor === look.topColor) look.bottomColor = pick(DYES.length)
  return writeLook(look)
}

// Ready-made characters for explorers from the time of the animals and photos, who have not made one yet.
const READY = ['@100912546000000', '@210b2481b702010', '@300701016b00023', '@031a67422900001', '@500e00235000010', '@120d4334a100060', '@412c1675ab00000', '@200220114610050', '@60080275a200102', '@140331837848030']

// The character of an explorer. Everybody has one; without an own one it is always the same ready-made one.
export function lookOf({ avatar, look, id = '' }) {
  if (isLook(avatar)) return avatar
  if (isLook(look)) return look
  return READY[[...String(id)].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) % 9973, 7) % READY.length]
}
