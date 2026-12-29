// How the decorations of the shop look. Some come from the model packs, the others are built here from
// simple shapes; each of those is one painted mesh, so an island full of them stays quick.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Copies, flowerGeometry, Model, ModelCopies, paint } from './Things.jsx'
import { Motes } from './Particles.jsx'
import { bump } from './bumps.js'
import { decorKind } from '../lib/decor.js'
import { BULBS, MORE } from './more-shapes.js'
import { heightAt } from './terrain.js'
import { trainWay } from './train.js'

export const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const tube = (top, bottom, h, y, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, y, 0)
const ball = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z)
export const join = (parts) => {
  const list = parts.map(([g, color]) => {
    const p = paint(g, color)
    p.computeVertexNormals()
    return p
  })
  return mergeGeometries(list)
}
const PETALS = [0xff8fb1, 0xffffff, 0xffb347, 0xc7a0ff, 0xff7a6b]
const WOOD = 0xa8713f
const LIGHT_WOOD = 0xd79e63

const SHAPES = {
  flowers() {
    const parts = [[tube(0.2, 0.23, 0.04, 0.02, 14), 0x8a5a34]]
    const list = parts.map(([g, c]) => paint(g, c))
    for (let i = 0; i < 9; i++) {
      const r = i ? 0.15 : 0
      const f = flowerGeometry().scale(1.25, 1.25 + (i % 3) * 0.2, 1.25)
      const c = f.attributes.color
      const p = new THREE.Color(PETALS[i % PETALS.length])
      for (let k = 0; k < c.count; k++) if (c.getX(k) > 0.99 && c.getZ(k) > 0.99) c.setXYZ(k, p.r, p.g, p.b)
      list.push(f.rotateY(i).translate(Math.cos(i * 0.785) * r, 0.03, Math.sin(i * 0.785) * r))
    }
    return mergeGeometries(list.map((g) => (g.computeVertexNormals(), g)))
  },
  sunflower() {
    const parts = [[tube(0.022, 0.028, 0.8, 0.4, 6), 0x4f9e42]]
    for (const s of [-1, 1]) parts.push([new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.2, 0.5).rotateZ(s * 0.5).translate(s * 0.11, 0.36 + s * 0.05, 0), 0x67b455])
    for (let i = 0; i < 12; i++) parts.push([new THREE.SphereGeometry(0.075, 6, 5).scale(1.25, 0.55, 0.3).translate(0.18, 0, 0).rotateZ((i * Math.PI) / 6).rotateX(-0.3).translate(0, 0.86, 0.04), i % 2 ? 0xffc52e : 0xffd95c])
    parts.push([new THREE.SphereGeometry(0.12, 10, 8).scale(1, 1, 0.45).rotateX(-0.3).translate(0, 0.86, 0.06), 0x6b4022])
    return join(parts)
  },
  flag() {
    const cloth = new THREE.PlaneGeometry(0.52, 0.32, 8, 1).translate(0.28, 1.12, 0)
    const p = cloth.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 11) * 0.045 * p.getX(i) * 2)
    return join([[tube(0.022, 0.028, 1.34, 0.67, 8), 0xf7f2e6], [ball(0.045, 0, 1.36, 0), 0xffc83c], [tube(0.11, 0.13, 0.06, 0.03, 12), 0x8d99a8], [cloth, 0xe8604c]])
  },
  bench: () =>
    join([
      [box(0.72, 0.05, 0.24, 0, 0.2, 0), 0xc98f55],
      [new THREE.BoxGeometry(0.72, 0.17, 0.04).rotateX(-0.15).translate(0, 0.38, -0.13), LIGHT_WOOD],
      ...[-0.28, 0.28].map((x) => [box(0.05, 0.2, 0.22, x, 0.1, 0), 0x4d5a6b]),
    ]),
  sandcastle() {
    const sand = 0xf0cd86
    const parts = [[box(0.44, 0.2, 0.44, 0, 0.1, 0), 0xe6bd72], [tube(0.12, 0.15, 0.3, 0.33, 10), sand], [new THREE.ConeGeometry(0.14, 0.15, 10).translate(0, 0.55, 0), 0xe0b166]]
    for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push([tube(0.09, 0.11, 0.32, 0.16, 8).translate(x * 0.24, 0, z * 0.24), sand], [new THREE.ConeGeometry(0.105, 0.13, 8).translate(x * 0.24, 0.38, z * 0.24), 0xe0b166])
    parts.push([box(0.1, 0.13, 0.02, 0, 0.07, 0.225), 0x9a6f35], [tube(0.008, 0.008, 0.2, 0.7, 4), WOOD], [box(0.12, 0.08, 0.012, 0.065, 0.76, 0), 0xe8604c])
    return join(parts)
  },
  campfire() {
    const parts = []
    for (let i = 0; i < 9; i++) parts.push([ball(0.065, Math.cos(i * 0.698) * 0.26, 0.035, Math.sin(i * 0.698) * 0.26), i % 2 ? 0x8d99a8 : 0xa9b3bf])
    for (let i = 0; i < 4; i++) parts.push([new THREE.CylinderGeometry(0.035, 0.035, 0.4, 7).rotateZ(1.15).translate(0.06, 0.1, 0).rotateY(i * 1.571 + 0.4), i % 2 ? 0x7a4c2a : 0x94623a])
    return join(parts)
  },
  umbrella() {
    const parts = [[tube(0.022, 0.022, 1.15, 0.57, 7), 0xf7f2e6]]
    for (let i = 0; i < 8; i++) parts.push([new THREE.ConeGeometry(0.62, 0.3, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4).translate(0, 1.12, 0), i % 2 ? 0xffffff : 0xff6f61])
    parts.push([ball(0.04, 0, 1.29, 0), 0xffc83c], [box(0.34, 0.02, 0.8, 0.34, 0.015, 0.1), 0x4fb8e8], [box(0.34, 0.022, 0.1, 0.34, 0.016, 0.36), 0xffffff], [box(0.34, 0.022, 0.1, 0.34, 0.016, -0.16), 0xffffff], [ball(0.1, -0.3, 0.1, 0.25), 0xffd23f])
    return join(parts)
  },
  swing() {
    const parts = [[new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8).rotateZ(Math.PI / 2).translate(0, 1.05, 0), 0xe8604c]]
    for (const x of [-0.56, 0.56]) for (const s of [-1, 1]) parts.push([new THREE.CylinderGeometry(0.03, 0.035, 1.12, 7).rotateX(s * 0.32).translate(x, 0.53, s * 0.175 * -1), 0x4fb8e8])
    return join(parts)
  },
  seat: () => join([[box(0.32, 0.035, 0.15, 0, -0.76, 0), 0xffc83c], ...[-0.13, 0.13].map((x) => [box(0.014, 0.76, 0.014, x, -0.38, 0), 0x6b7684])]),
  balloon() {
    const parts = []
    const outline = []
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 0.86
      outline.push(new THREE.Vector2(Math.sin(a) * 0.58 * (a > 1.6 ? 1 - (a - 1.6) * 0.16 : 1), Math.cos(a) * (a > Math.PI / 2 ? 0.8 : 0.6)))
    }
    const colors = [0xff6f61, 0xffc83c, 0x4fb8e8, 0xffffff]
    for (let i = 0; i < 12; i++) parts.push([new THREE.LatheGeometry(outline, 2, (i * Math.PI) / 6, Math.PI / 6).translate(0, 1.95, 0), colors[i % 4]])
    parts.push([box(0.26, 0.2, 0.26, 0, 0.82, 0), 0xb98252], [box(0.3, 0.04, 0.3, 0, 0.93, 0), 0x8a5a34])
    for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) parts.push([box(0.012, 0.38, 0.012, x * 1.2, 1.1, z * 1.2), 0x6b4a2c])
    return join(parts)
  },
  rope: () => join([[tube(0.01, 0.01, 0.76, 0.38, 5), 0x8a6a45], [box(0.09, 0.09, 0.09, 0, 0.045, 0), 0x6b7684]]),
  boat() {
    const s = new THREE.Shape()
    s.moveTo(-0.75, 0.32)
    s.quadraticCurveTo(-0.6, -0.12, -0.1, -0.14)
    s.lineTo(0.4, -0.12)
    s.quadraticCurveTo(0.85, 0, 1, 0.42)
    s.quadraticCurveTo(0.2, 0.2, -0.75, 0.32)
    const sail = new THREE.Shape()
    sail.moveTo(0, 0)
    sail.lineTo(0.72, 0.05)
    sail.quadraticCurveTo(0.4, 0.8, 0, 1.25)
    const jib = new THREE.Shape()
    jib.moveTo(0, 0.02)
    jib.lineTo(-0.52, 0.05)
    jib.quadraticCurveTo(-0.2, 0.5, 0, 1)
    return join([
      [new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.23), 0x3f8fd6],
      [box(1.15, 0.05, 0.42, 0.02, 0.24, 0), 0xf7e4c0],
      [box(0.05, 1.5, 0.05, 0.08, 0.92, 0), 0x8a5a34],
      [new THREE.ExtrudeGeometry(sail, { depth: 0.02, bevelEnabled: false }).translate(0.12, 0.42, 0), 0xffffff],
      [new THREE.ExtrudeGeometry(jib, { depth: 0.02, bevelEnabled: false }).translate(0.04, 0.42, 0), 0xffc83c],
    ])
  },
  // ---- Presents of the residents ----
  mailbox: () =>
    join([
      [tube(0.03, 0.035, 0.62, 0.31, 8), WOOD],
      [box(0.2, 0.14, 0.34, 0, 0.66, 0), 0xe8604c],
      [new THREE.CylinderGeometry(0.1, 0.1, 0.34, 14).rotateX(Math.PI / 2).translate(0, 0.73, 0), 0xe8604c],
      [box(0.13, 0.03, 0.012, 0, 0.72, 0.172), 0xfffaf0],
      [box(0.012, 0.17, 0.025, 0.108, 0.8, 0.02), 0xffc83c],
      [box(0.012, 0.06, 0.09, 0.108, 0.86, 0.055), 0xffc83c],
    ]),
  icecream() {
    const parts = [[tube(0.24, 0.27, 0.06, 0.03, 16), 0xd5dbe2], [new THREE.ConeGeometry(0.2, 0.62, 12).rotateX(Math.PI).translate(0, 0.36, 0), 0xe0a458], [new THREE.TorusGeometry(0.195, 0.03, 6, 16).rotateX(Math.PI / 2).translate(0, 0.66, 0), 0xc98a3f]]
    for (const [r, x, y, z, c] of [[0.17, -0.1, 0.78, 0.04, 0xff9fbe], [0.17, 0.1, 0.78, 0.04, 0xfff1cf], [0.17, 0, 0.97, 0, 0x9be0c8]]) parts.push([new THREE.IcosahedronGeometry(r, 2).translate(x, y, z), c])
    parts.push([ball(0.055, 0, 1.16, 0), 0xe5383b], [new THREE.CylinderGeometry(0.022, 0.022, 0.32, 7).rotateZ(-0.5).translate(0.17, 1.08, -0.05), 0x8a5a34])
    return join(parts)
  },
  signpost() {
    const parts = [[tube(0.035, 0.045, 1.1, 0.55, 8), WOOD], [ball(0.055, 0, 1.12, 0), 0xffc83c]]
    for (const [y, turn, c, side] of [[0.94, 0.35, 0x4fb8e8, 1], [0.74, -0.5, 0xffc83c, -1], [0.54, 0.1, 0xe8604c, 1]]) {
      const s = new THREE.Shape([[-0.08, -0.07], [0.32, -0.07], [0.42, 0], [0.32, 0.07], [-0.08, 0.07]].map(([a, b]) => new THREE.Vector2(a, b)))
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }).translate(0, 0, 0.03)
      parts.push([(side < 0 ? g.rotateY(Math.PI).translate(0, 0, 0.09) : g).rotateY(turn).translate(0, y, 0), c])
    }
    return join(parts)
  },
  plane() {
    const parts = [[new THREE.CapsuleGeometry(0.13, 0.62, 5, 12).rotateX(Math.PI / 2).translate(0, 0.38, 0), 0xfffaf0], [box(1.2, 0.035, 0.22, 0, 0.36, 0.06), 0xe8604c], [box(0.46, 0.03, 0.13, 0, 0.42, -0.37), 0xe8604c], [box(0.03, 0.24, 0.16, 0, 0.55, -0.37), 0xe8604c]]
    parts.push([new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.9, 1.4).translate(0, 0.49, 0.1), 0x7cc8ff], [new THREE.CylinderGeometry(0.03, 0.05, 0.07, 8).rotateX(Math.PI / 2).translate(0, 0.38, 0.47), 0xffc83c], [box(0.46, 0.05, 0.015, 0, 0.38, 0.5), 0x8a5a34])
    for (const [x, z] of [[-0.17, 0.12], [0.17, 0.12], [0, -0.32]]) parts.push([new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12).rotateZ(Math.PI / 2).translate(x, 0.07, z), 0x4d5a6b], [box(0.02, 0.26, 0.02, x, 0.18, z), 0x8d99a8])
    return join(parts)
  },
  clock() {
    const parts = [[tube(0.13, 0.15, 0.1, 0.05, 12), 0x33506b], [tube(0.035, 0.05, 0.95, 0.55, 8), 0x33506b], [new THREE.CylinderGeometry(0.2, 0.2, 0.12, 22).rotateX(Math.PI / 2).translate(0, 1.14, 0), 0x33506b], [new THREE.ConeGeometry(0.06, 0.12, 8).translate(0, 1.39, 0), 0xffc83c]]
    for (const s of [-1, 1]) {
      parts.push([new THREE.CylinderGeometry(0.165, 0.165, 0.01, 22).rotateX(Math.PI / 2).translate(0, 1.14, s * 0.064), 0xfffaf0], [box(0.018, 0.12, 0.01, 0, 1.19, s * 0.072), 0x22304d], [box(0.085, 0.018, 0.01, s * 0.04, 1.14, s * 0.072), 0xe5484d])
      for (let i = 0; i < 12; i += 3) parts.push([box(0.02, 0.02, 0.01, Math.sin(i * 0.5236) * 0.135, 1.14 + Math.cos(i * 0.5236) * 0.135, s * 0.07), 0x22304d])
    }
    return join(parts)
  },
  trophy() {
    const gold = 0xffc83c
    const cup = new THREE.LatheGeometry([[0, 0.42], [0.05, 0.42], [0.06, 0.5], [0.17, 0.6], [0.21, 0.88], [0.19, 0.88], [0.15, 0.64], [0, 0.56]].map(([x, y]) => new THREE.Vector2(x, y)), 20)
    const parts = [[box(0.4, 0.14, 0.4, 0, 0.07, 0), 0x8a5a34], [box(0.3, 0.12, 0.3, 0, 0.2, 0), 0xa8713f], [box(0.16, 0.06, 0.01, 0, 0.2, 0.155), gold], [tube(0.05, 0.12, 0.16, 0.34, 14), 0xe0a31c], [cup, gold]]
    for (const s of [-1, 1]) parts.push([new THREE.TorusGeometry(0.09, 0.02, 6, 14).translate(s * 0.22, 0.75, 0), 0xe0a31c])
    return join(parts)
  },
  globe() {
    const g = new THREE.IcosahedronGeometry(0.27, 3).rotateZ(0.4).translate(0, 0.62, 0)
    const c = paint(g, 0x3f9fe0)
    const land = new THREE.Color(0x67b455)
    const ice = new THREE.Color(0xffffff)
    const [p, col] = [c.attributes.position, c.attributes.color]
    for (let i = 0; i < p.count; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3)
      const n = Math.sin(x * 13 + 1) + Math.sin(z * 11 + y * 7) + Math.sin(y * 9 - x * 6)
      const paintIt = y > 0.85 || y < 0.39 ? ice : n > 0.5 ? land : null
      if (paintIt) for (let k = 0; k < 3; k++) col.setXYZ(i + k, paintIt.r, paintIt.g, paintIt.b)
    }
    c.computeVertexNormals()
    return mergeGeometries([c, join([[tube(0.2, 0.25, 0.08, 0.04, 16), WOOD], [tube(0.035, 0.05, 0.26, 0.2, 8), 0xe0a31c], [new THREE.TorusGeometry(0.32, 0.022, 6, 28, Math.PI * 1.15).rotateZ(-1.75).translate(0, 0.62, 0), 0xe0a31c]])])
  },
  robot() {
    const body = 0x9fb6c9
    const parts = [[box(0.3, 0.3, 0.22, 0, 0.4, 0), body], [box(0.36, 0.24, 0.26, 0, 0.72, 0), 0xc3d3e0], [box(0.28, 0.14, 0.01, 0, 0.73, 0.134), 0x22304d], [tube(0.01, 0.01, 0.12, 0.9, 5), 0x6b7684], [ball(0.04, 0, 0.98, 0), 0xe5484d], [box(0.12, 0.08, 0.01, 0, 0.42, 0.114), 0xffc83c]]
    for (const s of [-1, 1]) parts.push([ball(0.032, s * 0.07, 0.74, 0.14), 0x7df0ff], [box(0.08, 0.24, 0.1, s * 0.2, 0.4, 0), 0x6b87a0], [ball(0.05, s * 0.2, 0.26, 0), 0xffc83c], [box(0.1, 0.22, 0.12, s * 0.08, 0.14, 0), 0x6b87a0], [box(0.13, 0.06, 0.18, s * 0.08, 0.03, 0.02), 0x4d5a6b])
    return join(parts)
  },
  easel() {
    const parts = []
    for (const [x, a] of [[-0.2, 0.12], [0.2, -0.12]]) parts.push([new THREE.BoxGeometry(0.035, 1, 0.035).rotateZ(-a).rotateX(-0.14).translate(x, 0.5, 0.06), WOOD])
    parts.push([new THREE.BoxGeometry(0.035, 1, 0.035).rotateX(0.32).translate(0, 0.48, -0.17), WOOD])
    const board = (w, h, x, y, z, c) => parts.push([new THREE.BoxGeometry(w, h, 0.02).translate(x, y, z).rotateX(-0.14).translate(0, 0.34, 0.12), c])
    board(0.5, 0.03, 0, 0, 0.03, LIGHT_WOOD)
    board(0.56, 0.44, 0, 0.24, 0, 0xfffaf0)
    board(0.5, 0.2, 0, 0.33, 0.008, 0x7cc8ff)
    board(0.5, 0.18, 0, 0.14, 0.009, 0x67b455)
    board(0.09, 0.09, 0.14, 0.36, 0.014, 0xffd23f)
    board(0.13, 0.12, -0.1, 0.22, 0.014, 0xe8604c)
    return join(parts)
  },
  birdhouse: () =>
    join([
      [tube(0.03, 0.035, 0.8, 0.4, 8), WOOD],
      [box(0.26, 0.24, 0.22, 0, 0.92, 0), 0x4fb8e8],
      ...[-1, 1].map((s) => [new THREE.BoxGeometry(0.24, 0.03, 0.32).rotateZ(-s * 0.7).translate(s * 0.085, 1.11, 0), 0xe8604c]),
      [new THREE.CylinderGeometry(0.13, 0.13, 0.219, 3).rotateX(-Math.PI / 2).scale(1, 0.6, 1).translate(0, 1.075, 0), 0x4fb8e8],
      [new THREE.CylinderGeometry(0.055, 0.055, 0.01, 14).rotateX(Math.PI / 2).translate(0, 0.94, 0.112), 0x3a2a1c],
      [new THREE.CylinderGeometry(0.01, 0.01, 0.1, 6).rotateX(Math.PI / 2).translate(0, 0.85, 0.15), LIGHT_WOOD],
      [ball(0.05, 0.02, 1.27, 0.08), 0xffc83c],
      [ball(0.034, 0.02, 1.33, 0.11), 0xffc83c],
      [new THREE.ConeGeometry(0.013, 0.04, 5).rotateX(Math.PI / 2).translate(0.02, 1.33, 0.155), 0xff8a2a],
    ]),
  doghouse: () =>
    join([
      [box(0.5, 0.36, 0.52, 0, 0.18, 0), LIGHT_WOOD],
      [new THREE.CylinderGeometry(0.29, 0.29, 0.518, 3).rotateX(-Math.PI / 2).scale(1, 0.62, 1).translate(0, 0.445, 0), LIGHT_WOOD],
      ...[-1, 1].map((s) => [new THREE.BoxGeometry(0.4, 0.045, 0.64).rotateZ(-s * 0.72).translate(s * 0.15, 0.51, 0), 0xe8604c]),
      [box(0.2, 0.17, 0.01, 0, 0.085, 0.262), 0x3a2a1c],
      [new THREE.CylinderGeometry(0.1, 0.1, 0.01, 18).rotateX(Math.PI / 2).translate(0, 0.17, 0.262), 0x3a2a1c],
      [box(0.17, 0.045, 0.012, 0, 0.36, 0.266), 0xfffaf0],
      [new THREE.CylinderGeometry(0.075, 0.09, 0.05, 14).translate(0.33, 0.025, 0.28), 0x4fb8e8],
    ]),
  heart() {
    const s = new THREE.Shape()
    s.moveTo(0, -0.26)
    s.bezierCurveTo(-0.42, 0.02, -0.3, 0.34, -0.12, 0.3)
    s.quadraticCurveTo(-0.03, 0.28, 0, 0.18)
    s.quadraticCurveTo(0.03, 0.28, 0.12, 0.3)
    s.bezierCurveTo(0.3, 0.34, 0.42, 0.02, 0, -0.26)
    return join([[box(0.46, 0.12, 0.34, 0, 0.06, 0), 0xb9c2cc], [box(0.34, 0.12, 0.24, 0, 0.18, 0), 0xd5dbe2], [new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, 0.55, -0.05), 0xff5f7e]])
  },
  piano() {
    const black = 0x2b3550
    const parts = [[box(0.8, 0.62, 0.22, 0, 0.35, -0.1), black], [box(0.86, 0.04, 0.27, 0, 0.68, -0.1), 0x3c4a6e], [box(0.8, 0.09, 0.2, 0, 0.36, 0.1), black], [box(0.7, 0.02, 0.13, 0, 0.415, 0.12), 0xfffaf0], [box(0.3, 0.17, 0.01, 0, 0.56, 0.02), 0xfff1cf]]
    for (let i = 0; i < 10; i++) if (i % 7 !== 2 && i % 7 !== 6) parts.push([box(0.028, 0.02, 0.075, -0.3 + i * 0.066, 0.43, 0.09), 0x1b2338])
    for (const x of [-0.36, 0.36]) parts.push([box(0.05, 0.32, 0.05, x, 0.16, 0.16), black])
    parts.push([box(0.34, 0.05, 0.16, 0, 0.24, 0.42), 0xe8604c], ...[-0.13, 0.13].map((x) => [box(0.04, 0.22, 0.12, x, 0.11, 0.42), 0x8a5a34]))
    return join(parts)
  },
  goal() {
    const white = 0xffffff
    const parts = [[new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8).rotateZ(Math.PI / 2).translate(0, 0.66, 0.2), white]]
    for (const x of [-0.54, 0.54]) parts.push([tube(0.03, 0.03, 0.68, 0.34, 8).translate(x, 0, 0.2), white], [new THREE.CylinderGeometry(0.015, 0.015, 0.8, 6).rotateX(0.57).translate(x, 0.33, -0.02), white])
    for (let i = 0; i < 10; i++) parts.push([new THREE.BoxGeometry(0.007, 0.8, 0.007).rotateX(0.57).translate(-0.48 + i * 0.107, 0.33, -0.02), 0xdfe8ee])
    for (let i = 0; i < 7; i++) parts.push([box(1.08, 0.007, 0.007, 0, 0.06 + i * 0.095, -0.2 + i * 0.061), 0xdfe8ee])
    parts.push([new THREE.IcosahedronGeometry(0.09, 1).translate(0.2, 0.09, 0.4), white], [ball(0.035, 0.2, 0.11, 0.465), 0x22304d], [ball(0.035, 0.2, 0.165, 0.42), 0x22304d], [ball(0.035, 0.27, 0.1, 0.43), 0x22304d])
    return join(parts)
  },
  camera() {
    const dark = 0x3a4766
    const parts = [[box(0.2, 0.22, 0.34, 0, 0.86, 0), dark], [new THREE.CylinderGeometry(0.06, 0.08, 0.16, 14).rotateX(Math.PI / 2).translate(0, 0.86, 0.24), 0x22304d], [new THREE.CylinderGeometry(0.05, 0.05, 0.01, 14).rotateX(Math.PI / 2).translate(0, 0.86, 0.325), 0x7cc8ff], [ball(0.028, 0.105, 0.92, 0.1), 0xe5484d]]
    for (const z of [-0.1, 0.12]) parts.push([new THREE.CylinderGeometry(0.115, 0.115, 0.07, 18).rotateZ(Math.PI / 2).translate(0, 1.07, z), 0xffc83c], [new THREE.CylinderGeometry(0.04, 0.04, 0.08, 10).rotateZ(Math.PI / 2).translate(0, 1.07, z), dark])
    for (let i = 0; i < 3; i++) parts.push([new THREE.CylinderGeometry(0.018, 0.02, 0.82, 6).translate(0, -0.38, 0).rotateX(-0.32).rotateY(i * 2.094).translate(0, 0.76, 0), LIGHT_WOOD])
    return join(parts)
  },
  giftbox() {
    const parts = [[box(0.46, 0.36, 0.46, 0, 0.18, 0), 0x4fb8e8], [box(0.52, 0.1, 0.52, 0, 0.41, 0), 0x3f9fe0], [box(0.1, 0.362, 0.47, 0, 0.18, 0), 0xffc83c], [box(0.47, 0.362, 0.1, 0, 0.18, 0), 0xffc83c], [box(0.1, 0.104, 0.53, 0, 0.411, 0), 0xffc83c], [box(0.53, 0.104, 0.1, 0, 0.411, 0), 0xffc83c]]
    for (const s of [-1, 1]) parts.push([new THREE.TorusGeometry(0.085, 0.03, 6, 14).scale(1, 0.75, 1).rotateZ(s * 0.5).translate(s * 0.09, 0.53, 0), 0xffb01f])
    parts.push([ball(0.05, 0, 0.49, 0), 0xffb01f])
    return join(parts)
  },
  fountain() {
    const stone = 0xb9c2cc
    const rim = 0xd5dbe2
    const basin = new THREE.LatheGeometry([[0.6, 0], [0.66, 0.05], [0.66, 0.24], [0.56, 0.24], [0.56, 0.1], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 28)
    const bowl = new THREE.LatheGeometry([[0, 0.58], [0.1, 0.58], [0.31, 0.7], [0.31, 0.75], [0.27, 0.75], [0.1, 0.66], [0, 0.66]].map(([x, y]) => new THREE.Vector2(x, y)), 22)
    return join([[basin, stone], [new THREE.TorusGeometry(0.61, 0.045, 6, 28).rotateX(Math.PI / 2).translate(0, 0.25, 0), rim], [tube(0.08, 0.13, 0.52, 0.35, 12), stone], [bowl, rim], [tube(0.035, 0.05, 0.2, 0.78, 8), stone]])
  },
}

