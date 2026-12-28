// Small synthesized sound effects, so the game needs no audio files.
import { needAudio, whenRunning } from './audio.js'

const LEAD = 0.02 // a sound that starts in the past loses its beginning
let ctx = null
let enabled = true

export function setSoundEnabled(on) {
  enabled = on
  needAudio('sound', on)
}

function tone(freq, start, duration, { type = 'sine', gain = 0.18 } = {}) {
  const osc = ctx.createOscillator()
  start += LEAD
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
  g.gain.setValueAtTime(0, ctx.currentTime + start)
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.015)
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration)
  osc.connect(g).connect(ctx.destination)
  osc.start(ctx.currentTime + start)
  osc.stop(ctx.currentTime + start + duration + 0.05)
}

const SOUNDS = {
  correct: () => {
    tone(660, 0, 0.12, { type: 'triangle' })
    tone(990, 0.09, 0.2, { type: 'triangle' })
  },
  wrong: () => {
    tone(220, 0, 0.18, { type: 'sawtooth', gain: 0.08 })
    tone(170, 0.12, 0.25, { type: 'sawtooth', gain: 0.08 })
  },
  tap: () => tone(520, 0, 0.06, { type: 'sine', gain: 0.08 }),
  discover: () => {
    tone(523, 0, 0.12, { type: 'sine' })
    tone(784, 0.08, 0.18, { type: 'sine' })
  },
  fanfare: () => {
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, { type: 'triangle', gain: 0.16 }))
  },
  unlock: () => {
    ;[392, 523, 659].forEach((f, i) => tone(f, i * 0.08, 0.22, { type: 'square', gain: 0.06 }))
  },
  // Coins landing on the XP counter: two bright pings.
  coin: () => {
    tone(1568, 0, 0.07, { type: 'triangle', gain: 0.07 })
    tone(2093, 0.05, 0.12, { type: 'triangle', gain: 0.06 })
  },
  // Combo milestones (3, 5, 10 in a row) climb higher and last longer.
  combo1: () => [587, 784, 988].forEach((f, i) => tone(f, i * 0.07, 0.16, { type: 'triangle', gain: 0.12 })),
  combo2: () => [659, 880, 1109, 1319].forEach((f, i) => tone(f, i * 0.065, 0.18, { type: 'triangle', gain: 0.12 })),
  combo3: () => {
    ;[523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.06, 0.22, { type: 'triangle', gain: 0.12 }))
    tone(2093, 0.4, 0.4, { type: 'sine', gain: 0.08 })
  },
  // Pip's chirp when cheering.
  chirp: () => {
    tone(1760, 0, 0.05, { type: 'sine', gain: 0.07 })
    tone(2349, 0.06, 0.06, { type: 'sine', gain: 0.06 })
    tone(1976, 0.13, 0.07, { type: 'sine', gain: 0.05 })
  },
  // Pip reaches a new stage: a rising sparkle.
  grow: () => {
    ;[392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3, { type: 'triangle', gain: 0.13 }))
    ;[1568, 2093, 2637].forEach((f, i) => tone(f, 0.5 + i * 0.07, 0.25, { type: 'sine', gain: 0.06 }))
  },
}

export function play(name) {
  if (!enabled) return
  try {
    whenRunning((engine) => {
      ctx = engine
      SOUNDS[name]?.()
    })
  } catch {
    // No audio on this device; the game works silently.
  }
}
