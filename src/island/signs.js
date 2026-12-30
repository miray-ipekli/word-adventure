// Where the signs of the island go on the screen. No three.js here, so it can be tested.
export const ROUND = 44 // px, a round sign
const GAP = 4

// `list`: { x, y, width, wide, wish } with the place on the screen, the width with the name, whether the name shows
// now, and how much it should: 0 not, 1 if there is room, 2 always. Adds `dx`, `dy` (how far the sign makes way) and
// the new `wide`. `high` is the height of a sign with a name. Signs never lie on each other, unless there are more of them than fit.
export function arrange(list, screen = Infinity, high = ROUND) {
  for (const a of list) Object.assign(a, { px: a.x, py: a.y, half: (a.wish === 2 ? a.width : ROUND) / 2 })
  part(list, high)
  // Names open one by one, the nearest first, where they do not cover another sign. One that is open stays a little longer.
  const order = [...list].filter((a) => a.wish).sort((a, b) => b.wish - a.wish || b.wide - a.wide || a.far - b.far)
  for (const a of list) a.next = false
  for (const a of order) {
    const half = a.width / 2
    const air = a.wide ? 0 : GAP
    const free = list.every((b) => b === a || Math.abs(a.px - b.px) >= half + b.half + air || Math.abs(a.py - b.py) >= high - 4 + air)
    if (a.wish === 2 || (free && a.px - half >= 0 && a.px + half <= screen)) Object.assign(a, { half, next: true })
  }
  for (const a of list) Object.assign(a, { dx: a.px - a.x, dy: a.py - a.y, wide: a.next })
  return list
}

// Pushes signs apart that overlap, each by half, along the shorter way.
function part(list, high) {
  for (let turn = 0; turn < 24; turn++) {
    let moved = false
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]]
        const x = b.px - a.px
        const y = b.py - a.py
        if (a.half + b.half <= ROUND) {
          const d = Math.hypot(x, y)
          const push = (ROUND + GAP - d) / 2
          if (push <= 0.1) continue
          const [ux, uy] = d > 0.01 ? [x / d, y / d] : [0, 1]
          a.px -= ux * push
          a.py -= uy * push
          b.px += ux * push
          b.py += uy * push
        } else {
          const over = a.half + b.half + GAP - Math.abs(x)
          const up = high + GAP - Math.abs(y)
          if (over <= 0.1 || up <= 0.1) continue
          const way = y < 0 ? -1 : 1
          a.py -= (way * up) / 2
          b.py += (way * up) / 2
        }
        moved = true
      }
    if (!moved) return
  }
}
