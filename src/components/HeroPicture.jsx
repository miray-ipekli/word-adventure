import { useEffect, useState } from 'react'

// The picture of an explorer's own character (see src/lib/look.js). The 3D code that takes it is only
// loaded when a picture is not there yet; faces are kept in this browser for the next visit.
const STORE = 'word-adventure.faces.2' // count up when the characters look different
const KEEP = 12
const seen = new Map()
const coming = new Map()

try {
  localStorage.removeItem('word-adventure.faces.1')
  for (const [k, url] of JSON.parse(localStorage.getItem(STORE) ?? '[]')) seen.set(k, url)
} catch {
  // no stored pictures: they are taken again
}

function keep(key, url, stored) {
  seen.set(key, url)
  if (!key.startsWith('face') || !stored) return
  try {
    localStorage.setItem(STORE, JSON.stringify([...seen].filter(([k]) => k.startsWith('face')).slice(-KEEP)))
  } catch {
    // storage is full or closed
  }
}

function picture(text, kind, stored) {
  const key = `${kind}${text}`
  if (!coming.has(key))
    coming.set(
      key,
      import('../island/portrait.js')
        .then((m) => m.takePicture(text, kind))
        .then((url) => (keep(key, url, stored), url))
        .finally(() => coming.delete(key)),
    )
  return coming.get(key)
}

export default function HeroPicture({ look, kind = 'face', stored = false }) {
  const key = `${kind}${look}`
  const [, redraw] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (seen.has(key)) return
    let on = true
    picture(look, kind, stored).then(
      () => on && redraw((n) => n + 1),
      () => on && setFailed(true), // no 3D on this device
    )
    return () => {
      on = false
    }
  }, [key])
  if (seen.has(key)) return <img className={`hero-picture is-${kind}`} src={seen.get(key)} alt="" draggable="false" />
  return failed ? '🙂' : <span className={`hero-picture is-${kind} is-coming`} />
}
