// Cloud storage in Firestore.
//
// profiles/{id}   name, avatar, level, rank, streak, weekly XP: shown to everyone
// progress/{key}  everything else. `key` is a SHA-256 of the profile id and its PIN, so only
//                 someone who knows the PIN can find it. The PIN itself is never stored.
// islands/{id}    how the island looks, for visitors; gone when the explorer closed it in Settings
// islands/{id}/gifts/{from_day}  a present from another explorer, waiting to be collected
import { collection, deleteDoc, doc, getDoc, getDocs, limit, onSnapshot, query, runTransaction, setDoc } from 'firebase/firestore'
import { db } from './firebase.js'
import { familyFields } from './family.js'
import { mergeProgress, publicFields } from './progress.js'
import { withTimeout } from './timeout.js'
import { giftId, readView, viewOf } from './visit.js'

export async function keyFor(profileId, pin) {
  const bytes = new TextEncoder().encode(`${profileId}:${pin}:word-adventure`)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Writes the public card. Until the security rules that allow the family fields are published, the
// cloud refuses them; then the card is saved without them, so nobody's progress stops saving.
async function savePublic(progress, extra) {
  const ref = doc(db, 'profiles', progress.id)
  const card = { ...publicFields(progress), ...extra }
  try {
    await setDoc(ref, { ...card, ...familyFields(progress) })
  } catch (e) {
    if (e?.code !== 'permission-denied') throw e
    await setDoc(ref, card)
  }
}

// Only in the build for the browser tests, which are cut off from Firestore.
const E2E = import.meta.env.MODE === 'e2e'

// What visitors see is written only when it changed. It is not worth an error: without it (offline, or the rules
// are not published yet) only visits do not work.
const shared = new Map()
function shareIsland(progress) {
  if (!progress.village) return
  const view = progress.closed ? null : viewOf(progress)
  const text = JSON.stringify(view)
  if (shared.get(progress.id) === text) return
  shared.set(progress.id, text)
  const ref = doc(db, 'islands', progress.id)
  const write = view ? setDoc(ref, { view, updatedAt: Date.now() }) : deleteDoc(ref)
  write.catch(() => shared.delete(progress.id))
}

// The island of another explorer, or null when it is closed or was never shared.
export async function loadIsland(id) {
  if (E2E && window.__islands) return readView(window.__islands[id])
  const snap = await withTimeout(getDoc(doc(db, 'islands', id)), CLOUD_TIMEOUT)
  return snap.exists() ? readView(snap.data().view) : null
}

export async function sendGift(to, from, day, kind) {
  if (E2E && window.__islands) return void (window.__sent = [...(window.__sent ?? []), { to, from, day, kind }])
  await withTimeout(setDoc(doc(db, 'islands', to, 'gifts', giftId(from, day)), { from, day, kind }), CLOUD_TIMEOUT)
}

export async function loadGifts(id) {
  if (E2E) return window.__gifts ?? []
  const snap = await withTimeout(getDocs(query(collection(db, 'islands', id, 'gifts'), limit(100))), CLOUD_TIMEOUT)
  return snap.docs.map((d) => d.data())
}

export const removeGift = (id, { from, day }) => (E2E ? Promise.resolve() : deleteDoc(doc(db, 'islands', id, 'gifts', giftId(from, day))))

export function newProfileId() {
  return Math.random().toString(36).slice(2, 12)
}

export function watchProfiles(onList, onError) {
  if (E2E && window.__family) {
    setTimeout(() => onList(window.__family), 50)
    return () => {}
  }
  return onSnapshot(
    collection(db, 'profiles'),
    (snap) => {
      // Without a connection Firestore answers with an empty list of its own. That is not the real list.
      if (snap.empty && snap.metadata.fromCache) return onError()
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((p) => !p.hidden)
        .sort((a, b) => a.createdAt - b.createdAt)
      onList(list)
    },
    onError,
  )
}

// How long a PIN check waits for the cloud before giving up, so the screen never hangs on "Checking…".
export const UNLOCK_TIMEOUT = 15000

// Returns the explorer's progress, or null when the PIN is wrong.
export async function unlock(profileId, key) {
  const snap = await withTimeout(getDoc(doc(db, 'progress', key)), UNLOCK_TIMEOUT)
  if (!snap.exists() || snap.data().profileId !== profileId) return null
  return snap.data().data
}

// Merges local progress with whatever another device saved meanwhile, then writes it back.
// For a brand-new explorer this is also what first puts them in the cloud.
// Only a brand-new explorer may create their progress document (`allowCreate`). For anyone else a
// missing document means the PIN was changed or the explorer was deleted on another device, so the
// save stops with code 'gone' instead of bringing the old copy back.
export async function saveProgress(key, local, { allowCreate = false } = {}) {
  const ref = doc(db, 'progress', key)
  const merged = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists() && !allowCreate) throw Object.assign(new Error('progress is gone'), { code: 'gone' })
    const result = mergeProgress(local, snap.exists() ? snap.data().data : null)
    tx.set(ref, { profileId: local.id, data: result, updatedAt: Date.now() })
    return result
  })
  await savePublic(merged)
  shareIsland(merged)
  return merged
}

// Changing the PIN and deleting an explorer wait for the cloud's answer, with a limit so the
// screen shows "try again" instead of hanging when the connection is stuck.
export const CLOUD_TIMEOUT = 15000

export async function changePin(progress, oldKey, newPin) {
  const newKey = await keyFor(progress.id, newPin)
  await withTimeout(setDoc(doc(db, 'progress', newKey), { profileId: progress.id, data: progress, updatedAt: Date.now() }), CLOUD_TIMEOUT)
  await withTimeout(deleteDoc(doc(db, 'progress', oldKey)), CLOUD_TIMEOUT)
  return newKey
}

export async function deleteProfile(progress, key) {
  await withTimeout(savePublic(progress, { hidden: true }), CLOUD_TIMEOUT)
  await withTimeout(deleteDoc(doc(db, 'islands', progress.id)), CLOUD_TIMEOUT).catch(() => {})
  await withTimeout(deleteDoc(doc(db, 'progress', key)), CLOUD_TIMEOUT)
}
