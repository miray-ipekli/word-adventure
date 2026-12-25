// Background music (made with ACE-Step v1.5, files in public/music/). A looping track follows the
// screen, short stingers celebrate the end of a session, and the music ducks while the microphone
// listens. Volume goes through Web Audio gain nodes, because iOS ignores <audio>.volume.
// Browsers only allow sound after a tap, so nothing loads or plays before the first one.

const TRACKS = {
  map: { volume: 0.35, loop: true },
  // Barely there while the explorer reads, listens and answers.
  session: { volume: 0.07, loop: true },
  castle: { volume: 0.07, loop: true },
  win: { volume: 0.3 },
  grow: { volume: 0.3 },
}
const FADE = 1.2 // seconds, when the screen changes
const SEAM = 2.5 // seconds of overlap when a loop wraps around, so the end blends into the start
const DUCK = 0.15 // share of the volume left while the microphone listens

// Which loop plays where. Speak Studio stays silent: it listens to the microphone most of the time.
export function trackFor(screen, mode) {
  if (screen === 'speak') return null
  if (screen === 'session') return mode === 'exam' ? 'castle' : 'session'
  if (['story', 'roleplay', 'dive', 'memory', 'falling'].includes(screen)) return 'session'
  return 'map'
}

let ctx = null
let master = null
let unlocked = false
let enabled = true
let hidden = false
let ducked = false
let wanted = null
let current = null
const loops = {}
const stingers = {}

const url = (name) => `${import.meta.env.BASE_URL}music/${name}.mp3`

function ramp(param, to, secs) {
  const t = ctx.currentTime
  param.cancelScheduledValues(t)
  param.setValueAtTime(param.value, t)
  param.linearRampToValueAtTime(to, t + Math.max(0.01, secs))
}

function voice(name, out) {
  const el = new Audio(url(name))
  el.preload = 'auto'
  const gain = ctx.createGain()
  gain.gain.value = 0
  ctx.createMediaElementSource(el).connect(gain).connect(out)
  return { el, gain }
}

// A looping track made of two voices that take turns, crossfading over SEAM seconds at the end.
function makeLoop(name) {
  const level = ctx.createGain()
  level.gain.value = 0
  level.connect(master)
  const voices = [voice(name, level), voice(name, level)]
  let active = 0
  let playing = false
  let stopTimer = null

  const begin = (v, secs) => {
    v.el.currentTime = 0
    v.el.play().catch(() => {})
    ramp(v.gain.gain, 1, secs)
  }
  for (const [i, v] of voices.entries()) {
    v.el.addEventListener('timeupdate', () => {
      if (!playing || i !== active || !v.el.duration) return
      if (v.el.duration - v.el.currentTime > SEAM) return
      const next = voices[1 - i]
      active = 1 - i
      begin(next, SEAM)
      ramp(v.gain.gain, 0, SEAM)
      setTimeout(() => i !== active && v.el.pause(), SEAM * 1000 + 100)
    })
  }

  return {
    name,
    level,
    start(secs) {
      clearTimeout(stopTimer)
      if (!playing) {
        playing = true
        active = 0
        voices[1].el.pause()
        voices[1].gain.gain.value = 0
        begin(voices[0], 0.05)
      }
      ramp(level.gain, TRACKS[name].volume * (ducked ? DUCK : 1), secs)
    },
    stop(secs) {
      playing = false
      ramp(level.gain, 0, secs)
      clearTimeout(stopTimer)
      stopTimer = setTimeout(() => voices.forEach((v) => v.el.pause()), secs * 1000 + 100)
    },
    duck() {
      if (playing) ramp(level.gain, TRACKS[name].volume * (ducked ? DUCK : 1), 0.3)
    },
  }
}

function loop(name) {
  loops[name] = loops[name] ?? makeLoop(name)
  return loops[name]
}

function stinger(name) {
  stingers[name] = stingers[name] ?? voice(name, master)
  return stingers[name]
}

function apply(secs = FADE) {
  if (!unlocked) return
  const target = enabled && !hidden ? wanted : null
  if (current?.name === target) return
  current?.stop(secs)
  current = target ? loop(target) : null
  current?.start(secs)
  // Sessions end with a stinger: load it while the session plays.
  if (target === 'session' || target === 'castle') ['win', 'grow'].forEach(stinger)
}

function unlock() {
  if (unlocked) return
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain()
    master.connect(ctx.destination)
    unlocked = true
    ctx.resume?.()
    apply(0.8)
  } catch {
    // No Web Audio on this device: the game stays silent.
  }
}

if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, unlock, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden
    apply(hidden ? 0.2 : FADE)
  })
}

// The loop that should play now (a name from TRACKS, or null for silence).
export function playMusic(name) {
  wanted = name
  apply()
}

// A one-shot over the music. Returns false when music is off, so the caller can fall back to the
// synthesized fanfare. The loop fades out; the next screen picks its own loop again.
export function playStinger(name) {
  if (!enabled || !unlocked) return false
  wanted = null
  apply(0.4)
  const s = stinger(name)
  s.gain.gain.value = TRACKS[name].volume
  s.el.currentTime = 0
  s.el.play().catch(() => {})
  return true
}

export function setMusicEnabled(on) {
  enabled = on
  if (!on) Object.values(stingers).forEach((s) => s.el.pause())
  apply(0.5)
}

// Quieter while the microphone listens, so the speech recognizer hears the explorer.
export function duckMusic(on) {
  ducked = on
  current?.duck()
}

// For the browser tests: what is playing right now.
if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  window.__music = () => ({
    unlocked,
    enabled,
    wanted,
    playing: current?.name ?? null,
    ducked,
    stingers: Object.entries(stingers).filter(([, s]) => !s.el.paused).map(([n]) => n),
  })
}
