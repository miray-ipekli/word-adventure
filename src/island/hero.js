// Puts the explorer's own character together: takes the chosen parts out of public/models/hero.glb
// (scripts/blender-hero.py), paints them, and joins them to ONE mesh on the skeleton of the residents.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DYES, EYES, HAIRS, LOOK, readLook, SKINS } from '../lib/look.js'

export const HERO = `${import.meta.env.BASE_URL}models/hero.glb`

// The joints in the T-pose the parts were modelled in, the same as in the residents' skeleton.
export const JOINTS = {
  hips: [0, 0.406, 0],
  spine: [0, 0.598, 0],
  chest: [0, 0.973, 0],
  head: [0, 1.241, 0],
  ...Object.fromEntries(
    [['l', 1], ['r', -1]].flatMap(([s, k]) => [
      [`upperarm.${s}`, [k * 0.212, 1.107, 0]],
      [`lowerarm.${s}`, [k * 0.454, 1.107, -0.014]],
      [`hand.${s}`, [k * 0.787, 1.107, 0]],
      [`upperleg.${s}`, [k * 0.171, 0.519, 0]],
      [`lowerleg.${s}`, [k * 0.171, 0.292, 0.008]],
      [`foot.${s}`, [k * 0.171, 0.145, -0.019]],
    ]),
  ),
}
const PARENT = { spine: 'hips', chest: 'spine', head: 'chest', upperarm: 'chest', lowerarm: 'upperarm', hand: 'lowerarm', upperleg: 'hips', lowerleg: 'upperleg', foot: 'lowerleg' }
export const parentOf = (name) => {
  const [bone, side] = name.split('.')
  const up = PARENT[bone]
  return up && (side && !['chest', 'hips'].includes(up) ? `${up}.${side}` : up)
}
const NAMES = Object.keys(JOINTS)
// three.js takes the dots out of the names in a file.
const plain = (name) => name.replace('.', '')

const HEAD = { y: 1.63, z: -0.012, size: [0.47, 0.44, 0.43], round: 2.35 }
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Which bones hold a point, as [[name, weight], …] with at most four.
function holds(part, x, y) {
  const s = x > 0 ? '.l' : '.r'
  const ax = Math.abs(x)
  if (/^(head|hair|hat|face|mood)/.test(part)) {
    // long hair and the ends of a headscarf lie on the shoulders
    const k = part === 'head' ? step(1.12, 1.2, y) : step(0.95, 1.3, y)
    return [['head', k], ['chest', 1 - k]]
  }
  if (part.startsWith('back')) return [['chest', 1]]
  if (part.startsWith('shoes') || part === 'legs' || (part.startsWith('bottom') && part !== 'bottom_skirt' && y < 0.52)) {
    const hip = part.startsWith('bottom') ? step(0.4, 0.52, y) : 0
    const knee = 1 - step(0.25, 0.34, y)
    const foot = part.startsWith('shoes') ? 1 - step(0.15, 0.2, y) : 0
    return [['hips', hip], [`upperleg${s}`, (1 - hip) * (1 - knee)], [`lowerleg${s}`, (1 - hip) * knee * (1 - foot)], [`foot${s}`, (1 - hip) * knee * foot]]
  }
  if (part === 'bottom_skirt' || ((part === 'top_dress' || part === 'top_raincoat') && y < 0.56 && ax < 0.45)) {
    const leg = (1 - step(0.26, 0.54, y)) * 0.55
    const left = step(-0.16, 0.16, x)
    return [['hips', 1 - leg], ['upperleg.l', leg * left], ['upperleg.r', leg * (1 - left)]]
  }
  if (ax > 0.15 && y > 0.95 && !part.startsWith('bottom')) {
    const arm = step(0.15, 0.27, ax)
    const elbow = step(0.4, 0.51, ax)
    const wrist = step(0.7, 0.76, ax)
    return [['chest', 1 - arm], [`upperarm${s}`, arm * (1 - elbow)], [`lowerarm${s}`, arm * elbow * (1 - wrist)], [`hand${s}`, arm * elbow * wrist]]
  }
  const up = step(0.68, 0.95, y)
  const low = 1 - step(0.45, 0.6, y)
  return [['hips', low], ['spine', (1 - low) * (1 - up)], ['chest', (1 - low) * up]]
}

