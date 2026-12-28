// Normal maps, made when the island opens instead of downloaded: small unevenness of sand, grass, snow,
// water and wood that only exists for the light. Every picture repeats without a seam.
import * as THREE from 'three'
import { random } from './terrain.js'

const PX = 256

// Smooth noise that repeats after `n` steps, on a square from 0 to 1.
function noise(seed, nx, ny = nx) {
  const rnd = random(seed)
  const grid = Float32Array.from({ length: nx * ny }, rnd)
  const soft = (t) => t * t * (3 - 2 * t)
  return (u, v) => {
    const x = u * nx
    const y = v * ny
    const i = Math.floor(x)
    const j = Math.floor(y)
    const a = soft(x - i)
    const b = soft(y - j)
    const at = (p, q) => grid[(((q % ny) + ny) % ny) * nx + (((p % nx) + nx) % nx)]
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  }
}

const HEIGHTS = {
  sand() {
    const [bend, soft, grain] = [noise(1, 4), noise(2, 9), noise(3, 90)]
    return (u, v) => (0.5 + 0.5 * Math.sin((v * 13 + bend(u, v) * 1.5) * Math.PI * 2)) * 0.5 * (0.3 + soft(u, v)) + grain(u, v) * 0.22
  },
  grass() {
    const [a, b, c] = [noise(4, 14), noise(5, 34), noise(6, 80)]
    return (u, v) => a(u, v) * 0.6 + b(u, v) * 0.5 + c(u, v) * 0.35
  },
  water() {
    const [a, b, c] = [noise(7, 6), noise(8, 13), noise(9, 29)]
    const ridge = (n) => 1 - Math.abs(n * 2 - 1)
    return (u, v) => ridge(a(u, v)) * 1.1 + ridge(b(u, v)) * 0.5 + c(u, v) * 0.16
  },
  wood() {
    const [bend, line, fine] = [noise(10, 3, 5), noise(11, 3, 26), noise(12, 7, 90)]
    return (u, v) => line(u, v + bend(u, v) * 0.05) * 0.8 + fine(u, v) * 0.4
  },
}

const made = {}
export function bump(kind, strength = 1) {
  if (made[kind]) return made[kind]
  const height = HEIGHTS[kind]()
  const h = new Float32Array(PX * PX)
  for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) h[j * PX + i] = height(i / PX, j / PX)
  const data = new Uint8Array(PX * PX * 4)
  const at = (i, j) => h[((j + PX) % PX) * PX + ((i + PX) % PX)]
  for (let j = 0; j < PX; j++)
    for (let i = 0; i < PX; i++) {
      const x = (at(i - 1, j) - at(i + 1, j)) * 6 * strength
      const y = (at(i, j - 1) - at(i, j + 1)) * 6 * strength
      const l = 127.5 / Math.hypot(x, y, 1)
      data.set([127.5 + x * l, 127.5 + y * l, 127.5 + l, 255], (j * PX + i) * 4)
    }
  const t = new THREE.DataTexture(data, PX, PX)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return (made[kind] = t)
}
