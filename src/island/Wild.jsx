// How the wild plants and the wreckage look, and the card to clear them. Each kind is one painted mesh, so a
// whole wild island is drawn in a few steps.
import { useMemo } from 'react'
import * as THREE from 'three'
import { useT } from '../lib/i18n.js'
import { box, join, material, TapAreas } from './Decor.jsx'
import { Card, Coins } from './Island.jsx'
import { Motes } from './Particles.jsx'
import { heightAt, random } from './terrain.js'
import { Copies } from './Things.jsx'
import { WILD, wildKind } from './wild.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
// A stalk that bends over, thick at the ground and thin at its end.
const stalk = (points, thick, sides = 5) => {
  const curve = new THREE.CatmullRomCurve3(points)
  const steps = 7
  const g = new THREE.TubeGeometry(curve, steps, thick, sides, false)
  const p = g.attributes.position
  for (let i = 0; i <= steps; i++) {
    const c = curve.getPointAt(i / steps)
    const k = 1 - (i / steps) * 0.85
    for (let s = 0; s <= sides; s++) {
      const n = i * (sides + 1) + s
      p.setXYZ(n, c.x + (p.getX(n) - c.x) * k, c.y + (p.getY(n) - c.y) * k, c.z + (p.getZ(n) - c.z) * k)
    }
  }
  return { g, curve }
}
// A rough lump: the same corner always moves the same way, so there are no gaps.
const lump = (r, rough, seed, [sx, sy, sz] = [1, 1, 1], detail = 2) => {
  const g = new THREE.IcosahedronGeometry(r, detail)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const k = 1 + rough * (Math.sin(x * (9 / r) * 0.35 + seed) * Math.sin(y * (7 / r) * 0.4 + seed * 2) + 0.6 * Math.sin(z * (11 / r) * 0.4 + seed * 3 + x * 5))
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz)
  }
  return g
}
const at = (g, x, y, z, turn = 0) => g.rotateY(turn).translate(x, y, z)

