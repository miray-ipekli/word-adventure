// How the explorer's own character looks, saved as one short text like "@2130400211000".
// It is used as the avatar, so everybody sees it on the start screen and in the family, and it fits the
// 16 characters the database allows for one. Each letter is a number (0-9, a-z) for one line of LOOK.
// Only ever add choices at the end of a list, or saved characters change their looks.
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
  { id: 'hair', tab: 'hair', name: 'Hair', parts: [null, 'hair_short', 'hair_messy', 'hair_bob', 'hair_long', 'hair_ponytail', 'hair_buns', 'hair_curly', 'hair_braids'], names: ['No hair', 'Short', 'Messy', 'Bob', 'Long', 'Ponytail', 'Buns', 'Curly', 'Braids'] },
  { id: 'hairColor', tab: 'hair', name: 'Hair colour', colors: HAIRS },
  { id: 'top', tab: 'clothes', name: 'Top', parts: ['top_tee', 'top_stripes', 'top_hoodie', 'top_jacket', 'top_dress', 'top_raincoat'], names: ['T-shirt', 'Striped shirt', 'Hoodie', 'Jacket', 'Dress', 'Raincoat'] },
  { id: 'topColor', tab: 'clothes', name: 'Colour of the top', colors: DYES },
  { id: 'bottom', tab: 'clothes', name: 'Bottom', parts: ['bottom_trousers', 'bottom_shorts', 'bottom_skirt', 'bottom_dungarees'], names: ['Trousers', 'Shorts', 'Skirt', 'Dungarees'] },
  { id: 'bottomColor', tab: 'clothes', name: 'Colour of the bottom', colors: DYES },
  { id: 'shoesColor', tab: 'clothes', name: 'Shoes', colors: DYES },
  { id: 'hat', tab: 'extras', name: 'On the head', parts: [null, 'hat_cap', 'hat_beanie', 'hat_scarf', 'hat_bow', 'hat_straw', 'hat_crown', 'hat_pirate', 'hat_headphones', 'hat_flowers', 'hat_cat'], names: ['Nothing', 'Cap', 'Woolly hat', 'Headscarf', 'Bow', 'Straw hat', 'Crown', 'Pirate hat', 'Headphones', 'Flower crown', 'Cat ears'] },
  { id: 'hatColor', tab: 'extras', name: 'Colour of the extras', colors: DYES },
  { id: 'back', tab: 'extras', name: 'On the back', parts: [null, 'back_backpack', 'back_cape', 'back_wings', 'back_guitar', 'back_balloon'], names: ['Nothing', 'Backpack', 'Cape', 'Butterfly wings', 'Guitar', 'Balloon'] },
]
export const LOOK_TABS = [
  { id: 'face', name: 'Face', icon: '🙂' },
  { id: 'hair', name: 'Hair', icon: '💇' },
  { id: 'clothes', name: 'Clothes', icon: '👕' },
  { id: 'extras', name: 'Extras', icon: '🎒' },
]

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
  look.hair = 1 + pick(8)
  look.hairColor = pick(rnd() < 0.85 ? 9 : 12)
  if (rnd() < 0.6) look.face = 0
  if (rnd() < 0.6) look.hat = 0
  while (look.bottomColor === look.topColor) look.bottomColor = pick(DYES.length)
  return writeLook(look)
}

// The character of an explorer, also while an animal or a photo is the profile picture. Null when there is none.
export const lookOf = (profile) => (isLook(profile.avatar) ? profile.avatar : isLook(profile.look) ? profile.look : null)
