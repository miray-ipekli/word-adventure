import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import {
  loadCache,
  loadPrefs,
  loadPublicCache,
  loadSession,
  loadUnsyncedExplorers,
  saveCache,
  savePrefs,
  savePublicCache,
  saveSession,
} from './lib/storage.js'
import { awardXp, mergeProgress, newProgress, publicFields } from './lib/progress.js'
import { changePin, deleteProfile, keyFor, loadGifts, newProfileId, removeGift, saveProgress, unlock, watchProfiles } from './lib/cloud.js'
import { withTimeout } from './lib/timeout.js'
import { browserLang, LangRoot, langOf, withLang } from './lib/i18n.js'
import { applyAnswer, discoverCard, focusCard, isStarred } from './lib/srs.js'
import { islandKey, legacyOpenCount } from './lib/islands.js'
import { familyCards, newWins, recordWins } from './lib/family.js'
import { finishGame } from './lib/games.js'
import { did } from './lib/week.js'
import { giftId, newGifts, receive } from './lib/visit.js'
import { startVillage } from './lib/village.js'
import { play, setSoundEnabled } from './lib/sound.js'
import { playMusic, setMusicEnabled, trackFor } from './lib/music.js'
import ProfilePicker from './components/ProfilePicker.jsx'
import Onboarding from './components/Onboarding.jsx'
import SpeakStudio from './components/SpeakStudio.jsx'
import Album from './components/Album.jsx'
import MyWords from './components/MyWords.jsx'
import Settings from './components/Settings.jsx'

// The 3D island is a big file. The start screen does not wait for it, but it is fetched right away.
const islandCode = import('./island/Island.jsx')
const Island = lazy(() => islandCode)

const SAVE_DELAY = 1500
const OFFLINE_MSG = "Couldn't reach the cloud. Check your internet connection and try again."
// A device that played this explorer before waits this long for the cloud's PIN check, then opens
// its own saved copy (the PIN still has to match that copy).
const KNOWN_DEVICE_WAIT = 4000
// Signing out waits at most this long for the last save; anything unsaved stays on this device
// and uploads the next time this explorer signs in here.
const SIGN_OUT_WAIT = 8000

function startState() {
  const session = loadSession()
  const cached = session ? loadCache(session.id) : null
  return session && cached?.key === session.key
    ? { session, profile: cached.data, isNew: !!cached.isNew }
    : { session: null, profile: null, isNew: false }
}

