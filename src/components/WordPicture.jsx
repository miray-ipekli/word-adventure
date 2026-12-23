import { pictureFile, pictureOf } from '../data/pictures.js'

// The drawing of a game word; nothing for the explorer's own words. The word itself is always
// written next to it, so the picture stays silent for screen readers.
export default function WordPicture({ word, tier, className = '' }) {
  const emoji = pictureOf(word)
  if (!emoji) return null
  return (
    <span className={`word-picture ${tier ? `tier-${tier}` : ''} ${className}`} aria-hidden="true">
      <img src={`${import.meta.env.BASE_URL}words/${pictureFile(emoji)}.webp`} alt="" loading="lazy" draggable="false" />
    </span>
  )
}