const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k)
function paints(look) {
  const skin = SKINS[look.skin]
  const hair = HAIRS[look.hairColor]
  const top = DYES[look.topColor]
  const bottom = DYES[look.bottomColor]
  const hat = DYES[look.hatColor]
  const shoes = DYES[look.shoesColor]
  const light = (c) => new THREE.Color(c).getHSL({}).l > 0.55
  const other = (c) => (light(c) ? mix(c, '#5a3a30', 0.3) : mix(c, '#ffffff', 0.38))
  return {
    skin, hair, top, bottom, hat, eye: mix(EYES[look.eyes], '#ffffff', 0.12), shoes, shoesTrim: other(shoes),
    eyeInk: '#1d1418', eyeWhite: '#ffffff', mouthIn: '#7a1f28', tongue: '#f0707c',
    brow: mix(hair, '#2b1a14', 0.35), blush: mix(skin, '#ff4a4a', 0.42), mouth: mix(skin, '#6e1a1a', 0.78), freckle: mix(skin, '#7a3a1a', 0.5),
    trim: other(top), hem: other(bottom), hatTrim: other(hat), pack: hat, packTrim: other(hat),
    white: '#fffaf2', ink: '#241a1c', metal: '#f2c14e', frame: '#2c2a33', lens: '#3a4a66', straw: '#ecc46a', gold: '#ffc53a', leaf: '#4f9e3c', wood: '#d99a4e', brown: '#7a4a2a',
  }
}

// The names of the models for a look.
export function partsOf(look) {
  const name = Object.fromEntries(LOOK.filter((l) => l.parts).map((l) => [l.id, l.parts[look[l.id]]]))
  const dress = name.top === 'top_dress' || name.top === 'top_raincoat'
  // under a dress: bare legs, or trousers
  const bottom = dress && name.bottom === 'bottom_dungarees' ? 'bottom_trousers' : dress && name.bottom === 'bottom_skirt' ? null : name.bottom
  const scarf = name.hat === 'hat_scarf'
  return ['head', name.mood, 'hands', name.shoes, 'legs', 'arms', name.top, bottom, scarf ? null : name.hair, name.hat, name.face, name.back].filter(Boolean)
}

// How low these hats sit.
const FLAT = { hat_cap: 1.8, hat_beanie: 1.74, hat_straw: 1.8, hat_pirate: 1.8, hat_headphones: 0, hat_cat: 0, hat_flowers: 0 }
// Below a cap or a woolly hat the hair lies flat on the head.
function flatten(p, hat) {
  const low = FLAT[hat]
  // a band or a wreath only presses the hair where it lies
  const k = low ? step(low - 0.06, low + 0.02, p.y) : hat === 'hat_flowers' ? 1 - step(0.06, 0.2, Math.abs(p.y - 1.88)) : 1 - step(0.13, 0.3, Math.abs(p.z))
  if (!k) return
  const { size, round } = HEAD
  const d = [p.x / size[0], (p.y - HEAD.y - 0.012) / size[1], (p.z - HEAD.z) / size[2]]
  const r = d.reduce((sum, v) => sum + Math.abs(v) ** round, 0) ** (1 / round)
  const max = 1.06
  if (r <= max) return
  const f = 1 + (max / r - 1) * k
  p.set(p.x * f, HEAD.y + 0.012 + d[1] * size[1] * f, HEAD.z + d[2] * size[2] * f)
}

