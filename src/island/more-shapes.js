// More things of the shop, built from simple shapes: food and garden, animals, winter, and the big ones that
// take a while to save for. Every function gives [geometry, colour] parts; Decor.jsx joins and draws them.
import * as THREE from 'three'

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const tube = (top, bottom, h, x, y, z, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z)
const egg = (r, [sx, sy, sz], x, y, z) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z)
const ball = (r, x, y, z) => egg(r, [1, 1, 1], x, y, z)
const cone = (r, h, x, y, z, sides = 10) => new THREE.ConeGeometry(r, h, sides).translate(x, y, z)
const lying = (g, x, y, z, turn = 0) => g.rotateZ(Math.PI / 2).rotateY(turn).translate(x, y, z) // a pole along x
const round = (n, r, fn) => Array.from({ length: n }, (_, i) => fn(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, i)).flat()

const [WHITE, INK, RED, YELLOW, BLUE, PINK] = [0xffffff, 0x22304d, 0xe5533d, 0xffc83c, 0x4fb8e8, 0xff8fb1]
const [WOOD, LIGHT, BARK, LEAF, GRASS] = [0xa8713f, 0xd79e63, 0x7d5a3c, 0x3f9a4c, 0x5aa845]
const CABINS = [RED, YELLOW, BLUE, 0x57b94c, 0xff9f43, 0xa77bff, PINK, 0x3f9fe0]

const eyes = (x, y, z, r = 0.018) => [-x, x].map((s) => [ball(r, s, y, z), INK])

