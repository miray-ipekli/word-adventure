import { memo } from 'react'

const Cloud = ({ className }) => (
  <svg className={`falling-cloud ${className}`} viewBox="0 0 120 50">
    <path d="M20 46 Q2 46 4 32 Q6 20 20 22 Q26 4 48 8 Q62 -2 76 12 Q96 8 100 24 Q118 26 116 38 Q114 46 102 46 Z" fill="#fff" />
  </svg>
)

export const FallingSky = memo(function FallingSky() {
  return (
    <div className="falling-clouds" aria-hidden="true">
      <Cloud className="c1" />
      <Cloud className="c2" />
      <Cloud className="c3" />
    </div>
  )
})

// The boat Pip waits in; the parrot itself stands behind its side.
export const Boat = memo(function Boat() {
  return (
    <svg className="falling-hull" viewBox="0 0 120 46" aria-hidden="true">
      <path d="M4 6 H116 Q110 42 88 44 H32 Q10 42 4 6 Z" fill="#a8642e" stroke="#1f2a44" strokeWidth="4" strokeLinejoin="round" />
      <path d="M9 18 H111 M15 30 H105" stroke="#7b4319" strokeWidth="3" />
      <path d="M2 6 H118" stroke="#f2b632" strokeWidth="7" strokeLinecap="round" />
    </svg>
  )
})

export const Parachute = memo(function Parachute() {
  return (
    <svg className="falling-chute" viewBox="0 0 160 96" aria-hidden="true">
      <path d="M8 56 L62 95 M44 56 L72 95 M116 56 L88 95 M152 56 L98 95" stroke="#1f2a44" strokeWidth="2.5" />
      <path d="M4 58 Q8 4 80 4 Q152 4 156 58 Q142 46 118 58 Q100 46 80 58 Q60 46 42 58 Q18 46 4 58 Z" fill="#ff6b5b" />
      <path d="M42 58 Q46 14 80 4 Q114 14 118 58 Q100 46 80 58 Q60 46 42 58 Z" fill="#fffdf7" />
      <path d="M4 58 Q8 4 80 4 Q152 4 156 58 Q142 46 118 58 Q100 46 80 58 Q60 46 42 58 Q18 46 4 58 Z" fill="none" stroke="#1f2a44" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  )
})