export default function App() {
  const [prefs, setPrefs] = useState(loadPrefs)
  const [start] = useState(startState)
  const [session, setSession] = useState(start.session)
  const [profile, setProfile] = useState(start.profile)
  const [screen, setScreen] = useState(start.profile ? 'map' : 'profiles')
  // What is being played on the island: { screen, mode }, or null. Only the music needs to know.
  const [playing, setPlaying] = useState(null)
  // A session another screen asks the island to start.
  const [wish, setWish] = useState(null)
  const [wordsFilter, setWordsFilter] = useState('all')
  const [explorers, setExplorers] = useState(loadPublicCache)
  const [listStatus, setListStatus] = useState('loading')
  const [sync, setSync] = useState('saved')
  const [creating, setCreating] = useState({ busy: false, error: '' })

  useEffect(() => savePrefs(prefs), [prefs])
  // The start screen of this device follows the language of the explorer who played last.
  // It is kept as `menuLang`: an older `lang` value was written automatically, not chosen, so it is ignored.
  const profileLang = profile?.lang ?? null
  useEffect(() => {
    if (profileLang) setPrefs((p) => (p.menuLang === profileLang ? p : { ...p, menuLang: profileLang }))
  }, [profileLang])
  useEffect(() => setSoundEnabled(prefs.sound), [prefs.sound])
  // Music is its own setting (on unless turned off) and follows the screen.
  useEffect(() => setMusicEnabled(prefs.music !== false), [prefs.music])
  useEffect(() => playMusic(trackFor(profile ? (playing?.screen ?? screen) : 'profiles', playing?.mode)), [screen, playing, !!profile])

  // ---- The shared explorer list ----
  useEffect(() => {
    const slow = setTimeout(() => setListStatus((s) => (s === 'loading' ? 'offline' : s)), 8000)
    const stop = watchProfiles(
      (list) => {
        setExplorers(list)
        savePublicCache(list)
        setListStatus('ok')
      },
      () => setListStatus('offline'),
    )
    return () => {
      clearTimeout(slow)
      stop()
    }
  }, [])

  // ---- Saving: local copy right away, cloud copy shortly after the last change ----
  const latest = useRef({ profile, key: session?.key })
  const stopped = useRef(false)
  if (!stopped.current) latest.current = { profile, key: session?.key }
  const changes = useRef(0)
  const timer = useRef(null)
  const inflight = useRef(null)
  // True until a newly created explorer has reached the cloud for the first time.
  const fresh = useRef(start.isNew)

  // Returns a promise that settles when the cloud copy is up to date (or the save failed).
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (inflight.current) return inflight.current
    const { profile: p, key } = latest.current
    if (!p || !key) return Promise.resolve()
    const sent = changes.current
    setSync('saving')
    inflight.current = saveProgress(key, p, { allowCreate: fresh.current })
      .then(
        (merged) => {
          fresh.current = false
          // Keep anything played while the save was on its way.
          setProfile((cur) => (cur && cur.id === merged.id ? mergeProgress(cur, merged) : cur))
          if (changes.current === sent) changes.current = 0
          setSync(changes.current ? 'saving' : 'saved')
        },
        (e) => {
          if (e?.code === 'gone') {
            // The PIN was changed or the explorer deleted elsewhere: stop retrying.
            changes.current = 0
            setSync('gone')
          } else {
            setSync('offline')
          }
        },
      )
      .finally(() => {
        inflight.current = null
        if (changes.current && latest.current.key) timer.current = setTimeout(flush, SAVE_DELAY)
      })
    return inflight.current
  }, [])

  // Finishes any save on its way, then stops syncing the current explorer.
  const stopSync = async () => {
    await withTimeout(flush(), SIGN_OUT_WAIT).catch(() => {})
    clearTimeout(timer.current)
    changes.current = 0
    stopped.current = true
    latest.current = { profile: null, key: null }
  }

  useEffect(() => {
    if (profile && session)
      saveCache(profile.id, { key: session.key, data: profile, pending: changes.current > 0, isNew: fresh.current })
  }, [profile, session, sync])

  useEffect(() => {
    // Sync when the game opens, is hidden or shown again, or comes back online. Each sync
    // also pulls in whatever other devices saved.
    window.addEventListener('online', flush)
    window.addEventListener('focus', flush)
    document.addEventListener('visibilitychange', flush)
    if (latest.current.profile) flush()
    return () => {
      window.removeEventListener('online', flush)
      window.removeEventListener('focus', flush)
      document.removeEventListener('visibilitychange', flush)
    }
  }, [flush])

  const updateProfile = (fn) => {
    setProfile((p) => (p ? fn(p) : p))
    changes.current += 1
    setSync('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, SAVE_DELAY)
  }
  // ---- The family's weekly goal ----
  // Judged only with everyone's cards from the cloud at hand; this explorer alone is not the family.
  const [familyWon, setFamilyWon] = useState(false)
  const familyKnown = listStatus === 'ok' && !!profile && explorers.some((e) => e.id === profile.id)
  useEffect(() => {
    if (screen !== 'map' || playing || !familyKnown) return
    const { add, celebrate } = newWins(profile, familyCards(explorers, profile))
    if (!add.length) return
    updateProfile((p) => recordWins(p, add))
    if (celebrate.length) {
      setFamilyWon(true)
      play('fanfare')
    }
  }, [screen, playing, familyKnown, explorers, profile])

  // ---- Presents from the family ----
  // Looked for when the explorer comes to the island and when the game is shown again. What was collected and
  // saved before is cleared away in the cloud.
  const [presents, setPresents] = useState([])
  const collector = useRef(null)
  collector.current = async () => {
    const { id } = profile
    const ids = explorers.map((e) => e.id)
    const docs = await loadGifts(id)
    const { profile: now } = latest.current
    if (now?.id !== id || !now.village) return
    const fresh = newGifts(now, docs, ids)
    if (!changes.current) for (const g of docs) if (now.village.gifts?.[giftId(g.from, g.day)]) removeGift(id, g).catch(() => {})
    if (!fresh.length) return
    updateProfile((p) => receive(p, newGifts(p, docs, ids)))
    setPresents((list) => [...list, ...fresh])
  }
  useEffect(() => {
    if (!familyKnown) return
    const look = () => !document.hidden && collector.current().catch(() => {})
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [familyKnown, profile?.id])

  const setCard = (wordId, fn) => updateProfile((p) => ({ ...p, cards: { ...p.cards, [wordId]: fn(p.cards[wordId]) } }))
  const changeSettings = (changes) => updateProfile((p) => ({ ...p, ...changes, settingsAt: Date.now() }))

  // ---- Signing in and out ----
  // pending: there are changes the cloud has not seen yet. isNew: the explorer is not in the cloud yet.
  const open = (id, key, data, { pending = false, isNew = false } = {}) => {
    const s = { id, key }
    saveSession(s)
    saveCache(id, { key, data, pending, isNew })
    stopped.current = false
    latest.current = { profile: data, key }
    fresh.current = isNew
    changes.current = pending ? 1 : 0
    setSession(s)
    setProfile(data)
    setScreen('map')
    flush()
  }

  // Signing in: the game opens in the language the start screen is showing, and the explorer
  // keeps it from then on (it can be changed again on the map and in Settings).
  const enter = (id, key, saved, opts = {}) => {
    const data = withLang(saved, prefs.menuLang ?? browserLang())
    open(id, key, data, data === saved ? opts : { ...opts, pending: true })
  }

  const signIn = async (id, pin) => {
    const key = await keyFor(id, pin)
    const cached = loadCache(id)
    const known = cached?.key === key
    let remote
    try {
      remote = await (known ? withTimeout(unlock(id, key), KNOWN_DEVICE_WAIT) : unlock(id, key))
    } catch {
      // Offline or slow: a device that played this explorer before can check the PIN itself.
      if (known) {
        enter(id, key, cached.data, { pending: !!cached.pending, isNew: !!cached.isNew })
        return 'ok'
      }
      return 'offline'
    }
    if (!remote) {
      // Created on this device while offline and not uploaded yet: the saved copy is the only one.
      if (known && cached.isNew) {
        enter(id, key, cached.data, { pending: true, isNew: true })
        return 'ok'
      }
      return 'wrong'
    }
    enter(id, key, known ? mergeProgress(cached.data, remote) : remote, { pending: known && !!cached.pending })
    return 'ok'
  }

  const signOut = async () => {
    await stopSync()
    saveSession(null)
    setSession(null)
    setProfile(null)
    setPresents([])
    setPlaying(null)
    setScreen('profiles')
  }

  const createExplorer = async ({ pin, ...form }) => {
    setCreating({ busy: true, error: '' })
    try {
      const p = newProgress({ id: newProfileId(), ...form })
      const key = await keyFor(p.id, pin)
      setCreating({ busy: false, error: '' })
      // The explorer starts playing on this device right away. The first sync puts them in the
      // cloud; until then the map shows "Saving…" or "Offline · will sync".
      open(p.id, key, p, { pending: true, isNew: true })
    } catch {
      setCreating({ busy: false, error: OFFLINE_MSG })
    }
  }

  // Explorers from before the language setting take the language of the start screen they signed
  // in from, once; it is saved with them, so every device shows the same from then on.
  useEffect(() => {
    if (profile && !profile.lang) changeSettings({ lang: prefs.menuLang ?? browserLang() })
  }, [profile?.id, profile?.lang])

  // Explorers who played before island conquest keep the islands they had already opened.
  useEffect(() => {
    if (profile && !profile.openIslands) updateProfile((p) => (p.openIslands ? p : { ...p, openIslands: { [p.level]: legacyOpenCount(p) } }))
  }, [profile?.id, profile?.openIslands])

  // The first visit to the island: work from before it existed becomes the welcome gift.
  useEffect(() => {
    if (profile && !profile.village) updateProfile(startVillage)
  }, [profile?.id, profile?.village])

  // Records a step of island conquest (story read, scene played, exam passed or failed).
  const markIsland = (topicId, fields) =>
    updateProfile((p) => {
      const key = islandKey(p.level, topicId)
      return { ...p, islands: { ...p.islands, [key]: { ...p.islands?.[key], ...fields } } }
    })

  const actions = {
    answer: (wordId, correct) => setCard(wordId, (c) => applyAnswer(c, correct)),
    discover: (wordId, known) => setCard(wordId, () => discoverCard(known)),
    focus: (wordId) => setCard(wordId, (c) => focusCard(c)),
    star: (wordId) =>
      updateProfile((p) => ({ ...p, starred: { ...p.starred, [wordId]: { on: !isStarred(p, wordId), at: Date.now() } } })),
    xp: (amount) => amount > 0 && updateProfile((p) => awardXp(p, amount, prefs.deviceId)),
  }

  const goMap = () => setScreen('map')

  // ---- Interface language: the explorer's own while playing, this device's before signing in ----
  const deviceLang = prefs.menuLang ?? browserLang()
  const signedIn = profile && screen !== 'profiles' && screen !== 'onboarding'
  const uiLang = signedIn ? langOf(profile, deviceLang) : deviceLang
  const setDeviceLang = (lang) => setPrefs((p) => ({ ...p, menuLang: lang }))

  return <LangRoot lang={uiLang}>{view()}</LangRoot>

  function view() {
  // ---- Screens without a signed-in explorer ----
  if (screen === 'onboarding') {
    return (
      <Onboarding
        canCancel
        lang={deviceLang}
        busy={creating.busy}
        error={creating.error}
        onCancel={() => setScreen('profiles')}
        onDone={createExplorer}
      />
    )
  }

  if (!profile || screen === 'profiles') {
    const unsynced = loadUnsyncedExplorers()
      .filter((p) => !explorers.some((e) => e.id === p.id))
      .map((p) => ({ id: p.id, ...publicFields(p) }))
    return (
      <ProfilePicker
        profiles={[...explorers, ...unsynced]}
        status={listStatus}
        lang={deviceLang}
        onLang={setDeviceLang}
        onUnlock={signIn}
        onNew={() => {
          setCreating({ busy: false, error: '' })
          setScreen('onboarding')
        }}
      />
    )
  }

  // ---- Playing ----
  const soundToggle = { on: prefs.sound, toggle: () => setPrefs((p) => ({ ...p, sound: !p.sound })) }
  const musicToggle = { on: prefs.music !== false, toggle: () => setPrefs((p) => ({ ...p, music: p.music === false })) }

  return (
    <>
      <Suspense fallback={<p className="island-loading">…</p>}>
        {profile.village && (
          <Island
            key={profile.id}
            profile={profile}
            update={updateProfile}
            actions={actions}
            paused={screen !== 'map'}
            wish={wish}
            onWishDone={() => setWish(null)}
            sound={soundToggle}
            music={musicToggle}
            sync={sync}
            family={familyCards(explorers, profile)}
            familyWon={familyWon}
            onFamilySeen={() => setFamilyWon(false)}
            presents={presents}
            onPresentsSeen={() => setPresents([])}
            onMark={markIsland}
            onFinishGame={(game, result) => updateProfile((p) => did(finishGame(p, game, result, prefs.deviceId), result.right ? { game: 1, right: result.right } : {}, prefs.deviceId))}
            onDid={(what) => updateProfile((p) => did(p, what, prefs.deviceId))}
            onOpen={(name, filter) => {
              setWordsFilter(filter ?? 'all')
              setScreen(name)
            }}
            onPlaying={setPlaying}
            onLevelUp={(level) => changeSettings({ level })}
            onLang={(lang) => changeSettings({ lang })}
            onSwitch={signOut}
          />
        )}
      </Suspense>
      {screen !== 'map' && <div className="island-over">{page()}</div>}
    </>
  )
  }

  // The screens that open over the island.
  function page() {
  switch (screen) {
    case 'speak':
      return <SpeakStudio profile={profile} actions={actions} onExit={goMap} />
    case 'album':
      return <Album profile={profile} actions={actions} onExit={goMap} />
    case 'words':
      return (
        <MyWords
          key={wordsFilter}
          initialFilter={wordsFilter}
          profile={profile}
          actions={actions}
          onAdd={(word) => updateProfile((p) => ({ ...p, custom: [...p.custom, { ...word, at: Date.now() }] }))}
          onRemove={(id) =>
            updateProfile((p) => {
              const cards = { ...p.cards }
              delete cards[id]
              return { ...p, custom: p.custom.filter((w) => w.id !== id), cards, removed: { ...p.removed, [id]: Date.now() } }
            })
          }
          onPractice={() => {
            setWish({ kind: 'tricky' })
            goMap()
          }}
          onExit={goMap}
        />
      )
    case 'settings':
      return (
        <Settings
          profile={profile}
          onSignOut={signOut}
          onSave={(changes) => {
            changeSettings(changes)
            setScreen('map')
          }}
          onChangePin={async (pin) => {
            await withTimeout(flush(), SIGN_OUT_WAIT).catch(() => {})
            const key = await changePin(latest.current.profile, session.key, pin)
            const s = { id: profile.id, key }
            saveSession(s)
            latest.current = { ...latest.current, key }
            setSession(s)
          }}
          onDelete={async () => {
            const { key } = latest.current
            await stopSync()
            try {
              await deleteProfile(profile, key)
            } catch (e) {
              stopped.current = false
              latest.current = { profile, key }
              throw e
            }
            saveCache(profile.id, null)
            saveSession(null)
            setSession(null)
            setProfile(null)
            setScreen('profiles')
          }}
          onExit={goMap}
        />
      )
    default:
      return null
  }
  }
}