const made = {}
const shape = (name) => (made[name] ??= MORE[name] ? join(MORE[name]()) : SHAPES[name]())
let painted
export const material = () => (painted ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }))
const Painted = ({ name, ...props }) => <mesh geometry={shape(name)} material={material()} castShadow receiveShadow {...props} />

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Calls `move(object, seconds)` on every picture.
function Moving({ move, children, ...props }) {
  const ref = useRef()
  const beat = useMemo(() => Math.random() * 6, [])
  useFrame(({ clock }) => !still() && move(ref.current, clock.elapsedTime + beat))
  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  )
}

const FLAME = [[0, 0.3, 0]]
const FLAMES = [[[2.6, 0.42, 0.06], 0.12, 0.36, 0], [[3.2, 1.35, 0.12], 0.08, 0.26, 0.05], [[3.6, 2.8, 1.1], 0.045, 0.16, 0.09]] // brighter than white, so the fire glows
const Fire = () => (
  <Moving move={(o, t) => o.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 13) * 0.14, 1 + Math.cos(t * 11) * 0.08)}>
    {FLAMES.map(([color, r, h, z]) => (
      <mesh key={r} position={[0, 0.08 + h / 2, z]}>
        <coneGeometry args={[r, h, 7]} />
        <meshBasicMaterial color={color} />
      </mesh>
    ))}
  </Moving>
)

