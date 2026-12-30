// Makes the model file of the character smaller: normals and shadows need only one byte per number.
//   node scripts/pack-hero.mjs <from Blender>.glb public/models/hero.glb
import fs from 'node:fs'

const [from, to] = process.argv.slice(2)
const raw = fs.readFileSync(from)
const length = raw.readUInt32LE(12)
const json = JSON.parse(raw.subarray(20, 20 + length))
const bin = raw.subarray(20 + length + 8)
const TYPES = { 5121: [Uint8Array, 255], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }
const COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }

function read(i) {
  const a = json.accessors[i]
  const v = json.bufferViews[a.bufferView]
  const [Type, max] = TYPES[a.componentType]
  const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0)
  const n = a.count * COUNT[a.type]
  if (v.byteStride && v.byteStride !== COUNT[a.type] * Type.BYTES_PER_ELEMENT) throw new Error('interleaved')
  return { a, max, size: COUNT[a.type], list: new Type(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + n * Type.BYTES_PER_ELEMENT)) }
}

const chunks = []
const views = []
const accessors = []
let size = 0
const add = (data, accessor, target) => {
  const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  views.push({ buffer: 0, byteOffset: size, byteLength: buf.length, target })
  accessors.push({ ...accessor, bufferView: views.length - 1 })
  const pad = Buffer.alloc((4 - (buf.length % 4)) % 4)
  chunks.push(buf, pad)
  size += buf.length + pad.length
  return accessors.length - 1
}

for (const mesh of json.meshes)
  for (const p of mesh.primitives) {
    const { POSITION, NORMAL, COLOR_0 } = p.attributes
    const position = read(POSITION)
    const normal = read(NORMAL)
    const color = read(COLOR_0)
    const index = read(p.indices)
    const n = position.a.count
    if (![...position.list, ...normal.list].every(Number.isFinite)) throw new Error(`${mesh.name} has broken points`)
    const small = new Int8Array(n * 4)
    const shade = new Uint8Array(n * 4)
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) small[i * 4 + k] = Math.round(normal.list[i * 3 + k] * 127)
      shade.fill(Math.round((color.list[i * color.size] / color.max) * 255), i * 4, i * 4 + 4)
    }
    // three bytes and one empty one, because every point has to start at a multiple of four
    p.attributes = {
      POSITION: add(position.list, { componentType: 5126, count: n, type: 'VEC3', min: position.a.min, max: position.a.max }, 34962),
      NORMAL: add(small, { componentType: 5120, normalized: true, count: n, type: 'VEC3' }, 34962),
      COLOR_0: add(shade, { componentType: 5121, normalized: true, count: n, type: 'VEC4' }, 34962),
    }
    views[accessors[p.attributes.NORMAL].bufferView].byteStride = 4
    const wide = index.list.some((i) => i > 65534)
    p.indices = add(wide ? Uint32Array.from(index.list) : Uint16Array.from(index.list), { componentType: wide ? 5125 : 5123, count: index.list.length, type: 'SCALAR' }, 34963)
  }

const out = { ...json, accessors, bufferViews: views, buffers: [{ byteLength: size }], extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'] }
let text = Buffer.from(JSON.stringify(out))
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)])
const head = (n, kind) => {
  const b = Buffer.alloc(8)
  b.writeUInt32LE(n, 0)
  b.writeUInt32LE(kind, 4)
  return b
}
const top = Buffer.alloc(12)
top.write('glTF')
top.writeUInt32LE(2, 4)
top.writeUInt32LE(12 + 8 + text.length + 8 + size, 8)
fs.writeFileSync(to, Buffer.concat([top, head(text.length, 0x4e4f534a), text, head(size, 0x004e4942), ...chunks]))
console.log(`${raw.length} -> ${fs.statSync(to).size}`)