const SHAPES = {
  weeds() {
    const rnd = random(5)
    const parts = []
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4
      const r = 0.06 + 0.24 * Math.sqrt(i / 34)
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]
      const h = 0.3 + rnd() * 0.32
      const lean = 0.1 + rnd() * 0.2
      const { g, curve } = stalk([V(x, -0.02, z), V(x + Math.cos(a) * lean * 0.3, h * 0.6, z + Math.sin(a) * lean * 0.3), V(x + Math.cos(a) * lean, h, z + Math.sin(a) * lean)], 0.022, 3)
      parts.push([g, [0x6f8f2e, 0x8aa03a, 0xa9a548, 0x587a2c][i % 4]])
      if (i % 5 === 0) {
        const e = curve.getPointAt(1)
        parts.push([new THREE.ConeGeometry(0.026, 0.13, 5).translate(e.x, e.y + 0.03, e.z), 0xc9a45a])
      }
    }
    for (let i = 0; i < 7; i++) parts.push([at(new THREE.ConeGeometry(0.075, 0.3, 4).scale(1, 1, 0.25).rotateX(1.15).translate(0, 0.07, 0.24), 0, 0, 0, i * 0.9), 0x5d7a2b])
    return join(parts)
  },
  thorns() {
    const rnd = random(11)
    const parts = [[lump(0.24, 0.22, 1, [1.15, 0.8, 1.1]).translate(0, 0.15, 0), 0x3f5a2c], [lump(0.17, 0.25, 2).translate(0.2, 0.18, 0.12), 0x4c6a31], [lump(0.16, 0.25, 3).translate(-0.2, 0.2, -0.06), 0x37502a]]
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + 0.3
      const out = 0.34 + rnd() * 0.16
      const h = 0.34 + rnd() * 0.26
      const { g, curve } = stalk([V(Math.cos(a) * 0.05, 0.02, Math.sin(a) * 0.05), V(Math.cos(a) * out * 0.5, h, Math.sin(a) * out * 0.5), V(Math.cos(a + 0.25) * out, h * 0.75, Math.sin(a + 0.25) * out), V(Math.cos(a + 0.4) * (out + 0.06), 0.06, Math.sin(a + 0.4) * (out + 0.06))], 0.024)
      parts.push([g, i % 2 ? 0x7a4a35 : 0x8d5a3f])
      for (let k = 1; k < 7; k++) {
        const c = curve.getPointAt(k / 7.5)
        const spike = new THREE.ConeGeometry(0.014, 0.085, 4).translate(0, 0.045, 0).rotateX(k % 2 ? 1.1 : -1.1).rotateY(a + k)
        parts.push([spike.translate(c.x, c.y, c.z), 0xe3cfa4])
      }
      if (i % 3 === 0) {
        const c = curve.getPointAt(0.45)
        parts.push([new THREE.IcosahedronGeometry(0.036, 1).translate(c.x, c.y + 0.03, c.z), 0xb3264a])
      }
    }
    return join(parts)
  },
  log() {
    const lying = (g, y = 0.17) => g.rotateZ(Math.PI / 2).translate(0, y, 0)
    const parts = [[lying(new THREE.CylinderGeometry(0.17, 0.19, 0.96, 12, 4)), 0x7d5a3c]]
    for (let i = 0; i < 9; i++) parts.push([lying(new THREE.BoxGeometry(0.022, 0.86 - (i % 3) * 0.16, 0.03).translate(0.182, (i % 2) * 0.05, 0).rotateY(i * 0.7)), i % 2 ? 0x684930 : 0x90694a])
    for (const [x, r] of [[0.484, 0.165], [-0.484, 0.185]]) parts.push([lying(new THREE.CylinderGeometry(r, r, 0.012, 12)).translate(x, 0, 0), 0xe0b67c], [lying(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.016, 12)).translate(x, 0, 0), 0xc9975c], [lying(new THREE.CylinderGeometry(r * 0.28, r * 0.28, 0.02, 10)).translate(x, 0, 0), 0xe0b67c])
    parts.push([new THREE.CylinderGeometry(0.045, 0.06, 0.24, 7).rotateX(0.5).translate(0.16, 0.38, 0.06), 0x7d5a3c], [new THREE.CylinderGeometry(0.044, 0.044, 0.012, 7).translate(0, 0.121, 0).rotateX(0.5).translate(0.16, 0.38, 0.06), 0xe0b67c])
    for (const [x, z, s] of [[-0.24, 0.02, 1], [-0.05, -0.05, 0.75], [0.33, 0, 0.7]]) parts.push([lump(0.13 * s, 0.2, x * 9, [1.3, 0.35, 1]).translate(x, 0.335, z), 0x6f9e3a])
    for (const [x, z, s] of [[-0.34, 0.2, 1], [-0.27, 0.25, 0.7], [0.05, 0.24, 0.85]]) parts.push([new THREE.CylinderGeometry(0.018 * s, 0.022 * s, 0.1 * s, 6).translate(x, 0.05 * s, z), 0xf6ead2], [new THREE.SphereGeometry(0.058 * s, 9, 5, 0, 6.3, 0, 1.6).translate(x, 0.085 * s, z), 0xd8453b])
    return join(parts)
  },
  boulder() {
    const parts = [[lump(0.4, 0.09, 4, [1.08, 0.86, 0.94], 1).translate(0, 0.22, 0), 0x8d95a3], [lump(0.2, 0.12, 7, [1, 0.8, 1], 1).translate(0.4, 0.09, 0.2), 0x7b8494], [lump(0.13, 0.12, 9, [1, 0.8, 1], 1).translate(-0.38, 0.06, 0.26), 0x9aa2ae]]
    for (const [x, y, z, s] of [[-0.08, 0.53, 0, 1], [0.12, 0.5, 0.08, 0.7], [0.42, 0.23, 0.2, 0.55]]) parts.push([lump(0.2 * s, 0.16, x * 7, [1.1, 0.28, 1]).translate(x, y, z), 0x6f9e3a])
    for (let i = 0; i < 8; i++) parts.push([at(new THREE.ConeGeometry(0.022, 0.18, 4).rotateX(0.35).translate(0, 0.07, 0.42), 0, 0, 0, i * 0.8 + 0.3), i % 2 ? 0x6f8f2e : 0x8aa03a])
    return join(parts)
  },
  crate() {
    const plank = (w, h, d, x, y, z, turn = 0, tip = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(tip).rotateY(turn).translate(x, y, z)
    const [a, b, c] = [0xb98a55, 0xa27545, 0xcfa06a]
    const parts = [[box(0.44, 0.03, 0.44, 0, 0.03, 0), b]]
    for (let i = 0; i < 3; i++) parts.push([plank(0.45, 0.11, 0.03, 0, 0.09 + i * 0.125, -0.21), i % 2 ? a : c], [plank(0.03, 0.11, 0.42 - i * 0.11, -0.21, 0.09 + i * 0.125, -i * 0.055), i % 2 ? c : a])
    parts.push([plank(0.45, 0.11, 0.03, 0, 0.09, 0.21), a], [plank(0.26, 0.1, 0.03, -0.09, 0.2, 0.215, 0, 0.16), c], [plank(0.03, 0.11, 0.42, 0.21, 0.09, 0), c])
    for (const [x, z, h] of [[-0.2, -0.2, 0.44], [0.2, -0.2, 0.4], [-0.2, 0.2, 0.27], [0.2, 0.2, 0.18]]) parts.push([plank(0.055, h, 0.055, x, h / 2, z), 0x8a6238])
    parts.push([plank(0.4, 0.03, 0.1, 0.42, 0.03, 0.2, 0.7), a], [plank(0.34, 0.03, 0.09, 0.12, 0.05, 0.42, -0.3, 0.08), b], [plank(0.36, 0.03, 0.1, 0.02, 0.14, 0, 0.5, -0.5), c])
    return join(parts)
  },
  barrel() {
    const parts = []
    for (let i = 0; i < 13; i++) {
      const a = (i / 14) * Math.PI * 2
      const h = [0.5, 0.42, 0.5, 0.3, 0.46, 0.5, 0.36][i % 7]
      parts.push([new THREE.BoxGeometry(0.095, h, 0.03).translate(0, h / 2 - 0.25, 0.21).rotateY(a), i % 2 ? 0xa56b3c : 0xb98049])
    }
    parts.push([new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14).translate(0, -0.22, 0), 0x8a5a34])
    for (const y of [-0.16, 0]) parts.push([new THREE.TorusGeometry(0.228, 0.017, 5, 20).rotateX(Math.PI / 2).translate(0, y, 0), 0x5b6675])
    for (const [g] of parts) g.rotateZ(1.25).translate(0, 0.24, 0)
    parts.push([new THREE.BoxGeometry(0.42, 0.025, 0.09).rotateY(0.6).translate(-0.3, 0.02, 0.3), 0xb98049], [new THREE.BoxGeometry(0.36, 0.025, 0.09).rotateY(-0.5).translate(0.2, 0.02, 0.36), 0xa56b3c], [new THREE.TorusGeometry(0.2, 0.015, 5, 20).rotateX(Math.PI / 2 - 0.08).translate(-0.33, 0.035, -0.2), 0x5b6675])
    return join(parts)
  },
}
const made = {}
const shape = (kind) => (made[kind] ??= SHAPES[kind]())
const SIZE = { weeds: 1.1, thorns: 1.1, log: 1.05, boulder: 1.1, crate: 1.1, barrel: 1.05 }

