// Shrinks a photo of a real sky (an .hdr file of 1024 x 512) to the light of the island:
//   node scripts/sky-light.mjs <sky.hdr>   ->   public/models/sky.hdr
// Used: kloofendal_48d_partly_cloudy_puresky from polyhaven.com (CC0).
import fs from 'node:fs'

const file = fs.readFileSync(process.argv[2])
const head = file.indexOf('\n\n') + 2
const line = file.indexOf('\n', head)
const [, h, w] = /-Y (\d+) \+X (\d+)/.exec(file.subarray(head, line).toString()).map(Number)
const rgbe = new Uint8Array(w * h * 4)
let at = line + 1
for (let y = 0; y < h; y++) {
  at += 4 // every row starts with 2, 2 and its width
  for (let c = 0; c < 4; c++)
    for (let x = 0; x < w; ) {
      let n = file[at++]
      if (n > 128) {
        n -= 128
        for (const v = file[at++]; n--; x++) rgbe[(y * w + x) * 4 + c] = v
      } else for (; n--; x++) rgbe[(y * w + x) * 4 + c] = file[at++]
    }
}
const [W, H] = [256, 128]
const step = w / W
const out = Buffer.alloc(W * H * 4)
let best = { l: 0 }
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const sum = [0, 0, 0]
    for (let j = 0; j < step; j++)
      for (let i = 0; i < step; i++) {
        const k = ((y * step + j) * w + x * step + i) * 4
        const f = rgbe[k + 3] ? 2 ** (rgbe[k + 3] - 136) : 0
        for (let c = 0; c < 3; c++) sum[c] += (rgbe[k + c] * f) / step ** 2
      }
    const l = Math.max(...sum)
    if (l > best.l) best = { l, u: (x + 0.5) / W, v: (y + 0.5) / H }
    // The sun of the island is a lamp of its own, so its share is taken out here.
    const k = l > 6 ? 6 / l : 1
    const e = l > 1e-6 ? Math.ceil(Math.log2(l * k) + 1e-6) : -128
    out.set([...sum.map((s) => Math.min(255, Math.floor((s * k * 256) / 2 ** e))), e + 128], (y * W + x) * 4)
  }
fs.writeFileSync('public/models/sky.hdr', Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`), out]))
console.log('public/models/sky.hdr', Math.round(fs.statSync('public/models/sky.hdr').size / 1024) + ' KB', 'sun at', best)
