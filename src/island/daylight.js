// The light of the hour: morning, day, evening and night, as numbers. `now` is the light that is on; the
// lamps, the sky, the sea and the film all read it, so they always tell the same time.
import * as THREE from 'three'

// hour, direction of the sun (at night the moon), its colour and strength, the light from the sky and from
// the ground, how much the photographed sky adds, the colour of the air, the glow around a low sun, the
// brightness of the sea and of unlit things (snow, smoke, foam), lamps 0-1, stars 0-1, and the film.
const KEYS = [
  { hour: 5.25, dir: [-14, 30, 18], sun: 0xa9c1ff, power: 1.25, sky: 0x6f8fe0, ground: 0x47527e, fill: 0.85, photo: 0.22, air: [0.05, 0.085, 0.19], glow: [0, 0, 0], sea: [0.1, 0.17, 0.32], lit: [0.42, 0.5, 0.74], lamp: 1, stars: 1, low: [0.96, 1, 1.12], high: [1, 1, 1], color: 1.08 },
  { hour: 6.75, dir: [30, 14, 14], sun: 0xffc9a0, power: 1.9, sky: 0xd6dcff, ground: 0xc9a58a, fill: 0.95, photo: 0.6, air: [0.72, 0.74, 0.86], glow: [0.75, 0.36, 0.16], sea: [0.72, 0.7, 0.78], lit: [0.9, 0.84, 0.86], lamp: 0.35, stars: 0, low: [1, 0.99, 1.03], high: [1.02, 0.99, 0.97], color: 1.02 },
  { hour: 9, day: true },
  { hour: 16.5, day: true },
  { hour: 18.25, dir: [-30, 15, 16], sun: 0xffb070, power: 2.3, sky: 0xffdcc4, ground: 0xb98f7a, fill: 0.9, photo: 0.6, air: [0.68, 0.58, 0.64], glow: [1.25, 0.5, 0.16], sea: [0.74, 0.62, 0.66], lit: [0.95, 0.82, 0.76], lamp: 0.6, stars: 0, low: [1.02, 0.97, 1.03], high: [1.03, 0.99, 0.95], color: 1.04 },
  { hour: 19.75, dir: [-24, 18, 17], sun: 0xc9a2dc, power: 1.1, sky: 0x9c93d8, ground: 0x6a5c80, fill: 0.85, photo: 0.32, air: [0.2, 0.19, 0.36], glow: [0.42, 0.16, 0.18], sea: [0.28, 0.28, 0.44], lit: [0.6, 0.56, 0.72], lamp: 1, stars: 0.35, low: [0.98, 0.98, 1.09], high: [1, 0.99, 1], color: 1.06 },
]
const DAY = { dir: [18, 32, 16], sun: 0xfff0d2, power: 2.5, sky: 0xe8f8ff, ground: 0xc9b98a, fill: 1.1, photo: 1, air: [1, 1, 1], glow: [0, 0, 0], sea: [1, 1, 1], lit: [1, 1, 1], lamp: 0, stars: 0, low: [1, 1, 1], high: [1, 1, 1], color: 1 }
export const NOON = 12

const COLORS = ['sun', 'sky', 'ground']
const vec = (list) => new THREE.Vector3(...list)
const ready = [...KEYS, { ...KEYS[0], hour: 21.25 }].map(({ hour, day, ...k }) => {
  const look = day ? DAY : k
  return { hour, look: Object.fromEntries(Object.entries(look).map(([name, v]) => [name, name === 'dir' ? vec(v).normalize() : COLORS.includes(name) ? new THREE.Color(v) : Array.isArray(v) ? vec(v) : v])) }
})

// The light at an hour from 0 to 24 (6.5 is half past six).
export function lightAt(hour) {
  const at = ready.findIndex((k) => k.hour > hour)
  if (at < 1) return copy(ready[0].look) // after the evening and before the morning it is night
  const [a, b] = [ready[at - 1], ready[at]]
  const t = (hour - a.hour) / (b.hour - a.hour)
  const out = copy(a.look)
  for (const [name, to] of Object.entries(b.look)) {
    if (typeof to === 'number') out[name] += (to - out[name]) * t
    else out[name].lerp(to, t)
  }
  out.dir.normalize()
  return out
}
const copy = (look) => Object.fromEntries(Object.entries(look).map(([name, v]) => [name, v.clone?.() ?? v]))

export const hourOf = (date = new Date()) => date.getHours() + date.getMinutes() / 60

export const now = lightAt(NOON)

// The same values for the shaders. They are shared: a new hour reaches all of them at once.
export const uniforms = {
  uSun: { value: now.dir },
  uAir: { value: now.air },
  uGlowLow: { value: now.glow },
  uSea: { value: now.sea },
  uLit: { value: now.lit },
  uLamp: { value: 0 },
  uStars: { value: 0 },
}

export function setHour(hour) {
  for (const [name, v] of Object.entries(lightAt(hour))) {
    if (typeof v === 'number') now[name] = v
    else now[name].copy(v)
  }
  uniforms.uLamp.value = now.lamp
  uniforms.uStars.value = now.stars
}
