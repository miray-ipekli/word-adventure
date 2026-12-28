// The one audio engine (Web Audio) behind the sound effects and the music.
//
// Safari is strict: sound may only start inside a real tap (the end of a touch, not its beginning), and the
// engine is stopped again by a call, the microphone or another app. Its state is then 'interrupted', and it
// has to be woken up. So every tap looks after it, not only the first one.
let ctx = null
let tapped = false
const needs = { sound: true, music: true }
const waiting = new Set()

// iPhones mute web pages with the silent switch, except those that say they play media. The game has its own
// sound buttons. While the microphone listens the browser decides, or it would not hear anything.
function session(type) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type
  } catch {
    // an older Safari
  }
}

function create() {
  if (ctx) return ctx
  try {
    session('playback')
    ctx = new (window.AudioContext || window.webkitAudioContext)()
  } catch {
    // No Web Audio on this device: the game stays silent.
  }
  return ctx
}

export function wake() {
  if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return
  ctx.resume()?.catch?.(() => {})
}

// Runs `fn(ctx)` when the engine runs. A sound that had to wait longer than `patience` is left out, because
// it would come at the wrong moment; without this wait its beginning would be cut off.
export function whenRunning(fn, patience = 600) {
  if (!tapped || !create()) return
  if (ctx.state === 'running') return fn(ctx)
  const asked = Date.now()
  ctx
    .resume()
    ?.then(() => ctx.state === 'running' && Date.now() - asked <= patience && fn(ctx))
    .catch(() => {})
}

// Calls back at the first tap, or at once when it already happened.
export function onFirstTap(fn) {
  tapped ? fn() : waiting.add(fn)
}

export function needAudio(what, on) {
  needs[what] = on
}

export function microphone(on) {
  session(on ? 'auto' : 'playback')
  if (!on) wake()
}

function tap() {
  tapped = true
  // with everything turned off, the music of another app goes on
  if (needs.sound || needs.music) create()
  wake()
  waiting.forEach((fn) => fn())
  waiting.clear()
}

if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(type, tap, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => !document.hidden && wake())
}
