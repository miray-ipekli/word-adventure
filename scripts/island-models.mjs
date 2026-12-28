// Packs the 3D models the island uses into two small files in public/models/.
//
//   node scripts/island-models.mjs <folder with the unpacked KayKit packs>
//
// Packs (all CC0, github.com/KayKit-Game-Assets): Medieval Hexagon Pack 1.0, City Builder Bits 1.0 and
// Character Pack Adventures 1.0. Every model becomes one named node; models of a pack share one picture.
import fs from 'node:fs'
import path from 'node:path'

const TILES = ['tower_B', 'windmill', 'market', 'blacksmith', 'lumbermill', 'home_A', 'home_B', 'archeryrange', 'watermill', 'well', 'tower_A']
const COLORS = { market: 'yellow', home_A: 'red', windmill: 'red', lumbermill: 'green', home_B: 'blue', tower_B: 'blue', well: 'red', blacksmith: 'yellow', archeryrange: 'green', watermill: 'blue', tower_A: 'red' }
const STATIC = [
  ...TILES.map((name) => [`building_${name}_${COLORS[name]}`, name]),
  ['building_castle_yellow', 'castle'],
  ['building_home_B_yellow', 'home_C'],
  ...['A', 'C', 'D', 'E', 'G', 'H'].map((n) => [`building_${n}_withoutBase`, `city_${n}`]),
  ['flag_red', 'flag'],
  ...['building_stage_A', 'building_stage_B', 'building_stage_C', 'building_scaffolding', 'building_grain', 'building_dirt'].map((n) => [n, n.replace('building_', '')]),
  ...['tree_single_A', 'tree_single_B', 'rock_single_A', 'rock_single_C', 'rock_single_E', 'mountain_A_grass_trees', 'mountain_B_grass', 'hills_A_trees', 'hills_B', 'cloud_big', 'cloud_small'].map((n) => [n, n]),
  ...['fence_wood_straight', 'barrel', 'crate_A_big', 'crate_long_A', 'sack', 'resource_lumber', 'resource_stone', 'wheelbarrow', 'tent', 'streetlight', 'bush', 'car_taxi', 'firehydrant'].map((n) => [n, n]),
]
const PEOPLE = ['Mage', 'Rogue', 'Barbarian', 'Knight']
const MOVES = ['Idle', 'Walking_A', 'Cheer', 'Interact']
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]))
}

function open(file) {
  const raw = fs.readFileSync(file)
  if (file.endsWith('.glb')) {
    const length = raw.readUInt32LE(12)
    return { json: JSON.parse(raw.subarray(20, 20 + length)), bin: raw.subarray(20 + length + 8), dir: path.dirname(file) }
  }
  const json = JSON.parse(raw)
  return { json, bin: fs.readFileSync(path.join(path.dirname(file), decodeURIComponent(json.buffers[0].uri))), dir: path.dirname(file) }
}

class Pack {
  chunks = []
  size = 0
  images = new Map()
  json = { asset: { version: '2.0', generator: 'word-adventure' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{ magFilter: 9729, minFilter: 9987 }], accessors: [], bufferViews: [], animations: [], skins: [] }

  bytes(data) {
    const buf = Buffer.from(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength)
    const pad = (4 - (buf.length % 4)) % 4
    this.json.bufferViews.push({ buffer: 0, byteOffset: this.size, byteLength: buf.length })
    this.chunks.push(buf, Buffer.alloc(pad))
    this.size += buf.length + pad
    return this.json.bufferViews.length - 1
  }