// Tucks a top in: under dungarees, and into the waist of a skirt.
function tuck(p, bottom, much) {
  const k = bottom === 'bottom_dungarees' ? much * (1 - step(0.98, 1.1, p.y)) : much * (1 - step(0.62, 0.68, p.y))
  if (Math.abs(p.x) > 0.32 && p.y > 0.9) return // the arms
  p.x *= 1 - k
  p.z *= 1 - k
}

// The fourth number of a colour says how rough the thing is, so eyes and hair shine and cloth does not.
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
material.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vColor.a;')
}
const ROUGH = { hair: 0.46, eye: 0.16, eyeInk: 0.22, eyeWhite: 0.3, metal: 0.35, gold: 0.35, lens: 0.2, tongue: 0.45, skin: 0.66 }
const EYE_Y = 1.59

const normals = (from) => {
  const v = new THREE.Vector3()
  const out = new Float32Array(from.count * 3)
  for (let i = 0; i < from.count; i++) v.fromBufferAttribute(from, i).normalize().toArray(out, i * 3)
  return out
}

// The red of the cheeks takes the light like the face below it, so no edge shows.
const roundLike = (p) => {
  const { size, round, y } = HEAD
  const at = (v, s) => (Math.sign(v) * Math.abs(v / s) ** (round - 1)) / s
  return p.set(at(p.x, size[0]), at(p.y - y, size[1]), at(p.z, size[2])).normalize()
}

// One geometry with colours and bone weights. `bones` lists the names of the bones of the skeleton.
export function heroGeometry(scene, text, bones) {
  const look = readLook(text)
  const color = paints(look)
  const names = partsOf(look)
  const hat = names.find((n) => n in FLAT)
  const scarf = names.includes('hat_scarf')
  const pack = names.some((n) => n.startsWith('back'))
  const long = names.some((n) => ['bottom_trousers', 'bottom_dungarees', 'bottom_jeans'].includes(n))
  const waist = names.find((n) => n === 'bottom_dungarees' || n === 'bottom_skirt')
  // the file holds four skeletons, so three.js adds _1, _2 … to the names of the later ones
  const own = bones.map((b) => b.replace(/_\d+$/, ''))
  const index = Object.fromEntries(
    NAMES.map((n) => {
      const i = own.indexOf(plain(n))
      if (i < 0) throw new Error(`no bone ${n}`)
      return [n, i]
    }),
  )
  const p = new THREE.Vector3()
  const pieces = names.flatMap((name) => {
    const list = []
    scene.getObjectByName(name).traverse((o) => o.isMesh && list.push(o))
    return list.map((o) => {
      const from = o.geometry
      const n = from.attributes.position.count
      const g = new THREE.BufferGeometry()
      g.setIndex(from.index.clone())
      const position = new Float32Array(n * 3)
      const tint = new Float32Array(n * 4)
      const blink = new Float32Array(n * 3)
      const slot = o.material.name
      const rough = name === 'shoes_wellies' || name === 'top_raincoat' ? 0.4 : (ROUGH[slot] ?? 0.82)
      const cheek = slot === 'blush' && new THREE.Color(color.skin)
      const joints = new Uint16Array(n * 4)
      const weights = new Float32Array(n * 4)
      const c = new THREE.Color(color[o.material.name] ?? '#ff00ff')
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(from.attributes.position, i)
        if (hat && name.startsWith('hair')) flatten(p, hat)
        if (scarf && name === 'head') p.x = THREE.MathUtils.clamp(p.x, -0.44, 0.44) // the ears
        // a hood makes room for what is on the back
        if (pack && name.startsWith('top') && p.y > 0.93 && Math.abs(p.x) < 0.26) p.z = Math.max(p.z, -0.18)
        if (waist && name.startsWith('top')) tuck(p, waist, name === 'top_jumper' ? 0.21 : 0.12)
        if (long && name.startsWith('shoes_') && name !== 'shoes_slippers' && p.y > 0.13) {
          // high boots go into the trousers
          const k = 1 - 0.2 * step(0.13, 0.17, p.y)
          const leg = Math.sign(p.x) * 0.15
          p.set(leg + (p.x - leg) * k, p.y, p.z * k)
        }
        p.toArray(position, i * 3)
        const shade = from.attributes.color?.getX(i) ?? 1
        // shadows are a little warmer than the colour itself
        let [r, g, b] = [c.r * shade, c.g * shade ** 1.12, c.b * shade ** 1.1]
        if (cheek) [r, g, b] = ['r', 'g', 'b'].map((k) => cheek[k] + (c[k] - cheek[k]) * shade)
        if (slot === 'hair') {
          // the light lies on the hair like a ring, and the ends are lighter than the roots
          const up = from.attributes.normal.getY(i)
          const k = 0.86 + 0.16 * step(2, 1.2, p.y)
          const ring = 0.28 * Math.exp(-(((up - 0.62) / 0.17) ** 2)) * shade
          ;[r, g, b] = [r, g, b].map((v) => v * k + (0.25 * v ** 0.5 + 0.12) * ring)
        }
        tint.set([r, g, b, rough], i * 4)
        // closed eyes: everything of the open eye lies on one line
        if (slot.startsWith('eye')) blink.set([0, (EYE_Y - 0.03 - p.y) * 0.9, slot === 'eyeInk' ? 0 : -0.05], i * 3)
        holds(name, p.x, p.y).forEach(([bone, w], k) => {
          joints[i * 4 + k] = index[bone]
          weights[i * 4 + k] = w
        })
      }
      g.setAttribute('position', new THREE.BufferAttribute(position, 3))
      const normal = normals(from.attributes.normal)
      if (cheek) for (let i = 0; i < n; i++) roundLike(p.fromArray(position, i * 3)).toArray(normal, i * 3)
      g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
      g.setAttribute('color', new THREE.BufferAttribute(tint, 4))
      g.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4))
      g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
      g.morphTargetsRelative = true
      g.morphAttributes.position = [new THREE.BufferAttribute(blink, 3)]
      return g
    })
  })
  const all = mergeGeometries(pieces)
  pieces.forEach((g) => g.dispose())
  return all
}