// `chosen` is the one whose card is open; a ring shows which it is.
// `cleared` are the places where something has just gone: leaves and dust fly there.
export function WildThings({ items, hidden, onTap, cleared, chosen }) {
  const shown = items.filter((w) => !hidden(w))
  const key = shown.map((w) => w.id).join()
  const kinds = useMemo(() => WILD.map(({ id }) => [id, shown.filter((w) => w.kind === id).map((w, i) => ({ ...w, y: heightAt(w.x, w.z), scale: SIZE[id] * (0.92 + (i % 4) * 0.06) }))]), [items, key])
  const picked = shown.find((w) => w.id === chosen)
  return (
    <>
      {picked && (
        <mesh rotation-x={-Math.PI / 2} position={[picked.x, heightAt(picked.x, picked.z) + 0.05, picked.z]} renderOrder={5}>
          <ringGeometry args={[picked.r * 1.2, picked.r * 1.2 + 0.09, 36]} />
          <meshBasicMaterial color="#ffc83c" depthTest={false} transparent />
        </mesh>
      )}
      {kinds.map(([kind, list]) => list.length > 0 && <Copies key={`${kind}${list.length}`} geometry={shape(kind)} material={material()} items={list} />)}
      {shown.length > 0 && <TapAreas key={shown.length} items={shown} onTap={onTap} />}
      {cleared.map((c) => (
        <group key={c.id} position={[c.x, c.y ?? heightAt(c.x, c.z), c.z]}>
          <Motes kind="puff" at={HERE} once />
          {c.kind === 'repair' && <Motes kind="confetti" at={HERE} once />}
          <Motes kind={c.kind === 'repair' || c.kind === 'crate' || c.kind === 'barrel' || c.kind === 'log' ? 'chips' : c.kind === 'boulder' ? 'stones' : 'leaves'} at={HERE} once />
        </group>
      ))}
    </>
  )
}
const HERE = [[0, 0.15, 0]]

// A button that costs coins, and the way to earn them when there are too few.
export function Pay({ label, price, coins, onPay, onEarn }) {
  const t = useT()
  const missing = price - coins
  return (
    <>
      <button type="button" className="btn btn-primary btn-block" disabled={missing > 0} onClick={onPay}>
        {label} <Coins n={price} />
      </button>
      {missing > 0 && (
        <>
          <p className="island-need">
            {t('Still missing:')} <Coins n={missing} />. {t('Take a lesson or play a mini game to earn them.')}
          </p>
          <button type="button" className="btn btn-block" onClick={onEarn}>
            <span aria-hidden="true">📋</span> {t('Earn coins')}
          </button>
        </>
      )}
    </>
  )
}

export function WildCard({ wild, coins, onClear, onEarn, onClose, onSay }) {
  const t = useT()
  const k = wildKind(wild.kind)
  return (
    <Card title="" onClose={onClose}>
      <div className="decor-head">
        <span className="wild-pic" aria-hidden="true">
          {k.icon}
        </span>
        <div>
          <h2 lang="en">
            {k.en}{' '}
            <button type="button" className="speaker" aria-label={t('Listen')} onClick={() => onSay(k.en)}>
              🔊
            </button>
          </h2>
          <span lang="tr">{k.tr}</span>
        </div>
      </div>
      <p>{t('It takes up room. Clear it and something nice can stand here. Who knows what lies below…')}</p>
      <Pay label={t('Clear it:')} price={k.price} coins={coins} onPay={onClear} onEarn={onEarn} />
    </Card>
  )
}
