// Small "game feel" effects that live outside React: coins that fly in an arc from where the
// explorer answered to the XP counter, and a pop on the counter when they land.
// With reduced motion the coins are skipped and only the counter pops.
import { play } from './sound.js'

const still = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function popElement(el) {
  if (!el) return
  el.classList.remove('is-pop')
  void el.offsetWidth // restart the animation
  el.classList.add('is-pop')
}

// `from` is a point {x, y} in viewport pixels, `to` the element the coins fly into.
export function flyCoins(from, to, count = 5) {
  if (!to) return
  if (still() || !document.body.animate) {
    popElement(to)
    return
  }
  const box = to.getBoundingClientRect()
  const end = { x: box.left + box.width * 0.22, y: box.top + box.height / 2 }
  let landed = 0
  for (let i = 0; i < count; i++) {
    const coin = document.createElement('span')
    coin.className = 'coin coin-flying'
    coin.setAttribute('aria-hidden', 'true')
    document.body.appendChild(coin)
    const sx = from.x + (Math.random() - 0.5) * 50
    const sy = from.y + (Math.random() - 0.5) * 24
    const mx = (sx + end.x) / 2 + (Math.random() - 0.5) * 80
    const my = Math.min(sy, end.y) - 60 - Math.random() * 50
    const anim = coin.animate(
      [
        { transform: `translate(${sx}px, ${sy}px) scale(0.3)`, opacity: 0 },
        { transform: `translate(${sx}px, ${sy - 18}px) scale(1.1)`, opacity: 1, offset: 0.18 },
        { transform: `translate(${mx}px, ${my}px) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${end.x}px, ${end.y}px) scale(0.55)`, opacity: 0.9 },
      ],
      { duration: 620 + i * 55, delay: i * 45, easing: 'cubic-bezier(0.45, 0, 0.7, 1)', fill: 'forwards' },
    )
    anim.onfinish = () => {
      coin.remove()
      landed += 1
      if (landed === 1) play('coin')
      popElement(to)
    }
  }
}

// The middle of an element, or of the window when there is none.
export function centerOf(el) {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}
