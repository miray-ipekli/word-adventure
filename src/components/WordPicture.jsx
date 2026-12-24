import { useState } from 'react'
import { pictureFile, pictureOf } from '../data/pictures.js'

const urlOf = (emoji) => `${import.meta.env.BASE_URL}words/${pictureFile(emoji)}.webp`

// Fetches the pictures of these words ahead of time. Settles when they can be drawn, and at the
// latest after `limit` ms, so a slow connection never blocks a game.
export function preloadPictures(words, limit = 4000) {
  const loads = words.map((word) => {
    const img = new Image()
    img.src = urlOf(pictureOf(word))
    return img.decode().catch(() => {})
  })
  return Promise.race([Promise.all(loads), new Promise((done) => setTimeout(done, limit))])
}

// The drawing of a game word; nothing for the explorer's own words. The word itself is always
// written next to it, so the picture stays silent for screen readers. A drawing that cannot be
// loaded (offline) is replaced by the plain emoji. `eager` is for cards that lie face down.
export default function WordPicture({ word, tier, className = '', eager = false }) {
  const [failed, setFailed] = useState(null)
  const emoji = pictureOf(word)
  if (!emoji) return null
  return (
    <span className={`word-picture ${tier ? `tier-${tier}` : ''} ${className}`} aria-hidden="true">
      {failed === emoji ? (
        <span className="word-emoji">{emoji}</span>
      ) : (
        <img src={urlOf(emoji)} alt="" loading={eager ? 'eager' : 'lazy'} draggable="false" onError={() => setFailed(emoji)} />
      )}
    </span>
  )
}