// The character on the skeleton of a copied resident (`model`), whose own meshes go away.
export function dress(model, scene, text, before) {
  if (before) {
    before.geometry.dispose()
    before.geometry = heroGeometry(scene, text, before.skeleton.bones.map((b) => b.name))
    return before
  }
  const old = []
  let bound = null
  model.traverse((o) => {
    if (o.isMesh) old.push(o)
    if (o.isSkinnedMesh) bound ??= o
  })
  const { skeleton, bindMatrix, parent } = bound
  old.forEach((o) => o.removeFromParent())
  const mesh = new THREE.SkinnedMesh(heroGeometry(scene, text, skeleton.bones.map((b) => b.name)), material)
  mesh.bind(skeleton, bindMatrix)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  parent.add(mesh)
  return mesh
}

// The character standing still with the arms down, for pictures: needs no other file.
export function statue(scene, text) {
  const bones = Object.fromEntries(NAMES.map((n) => [n, Object.assign(new THREE.Bone(), { name: plain(n) })]))
  for (const n of NAMES) {
    const up = parentOf(n)
    const [a, b] = [JOINTS[n], up ? JOINTS[up] : [0, 0, 0]]
    bones[n].position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    if (up) bones[up].add(bones[n])
  }
  const list = NAMES.map((n) => bones[n])
  const mesh = new THREE.SkinnedMesh(heroGeometry(scene, text, list.map((b) => b.name)), material)
  mesh.add(bones.hips)
  bones.hips.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton(list))
  bones['upperarm.l'].rotation.z = -1.12
  bones['upperarm.r'].rotation.z = 1.12
  mesh.frustumCulled = false
  return mesh
}