  // Copies one list of numbers. Normals, texture positions and joint weights are stored in fewer bytes.
  accessor(src, index, use) {
    const a = src.json.accessors[index]
    const view = src.json.bufferViews[a.bufferView]
    const n = COMPONENTS[a.type]
    const Type = TYPES[a.componentType]
    const from = src.bin.byteOffset + (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
    const stride = view.byteStride ?? n * Type.BYTES_PER_ELEMENT
    const values = new Type(a.count * n)
    for (let i = 0; i < a.count; i++) {
      const row = new Type(src.bin.buffer.slice(from + i * stride, from + i * stride + n * Type.BYTES_PER_ELEMENT))
      values.set(row, i * n)
    }
    const out = { componentType: a.componentType, count: a.count, type: a.type }
    let data = values
    let byteStride
    if (use === 'NORMAL' && Type === Float32Array) {
      data = new Int8Array(a.count * 4)
      for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.round(values[i * 3 + k] * 127)
      Object.assign(out, { componentType: 5120, normalized: true })
      byteStride = 4
    } else if ((use === 'TEXCOORD_0' || use === 'WEIGHTS_0') && Type === Float32Array && values.every((v) => v >= 0 && v <= 1)) {
      data = Uint16Array.from(values, (v) => Math.round(v * 65535))
      Object.assign(out, { componentType: 5123, normalized: true })
    }
    if (a.min) Object.assign(out, { min: a.min, max: a.max })
    out.bufferView = this.bytes(data)
    if (byteStride) this.json.bufferViews[out.bufferView].byteStride = byteStride
    this.json.accessors.push(out)
    return this.json.accessors.length - 1
  }

  material(src, index) {
    const m = src.json.materials[index]
    const image = src.json.images[src.json.textures[m.pbrMetallicRoughness.baseColorTexture.index].source]
    let data
    if (image.uri) data = fs.readFileSync(path.join(src.dir, decodeURIComponent(image.uri)))
    else {
      const v = src.json.bufferViews[image.bufferView]
      data = src.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
    }
    const key = data.toString('base64')
    if (!this.images.has(key)) {
      this.json.images.push({ bufferView: this.bytes(data), mimeType: 'image/png' })
      this.json.textures.push({ source: this.json.images.length - 1, sampler: 0 })
      this.json.materials.push({ name: m.name, pbrMetallicRoughness: { baseColorTexture: { index: this.json.textures.length - 1 }, metallicFactor: 0, roughnessFactor: 0.9 } })
      this.images.set(key, this.json.materials.length - 1)
    }
    return this.images.get(key)
  }

  mesh(src, index) {
    const primitives = src.json.meshes[index].primitives.map((p) => {
      const attributes = {}
      for (const [name, i] of Object.entries(p.attributes)) if (/^(POSITION|NORMAL|TEXCOORD_0|JOINTS_0|WEIGHTS_0)$/.test(name)) attributes[name] = this.accessor(src, i, name)
      return { attributes, indices: this.accessor(src, p.indices), material: this.material(src, p.material) }
    })
    this.json.meshes.push({ primitives })
    return this.json.meshes.length - 1
  }

  // Adds a model as one node called `name`; `only` says which of its meshes to keep.
  add(src, name, { only = () => true, moves = [] } = {}) {
    const base = this.json.nodes.length
    const skins = this.json.skins.length
    src.json.nodes.forEach((n) => {
      const node = { ...n }
      delete node.extras
      if (node.children) node.children = node.children.map((c) => c + base)
      if (node.mesh != null) {
        if (only(n.name)) node.mesh = this.mesh(src, node.mesh)
        else {
          delete node.mesh
          delete node.skin
        }
      }
      if (node.skin != null) node.skin += skins
      this.json.nodes.push(node)
    })
    for (const s of src.json.skins ?? []) this.json.skins.push({ joints: s.joints.map((j) => j + base), inverseBindMatrices: this.accessor(src, s.inverseBindMatrices) })
    for (const a of src.json.animations ?? []) {
      if (!moves.includes(a.name)) continue
      const samplers = a.samplers.map((s) => ({ input: this.accessor(src, s.input), output: this.accessor(src, s.output), interpolation: s.interpolation }))
      this.json.animations.push({ name: `${name}:${a.name}`, samplers, channels: a.channels.map((c) => ({ sampler: c.sampler, target: { path: c.target.path, node: c.target.node + base } })) })
    }
    this.json.nodes.push({ name, children: src.json.scenes[0].nodes.map((n) => n + base) })
    this.json.scenes[0].nodes.push(this.json.nodes.length - 1)
  }

  save(file) {
    const json = { ...this.json, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], buffers: [{ byteLength: this.size }] }
    for (const k of ['animations', 'skins']) if (!json[k].length) delete json[k]
    let text = Buffer.from(JSON.stringify(json))
    text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')])
    const head = Buffer.alloc(20)
    head.write('glTF')
    head.writeUInt32LE(2, 4)
    head.writeUInt32LE(28 + text.length + this.size, 8)
    head.writeUInt32LE(text.length, 12)
    head.write('JSON', 16)
    const bin = Buffer.alloc(8)
    bin.writeUInt32LE(this.size, 0)
    bin.write('BIN\0', 4)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, Buffer.concat([head, text, bin, ...this.chunks]))
    console.log(file, Math.round(fs.statSync(file).size / 1024) + ' KB')
  }
}

const files = walk(process.argv[2])
const find = (name) => {
  const hit = files.find((f) => /^(.+)\.(gltf|glb)$/.exec(path.basename(f))?.[1] === name)
  if (!hit) throw new Error(`Model not found: ${name}`)
  return open(hit)
}

const island = new Pack()
for (const [file, name] of STATIC) island.add(find(file), name)
island.save('public/models/island.glb')

const people = new Pack()
// The bodies only: no swords, wands or shields on this island.
const body = (n) => /_(Body|Head|ArmLeft|ArmRight|LegLeft|LegRight|Hat|Helmet|Cape)$/.test(n)
for (const name of PEOPLE) people.add(find(name), name, { only: body, moves: MOVES })
people.save('public/models/people.glb')