const DROPS = Array.from({ length: 26 }, (_, i) => ({ a: i * 2.4, beat: (i * 0.73 + (i % 3) * 0.21) % 1 }))
const RIPPLE = new THREE.Vector2(0.25, 0.25)
const spot = new THREE.Matrix4()
// Drops rise from the top and fall in arcs; all of them are drawn in one step.
function Drops() {
  const ref = useRef()
  const move = (t) => {
    DROPS.forEach((d, i) => {
      const k = (t * 0.75 + d.beat) % 1
      spot.makeTranslation(Math.cos(d.a) * k * 0.46, 0.88 + 1.35 * k - 2.05 * k * k, Math.sin(d.a) * k * 0.46)
      ref.current.setMatrixAt(i, spot)
    })
    ref.current.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => move(0), [])
  useFrame(({ clock }) => !still() && move(clock.elapsedTime))
  return (
    <instancedMesh ref={ref} args={[null, null, DROPS.length]} frustumCulled={false}>
      <icosahedronGeometry args={[0.028, 0]} />
      <meshBasicMaterial color="#c8f3ff" />
    </instancedMesh>
  )
}

function Water() {
  return (
    <>
      {[[0.56, 0.2], [0.28, 0.735]].map(([r, y]) => (
        <mesh key={r} rotation-x={-Math.PI / 2} position-y={y}>
          <circleGeometry args={[r, 24]} />
          <meshStandardMaterial color="#5fd0ee" roughness={0.06} normalMap={bump('water')} normalScale={RIPPLE} />
        </mesh>
      ))}
      <Drops />
    </>
  )
}

