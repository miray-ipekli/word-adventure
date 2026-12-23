// Copies the drawings the game needs into public/words/ after src/data/pictures.js changes.
//   npm pack @lobehub/fluent-emoji-3d   (outside this project), unpack it, then
//   node scripts/word-pictures.mjs <unpacked folder>/package/assets
// Drawings no word uses any more are removed.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { ALL_ITEMS } from '../src/data/topics.js'
import { pictureFile, pictureOf } from '../src/data/pictures.js'

const from = process.argv[2]
if (!from || !existsSync(from)) throw new Error('Give the folder with the drawings (see the top of this file).')
const to = join(import.meta.dirname, '..', 'public', 'words')
const need = new Set(ALL_ITEMS.map((w) => `${pictureFile(pictureOf(w))}.webp`))
const missing = [...need].filter((f) => !existsSync(join(from, f)))
if (missing.length) throw new Error(`No drawing for: ${missing.join(', ')}`)
mkdirSync(to, { recursive: true })
for (const f of readdirSync(to)) if (f.endsWith('.webp') && !need.has(f)) rmSync(join(to, f))
for (const f of need) copyFileSync(join(from, f), join(to, f))
console.log(`${need.size} drawings in public/words`)
