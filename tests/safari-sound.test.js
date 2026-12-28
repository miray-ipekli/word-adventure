// A stand-in for the way Safari reads aloud and plays sound.
import assert from 'node:assert/strict'
import { test, mock } from 'node:test'

const listeners = {}
let inTap = false
let opened = false
let lastCancel = -1e9
let loseNext = false
const heard = []
class Utterance {
  constructor(text) {
    this.text = text
  }
}
const synth = {
  speaking: false,
  pending: false,
  paused: false,
  now: null,
  getVoices: () => [
    { name: 'Bubbles', lang: 'en-US' },
    { name: 'Daniel', lang: 'en_GB' },
    { name: 'Samantha', lang: 'en_US' },
  ],
  speak(u) {
    if (inTap) opened = true
    if (!opened || Date.now() - lastCancel < 50) return // lost, and nobody is told
    if (loseNext) return void (loseNext = false)
    this.speaking = true
    this.now = u
    heard.push(u.text)
    u.onstart?.()
    if (u.text !== ' ') return
    this.speaking = false
    u.onend?.()
  },
  cancel() {
    lastCancel = Date.now()
    const u = this.now
    this.speaking = false
    this.now = null
    u?.onerror?.({ error: 'canceled' })
  },
  resume() {},
  end() {
    const u = this.now
    this.speaking = false
    this.now = null
    u.onend?.()
  },
}
const played = []
class Context {
  state = 'suspended'
  currentTime = 5
  destination = {}
  waiting = []
  constructor() {
    Context.last = this
  }
  resume() {
    if (inTap || this.once) {
      this.once = true
      this.state = 'running'
      this.waiting.splice(0).forEach((f) => f())
      return Promise.resolve()
    }
    return new Promise((r) => this.waiting.push(r))
  }
  createOscillator() {
    const param = { setValueAtTime() {} }
    return { frequency: param, connect: (x) => x, start: (at) => played.push([this.state, at - this.currentTime]), stop() {} }
  }
  createGain() {
    return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x }
  }
}
globalThis.SpeechSynthesisUtterance = Utterance
globalThis.document = { addEventListener() {}, hidden: false }
globalThis.window = {
  GestureEvent: class {},
  speechSynthesis: synth,
  AudioContext: Context,
  addEventListener: (type, fn) => (listeners[type] ??= new Set()).add(fn),
  removeEventListener: (type, fn) => listeners[type]?.delete(fn),
}
const fire = (type, tap = false) => {
  inTap = tap
  for (const fn of [...(listeners[type] ?? [])]) fn({ type })
}
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e6 })
const pass = (ms) => {
  for (let i = 0; i < ms; i += 10) mock.timers.tick(10)
}
const flush = () => new Promise((r) => setImmediate(r))

const { speak, speakLines, stopSpeaking } = await import('../src/lib/speech.js')
const { play } = await import('../src/lib/sound.js')

test('an effect waits until the engine runs, so its beginning is not cut off', async () => {
  play('tap')
  assert.equal(played.length, 0, 'nothing before a tap')
  fire('pointerdown') // Safari does not count the beginning of a touch
  play('tap')
  await flush()
  assert.equal(played.length, 0)
  fire('click', true)
  inTap = false
  await flush()
  assert.equal(played.length, 1)
  assert.equal(played[0][0], 'running')
  assert.ok(played[0][1] > 0, 'never in the past')
})

test('the engine comes back after the microphone or a call interrupted it', async () => {
  Context.last.state = 'interrupted'
  play('tap')
  await flush()
  assert.equal(Context.last.state, 'running')
  assert.equal(played.length, 2)
})

test('the first tap lets words be read that come a moment later', () => {
  assert.deepEqual(heard, [' '])
  heard.length = 0
  pass(250)
  speak('apple')
  assert.deepEqual(heard, ['apple'])
  assert.equal(synth.now.voice.name, 'Samantha')
})

test('a new word replaces the one being read and is not lost', () => {
  speak('bread')
  speak('cheese')
  pass(2000)
  assert.deepEqual(heard, ['apple', 'cheese'])
  stopSpeaking()
  speak('milk')
  pass(2000)
  assert.equal(heard.at(-1), 'milk')
  assert.equal(heard.length, 3, 'a word that is being read is not started twice')
  synth.end()
})

test('a word that was lost is asked for once more', () => {
  loseNext = true
  speak('egg')
  pass(2000)
  assert.equal(heard.at(-1), 'egg')
  synth.end()
})

test('a story goes line by line, also when Safari forgets to say that a line is over', () => {
  heard.length = 0
  const at = []
  let done = 0
  speakLines(['One.', 'Two.', 'Three.'], { onLine: (i) => at.push(i), onEnd: () => (done += 1) })
  synth.end()
  assert.deepEqual(at, [0, 1])
  synth.speaking = false // the end of the second line is never told
  pass(8000)
  assert.deepEqual(at, [0, 1, 2])
  pass(500)
  synth.end()
  assert.deepEqual([heard, done], [['One.', 'Two.', 'Three.'], 1])
  const stop = speakLines(['One.', 'Two.'], { onEnd: () => (done += 1) })
  stop()
  pass(20000)
  assert.equal(done, 2)
  assert.equal(heard.length, 4)
})
