// Background music (made with ACE-Step v1.5, files in public/music/). A looping track follows the
// screen, short stingers celebrate the end of a session, and the music ducks while the microphone
// listens. The files are decoded and played by Web Audio itself: Safari would ask for a tap for every
// single <audio> element, and stops them when a word is read aloud.
// Browsers only allow sound after a tap, so nothing loads or plays before the first one.
import { microphone, needAudio, onFirstTap, wake, whenRunning } from './audio.js'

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

const RATE = 32000 // decoded music is large; this keeps two minutes at about 30 MB

let ctx = null
let master = null
let unlocked = false
let enabled = true
let hidden = false
let ducked = false
let wanted = null
let current = null
const stingers = new Map() // name -> the decoded file, null while it loads
const sounding = new Set()

function ramp(param, to, secs, at = ctx.currentTime) {
  param.cancelScheduledValues(at)
  param.setValueAtTime(at > ctx.currentTime ? 1 - to : param.value, at)
  param.linearRampToValueAtTime(to, at + Math.max(0.01, secs))
}

async function load(name) {
  const file = await (await fetch(`${import.meta.env.BASE_URL}music/${name}.mp3`)).arrayBuffer()
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
  // the older way of calling it, which every Safari understands
  return new Promise((done, fail) => new Offline(2, 1, RATE).decodeAudioData(file, done, fail))
}

// A looping track: the same music again and again, each time blending over SEAM seconds into the next one.
// The times are those of the engine, so nothing drifts when it was interrupted. Only the track that plays
// is kept in memory.
function makeLoop(name, secs) {
  const level = ctx.createGain()
  level.gain.value = 0
  level.connect(master)
  const volume = () => TRACKS[name].volume * (ducked ? DUCK : 1)
  let sources = []
  let stopped = false
  const pass = (music, at, first) => {
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = music
    source.connect(gain).connect(level)
    gain.gain.value = first ? 1 : 0
    if (!first) ramp(gain.gain, 1, SEAM, at)
    const next = at + music.duration - SEAM
    ramp(gain.gain, 0, SEAM, next)
    source.start(at)
    sources.push(source)
    source.onended = () => {
      sources = sources.filter((s) => s !== source)
      // the next one plays already; get the one after it ready
      if (!stopped) pass(music, next + music.duration - SEAM, false)
    }
    return next
  }
  load(name)
    .then((music) => {
      if (stopped) return
      const next = pass(music, ctx.currentTime + 0.05, true)
      pass(music, next, false)
      ramp(level.gain, volume(), secs)
    })
    .catch(() => {
      // Offline: the next change of screen tries again.
      if (current === track) current = null
    })
  const track = {
    name,
    stop(fade) {
      stopped = true
      ramp(level.gain, 0, fade)
      setTimeout(() => {
        sources.forEach((s) => s.stop())
        level.disconnect()
      }, fade * 1000 + 100)
    },
    sounding: () => sources.length > 0 && ctx.state === 'running',
    duck: () => sources.length && ramp(level.gain, volume(), 0.3),
  }
  return track
}

function prepare(name) {
  if (stingers.has(name)) return
  stingers.set(name, null)
  load(name).then(
    (music) => stingers.set(name, music),
    () => stingers.delete(name),
  )
}

function apply(secs = FADE) {
  if (!unlocked) return
  const target = enabled && !hidden ? wanted : null
  if (target && !ctx)
    return whenRunning((engine) => {
      ctx ??= engine
      master ??= ctx.createGain()
      master.connect(ctx.destination)
      apply(secs)
    }, Infinity)
  if ((current?.name ?? null) === target) return
  current?.stop(secs)
  current = target ? makeLoop(target, secs) : null
  // Sessions end with a stinger: load it while the session plays.
  if (target === 'session' || target === 'castle') ['win', 'grow'].forEach(prepare)
}

if (typeof window !== 'undefined') {
  onFirstTap(() => {
    unlocked = true
    apply(0.8)
  })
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

// A one-shot over the music. Returns false when music is off or the file is not there yet, so the caller can fall back to the
// synthesized fanfare. The loop fades out; the next screen picks its own loop again.
export function playStinger(name) {
  if (!enabled || !ctx) return false
  wanted = null
  apply(0.4)
  wake()
  const music = stingers.get(name)
  if (!music) return false
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  gain.gain.value = TRACKS[name].volume
  source.buffer = music
  source.connect(gain).connect(master)
  source.name = name
  sounding.add(source)
  source.onended = () => sounding.delete(source)
  source.start()
  return true
}

export function setMusicEnabled(on) {
  enabled = on
  needAudio('music', on)
  if (!on) sounding.forEach((s) => s.stop())
  apply(0.5)
}

// Quieter while the microphone listens, so the speech recognizer hears the explorer.
export function duckMusic(on) {
  ducked = on
  microphone(on)
  current?.duck()
}

// For the browser tests: what is playing right now.
if (typeof window !== 'undefined' && (import.meta.env?.DEV || import.meta.env?.MODE === 'e2e')) {
  window.__music = () => ({
    unlocked,
    enabled,
    wanted,
    playing: current?.name ?? null,
    ducked,
    loud: !!current?.sounding(),
    ready: [...stingers].filter(([, music]) => music).map(([n]) => n),
    stingers: [...sounding].map((s) => s.name),
  })
}
