import { memo } from 'react'

const BOTTOM = 120 // meters at which the seabed is in full view

function Fish({ body, fin, className }) {
  return (
    <svg className={`dive-fish ${className}`} viewBox="0 0 64 36">
      <path d="M44 18 L62 6 Q57 18 62 30 Z" fill={fin} />
      <path d="M24 7 Q32 -2 40 9 Z" fill={fin} />
      <ellipse cx="26" cy="18" rx="23" ry="12" fill={body} />
      <path d="M5 22 Q26 34 46 22 Q26 28 5 22 Z" fill="#fff" opacity="0.3" />
      <path d="M26 17 Q36 18 33 26 Q26 25 26 17 Z" fill={fin} />
      <circle cx="13" cy="15" r="3.6" fill="#fff" />
      <circle cx="12.4" cy="15" r="2" fill="#13233f" />
    </svg>
  )
}

function Jelly({ className }) {
  return (
    <svg className={`dive-jelly ${className}`} viewBox="0 0 48 72">
      <g fill="none" stroke="#e7b3ff" strokeWidth="3" strokeLinecap="round" opacity="0.7">
        <path d="M12 28 q-5 10 0 18 t0 18" />
        <path d="M24 28 q5 11 0 20 t0 20" />
        <path d="M36 28 q-5 10 0 18 t0 16" />
      </g>
      <path d="M4 28 Q4 3 24 3 Q44 3 44 28 Q39 33 34 28 Q29 33 24 28 Q19 33 14 28 Q9 33 4 28 Z" fill="#b57bf0" />
      <path d="M11 20 Q13 9 22 8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    </svg>
  )
}

function Seabed() {
  return (
    <div className="dive-bed">
      <svg className="dive-sand" viewBox="0 0 400 90" preserveAspectRatio="none">
        <path d="M0 34 Q70 6 150 28 T300 24 T400 34 V90 H0 Z" fill="#8a7a63" />
        <path d="M0 56 Q90 30 190 52 T400 48 V90 H0 Z" fill="#c2a878" />
      </svg>
      <svg className="dive-weed is-left" viewBox="0 0 80 130">
        <g fill="none" strokeLinecap="round" strokeWidth="9">
          <path d="M20 130 Q6 100 20 74 T18 18" stroke="#2f9e6e" />
          <path d="M42 130 Q56 104 42 82 T46 44" stroke="#46bf85" />
          <path d="M64 130 Q54 112 62 96 T60 70" stroke="#2f9e6e" />
        </g>
      </svg>
      <svg className="dive-weed is-right" viewBox="0 0 90 90">
        <g fill="none" stroke="#ff7a8a" strokeLinecap="round" strokeWidth="9">
          <path d="M45 90 V48 M45 66 Q22 62 22 34 M45 56 Q68 54 68 24 M22 48 Q10 44 10 28 M68 42 Q80 38 80 22" />
        </g>
      </svg>
      <svg className="dive-chest" viewBox="0 0 96 80">
        <ellipse cx="48" cy="32" rx="44" ry="26" fill="#ffe27a" opacity="0.35" />
        <path d="M14 36 Q14 8 48 8 Q82 8 82 36 L76 40 Q74 18 48 18 Q22 18 20 40 Z" fill="#8a4f22" />
        <path d="M18 42 Q30 24 48 26 Q68 24 78 42 Z" fill="#ffcf3d" />
        <circle cx="36" cy="34" r="5" fill="#fff0a8" />
        <circle cx="58" cy="35" r="5" fill="#ff7eb6" />
        <rect x="12" y="40" width="72" height="34" rx="5" fill="#a8642e" />
        <path d="M12 52 H84 M28 40 V74 M68 40 V74" stroke="#f2b632" strokeWidth="5" />
        <rect x="41" y="46" width="14" height="16" rx="3" fill="#f2b632" />
        <circle cx="48" cy="53" r="2.6" fill="#5b3413" />
      </svg>
    </div>
  )
}

// The sea behind the dive: one tall picture, bright at the top and dark at the seabed, that slides
// up as Pip goes deeper.
export default memo(function DiveSea({ depth }) {
  const d = Math.min(1, depth / BOTTOM)
  return (
    <div className="dive-sea" aria-hidden="true">
      <div className="dive-world" style={{ transform: `translateY(${-d * (200 / 3)}%)` }}>
        <div className="dive-rays" />
        <Fish className="f1" body="#ffb347" fin="#f0862a" />
        <Fish className="f2" body="#ff7a8a" fin="#d94f66" />
        <Fish className="f3" body="#7fe0d2" fin="#36ab9d" />
        <Fish className="f4" body="#ffd84d" fin="#e0a51d" />
        <Jelly className="j1" />
        <Jelly className="j2" />
        <Seabed />
      </div>
      <div className="dive-motes" />
    </div>
  )
})
