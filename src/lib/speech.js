// Text-to-speech and speech recognition from the browser. Chrome and Edge support both;
// other browsers may only speak, in which case speaking questions are swapped for typing.
import { duckMusic } from './music.js'
import { editDistance, norm } from './srs.js'

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
// Brave has the SpeechRecognition object but no speech service behind it, so every attempt fails
// with a "network" error. Treat it like a browser that cannot listen.
const isBrave = typeof navigator !== 'undefined' && !!navigator.brave

export const caps = {
  tts: typeof window !== 'undefined' && 'speechSynthesis' in window,
  mic: !!Recognition && !isBrave,
}

// The joke voices of Apple ("Bubbles", "Bad News", "Grandma" …) are English too, but nobody learns from them.
const JOKES = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i
export function pickVoice(voices) {
  const list = voices.filter((v) => /^en\b/i.test(v.lang?.replace('_', '-') ?? '') && !JOKES.test(v.name))
  const prefer = [/google us english/i, /natural/i, /\b(aria|jenny|guy)\b/i, /samantha/i, /^en[-_]us/i]
  for (const re of prefer) {
    const v = list.find((x) => re.test(x.name) || re.test(x.lang))
    if (v) return v
  }
  return list[0] ?? null
}

// ---- Reading aloud ----
// Safari loses a text that comes right after cancel(), often says nothing about the end of a text, and only
// starts reading at all after it was asked to inside a tap. Everything that is read goes through read().
const synth = caps.tts ? window.speechSynthesis : null
const isSafari = typeof window !== 'undefined' && 'GestureEvent' in window
const GAP = 120 // ms between cancel() and the next text
let cancelled = 0 // when the last one was cut off
let job = null // what is being read: { u, timers }. Holding `u` also keeps Safari from forgetting its events

export function stopSpeaking() {
  job?.timers.forEach(clearTimeout)
  job = null
  if (!synth?.speaking && !synth?.pending) return
  synth.cancel()
  cancelled = Date.now()
}

function read(text, rate, onEnd) {
  if (!synth) return onEnd?.()
  stopSpeaking()
  const wait = isSafari ? cancelled + GAP - Date.now() : 0
  const mine = { u: null, timers: [] }
  job = mine
  const later = (ms, fn) => mine.timers.push(setTimeout(() => job === mine && fn(), ms))
  const finish = () => {
    if (job !== mine) return
    mine.timers.forEach(clearTimeout)
    job = null
    onEnd?.()
  }
  const go = (again) => {
    const u = new SpeechSynthesisUtterance(text)
    mine.u = u
    u.lang = 'en-US'
    const voice = pickVoice(synth.getVoices())
    if (voice) u.voice = voice
    u.rate = rate
    let started = false
    u.onstart = () => (started = true)
    u.onend = u.onerror = () => mine.u === u && finish()
    if (synth.paused) synth.resume()
    synth.speak(u)
    if (!isSafari || again) return
    // Nothing to be heard: it was lost, so ask once more.
    later(900, () => {
      if (started || synth.speaking) return
      mine.u = null
      synth.cancel()
      later(GAP, () => go(true))
    })
  }
  if (wait > 0) later(wait, () => go(false))
  else go(false)
  // When nobody tells that it is over, the story goes on after the time it takes.
  if (onEnd) later(5000 + (text.length * 130) / rate, finish)
}

// A word that is asked for a moment after a tap would stay silent in Safari, so the tap itself opens the way.
if (synth && isSafari) {
  const open = () => {
    for (const type of ['touchend', 'click', 'keydown']) window.removeEventListener(type, open, true)
    if (synth.speaking || synth.pending) return
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    synth.speak(u)
  }
  for (const type of ['touchend', 'click', 'keydown']) window.addEventListener(type, open, true)
}
synth?.getVoices() // the list loads when it is asked for the first time

export function speak(text, { slow = false } = {}) {
  read(text, slow ? 0.65 : 0.95)
}

// Reads several lines one after another. Returns a function that stops reading.
export function speakLines(lines, { onLine, onEnd } = {}) {
  if (!synth) return () => {}
  let stopped = false
  const say = (i) => {
    if (stopped) return
    if (i >= lines.length) {
      stopped = true
      return onEnd?.()
    }
    onLine?.(i)
    read(lines[i], 0.9, () => say(i + 1))
  }
  say(0)
  return () => {
    if (stopped) return
    stopped = true
    stopSpeaking()
    onEnd?.()
  }
}

// Speaks one line and calls onEnd when it has been read out.
export const speakThen = (text, onEnd) => read(text, 0.95, onEnd)

// Listens once and resolves with the possible transcripts, best guess first.
export function listen({ onStart } = {}) {
  return new Promise((resolve, reject) => {
    if (!Recognition) return reject(new Error('unsupported'))
    const rec = new Recognition()
    rec.lang = 'en-US'
    rec.interimResults = false
    rec.maxAlternatives = 5
    let done = false
    stopSpeaking() // or it hears the game itself
    duckMusic(true)
    const finish = () => duckMusic(false)
    rec.onstart = () => onStart?.()
    rec.onresult = (e) => {
      done = true
      const alts = Array.from(e.results[0]).map((r) => r.transcript)
      resolve(alts)
    }
    rec.onerror = (e) => {
      done = true
      finish()
      reject(new Error(e.error || 'error'))
    }
    rec.onend = () => {
      finish()
      if (!done) resolve([])
    }
    try {
      rec.start()
    } catch (e) {
      finish()
      throw e
    }
  })
}

export const MIC_ERRORS = {
  'not-allowed': 'Microphone access is blocked. Allow it from the lock icon next to the address bar.',
  'service-not-allowed': 'Microphone access is blocked. Allow it from the lock icon next to the address bar.',
  'no-speech': "I didn't hear anything. Tap the mic and try again.",
  'audio-capture': 'No microphone was found on this device.',
  network: 'Speech recognition needs an internet connection.',
  unsupported: 'This browser cannot listen. Try Chrome or Edge.',
}

// Single words or short phrases: right if any transcript contains it, or sounds very close.
export function matchWord(alternatives, target) {
  const t = norm(target).replace(/-/g, ' ')
  let best = alternatives[0] ?? ''
  for (const alt of alternatives) {
    const a = norm(alt).replace(/-/g, ' ')
    if (` ${a} `.includes(` ${t} `)) return { correct: true, heard: alt }
    const closeEnough = t.length >= 4 && editDistance(a, t) <= Math.max(1, Math.floor(t.length / 5))
    if (closeEnough) return { correct: true, heard: alt }
  }
  return { correct: false, heard: best }
}

// Sentences: marks which target words were heard, in order, and scores the share heard.
export function matchSentence(alternatives, sentence) {
  const target = sentence.split(/\s+/)
  const targetNorm = target.map((w) => norm(w).replace(/'/g, ''))
  let best = { score: 0, hits: target.map(() => false), heard: alternatives[0] ?? '' }
  for (const alt of alternatives) {
    const heard = norm(alt).replace(/'/g, '').split(' ').filter(Boolean)
    const hits = lcsHits(targetNorm, heard)
    const counted = targetNorm.filter((w) => w).length || 1
    const score = Math.round((hits.filter((h, i) => h && targetNorm[i]).length / counted) * 100)
    if (score > best.score) best = { score, hits, heard: alt }
  }
  return best
}

function lcsHits(target, heard) {
  const n = target.length
  const m = heard.length
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = target[i] && target[i] === heard[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const hits = Array(n).fill(false)
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (target[i] && target[i] === heard[j]) {
      hits[i] = true
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  return hits
}
