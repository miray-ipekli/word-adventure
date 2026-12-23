import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { glossParts } from '../lib/gloss.js'

const norm = (s) => s.toLowerCase().replace(/’/g, "'")

// The little label with the Turkish meaning, above the word and always inside the window.
function Tip({ el, tr }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: 0, top: 0, visibility: 'hidden' })
  useLayoutEffect(() => {
    const word = el.getClientRects()[0] ?? el.getBoundingClientRect()
    const tip = ref.current.getBoundingClientRect()
    const left = Math.max(8, Math.min(window.innerWidth - tip.width - 8, word.left + word.width / 2 - tip.width / 2))
    const above = word.top - tip.height - 8
    setPos({ left, top: above < 8 ? word.bottom + 8 : above })
  }, [el, tr])
  return createPortal(
    <span ref={ref} className="gloss-tip" role="tooltip" lang="tr" style={pos}>
      {tr}
    </span>,
    document.body,
  )
}

// English text in which every word shows its Turkish meaning on hover or tap.
//   prefer  the game word this sentence teaches, so its meaning wins
//   marked  words and phrases to highlight
//   hits    speech result per space-separated word: true was heard, false was missed
//   tap     off inside buttons, where a tap already means something else
export default function Glossed({ text, prefer = null, marked = [], hits = null, tap = true }) {
  const parts = useMemo(() => glossParts(text, prefer), [text, prefer])
  const marks = useMemo(() => new Set(marked.map(norm)), [marked])
  const [open, setOpen] = useState(null) // { el, tr }
  const touched = useRef(false)

  useEffect(() => setOpen(null), [text])
  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (!tap || e.type !== 'pointerdown' || !open.el.contains(e.target)) setOpen(null)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open, tap])

  let token = 0 // index of the space-separated word, to match `hits`
  const colored = (s) =>
    s.split(/(\s+)/).map((piece, i) => {
      if (!piece) return null
      if (/^\s/.test(piece)) {
        token += 1
        return piece
      }
      return (
        <span key={i} className={hits[token] ? 'hit' : 'miss'}>
          {piece}
        </span>
      )
    })

  return (
    <>
      {parts.map((p, i) => {
        const content = hits ? colored(p.text) : p.text
        if (!p.tr) return <span key={i}>{content}</span>
        const Tag = marks.has(p.word) || marks.has(norm(p.text)) ? 'mark' : 'span'
        return (
          <Tag
            key={i}
            className={`gloss ${open?.i === i ? 'is-open' : ''}`}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen({ i, el: e.currentTarget, tr: p.tr })}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(null)}
            onPointerDown={(e) => (touched.current = e.pointerType !== 'mouse')}
            onClick={(e) => {
              if (!tap || !touched.current) return
              const el = e.currentTarget
              setOpen((o) => (o?.i === i ? null : { i, el, tr: p.tr }))
            }}
          >
            {content}
          </Tag>
        )
      })}
      {open && <Tip el={open.el} tr={open.tr} />}
    </>
  )
}