// An animal breathes and looks around now and then. `head` and `tail` say where they are joined on.
const PETS = {
  rabbit: { head: [0, 0.27, 0.12] },
  duck: { head: [0, 0.39, 0.15] },
  cat: { head: [0, 0.4, 0.05], tail: [0, 0.05, -0.12] },
  dog: { head: [0, 0.42, 0.18], tail: [0, 0.3, -0.22] },
  pony: { head: [0, 0.76, 0.3], tail: [0, 0.48, -0.26] },
}
const looks = (t) => Math.sin(t * 0.5) * Math.max(0, Math.sin(t * 0.23)) * 0.8
const PET_SIZE = [0.6, 0.8, 1] // baby, young, grown up
const HOP = 900 // ms
// `joy` is the moment of its last bite: it hops then.
function Pet({ kind, stage, joy = 0 }) {
  const { head, tail } = PETS[kind]
  const ref = useRef()
  const size = useRef(PET_SIZE[stage])
  useFrame((_, delta) => {
    size.current = still() ? PET_SIZE[stage] : THREE.MathUtils.damp(size.current, PET_SIZE[stage], 3, Math.min(delta, 0.1))
    const k = (performance.now() - joy) / HOP
    ref.current.scale.setScalar(size.current)
    ref.current.position.y = k < 1 && !still() ? Math.abs(Math.sin(k * Math.PI * 2)) * 0.16 * (1 - k * 0.5) : 0
  })
  return (
    <group ref={ref} scale={PET_SIZE[stage]}>
      <Moving move={(o, t) => o.scale.set(1, 1 + Math.sin(t * 2.4) * 0.018, 1)}>
        <Painted name={kind} />
        {stage === 2 && <Painted name={`${kind}Collar`} />}
      </Moving>
      <Moving scale={[1.22, 1.1, 1][stage]} position={head} move={(o, t) => o.rotation.set(Math.sin(t * 1.1) * 0.08, looks(t), Math.sin(t * 0.7) * 0.08)}>
        <Painted name={`${kind}Head`} />
      </Moving>
      {tail && (
        <Moving position={tail} move={(o, t) => (kind === 'dog' ? (o.rotation.z = Math.sin(t * 11) * 0.45) : (o.rotation.y = Math.sin(t * 1.6) * 0.35))}>
          <Painted name={`${kind}Tail`} />
        </Moving>
      )}
    </group>
  )
}