export const MORE = {
  mushrooms() {
    return [[-0.09, 0.05, 1.2], [0.13, -0.02, 0.85], [0.02, 0.18, 0.6], [-0.16, -0.12, 0.65]].flatMap(([x, z, s]) => [
      [tube(0.035 * s, 0.05 * s, 0.2 * s, x, 0.1 * s, z, 9), 0xf6ead2],
      [new THREE.SphereGeometry(0.13 * s, 14, 7, 0, 6.3, 0, 1.6).scale(1, 0.95, 1).translate(x, 0.18 * s, z), RED],
      ...[0.3, 1.7, 2.9, 4.2, 5.3].map((a, i) => {
        const up = i % 2 ? 0.55 : 0.95
        return [ball(0.022 * s, x + Math.cos(a) * Math.sin(up) * 0.125 * s, 0.18 * s + Math.cos(up) * 0.12 * s, z + Math.sin(a) * Math.sin(up) * 0.125 * s), WHITE]
      }),
    ])
  },
  vegetables() {
    const parts = [[box(1, 0.1, 0.76, 0, 0.05, 0), 0x7a5230], [box(1.08, 0.15, 0.05, 0, 0.075, 0.4), LIGHT], [box(1.08, 0.15, 0.05, 0, 0.075, -0.4), LIGHT], [box(0.05, 0.15, 0.8, 0.52, 0.075, 0), WOOD], [box(0.05, 0.15, 0.8, -0.52, 0.075, 0), WOOD]]
    for (let i = 0; i < 4; i++) {
      const x = -0.36 + i * 0.24
      // carrots, tomatoes on their sticks, cabbages
      parts.push([cone(0.045, 0.1, 0, 0, 0).rotateX(Math.PI).translate(x, 0.12, -0.24), 0xff8a2a], ...[-1, 0, 1].map((s) => [cone(0.018, 0.17, 0, 0.085, 0, 5).rotateZ(s * 0.4).translate(x, 0.15, -0.24), GRASS]))
      parts.push([tube(0.012, 0.012, 0.4, x, 0.28, 0, 5), WOOD], [egg(0.09, [1, 1.25, 1], x, 0.27, 0), LEAF], ...[[0.07, 0.2, 0.05], [-0.06, 0.28, 0.06], [0.02, 0.37, 0.07]].map(([a, y, z]) => [ball(0.035, x + a, y, z), RED]))
      parts.push([ball(0.075, x, 0.15, 0.24), 0x9fd36a], ...round(5, 0.075, (a, b) => [[egg(0.055, [1, 0.6, 1], x + a, 0.13, 0.24 + b), 0x6fb84c]]))
    }
    return parts
  },
  appletree() {
    const parts = [[tube(0.07, 0.11, 0.55, 0, 0.27, 0, 8), BARK], [ball(0.36, 0, 0.82, 0), LEAF], [ball(0.26, 0.24, 0.7, 0.1), 0x4bab57], [ball(0.26, -0.23, 0.72, -0.06), 0x37893f], [ball(0.24, 0.02, 1.08, 0.02), 0x4bab57], [ball(0.22, -0.06, 0.68, 0.24), 0x4bab57]]
    for (const [x, y, z] of [[0.3, 0.86, 0.2], [0.08, 0.95, 0.35], [-0.2, 0.8, 0.27], [0.42, 0.65, 0.24], [-0.42, 0.72, 0.1], [0.1, 0.66, 0.42], [-0.1, 1.2, 0.18], [0.2, 0.9, -0.32], [-0.25, 0.85, -0.3]]) parts.push([ball(0.05, x, y, z), RED])
    parts.push([ball(0.045, 0.3, 0.045, 0.28), RED], [ball(0.045, -0.24, 0.045, 0.34), RED])
    return parts
  },
  beehive() {
    const parts = [[box(0.42, 0.04, 0.42, 0, 0.24, 0), WOOD]]
    for (const x of [-0.16, 0.16]) for (const z of [-0.16, 0.16]) parts.push([box(0.045, 0.24, 0.045, x, 0.12, z), BARK])
    ;[[0.19, 0.33], [0.21, 0.42], [0.195, 0.51], [0.155, 0.59], [0.09, 0.65]].forEach(([r, y], i) => parts.push([egg(r, [1, 0.36, 1], 0, y, 0), i % 2 ? 0xf2b33d : 0xe39a2a]))
    parts.push([egg(0.05, [1, 1, 0.3], 0, 0.36, 0.2), 0x5a3a1e])
    return parts
  },
  bee: () => [[egg(0.032, [1.4, 1, 1], 0, 0, 0), YELLOW], [new THREE.TorusGeometry(0.028, 0.01, 5, 10).rotateY(Math.PI / 2), INK], ...[-1, 1].map((s) => [egg(0.024, [0.8, 0.2, 1.3], 0, 0.035, s * 0.028), WHITE])],
  picnic() {
    const parts = []
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) parts.push([box(0.165, 0.015, 0.165, (i - 2.5) * 0.165, 0.02, (j - 2.5) * 0.165), (i + j) % 2 ? WHITE : RED])
    // the basket
    parts.push([box(0.3, 0.17, 0.2, -0.2, 0.11, -0.2), LIGHT], [box(0.32, 0.03, 0.22, -0.2, 0.2, -0.2), WOOD], [new THREE.TorusGeometry(0.12, 0.014, 6, 14, Math.PI).translate(-0.2, 0.21, -0.2), WOOD])
    // a melon, a plate with sandwiches, two cups
    parts.push([new THREE.CylinderGeometry(0.15, 0.15, 0.06, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0.24, 0.03, -0.16), 0x3f9a4c], [new THREE.CylinderGeometry(0.125, 0.125, 0.066, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0.24, 0.035, -0.16), 0xff5f5f])
    parts.push([tube(0.14, 0.11, 0.02, -0.04, 0.04, 0.18, 16), 0xe9f3fa])
    for (const [x, turn] of [[-0.1, 0.2], [0.02, -0.2]]) parts.push([new THREE.CylinderGeometry(0.075, 0.075, 0.03, 3).rotateY(turn).translate(x, 0.07, 0.18), 0xf3d19b], [new THREE.CylinderGeometry(0.07, 0.07, 0.014, 3).rotateY(turn).translate(x, 0.09, 0.18), 0x8bd05f], [new THREE.CylinderGeometry(0.075, 0.075, 0.03, 3).rotateY(turn).translate(x, 0.11, 0.18), 0xf3d19b])
    for (const [x, z, c] of [[0.24, 0.12, BLUE], [0.33, 0.25, YELLOW]]) parts.push([tube(0.036, 0.028, 0.09, x, 0.07, z, 12), c])
    return parts
  },
  treehouse() {
    const parts = [[tube(0.17, 0.26, 1.15, 0, 0.57, 0, 9), BARK], [box(1.05, 0.06, 0.95, 0, 0.93, 0), LIGHT]]
    for (const a of [0.5, 2.2, 3.8, 5.4]) parts.push([new THREE.CylinderGeometry(0.03, 0.045, 0.5, 6).translate(0, 0.25, 0).rotateX(0.85).rotateY(a).translate(0, 0.52, 0), BARK])
    // the house
    parts.push([box(0.6, 0.48, 0.5, 0, 1.2, -0.12), 0xf2d6a2], [box(0.17, 0.31, 0.02, 0.12, 1.12, 0.14), 0x7a4a2c], [ball(0.013, 0.17, 1.12, 0.155), YELLOW], [box(0.17, 0.16, 0.02, -0.14, 1.23, 0.14), 0x8fdcff], [box(0.21, 0.02, 0.04, -0.14, 1.14, 0.15), WHITE])
    for (const s of [-1, 1]) parts.push([new THREE.BoxGeometry(0.46, 0.05, 0.66).rotateZ(s * -0.7).translate(s * 0.17, 1.55, -0.12), RED])
    parts.push([new THREE.CylinderGeometry(0.3, 0.3, 0.48, 3).rotateX(Math.PI / 2).scale(1, 0.75, 1).translate(0, 1.5, -0.12), 0xf2d6a2])
    // the railing, the ladder and the leaves around it
    for (const x of [-0.5, -0.25, 0.5]) parts.push([box(0.03, 0.22, 0.03, x, 1.06, 0.45), WOOD])
    parts.push([box(0.3, 0.03, 0.03, -0.37, 1.17, 0.45), WOOD])
    for (const x of [0.03, 0.25]) parts.push([new THREE.BoxGeometry(0.03, 1.02, 0.03).rotateX(-0.22).translate(x, 0.47, 0.58), WOOD])
    for (let i = 0; i < 6; i++) parts.push([box(0.24, 0.025, 0.03, 0.14, 0.12 + i * 0.15, 0.665 - i * 0.034), LIGHT])
    for (const [x, y, z, r] of [[-0.52, 1.55, -0.3, 0.3], [0.52, 1.6, -0.28, 0.32], [0, 1.95, -0.35, 0.36], [-0.32, 1.85, -0.42, 0.28], [0.36, 1.9, -0.4, 0.26], [0, 1.45, -0.55, 0.3]]) parts.push([ball(r, x, y, z), r > 0.29 ? LEAF : 0x4bab57])
    return parts
  },
  carousel() {
    return [[tube(0.82, 0.86, 0.1, 0, 0.05, 0, 28), 0xf4e3c1], [new THREE.TorusGeometry(0.83, 0.035, 6, 32).rotateX(Math.PI / 2).translate(0, 0.1, 0), RED], [tube(0.12, 0.15, 1.05, 0, 0.6, 0, 12), YELLOW]]
  },
  ride() {
    const parts = [[tube(0.76, 0.76, 0.03, 0, 0.13, 0, 28), LIGHT]]
    for (let i = 0; i < 12; i++) {
      parts.push([new THREE.ConeGeometry(0.88, 0.42, 2, 1, true, (i * Math.PI) / 6, Math.PI / 6).translate(0, 1.36, 0), i % 2 ? WHITE : RED])
      const a = (i * Math.PI) / 6
      parts.push([ball(0.045, Math.sin(a) * 0.85, 1.13, Math.cos(a) * 0.85), i % 2 ? BLUE : YELLOW])
    }
    parts.push([ball(0.07, 0, 1.6, 0), YELLOW])
    round(6, 0.57, (x, z, i) => {
      const horse = [[egg(0.1, [1.5, 0.85, 0.75], 0, 0, 0), WHITE], [new THREE.CylinderGeometry(0.045, 0.06, 0.18, 8).rotateZ(-0.5).translate(0.14, 0.1, 0), WHITE], [egg(0.055, [1.5, 0.9, 0.85], 0.21, 0.18, 0), WHITE], [box(0.09, 0.05, 0.16, -0.01, 0.075, 0), CABINS[i]], [box(0.05, 0.15, 0.02, 0.1, 0.16, 0), CABINS[i]], [egg(0.03, [2, 0.8, 0.8], -0.17, 0.02, 0), CABINS[i]]]
      for (const [lx, lz, lean] of [[0.09, 0.045, 0.6], [0.09, -0.045, 0.3], [-0.09, 0.045, -0.5], [-0.09, -0.045, -0.2]]) horse.push([new THREE.CylinderGeometry(0.018, 0.016, 0.15, 6).translate(0, -0.075, 0).rotateZ(lean).translate(lx, -0.05, lz), WHITE])
      const a = -Math.atan2(z, x) - Math.PI / 2
      for (const [g, c] of horse) parts.push([g.rotateY(a).translate(x, 0.45 + (i % 2) * 0.12, z), c])
      parts.push([tube(0.014, 0.014, 1.02, x, 0.64, z, 6), YELLOW])
      return []
    })
    return parts
  },
  ferris() {
    const parts = [[box(1.1, 0.07, 0.8, 0, 0.035, 0), 0xf4e3c1], [box(0.4, 0.05, 0.2, 0, 0.09, 0.42), WOOD]]
    for (const z of [-0.24, 0.24]) for (const s of [-1, 1]) parts.push([new THREE.CylinderGeometry(0.035, 0.05, 1.42, 8).translate(0, -0.71, 0).rotateZ(s * 0.32).translate(0, 1.4, z), 0x3f7fc4])
    parts.push([new THREE.CylinderGeometry(0.05, 0.05, 0.6, 10).rotateX(Math.PI / 2).translate(0, 1.38, 0), 0x6b7684])
    return parts
  },
  wheel() {
    const parts = []
    for (const z of [-0.13, 0.13]) {
      parts.push([new THREE.TorusGeometry(1.02, 0.026, 7, 44).translate(0, 0, z), RED], [new THREE.TorusGeometry(0.55, 0.016, 6, 32).translate(0, 0, z), WHITE], [new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0, z), YELLOW])
      for (let i = 0; i < 8; i++) parts.push([new THREE.CylinderGeometry(0.014, 0.014, 1.02, 5).translate(0, 0.51, 0).rotateZ((i * Math.PI) / 4).translate(0, 0, z), WHITE], [ball(0.034, Math.cos(i * 0.785 + 0.39) * 1.02, Math.sin(i * 0.785 + 0.39) * 1.02, z), YELLOW])
    }
    for (let i = 0; i < 8; i++) parts.push([new THREE.CylinderGeometry(0.016, 0.016, 0.28, 6).rotateX(Math.PI / 2).translate(Math.sin(i * 0.785) * 1.02, Math.cos(i * 0.785) * 1.02, 0), 0x6b7684])
    return parts
  },
  ...Object.fromEntries(CABINS.map((c, i) => [`cabin${i}`, () => [[tube(0.012, 0.012, 0.13, 0, -0.06, 0, 5), 0x6b7684], [cone(0.17, 0.09, 0, -0.13, 0, 8), WHITE], [tube(0.012, 0.012, 0.16, 0.1, -0.23, 0, 5), WHITE], [tube(0.012, 0.012, 0.16, -0.1, -0.23, 0, 5), WHITE], [tube(0.135, 0.1, 0.13, 0, -0.33, 0, 12), c]]])),
  // ---- Animals: a body and a head that looks around ----
  rabbit: () => [[egg(0.13, [0.95, 0.95, 1.2], 0, 0.13, -0.03), 0xf3ece2], [ball(0.05, 0, 0.13, -0.19), WHITE], ...[-0.07, 0.07].flatMap((x) => [[egg(0.045, [0.8, 0.55, 1.6], x, 0.03, 0.05), WHITE], [egg(0.07, [0.7, 1, 1.1], x * 1.45, 0.09, -0.06), 0xe8ddce]])],
  rabbitHead: () => [[egg(0.1, [1, 0.95, 1], 0, 0, 0), 0xf3ece2], ...[-0.04, 0.04].flatMap((x) => [[egg(0.034, [0.75, 3, 0.5], x, 0.16, -0.02), 0xf3ece2], [egg(0.022, [0.7, 3.4, 0.3], x, 0.16, -0.005), PINK], [ball(0.034, x * 0.7, -0.03, 0.085), WHITE]]), [ball(0.016, 0, -0.005, 0.105), PINK], ...eyes(0.055, 0.03, 0.078, 0.017)],
  duck: () => [[egg(0.15, [0.95, 0.78, 1.3], 0, 0.15, 0), WHITE], [new THREE.ConeGeometry(0.07, 0.15, 8).rotateX(-1).translate(0, 0.21, -0.2), WHITE], ...[-1, 1].flatMap((s) => [[egg(0.09, [0.3, 0.7, 1.25], s * 0.135, 0.17, -0.02), 0xe6eef4], [box(0.06, 0.02, 0.09, s * 0.06, 0.01, 0.04), 0xff9f2e], [tube(0.012, 0.012, 0.06, s * 0.06, 0.04, 0.01, 5), 0xff9f2e]]), [tube(0.045, 0.07, 0.14, 0, 0.27, 0.13), WHITE]],
  duckHead: () => [[ball(0.082, 0, 0, 0), WHITE], [egg(0.05, [1, 0.35, 1.5], 0, -0.015, 0.1), 0xff9f2e], ...eyes(0.05, 0.025, 0.058, 0.015)],
  cat: () => [[egg(0.125, [0.95, 1.3, 1], 0, 0.16, -0.03), 0xf0a04b], [egg(0.08, [0.9, 1.4, 0.6], 0, 0.15, 0.055), 0xfff3e0], ...[-0.055, 0.055].flatMap((x) => [[tube(0.03, 0.032, 0.18, x, 0.09, 0.09, 8), 0xf0a04b], [egg(0.036, [1, 0.6, 1.2], x, 0.02, 0.11), 0xfff3e0], [egg(0.07, [0.8, 0.8, 1.2], x * 1.7, 0.06, -0.03), 0xe08d38]]), ...[0.13, 0.2, 0.27].map((y) => [new THREE.TorusGeometry(0.115 - Math.abs(y - 0.18) * 0.2, 0.013, 5, 14, Math.PI).rotateX(Math.PI / 2).rotateY(0).translate(0, y, -0.045), 0xc97526])],
  catHead: () => [[egg(0.115, [1.08, 0.92, 0.95], 0, 0, 0), 0xf0a04b], ...[-0.07, 0.07].flatMap((x) => [[cone(0.045, 0.09, x, 0.115, -0.01, 4), 0xf0a04b], [cone(0.026, 0.055, x, 0.105, 0.016, 4), PINK], [ball(0.035, x * 0.4, -0.035, 0.092), 0xfff3e0]]), [ball(0.014, 0, -0.012, 0.118), PINK], ...eyes(0.052, 0.018, 0.094, 0.02), ...[-0.03, 0, 0.03].map((x) => [box(0.013, 0.05, 0.02, x, 0.095, 0.055), 0xc97526])],
  catTail: () => [[new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.06, 0, -0.1], [0.12, 0.08, -0.13], [0.11, 0.2, -0.1]].map((p) => new THREE.Vector3(...p))), 10, 0.024, 6), 0xe08d38], [ball(0.028, 0.11, 0.205, -0.1), 0xfff3e0]],
  dog: () => [[egg(0.14, [0.95, 0.9, 1.45], 0, 0.24, -0.04), 0xb9793f], [egg(0.1, [0.95, 0.95, 0.9], 0, 0.22, 0.11), 0xfff3e0], ...[[-0.075, 0.09], [0.075, 0.09], [-0.075, -0.16], [0.075, -0.16]].flatMap(([x, z]) => [[tube(0.033, 0.033, 0.18, x, 0.1, z, 8), 0xb9793f], [egg(0.04, [1, 0.6, 1.2], x, 0.02, z + 0.015), 0xfff3e0]]), ],
  dogHead: () => [[egg(0.12, [1, 0.95, 0.95], 0, 0, 0), 0xb9793f], [egg(0.065, [1.05, 0.8, 1.2], 0, -0.035, 0.105), 0xfff3e0], [egg(0.024, [1.3, 0.9, 0.9], 0, -0.005, 0.18), INK], [egg(0.024, [0.9, 1.5, 0.4], 0, -0.095, 0.145), PINK], ...[-1, 1].map((s) => [egg(0.055, [0.55, 1.4, 0.9], s * 0.118, -0.01, 0), 0x7d4d25]), ...eyes(0.05, 0.035, 0.1, 0.019)],
  dogTail: () => [[new THREE.CylinderGeometry(0.014, 0.028, 0.18, 7).translate(0, 0.09, 0).rotateX(-0.7), 0xb9793f]],
  // What a grown animal wears around its neck.
  ...Object.fromEntries(
    [['rabbit', 0.075, 0.9, [0, 0.205, 0.08], BLUE], ['duck', 0.062, 1.35, [0, 0.31, 0.13], RED], ['cat', 0.085, 1.4, [0, 0.31, 0.015], BLUE], ['dog', 0.085, 1.2, [0, 0.32, 0.13], RED], ['pony', 0.088, 0.75, [0, 0.61, 0.215], BLUE]].map(([kind, r, tilt, [x, y, z], color]) => [
      `${kind}Collar`,
      () => [[new THREE.TorusGeometry(r, 0.018, 6, 18).rotateX(tilt).translate(x, y, z), color], [ball(0.024, x, y - Math.sin(tilt) * 0.02 - Math.cos(tilt) * r - 0.012, z + Math.sin(tilt) * r + 0.012), YELLOW]],
    ]),
  ),
  // ---- Prizes of full shelves ----
  watermill() {
    const parts = [[box(0.62, 0.62, 0.62, -0.18, 0.36, -0.04), 0xf2d6a2], [box(0.68, 0.14, 0.68, -0.18, 0.07, -0.04), 0x9aa3ab], [new THREE.CylinderGeometry(0.3, 0.3, 0.62, 3).rotateX(Math.PI / 2).scale(1, 0.72, 1).translate(-0.18, 0.74, -0.04), 0xf2d6a2]]
    for (const s of [-1, 1]) parts.push([new THREE.BoxGeometry(0.54, 0.055, 0.8).rotateZ(s * -0.72).translate(-0.18 + s * 0.19, 0.84, -0.04), 0xc9503a])
    parts.push([box(0.19, 0.33, 0.02, -0.28, 0.3, 0.28), 0x7a4a2c], [ball(0.014, -0.22, 0.3, 0.295), YELLOW], [box(0.16, 0.16, 0.02, -0.03, 0.42, 0.28), 0x8fdcff], [box(0.2, 0.025, 0.04, -0.03, 0.33, 0.29), WHITE], [tube(0.07, 0.07, 0.02, -0.18, 0.78, 0.28, 14).rotateX(0), 0x8fdcff])
    for (const x of [-0.45, 0.09]) parts.push([box(0.045, 0.62, 0.045, x, 0.37, 0.27), WOOD])
    // the stream below the wheel, between stones, and the channel that brings the water
    parts.push([box(0.3, 0.05, 1.16, 0.36, 0.03, 0), 0x4fc4ea], ...[-0.5, -0.25, 0.02, 0.28, 0.52].flatMap((z, i) => [[egg(0.075, [1, 0.7, 1.2], 0.55, 0.04, z), i % 2 ? 0x9aa3ab : 0xb4bcc2]]), [box(0.2, 0.03, 0.42, 0.36, 0.95, -0.36), WOOD], [box(0.14, 0.02, 0.42, 0.36, 0.97, -0.355), 0x4fc4ea], [box(0.035, 0.94, 0.035, 0.3, 0.47, -0.54), BARK], [box(0.035, 0.94, 0.035, 0.42, 0.47, -0.54), BARK])
    parts.push([new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8).rotateZ(Math.PI / 2).translate(0.28, 0.48, 0), 0x6b7684])
    return parts
  },
  millwheel() {
    const parts = [[new THREE.CylinderGeometry(0.075, 0.075, 0.2, 12).rotateZ(Math.PI / 2), BARK]]
    for (const x of [-0.08, 0.08]) parts.push([new THREE.TorusGeometry(0.36, 0.022, 6, 28).rotateY(Math.PI / 2).translate(x, 0, 0), WOOD])
    for (let i = 0; i < 10; i++) parts.push([new THREE.BoxGeometry(0.17, 0.12, 0.018).translate(0, 0.37, 0).rotateX((i * Math.PI) / 5), LIGHT], [new THREE.BoxGeometry(0.03, 0.33, 0.022).translate(0, 0.18, 0).rotateX((i * Math.PI) / 5), WOOD])
    return parts
  },
  train() {
    const parts = [[box(1.2, 0.1, 0.5, 0, 0.05, -0.3), 0xd8cdb8], [box(1.2, 0.025, 0.06, 0, 0.11, -0.09), YELLOW], [box(0.5, 0.42, 0.28, -0.2, 0.31, -0.38), 0xf2d6a2], [box(0.12, 0.27, 0.02, -0.3, 0.235, -0.235), 0x7a4a2c], [box(0.15, 0.14, 0.02, -0.1, 0.33, -0.235), 0x8fdcff]]
    parts.push([new THREE.BoxGeometry(1.22, 0.045, 0.34).rotateX(0.2).translate(0, 0.62, -0.18), RED], [new THREE.BoxGeometry(1.22, 0.045, 0.3).rotateX(-0.35).translate(0, 0.6, -0.47), 0xc9432f])
    for (const x of [-0.54, 0.24, 0.54]) parts.push([tube(0.018, 0.022, 0.5, x, 0.35, -0.12, 8), WHITE])
    parts.push([box(0.26, 0.025, 0.1, 0.38, 0.22, -0.4), WOOD], [box(0.26, 0.09, 0.02, 0.38, 0.3, -0.45), WOOD], [box(0.02, 0.1, 0.09, 0.28, 0.16, -0.4), INK], [box(0.02, 0.1, 0.09, 0.48, 0.16, -0.4), INK])
    parts.push([new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18).rotateX(Math.PI / 2).translate(0.24, 0.8, -0.18), WHITE], [new THREE.TorusGeometry(0.075, 0.014, 6, 20).translate(0.24, 0.8, -0.165), INK], [box(0.01, 0.05, 0.01, 0.24, 0.82, -0.16), INK], [box(0.035, 0.01, 0.01, 0.255, 0.8, -0.16), INK], [tube(0.012, 0.012, 0.12, 0.24, 0.69, -0.18, 6), INK])
    return parts
  },
  // They drive towards +z.
  engine() {
    const parts = [[box(0.17, 0.05, 0.36, 0, 0.075, 0), INK], [new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14).rotateX(Math.PI / 2).translate(0, 0.165, 0.07), RED], [new THREE.CylinderGeometry(0.074, 0.074, 0.02, 14).rotateX(Math.PI / 2).translate(0, 0.165, 0.17), YELLOW], [box(0.17, 0.19, 0.13, 0, 0.19, -0.1), RED], [box(0.21, 0.025, 0.18, 0, 0.3, -0.1), INK], [box(0.175, 0.07, 0.08, 0, 0.235, -0.1), 0x8fdcff], [tube(0.034, 0.022, 0.1, 0, 0.27, 0.11, 10), INK], [ball(0.026, 0, 0.25, 0.02), YELLOW], [ball(0.022, 0, 0.17, 0.185), 0xfff3b0], [cone(0.09, 0.07, 0, 0, 0, 4).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.055, 0.2), YELLOW]]
    for (const s of [-1, 1]) for (const z of [-0.11, 0.0, 0.11]) parts.push([new THREE.CylinderGeometry(0.042, 0.042, 0.025, 12).rotateZ(Math.PI / 2).translate(s * 0.09, 0.042, z), YELLOW])
    return parts
  },
  ...Object.fromEntries([[1, BLUE], [2, 0x57b94c]].map(([n, c]) => [`wagon${n}`, () => [[box(0.17, 0.04, 0.27, 0, 0.075, 0), INK], [box(0.18, 0.09, 0.27, 0, 0.135, 0), c], [box(0.13, 0.03, 0.05, 0, 0.17, -0.05), LIGHT], ...[-1, 1].flatMap((s) => [-1, 1].flatMap((f) => [[box(0.014, 0.13, 0.014, s * 0.08, 0.24, f * 0.12), WHITE], [new THREE.CylinderGeometry(0.036, 0.036, 0.025, 12).rotateZ(Math.PI / 2).translate(s * 0.09, 0.036, f * 0.08), YELLOW]])), [box(0.21, 0.022, 0.31, 0, 0.31, 0), c], [box(0.03, 0.02, 0.08, 0, 0.08, 0.16), INK]]])),
  fireworks() {
    const parts = [[box(0.42, 0.16, 0.34, 0, 0.08, 0), RED], [box(0.44, 0.03, 0.36, 0, 0.16, 0), YELLOW], [box(0.05, 0.12, 0.35, 0, 0.08, 0), YELLOW]]
    for (const [x, z, h, c, lean] of [[-0.13, -0.06, 0.3, BLUE, 0.12], [0, 0.05, 0.4, PINK, 0], [0.13, -0.05, 0.28, 0x57b94c, -0.12]]) {
      const rocket = [[tube(0.045, 0.045, h * 0.62, 0, h * 0.75, 0, 12), c], [cone(0.06, 0.11, 0, h * 1.06 + 0.05, 0, 12), YELLOW], [tube(0.046, 0.046, 0.03, 0, h * 0.75, 0, 12), WHITE], [tube(0.009, 0.009, h, 0, h * 0.4, 0, 5), WOOD]]
      for (const [g, color] of rocket) parts.push([g.rotateZ(lean).translate(x, 0.12, z), color])
    }
    return parts
  },
  rocket() {
    const parts = [[tube(0.48, 0.52, 0.07, 0, 0.035, 0, 24), 0x9aa3ab], [new THREE.TorusGeometry(0.4, 0.022, 6, 28).rotateX(Math.PI / 2).translate(0, 0.075, 0), YELLOW]]
    // the tower beside it
    for (const x of [-0.42, -0.32]) for (const z of [-0.12, -0.02]) parts.push([box(0.022, 1.2, 0.022, x, 0.65, z), RED])
    for (let i = 0; i < 6; i++) parts.push([box(0.12, 0.02, 0.12, -0.37, 0.2 + i * 0.2, -0.07), i % 2 ? WHITE : RED])
    return parts
  },
  ship() {
    const body = [[0, 1.12], [0.05, 1.05], [0.12, 0.88], [0.165, 0.65], [0.165, 0.4], [0.12, 0.16], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y))
    const parts = [[new THREE.LatheGeometry(body.slice(1), 20), 0xf4f7fa], [cone(0.13, 0.32, 0, 1.02, 0, 20), RED], [tube(0.17, 0.17, 0.045, 0, 0.42, 0, 20), RED], [new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18).rotateX(Math.PI / 2).translate(0, 0.66, 0.155), 0x8fdcff], [new THREE.TorusGeometry(0.076, 0.017, 7, 20).translate(0, 0.66, 0.17), BLUE], [tube(0.08, 0.11, 0.08, 0, 0.13, 0, 14), 0x6b7684]]
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Shape([[0, 0], [0.17, -0.2], [0.17, -0.34], [0, -0.2]].map(([x, y]) => new THREE.Vector2(x, y)))
      parts.push([new THREE.ExtrudeGeometry(fin, { depth: 0.03, bevelEnabled: false }).translate(0.12, 0.4, -0.015).rotateY((i * Math.PI * 2) / 3 + Math.PI / 6), RED])
    }
    return parts
  },
  pony() {
    const parts = [[egg(0.16, [0.88, 0.92, 1.45], 0, 0.42, -0.04), 0xc98a52], [new THREE.CylinderGeometry(0.065, 0.1, 0.3, 10).rotateX(0.55).translate(0, 0.58, 0.2), 0xc98a52], [box(0.2, 0.05, 0.17, 0, 0.56, -0.05), RED], [egg(0.085, [1, 0.5, 1.1], 0, 0.59, -0.05), 0x7a4a2c]]
    for (const x of [-0.085, 0.085]) for (const z of [0.12, -0.19]) parts.push([tube(0.042, 0.034, 0.3, x, 0.19, z, 8), 0xc98a52], [tube(0.038, 0.044, 0.07, x, 0.035, z, 8), 0x5a3a1e], [tube(0.038, 0.038, 0.05, x, 0.095, z, 8), WHITE])
    for (let i = 0; i < 5; i++) parts.push([ball(0.05, 0, 0.55 + i * 0.05, 0.09 + i * 0.027), 0xfff0cf])
    return parts
  },
  ponyHead: () => [[egg(0.092, [0.85, 0.95, 1.25], 0, 0, 0), 0xc98a52], [egg(0.066, [0.95, 0.85, 1.1], 0, -0.045, 0.11), 0xf0d3ae], [egg(0.03, [1, 2.2, 0.4], 0, 0.02, 0.105), WHITE], ...[-0.05, 0.05].flatMap((x) => [[cone(0.028, 0.09, x, 0.11, -0.03, 6), 0xc98a52], [ball(0.009, x * 0.45, -0.04, 0.182), 0x7a4a2c]]), [ball(0.045, 0, 0.1, 0.0), 0xfff0cf], [ball(0.036, 0.012, 0.075, 0.06), 0xfff0cf], ...eyes(0.066, 0.02, 0.06, 0.019)],
  ponyTail: () => [[egg(0.045, [1, 2.1, 1], 0, -0.06, -0.03), 0xfff0cf], [egg(0.036, [1, 2, 1], 0, -0.17, -0.045), 0xfff0cf]],
  snowglobe() {
    const parts = [[tube(0.36, 0.42, 0.14, 0, 0.07, 0, 28), 0x8a4f2c], [tube(0.37, 0.37, 0.03, 0, 0.155, 0, 28), YELLOW], [box(0.2, 0.06, 0.02, 0, 0.075, 0.395), YELLOW], [new THREE.SphereGeometry(0.4, 24, 6, 0, 6.3, 1.98, 1.1).scale(1, 0.55, 1).translate(0, 0.38, 0), WHITE], [tube(0.34, 0.3, 0.06, 0, 0.2, 0, 28), WHITE]]
    parts.push([box(0.17, 0.13, 0.13, -0.07, 0.29, 0), 0xb5653b], ...[-1, 1].map((s) => [new THREE.BoxGeometry(0.14, 0.025, 0.17).rotateZ(s * -0.7).translate(-0.07 + s * 0.05, 0.385, 0), WHITE]), [box(0.04, 0.07, 0.01, -0.09, 0.265, 0.068), 0x5a3a1e], [box(0.04, 0.04, 0.01, -0.03, 0.295, 0.068), 0xffe27a])
    for (const [x, z, s] of [[0.13, 0.05, 1], [0.19, -0.09, 0.75], [-0.22, -0.08, 0.8]]) for (const k of [0, 1]) parts.push([cone(0.07 * s * (1 - k * 0.25), 0.13 * s, x, 0.23 + (0.08 + k * 0.08) * s, z, 9), k ? 0x3fae74 : 0x2f9a63])
    return parts
  },
  // ---- Presents of the special weeks ----
  lighthouse() {
    const parts = [[tube(0.4, 0.46, 0.12, 0, 0.06, 0, 18), 0x9aa3ab]]
    for (let i = 0; i < 5; i++) parts.push([tube(0.31 - (i + 1) * 0.028, 0.31 - i * 0.028, 0.27, 0, 0.255 + i * 0.27, 0, 20), i % 2 ? WHITE : RED])
    parts.push([tube(0.27, 0.24, 0.05, 0, 1.49, 0, 20), INK], [tube(0.12, 0.12, 0.2, 0, 1.61, 0, 14), 0xfff0a0], [cone(0.2, 0.18, 0, 1.8, 0, 16), RED], [ball(0.035, 0, 1.9, 0), YELLOW], [box(0.16, 0.26, 0.03, 0, 0.25, 0.3), 0x7a4a2c])
    parts.push(...round(8, 0.24, (x, z) => [[tube(0.009, 0.009, 0.12, x, 1.57, z, 5), INK]]), [new THREE.TorusGeometry(0.24, 0.011, 5, 24).rotateX(Math.PI / 2).translate(0, 1.63, 0), INK], ...round(4, 0.13, (x, z) => [[box(0.02, 0.2, 0.02, x, 1.61, z), INK]]))
    for (const [y, r] of [[0.68, 0.255], [1.1, 0.215]]) parts.push([new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14).rotateX(Math.PI / 2).translate(0, y, r), 0x8fdcff])
    return parts
  },
  greenhouse() {
    const [w, d, h] = [0.92, 0.66, 0.5]
    const parts = [[box(w + 0.08, 0.1, d + 0.08, 0, 0.05, 0), 0xc98a52], [box(w - 0.05, 0.03, d - 0.05, 0, 0.11, 0), 0x6b4a2f]]
    for (const x of [-w / 2, -w / 6, w / 6, w / 2]) {
      for (const z of [-d / 2, d / 2]) if (!(z > 0 && Math.abs(x) < 0.01)) parts.push([box(0.03, h, 0.03, x, 0.1 + h / 2, z), WHITE])
      for (const s of [-1, 1]) parts.push([new THREE.BoxGeometry(0.03, 0.03, 0.43).rotateX(s * 0.69).translate(x, 0.1 + h + 0.135, s * d * 0.25), WHITE])
    }
    for (const z of [-d / 2, d / 2]) parts.push([box(w, 0.03, 0.03, 0, 0.1 + h, z), WHITE])
    for (const x of [-w / 2, w / 2]) parts.push([box(0.03, 0.03, d, x, 0.1 + h, 0), WHITE])
    parts.push([box(w + 0.02, 0.035, 0.035, 0, 0.1 + h + 0.275, 0), 0x3f9a4c])
    // two rows of plants, with a pumpkin and tomatoes
    for (let i = 0; i < 4; i++) for (const z of [-0.17, 0.15]) {
      const x = -0.32 + i * 0.21
      parts.push([ball(0.085, x, 0.21, z), i % 2 ? LEAF : 0x7cc65a], [ball(0.06, x + 0.03, 0.3, z), LEAF], [ball(0.03, x + 0.05, 0.25, z + 0.07), [RED, YELLOW, PINK, 0xff9f43][(i + (z > 0 ? 1 : 0)) % 4]])
    }
    return parts
  },
  greenglass() {
    const parts = [[box(0.9, 0.48, 0.64, 0, 0.35, 0), 0xc9f1ff]]
    for (const s of [-1, 1]) parts.push([new THREE.BoxGeometry(0.9, 0.012, 0.42).rotateX(s * 0.69).translate(0, 0.735, s * 0.165), 0xc9f1ff])
    return parts
  },
  pirateflag() {
    const parts = [...round(6, 0.2, (x, z, i) => [[egg(0.12, [1, 0.7, 1], x, 0.05, z), i % 2 ? 0x9aa3ab : 0xb4bcc2]]), [tube(0.025, 0.035, 1.6, 0, 0.8, 0, 8), WOOD], [ball(0.05, 0, 1.62, 0), YELLOW]]
    // a small chest at the foot
    parts.push([box(0.28, 0.14, 0.18, 0.02, 0.16, 0.24), WOOD], [new THREE.CylinderGeometry(0.09, 0.09, 0.28, 12, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).rotateX(-Math.PI / 2).translate(0.02, 0.23, 0.24), 0x8a4f2c], [box(0.05, 0.07, 0.02, 0.02, 0.22, 0.335), YELLOW])
    return parts
  },
  jollyroger() {
    const parts = []
    for (let i = 0; i < 6; i++) parts.push([box(0.13, 0.5, 0.02, 0.09 + i * 0.12, 0, Math.sin(i * 1.1) * 0.03), 0x252b3d])
    const front = (z) => [[egg(0.1, [1, 0.9, 0.25], 0.38, 0.05, z), WHITE], [box(0.1, 0.07, 0.03, 0.38, -0.035, z), WHITE], ...[-0.036, 0.036].map((x) => [egg(0.024, [1, 1.1, 0.8], 0.38 + x, 0.05, z + Math.sign(z) * 0.018), 0x252b3d])]
    for (const z of [0.045, -0.045]) {
      parts.push(...front(z))
      for (const s of [-1, 1]) parts.push([new THREE.BoxGeometry(0.34, 0.03, 0.02).rotateZ(s * 0.42).translate(0.38, -0.13, z), WHITE])
    }
    return parts
  },
  turtle() {
    const parts = [[new THREE.SphereGeometry(0.4, 22, 11, 0, 6.29, 0, 1.65).scale(1, 0.78, 1.15).translate(0, 0.16, 0), 0x3f9a4c], [tube(0.43, 0.41, 0.07, 0, 0.15, 0, 26).scale(1, 1, 1.12), 0xe8cf8a]]
    // the plates of the shell
    parts.push([egg(0.13, [1, 0.32, 1], 0, 0.465, 0), 0x7cc65a], ...round(6, 0.255, (x, z) => [[egg(0.1, [1, 0.42, 1], x, 0.375, z * 1.12), 0x7cc65a]]))
    for (const s of [-1, 1]) for (const z of [0.3, -0.3]) parts.push([egg(0.13, [1.1, 0.6, 0.85], s * 0.37, 0.09, z), 0x8fd16a])
    parts.push([egg(0.15, [0.95, 0.95, 1.1], 0, 0.3, 0.6), 0x8fd16a], [egg(0.1, [0.9, 1, 1.2], 0, 0.2, 0.48), 0x8fd16a], [cone(0.05, 0.14, 0, 0, 0, 7).rotateX(-1.9).translate(0, 0.12, -0.5), 0x8fd16a])
    for (const x of [-0.075, 0.075]) parts.push([ball(0.04, x, 0.36, 0.7), WHITE], [ball(0.024, x * 1.05, 0.365, 0.727), INK], [ball(0.022, x * 1.5, 0.28, 0.715), PINK])
    return parts
  },
  drums() {
    const drum = (r, h, x, y, z, c, tilt = 0) => [[new THREE.CylinderGeometry(r, r, h, 22).rotateX(tilt).translate(x, y, z), c], [new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.02, 22).translate(0, h / 2, 0).rotateX(tilt).translate(x, y, z), WHITE]]
    const parts = [[tube(0.52, 0.52, 0.04, 0, 0.02, 0, 30), 0x6b55c9], ...drum(0.25, 0.26, 0, 0.31, 0.12, RED, Math.PI / 2), [new THREE.TorusGeometry(0.25, 0.018, 6, 26).translate(0, 0.31, 0.25), YELLOW], [egg(0.1, [1, 1, 0.12], 0, 0.31, 0.262), YELLOW]]
    for (const s of [-1, 1]) parts.push(...drum(0.12, 0.13, s * 0.14, 0.65, 0.05, BLUE, 0.35), [tube(0.012, 0.012, 0.25, s * 0.14, 0.5, 0.05, 6), 0x9aa3ab])
    parts.push(...drum(0.15, 0.13, -0.36, 0.36, 0.02, YELLOW), [tube(0.016, 0.016, 0.3, -0.36, 0.18, 0.02, 6), 0x9aa3ab], ...drum(0.16, 0.22, 0.37, 0.29, 0, 0x57b94c), ...[[0.32, 0.17], [0.32, -0.02], [0.45, 0.1]].map(([x, z]) => [tube(0.012, 0.012, 0.18, x, 0.11, z - 0.07, 6), 0x9aa3ab]))
    for (const [x, y, lean] of [[-0.38, 0.86, 0.2], [0.4, 0.92, -0.2]]) parts.push([tube(0.012, 0.016, y, x, y / 2, -0.18, 6), 0x9aa3ab], [new THREE.CylinderGeometry(0.01, 0.17, 0.035, 22).rotateZ(lean).translate(x, y, -0.18), 0xf2c14e])
    parts.push([tube(0.12, 0.12, 0.05, 0, 0.36, -0.32, 16), INK], [tube(0.02, 0.02, 0.32, 0, 0.18, -0.32, 6), 0x9aa3ab])
    return parts
  },
  telescope() {
    const parts = [[tube(0.4, 0.44, 0.08, 0, 0.04, 0, 26), 0x8d99ae], [tube(0.36, 0.36, 0.02, 0, 0.085, 0, 26), 0x4a5a8a]]
    parts.push(...round(3, 0.17, (x, z) => [[new THREE.CylinderGeometry(0.02, 0.026, 0.66, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-x, 0.62, -z).normalize())).translate(x * 0.62, 0.38, z * 0.62), WOOD]]), [ball(0.07, 0, 0.72, 0), INK])
    const barrel = [[new THREE.CylinderGeometry(0.115, 0.1, 0.5, 20).translate(0, 0.2, 0), 0x6b55c9], [new THREE.CylinderGeometry(0.13, 0.13, 0.07, 20).translate(0, 0.46, 0), YELLOW], [new THREE.CylinderGeometry(0.105, 0.105, 0.02, 20).translate(0, 0.49, 0), 0x8fdcff], [new THREE.CylinderGeometry(0.075, 0.075, 0.26, 16).translate(0, -0.16, 0), WHITE], [new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16).translate(0, -0.05, 0), YELLOW], [new THREE.CylinderGeometry(0.045, 0.055, 0.12, 14).translate(0, -0.34, 0), INK], [new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8).translate(0.14, 0.12, 0), INK]]
    for (const [g, c] of barrel) parts.push([g.rotateX(0.85).translate(0, 0.82, 0), c])
    return parts
  },
  gingerbread() {
    const [BROWN, ICING] = [0xb9713a, 0xfff6ea]
    const parts = [[tube(0.56, 0.58, 0.05, 0, 0.025, 0, 28), ICING], [box(0.66, 0.42, 0.54, 0, 0.26, 0), BROWN], [new THREE.CylinderGeometry(0.33, 0.33, 0.54, 3).rotateX(Math.PI / 2).scale(1.14, 0.78, 1).translate(0, 0.585, 0), BROWN]]
    for (const s of [-1, 1]) {
      parts.push([new THREE.BoxGeometry(0.58, 0.06, 0.68).rotateZ(s * -0.76).translate(s * 0.2, 0.68, 0), ICING])
      for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) parts.push([ball(0.032, s * (0.06 + i * 0.125), 0.86 - i * 0.12, -0.24 + k * 0.16), CABINS[(i * 3 + k + (s > 0 ? 2 : 0)) % 7]])
      parts.push([box(0.15, 0.14, 0.02, s * 0.2, 0.31, 0.275), 0xffe27a], [box(0.17, 0.02, 0.03, s * 0.2, 0.385, 0.28), ICING], [box(0.17, 0.02, 0.03, s * 0.2, 0.235, 0.28), ICING])
      // candy canes
      for (let k = 0; k < 5; k++) parts.push([tube(0.026, 0.026, 0.07, s * 0.42, 0.085 + k * 0.07, 0.34, 8), k % 2 ? WHITE : RED])
      parts.push([new THREE.TorusGeometry(0.05, 0.026, 7, 12, Math.PI).translate(s * 0.42 - s * 0.05, 0.4, 0.34), RED])
    }
    parts.push([box(0.14, 0.24, 0.02, 0, 0.17, 0.275), 0x7a3f1d], [new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14).rotateX(Math.PI / 2).translate(0, 0.29, 0.275), 0x7a3f1d], [ball(0.018, 0.04, 0.18, 0.29), YELLOW], [new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0.6, 0.275), PINK], [box(0.1, 0.24, 0.1, 0.22, 0.86, -0.12), BROWN], [box(0.13, 0.04, 0.13, 0.22, 0.98, -0.12), ICING])
    return parts
  },
  throne() {
    const GOLD = 0xf2b632
    const parts = [[box(0.78, 0.08, 0.7, 0, 0.04, 0), 0x9aa3ab], [box(0.62, 0.08, 0.54, 0, 0.12, -0.02), 0xb4bcc2], [box(0.24, 0.012, 0.74, 0, 0.165, 0.03), RED], [box(0.48, 0.22, 0.38, 0, 0.27, -0.06), GOLD], [box(0.38, 0.06, 0.33, 0, 0.4, -0.04), RED], [box(0.48, 0.72, 0.08, 0, 0.74, -0.24), GOLD], [box(0.34, 0.5, 0.03, 0, 0.74, -0.19), RED]]
    for (const s of [-1, 1]) parts.push([box(0.07, 0.07, 0.38, s * 0.24, 0.56, -0.04), GOLD], [box(0.06, 0.2, 0.06, s * 0.24, 0.45, 0.1), GOLD], [ball(0.05, s * 0.24, 0.58, 0.16), RED], [box(0.08, 1.0, 0.1, s * 0.25, 0.66, -0.24), GOLD], [ball(0.06, s * 0.25, 1.2, -0.24), BLUE])
    for (const x of [-0.12, 0, 0.12]) parts.push([cone(0.055, x ? 0.14 : 0.22, x, x ? 1.16 : 1.2, -0.24, 4), GOLD])
    parts.push([ball(0.04, 0, 1.33, -0.24), RED], ...[0.62, 0.86].flatMap((y) => [-0.09, 0.09].map((x) => [ball(0.018, x, y, -0.17), GOLD])))
    return parts
  },
  // ---- Winter ----
  snowman: () => [[ball(0.3, 0, 0.24, 0), WHITE], [ball(0.21, 0, 0.64, 0), WHITE], [ball(0.15, 0, 0.93, 0), WHITE], [new THREE.ConeGeometry(0.032, 0.16, 8).rotateX(Math.PI / 2).translate(0, 0.93, 0.19), 0xff8a2a], ...eyes(0.055, 0.98, 0.135, 0.02), [new THREE.TorusGeometry(0.145, 0.04, 8, 18).rotateX(Math.PI / 2).translate(0, 0.8, 0), RED], [box(0.07, 0.2, 0.03, 0.08, 0.68, 0.2), RED], [tube(0.1, 0.11, 0.17, 0, 1.13, 0, 14), INK], [tube(0.18, 0.18, 0.025, 0, 1.05, 0, 16), INK], ...[0.56, 0.68].map((y) => [ball(0.022, 0, y, 0.205), INK]), ...[-1, 1].map((s) => [new THREE.CylinderGeometry(0.012, 0.018, 0.32, 5).rotateZ(s * -1).translate(s * 0.3, 0.76, 0), BARK])],
  sled: () => [...[-0.16, 0.16].flatMap((z) => [[box(0.66, 0.03, 0.03, 0, 0.03, z), RED], [new THREE.TorusGeometry(0.09, 0.016, 6, 10, Math.PI / 1.5).rotateZ(-Math.PI / 2 + 0.05).translate(0.33, 0.12, z), RED], [box(0.03, 0.14, 0.03, -0.18, 0.1, z), RED], [box(0.03, 0.14, 0.03, 0.16, 0.1, z), RED]]), ...[-0.14, 0, 0.14].map((z) => [box(0.66, 0.03, 0.11, -0.02, 0.18, z), z ? LIGHT : WOOD]), [box(0.2, 0.17, 0.2, -0.16, 0.28, 0), BLUE], [box(0.21, 0.172, 0.045, -0.16, 0.28, 0), YELLOW], [box(0.045, 0.172, 0.21, -0.16, 0.28, 0), YELLOW], [ball(0.035, -0.19, 0.39, 0), YELLOW], [ball(0.035, -0.13, 0.39, 0), YELLOW]],
  xmastree: () => [[tube(0.07, 0.09, 0.2, 0, 0.1, 0, 8), BARK], ...[0.5, 0.39, 0.27].map((r, i) => [cone(r, 0.58, 0, 0.45 + i * 0.35, 0, 11), i % 2 ? 0x37a56b : 0x2f9a63]), ...[[0.26, 0.24], [-0.28, 0.2]].flatMap(([x, z], i) => [[box(0.17, 0.14, 0.17, x, 0.07, z + 0.18), i ? PINK : BLUE], [box(0.175, 0.145, 0.04, x, 0.07, z + 0.18), YELLOW], [box(0.04, 0.145, 0.175, x, 0.07, z + 0.18), YELLOW]])],
  igloo() {
    const parts = [[new THREE.SphereGeometry(0.62, 22, 9, 0, 6.29, 0, 1.58), 0xf2f9ff], [new THREE.CylinderGeometry(0.27, 0.27, 0.42, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0, 0.68), 0xe4f1fb], [new THREE.CylinderGeometry(0.19, 0.19, 0.43, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0, 0.685), 0x35537a]]
    for (const up of [0.42, 0.8, 1.18]) parts.push([new THREE.TorusGeometry(0.622 * Math.sin(up), 0.009, 4, 30).rotateX(Math.PI / 2).translate(0, 0.622 * Math.cos(up), 0), 0xa9cbe4])
    ;[[0.42, 0.8, 7], [0.8, 1.18, 10], [1.18, 1.57, 12]].forEach(([a, b, n], row) => {
      for (let i = 0; i < n; i++) parts.push([new THREE.TorusGeometry(0.622, 0.009, 4, 5, b - a).rotateZ(Math.PI / 2 - b).rotateY(((i + row * 0.5) / n) * Math.PI * 2), 0xa9cbe4])
    })
    return parts
  },
}
// The bulbs shine by themselves, so they are drawn without light.
export const BULBS = Array.from({ length: 17 }, (_, i) => {
  const k = i / 17
  const r = 0.46 * (1 - k) + 0.05
  return { at: [Math.cos(i * 2.4) * r, 0.3 + k * 0.98, Math.sin(i * 2.4) * r], color: ['#ff5d5d', '#ffc83c', '#4fb8e8', '#ff8fb1', '#ffffff'][i % 5] }
})