// The wheel turns and the cabins stay upright.
function Ferris() {
  const cabins = useRef([])
  return (
    <>
      <Painted name="ferris" />
      <Moving
        position-y={1.38}
        move={(o, t) => {
          o.rotation.z = t * 0.22
          for (const c of cabins.current) c.rotation.z = -t * 0.22
        }}
      >
        <Painted name="wheel" />
        {Array.from({ length: 8 }, (_, i) => (
          <group key={i} ref={(c) => c && (cabins.current[i] = c)} position={[Math.sin((i * Math.PI) / 4) * 1.02, Math.cos((i * Math.PI) / 4) * 1.02, 0]}>
            <Painted name={`cabin${i}`} />
          </group>
        ))}
      </Moving>
    </>
  )
}

// ---- The prizes of full shelves ----
const LOCO = ['engine', 'wagon1', 'wagon2']
const GAP = 0.33
const SPEED = 0.5
let track
const rails = () => (track ??= Object.assign(new THREE.CatmullRomCurve3(trainWay().map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'), { arcLengthDivisions: 900 }))
const [front, back] = [new THREE.Vector3(), new THREE.Vector3()]
// The train of the station drives along the paths.
function Train() {
  const cars = useRef([])
  useFrame(({ clock }) => {
    const length = rails().getLength()
    cars.current.forEach((car, i) => {
      const at = clock.elapsedTime * SPEED - i * GAP
      const on = (s) => ((s / length) % 1 + 1) % 1
      rails().getPointAt(on(at + 0.11), front)
      rails().getPointAt(on(at - 0.11), back)
      const x = (front.x + back.x) / 2
      const z = (front.z + back.z) / 2
      car.position.set(x, heightAt(x, z) + 0.01, z)
      car.rotation.y = Math.atan2(front.x - back.x, front.z - back.z)
    })
  })
  return LOCO.map((name, i) => (
    <group key={name} ref={(o) => o && (cars.current[i] = o)}>
      <Painted name={name} />
      {i === 0 && <Motes kind="smoke" at={PUFF} />}
    </group>
  ))
}
const PUFF = [[0, 0.32, 0.11]]
const Parked = () => LOCO.map((name, i) => <Painted key={name} name={name} position={[0.36 - i * 0.35, 0, 0.14]} rotation-y={Math.PI / 2} />)

// Three rockets rise one after the other and burst into coloured stars.
const STARS = 26
const SHELLS = [[2.6, 0.5, 0.35], [0.4, 1.5, 2.8], [2.8, 1.8, 0.3]].map((c, i) => ({ color: new THREE.Color(...c), x: (i - 1) * 0.75, y: 2.5 + (i % 2) * 0.5, beat: i / 3 }))
const RAYS = Array.from({ length: STARS }, (_, i) => {
  const y = 1 - (2 * i + 1) / STARS
  const r = Math.sqrt(1 - y * y)
  return [Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r]
})
const star = new THREE.Object3D()
function Bursts() {
  const ref = useRef()
  useLayoutEffect(() => SHELLS.forEach((s, k) => RAYS.forEach((_, i) => ref.current.setColorAt(k * STARS + i, s.color))), [])
  useFrame(({ clock }) => {
    SHELLS.forEach((s, k) => {
      const t = (clock.elapsedTime / 6.5 + s.beat) % 1
      const rise = Math.min(1, t / 0.16)
      const open = Math.min(1, Math.max(0, (t - 0.16) / 0.26))
      const far = 0.95 * (1 - (1 - open) ** 3)
      RAYS.forEach(([x, y, z], i) => {
        star.position.set(s.x * rise + x * far, 0.4 + (s.y - 0.4) * rise + y * far - open * open * 0.35, z * far)
        star.scale.setScalar(open >= 1 ? 0 : open > 0 ? 1 - open ** 3 : i ? 0 : 1.2)
        star.updateMatrix()
        ref.current.setMatrixAt(k * STARS + i, star.matrix)
      })
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[null, null, SHELLS.length * STARS]} frustumCulled={false}>
      <icosahedronGeometry args={[0.065, 0]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

// It waits on its pad, flies up now and then and comes back.
const flight = (t) => {
  const k = t % 18
  const ease = (x) => x * x * (3 - 2 * x)
  return k < 9 ? 0 : k < 12 ? ease((k - 9) / 3) : k < 14 ? 1 : ease((18 - k) / 4)
}
function Ship() {
  const flame = useRef()
  return (
    <Moving
      position={[0.04, 0.07, 0]}
      move={(o, t) => {
        const up = flight(t)
        o.position.y = 0.07 + up * 3.4
        o.rotation.y = up * 2
        flame.current.visible = up > 0
        flame.current.scale.set(1, 1 + Math.sin(t * 23) * 0.25, 1)
      }}
    >
      <Painted name="ship" />
      <group ref={flame} visible={false} position-y={0.1}>
        {[[[2.8, 0.7, 0.1], 0.09, 0.42], [[3.4, 2.2, 0.6], 0.05, 0.26]].map(([color, r, h]) => (
          <mesh key={r} position-y={-h / 2} rotation-x={Math.PI}>
            <coneGeometry args={[r, h, 10]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
      </group>
    </Moving>
  )
}

// Snow falls inside, and northern lights glow above the little house.
const FLAKES = Array.from({ length: 34 }, (_, i) => ({ a: i * 2.4, r: 0.33 * Math.sqrt((i + 0.5) / 34), beat: (i * 0.37) % 1 }))
let ribbon
const auroraShape = () =>
  (ribbon ??= (() => {
    const g = new THREE.PlaneGeometry(0.56, 0.17, 24, 1)
    const { position } = g.attributes
    const colors = new Float32Array(position.count * 4)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const low = position.getY(i) < 0
      position.setZ(i, Math.sin(x * 14) * 0.05)
      const k = x / 0.56 + 0.5
      const edge = Math.sin(k * Math.PI)
      colors.set(low ? [0.1, 1.2, 0.6, 0.85 * edge] : [0.5 + 0.4 * k, 0.3, 1.2, 0], i * 4)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 4))
    return g
  })())
function Globe() {
  const snow = useRef()
  const move = (t) => {
    FLAKES.forEach((f, i) => {
      const k = (t * 0.13 + f.beat) % 1
      const y = 0.88 - k * 0.62
      const room = Math.min(1, Math.sqrt(Math.max(0, 0.15 - (y - 0.55) ** 2)) / 0.36)
      spot.makeTranslation(Math.cos(f.a + k * 1.5) * f.r * room, y, Math.sin(f.a + k * 1.5) * f.r * room)
      snow.current.setMatrixAt(i, spot)
    })
    snow.current.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => move(0), [])
  useFrame(({ clock }) => !still() && move(clock.elapsedTime))
  return (
    <>
      <instancedMesh ref={snow} args={[null, null, FLAKES.length]} frustumCulled={false}>
        <icosahedronGeometry args={[0.011, 0]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      {[[0, 0.7, -0.08], [1.1, 0.64, -0.12]].map(([turn, y, z]) => (
        <Moving key={turn} position={[0, y, z]} move={(o, t) => ((o.rotation.y = turn + Math.sin(t * 0.5 + turn) * 0.3), (o.scale.y = 1 + Math.sin(t * 0.9 + turn) * 0.2))}>
          <mesh geometry={auroraShape()}>
            <meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </Moving>
      ))}
      <mesh position-y={0.55} renderOrder={3}>
        <sphereGeometry args={[0.42, 28, 20]} />
        <meshStandardMaterial color="#cfeeff" roughness={0.05} metalness={0.1} transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </>
  )
}

const PACK = {
  palm: ['palm', 1],
  plant: ['bush', 1.7],
  rock: ['rock_single_C', 2.2],
  tree: ['tree_single_A', 1.25],
  fence: ['fence_wood_straight', 0.75],
  barrel: ['barrel', 1.6],
  crate: ['crate_A_big', 1.6],
  hydrant: ['firehydrant', 2],
  wheelbarrow: ['wheelbarrow', 1.5],
  lamp: ['streetlight', 1.15],
  gazebo: ['tent', 1.6],
  taxi: ['car_taxi', 1.15],
}

// One decoration, standing at (0, 0, 0). `live` is one on the island: its train is on the way and its
// fireworks fill the sky, which would not fit into a picture of the shop. `stage` and `joy` are for animals.
export function Thing({ kind, live = false, stage = 2, joy }) {
  if (PACK[kind]) return <Model name={PACK[kind][0]} scale={PACK[kind][1]} />
  if (kind === 'swing')
    return (
      <>
        <Painted name="swing" />
        <Moving position-y={1.04} move={(o, t) => (o.rotation.x = Math.sin(t * 1.8) * 0.32)}>
          <Painted name="seat" />
        </Moving>
      </>
    )
  if (kind === 'balloon')
    return (
      <>
        <Painted name="rope" />
        <Moving move={(o, t) => ((o.position.y = Math.sin(t * 0.9) * 0.06), (o.rotation.z = Math.sin(t * 0.7) * 0.03))}>
          <Painted name="balloon" />
        </Moving>
      </>
    )
  if (kind === 'boat')
    return (
      <Moving move={(o, t) => ((o.position.y = 0.02 + Math.sin(t * 1.3) * 0.035), (o.rotation.z = Math.sin(t * 1.1) * 0.05))}>
        <Painted name="boat" />
      </Moving>
    )
  if (PETS[kind]) return <Pet kind={kind} stage={stage} joy={joy} />
  if (kind === 'ferris') return <Ferris />
  return (
    <>
      <Painted name={kind} />
      {kind === 'carousel' && (
        <Moving move={(o, t) => (o.rotation.y = t * 0.45)}>
          <Painted name="ride" />
        </Moving>
      )}
      {kind === 'watermill' && (
        <>
          <Moving position={[0.36, 0.48, 0]} move={(o, t) => (o.rotation.x = t * 0.9)}>
            <Painted name="millwheel" />
          </Moving>
          <Motes kind="spray" at={SPLASH} />
        </>
      )}
      {kind === 'train' && !live && <Parked />}
      {kind === 'fireworks' && live && !still() && <Bursts />}
      {kind === 'rocket' && <Ship />}
      {kind === 'snowglobe' && <Globe />}
      {kind === 'greenhouse' && (
        <mesh geometry={shape('greenglass')} renderOrder={3}>
          <meshStandardMaterial color="#d6f5ff" roughness={0.05} metalness={0.1} transparent opacity={0.3} depthWrite={false} />
        </mesh>
      )}
      {kind === 'pirateflag' && (
        <Moving position={[0, 1.3, 0]} move={(o, t) => (o.rotation.y = 0.15 + Math.sin(t * 1.4) * 0.22)}>
          <Painted name="jollyroger" />
        </Moving>
      )}
      {kind === 'beehive' &&
        [0, 1, 2].map((i) => (
          <Moving key={i} position={[0.3, 0.5, 0]} move={(o, t) => o.position.set(Math.cos(t * 1.3 + i * 2.1) * 0.34, 0.5 + Math.sin(t * 2.7 + i) * 0.1, Math.sin(t * 1.3 + i * 2.1) * 0.34)}>
            <Painted name="bee" />
          </Moving>
        ))}
      {kind === 'xmastree' && (
        <>
          {BULBS.map((b, i) => (
            <mesh key={i} position={b.at}>
              <sphereGeometry args={[0.04, 8, 6]} />
              <meshBasicMaterial color={b.color} />
            </mesh>
          ))}
          <mesh position-y={1.47}>
            <octahedronGeometry args={[0.11]} />
            <meshBasicMaterial color="#ffd23f" />
          </mesh>
        </>
      )}
      {kind === 'campfire' && (
        <>
          <Fire />
          <Motes kind="sparks" at={FLAME} />
          <Motes kind="smoke" at={FLAME} />
        </>
      )}
      {kind === 'fountain' && <Water />}
    </>
  )
}

const SPLASH = [[0.36, 0.1, 0.2]]
const groundAt = (x, z) => Math.max(0, heightAt(x, z))

// Unseen, but it catches the taps: a finger would miss a thin lamp or go between the planks of a bench.
const TALL = { lamp: 1.3, flag: 1.3, palm: 1.6, tree: 1.2, swing: 1.1, balloon: 2.4, umbrella: 1.2, boat: 1.4, fountain: 1, gazebo: 1, sunflower: 0.9, icecream: 1.2, signpost: 1.1, clock: 1.4, globe: 1, robot: 1, easel: 1, birdhouse: 1.3, camera: 1.2, appletree: 1.3, beehive: 0.75, treehouse: 2.2, carousel: 1.6, ferris: 2.4, snowman: 1.2, xmastree: 1.5, watermill: 1.1, train: 0.8, rocket: 1.3, pony: 0.9, snowglobe: 1, lighthouse: 1.9, greenhouse: 0.9, pirateflag: 1.6, telescope: 1.2, drums: 0.9, gingerbread: 1, throne: 1.2 }
const area = new THREE.Object3D()
export function TapAreas({ items, onTap }) {
  const ref = useRef()
  useLayoutEffect(() => {
    items.forEach((d, i) => {
      const r = Math.max(0.36, d.r ?? decorKind(d.kind).r)
      const h = TALL[d.kind] ?? 0.6
      area.position.set(d.x, groundAt(d.x, d.z) + h / 2, d.z)
      area.scale.set(r, h, r)
      area.updateMatrix()
      ref.current.setMatrixAt(i, area.matrix)
    })
    ref.current.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh
      ref={ref}
      args={[null, null, items.length]}
      onClick={(e) => {
        if (e.delta > 8 || !onTap) return
        e.stopPropagation()
        onTap(items[e.instanceId].id)
      }}
    >
      <cylinderGeometry args={[1, 1, 1, 8]} />
      <meshBasicMaterial visible={false} />
    </instancedMesh>
  )
}

// What stands on the island; a tap opens its card. All things of a kind that does not move are drawn in
// one step, so a full island stays quick.
const MOVING = ['swing', 'balloon', 'boat', 'campfire', 'fountain', 'beehive', 'carousel', 'ferris', 'xmastree', 'watermill', 'train', 'fireworks', 'rocket', 'snowglobe', 'greenhouse', 'pirateflag', ...Object.keys(PETS)]
export function Decorations({ items, hidden, busy, joy, onTap }) {
  const drives = !busy && !still() && items.some((d) => d.kind === 'train')
  const shown = items.filter((d) => !hidden(d))
  const key = shown.map((d) => d.id).join()
  const { moving, kinds } = useMemo(() => {
    const kinds = {}
    for (const d of shown) if (!MOVING.includes(d.kind)) (kinds[d.kind] ??= []).push({ ...d, y: groundAt(d.x, d.z), scale: PACK[d.kind]?.[1] ?? 1 })
    return { kinds: Object.entries(kinds), moving: shown.filter((d) => MOVING.includes(d.kind)) }
  }, [items, key])
  return (
    <>
      {kinds.map(([kind, list]) => (PACK[kind] ? <ModelCopies key={kind} name={PACK[kind][0]} items={list} /> : <Copies key={kind} geometry={shape(kind)} material={material()} items={list} />))}
      {moving.map((d) => (
        <group key={d.id} position={[d.x, groundAt(d.x, d.z), d.z]} rotation-y={d.turn}>
          <Thing kind={d.kind} live={d.kind === 'train' ? drives : !busy} stage={d.stage} joy={joy?.id === d.id ? joy.at : 0} />
        </group>
      ))}
      {drives && <Train />}
      {items.length > 0 && <TapAreas key={items.length} items={items} onTap={onTap} />}
    </>
  )
}

// The decoration that is being placed, on a ring that is green where it fits and red where it does not.
export function Ghost({ kind, x, z, turn, r, fits, stage }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!still()) ref.current.position.y = 0.05 + Math.abs(Math.sin(clock.elapsedTime * 3)) * 0.06
  })
  const size = Math.max(0.4, r * 1.15)
  return (
    <group position={[x, groundAt(x, z), z]}>
      <group ref={ref} rotation-y={turn}>
        <Thing kind={kind} stage={stage} />
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.04} renderOrder={5}>
        <ringGeometry args={[size, size + 0.09, 36]} />
        <meshBasicMaterial color={fits ? '#1fa85a' : '#e5484d'} depthTest={false} transparent />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.035} renderOrder={4}>
        <circleGeometry args={[size, 36]} />
        <meshBasicMaterial color={fits ? '#7fe3a5' : '#ff9d97'} opacity={0.35} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
