import './winter.css'

// Everything the New Year theme draws on the map (see season.js for how to switch it off).
// The figures stand on a layer of their own above the map, each as a small SVG placed in percent
// of the map, so their little movements never make the browser redraw the map itself.
// Every figure is drawn with its feet at (0,0).

// Where things stand, in map units: wide layout (desktop) and tall layout (phones).
// skater: centre of her loop, then how far she glides sideways and up/down.
const SPOTS = {
  wide: { skater: [430, 568, 92, 20], fisher: [572, 298], tree: [757, 594], snowman: [196, 582], scale: 1 },
  tall: { skater: [296, 848, 52, 11], fisher: [62, 418], tree: [312, 282], snowman: [205, 1030], scale: 0.84 },
}

const NAVY = '#13235B'

function Skater() {
  return (
    <svg className="winter-skater" viewBox="-34 -62 68 70" aria-hidden="true">
      <ellipse cx="0" cy="3" rx="16" ry="3.4" fill="#2f5f8d" opacity="0.22" />
      {/* back leg, stretched out behind */}
      <path d="M-1,-22 L-17,-9" stroke="#2b3a67" strokeWidth="5" strokeLinecap="round" />
      <path d="M-23,-10 l7,-4 l3,5 l-7,4 Z" fill="#ffffff" />
      <path d="M-25,-5.5 l10,-5.5" stroke="#8fa6bd" strokeWidth="1.5" strokeLinecap="round" />
      {/* standing leg */}
      <path d="M1,-22 L4,-12 L2,-3" fill="none" stroke="#2b3a67" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-2,-6 h7 l3,5 h-10 Z" fill="#ffffff" />
      <path d="M-4,0.8 H10" stroke="#8fa6bd" strokeWidth="1.6" strokeLinecap="round" />
      {/* coat with a fur hem */}
      <path d="M-7,-37 Q0,-39 7,-37 L12,-20 Q0,-16 -11,-20 Z" fill="#ff5d8f" />
      <path d="M2,-38 Q6,-38 7,-37 L12,-20 Q7,-18 2,-17.5 Z" fill="#c9305f" opacity="0.35" />
      <path d="M-11,-20 Q0,-16 12,-20" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
      {/* arms: one reaching forward, one back */}
      <path d="M-4,-33 L-15,-28" stroke="#e84a7c" strokeWidth="4.6" strokeLinecap="round" />
      <circle cx="-16.5" cy="-27.5" r="2.8" fill="#ffffff" />
      <path d="M4,-33 L16,-30" stroke="#ff5d8f" strokeWidth="4.6" strokeLinecap="round" />
      <circle cx="17.5" cy="-29.8" r="2.8" fill="#ffffff" />
      {/* scarf flying behind */}
      <path d="M-2,-40 Q-12,-43 -22,-37 L-21,-32 Q-12,-37 -3,-35 Z" fill="#2ec4a6" />
      <path d="M-5,-40 h9 v4.5 h-9 Z" fill="#25a68c" />
      {/* hair and head */}
      <path d="M-4,-50 Q-16,-50 -19,-41 Q-12,-45 -5,-43 Z" fill="#6b3f22" />
      <circle cx="1" cy="-45.5" r="7.5" fill="#f6d2b8" />
      <path d="M-6,-45 Q-7,-52 -1,-53 Q-3,-48 -4,-42 Z" fill="#6b3f22" />
      <circle cx="4.6" cy="-45.6" r="0.95" fill="#1a1a2e" />
      <circle cx="5.2" cy="-42.3" r="1.7" fill="#ff8fa3" opacity="0.55" />
      <path d="M4.5,-41 q1.8,1.2 3.2,0" fill="none" stroke="#1a1a2e" strokeWidth="0.7" strokeLinecap="round" />
      {/* bobble hat */}
      <path d="M-6.6,-47.5 a7.6,7.8 0 0 1 15.2,0 Z" fill="#e63973" />
      <rect x="-7.4" y="-49" width="16.8" height="3.4" rx="1.7" fill="#ffffff" />
      <circle cx="1" cy="-56.3" r="2.9" fill="#ffffff" />
    </svg>
  )
}

function Fisher() {
  return (
    <svg className="winter-fisher" viewBox="-42 -60 92 72" aria-hidden="true">
      {/* the hole in the ice */}
      <ellipse cx="30" cy="2" rx="15" ry="5.6" fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.95" />
      <ellipse cx="30" cy="2" rx="13" ry="4.6" fill="#3d7fb5" />
      <ellipse cx="30" cy="2.9" rx="10.5" ry="3.2" fill="#164470" />
      <g className="winter-fish">
        <path d="M27,-2 q4,-5 8,0 q-4,5 -8,0 Z M35,-2 l3.5,-2.8 v5.6 Z" fill="#ff9d1f" />
        <circle cx="29.5" cy="-2.6" r="0.7" fill="#1a1a2e" />
      </g>
      <ellipse cx="-6" cy="3" rx="22" ry="4.2" fill="#2f5f8d" opacity="0.22" />
      {/* bucket with the catch */}
      <path d="M-36,-11 h13 l-1.8,11 h-9.4 Z" fill="#8ea3b8" />
      <path d="M-29.5,-11 h6.5 l-1.8,11 h-4.7 Z" fill="#5f768d" opacity="0.45" />
      <ellipse cx="-29.5" cy="-11" rx="6.5" ry="1.8" fill="#c9d6e3" />
      <path d="M-32,-12 q2,-6 4.5,-1 l2.5,-3 v5 Z" fill="#ff9d1f" />
      {/* crate to sit on */}
      <rect x="-15" y="-12" width="19" height="12" rx="2" fill="#b47a44" />
      <path d="M-15,-8 h19 M-15,-4 h19" stroke="#7a4d24" strokeWidth="0.9" />
      {/* legs and boots */}
      <path d="M-4,-14 H8 V-3" fill="none" stroke="#34495e" strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5,-4 h7.5 q4.5,0.3 4.5,4 h-12 Z" fill="#5f3613" />
      {/* coat */}
      <path d="M-14,-13 Q-16,-35 -5,-37 Q6,-37 7,-22 L7,-13 Z" fill="#d63b3b" />
      <path d="M-14,-13 Q-16,-35 -5,-37 Q-10,-30 -9,-13 Z" fill="#8f1f1f" opacity="0.35" />
      {/* the rod and its line */}
      <path d="M12,-21 L35,-46" stroke="#6b3f1c" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M35,-46 Q33,-20 30,-2" fill="none" stroke="#4d6076" strokeWidth="0.6" />
      <g className="winter-bob">
        <circle cx="30" cy="-1.5" r="2.1" fill="#ffffff" />
        <path d="M27.9,-1.5 a2.1,2.1 0 0 1 4.2,0 Z" fill="#e23a31" />
      </g>
      <path d="M0,-30 L13,-22" stroke="#c23030" strokeWidth="5.6" strokeLinecap="round" />
      <circle cx="14" cy="-21.6" r="3" fill={NAVY} />
      {/* scarf in yellow and navy stripes */}
      <path d="M-9,-36 l-4,13 l5.5,1.5 l3.5,-13 Z" fill="#ffed00" />
      <path d="M-10.3,-31.7 l5.4,1.5 M-11.6,-27.4 l5.4,1.5" stroke={NAVY} strokeWidth="1.9" />
      <rect x="-9.5" y="-39.5" width="15" height="5.2" rx="2.6" fill="#ffed00" />
      <path d="M-5.5,-39.5 v5.2 M-1,-39.5 v5.2 M3.2,-39.5 v5.2" stroke={NAVY} strokeWidth="1.9" />
      {/* head, moustache and a warm hat */}
      <circle cx="-2" cy="-45" r="7.5" fill="#f0c9a8" />
      <circle cx="1.8" cy="-45.6" r="0.95" fill="#1a1a2e" />
      <circle cx="2.5" cy="-42.4" r="1.6" fill="#ff8fa3" opacity="0.45" />
      <path d="M0.5,-41.8 q2.6,1.9 5,-0.4 q-2.4,-0.3 -5,0.4 Z" fill="#6b4a2f" />
      <path d="M-9.6,-47 a7.6,8 0 0 1 15.2,0 Z" fill="#2d6cdf" />
      <path d="M-9.6,-47 a7.6,8 0 0 1 5,-7.2 Q-7,-51 -6.5,-47 Z" fill="#17408f" opacity="0.4" />
      <rect x="-10.4" y="-48.6" width="16.8" height="3.6" rx="1.8" fill="#f4f8fc" />
      <circle cx="-2" cy="-56" r="3" fill="#f4f8fc" />
    </svg>
  )
}

function Snowman() {
  return (
    <svg className="winter-snowman" viewBox="-28 -58 56 64" aria-hidden="true">
      <ellipse cx="2" cy="2" rx="18" ry="4" fill="#2f5f8d" opacity="0.22" />
      <path d="M-9,-31 L-21,-39 M-17,-36.5 l-3.5,1.8 M9,-31 L21,-40 M17,-37 l1,-4" stroke="#6b3f1c" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="0" cy="-12" r="13" fill="#d8e6f3" />
      <circle cx="-2" cy="-14" r="11.5" fill="#ffffff" />
      <circle cx="0" cy="-30" r="9.5" fill="#d8e6f3" />
      <circle cx="-1.5" cy="-31.5" r="8.3" fill="#ffffff" />
      <circle cx="0" cy="-43.5" r="7" fill="#d8e6f3" />
      <circle cx="-1.2" cy="-44.6" r="6.1" fill="#ffffff" />
      <circle cx="0.5" cy="-31" r="1.1" fill="#2b3a4d" />
      <circle cx="0.5" cy="-26.5" r="1.1" fill="#2b3a4d" />
      <circle cx="0.5" cy="-15" r="1.2" fill="#2b3a4d" />
      {/* scarf */}
      <path d="M-7.5,-39 Q0,-35.5 7.5,-39 L7,-35.5 Q0,-32 -7,-35.5 Z" fill="#e23a31" />
      <path d="M3,-36 l2.5,9 l4,-1 l-2.5,-9 Z" fill="#c22a22" />
      {/* face */}
      <circle cx="-2.4" cy="-45.5" r="0.95" fill="#2b3a4d" />
      <circle cx="2.8" cy="-45.5" r="0.95" fill="#2b3a4d" />
      <path d="M0.2,-43.6 l8,1.6 l-8,1.3 Z" fill="#ff8a1f" />
      <path d="M-3,-40.6 q3,1.8 6,0" fill="none" stroke="#2b3a4d" strokeWidth="0.7" strokeLinecap="round" strokeDasharray="0.1 1.5" />
      {/* top hat */}
      <rect x="-8.5" y="-50.6" width="17" height="2.4" rx="1.2" fill="#22304a" />
      <rect x="-5.5" y="-58" width="11" height="8" rx="1.5" fill="#22304a" />
      <rect x="-5.5" y="-53" width="11" height="2" fill="#e23a31" />
    </svg>
  )
}

function NewYearTree() {
  const baubles = [
    [-6, -50, '#ff5a4d'], [5, -45, '#ffd54a'], [-9, -34, '#4fa3f7'], [8, -31, '#ff7eb6'],
    [-1, -38, '#ffd54a'], [-13, -19, '#ff5a4d'], [3, -22, '#4fa3f7'], [13, -17, '#ffd54a'],
  ]
  return (
    <svg className="winter-tree" viewBox="-36 -82 72 88" aria-hidden="true">
      <ellipse cx="2" cy="2" rx="27" ry="4.6" fill="#2f5f8d" opacity="0.22" />
      {/* presents */}
      <rect x="-27" y="-11" width="13" height="11" rx="1.5" fill="#e23a31" />
      <path d="M-20.5,-11 v11 M-27,-6 h13" stroke="#ffd54a" strokeWidth="1.8" />
      <path d="M-20.5,-11 q-4,-5 -5,-1 q2,2 5,1 q3,1 5,-1 q-1,-4 -5,1 Z" fill="#ffd54a" />
      <rect x="15" y="-9" width="11" height="9" rx="1.5" fill="#2d6cdf" />
      <path d="M20.5,-9 v9 M15,-5 h11" stroke="#ffffff" strokeWidth="1.6" />
      <rect x="-3.5" y="-10" width="7" height="10" rx="1.5" fill="#7d4f24" />
      {/* three tiers, darker underneath, with snow on the edges */}
      <path d="M0,-34 L22,-9 Q0,-3 -22,-9 Z" fill="#1c8048" />
      <path d="M0,-52 L17,-27 Q0,-21 -17,-27 Z" fill="#229556" />
      <path d="M0,-70 L12,-45 Q0,-40 -12,-45 Z" fill="#2aaa63" />
      <path d="M0,-34 L22,-9 Q11,-6.5 0,-6.3 Z M0,-52 L17,-27 Q8,-24.5 0,-24.3 Z M0,-70 L12,-45 Q6,-43 0,-42.6 Z" fill="#0b3a24" opacity="0.2" />
      <path d="M-22,-9 q3,-4.5 6,-1.5 q3,-3 6,0.5 q3,-2.5 5.5,0.5 q3,-3 5.5,0 q3,-3 6,-0.3 q3.5,-3 5.5,-0.5 Q19,-12 15.5,-16 Q0,-12 -15.5,-16 Z" fill="#ffffff" />
      <path d="M-17,-27 q3,-4 5.5,-1.2 q3,-3 5.5,0.3 q3,-2.8 5.5,0.2 q3,-3 5.5,-0.2 q3,-2.5 5,-0.3 Q14,-30 11.5,-33.5 Q0,-30 -11.5,-33.5 Z" fill="#ffffff" />
      <path d="M-12,-45 q2.5,-3.5 5,-1 q2.5,-2.8 5,0.2 q2.5,-2.6 5,0 q2.5,-2.4 4.5,-0.2 Q9.5,-48 7.5,-51.5 Q0,-48.5 -7.5,-51.5 Z" fill="#ffffff" />
      {/* lights: two sets that take turns glowing */}
      {[0, 1].map((set) => (
        <g key={set} className={`winter-lights winter-lights-${set}`}>
          {baubles.filter((_, i) => i % 2 === set).map(([x, y, color]) => (
            <g key={`${x}${y}`}>
              <circle cx={x} cy={y} r="4.2" fill={color} opacity="0.3" />
              <circle cx={x} cy={y} r="2.3" fill={color} />
              <circle cx={x - 0.7} cy={y - 0.8} r="0.7" fill="#ffffff" opacity="0.8" />
            </g>
          ))}
        </g>
      ))}
      <path className="winter-star" d="M0,-80 L2.6,-73.8 L9.3,-73.3 L4.2,-69 L5.8,-62.4 L0,-66 L-5.8,-62.4 L-4.2,-69 L-9.3,-73.3 L-2.6,-73.8 Z" fill="#ffd54a" />
    </svg>
  )
}

// A wooden sled with a little flag: it stands where the boat floats in the other seasons.
// Drawn inside the map SVG.
export function Sled({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <ellipse cx="2" cy="16" rx="30" ry="5" fill="#2f5f8d" opacity="0.22" />
      <path d="M-26,13 H22 Q30,13 30,5" fill="none" stroke="#8a5a2b" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M-18,13 V3 M12,13 V3" stroke="#6b3f1c" strokeWidth="3" strokeLinecap="round" />
      <rect x="-25" y="-1" width="44" height="6.5" rx="3" fill="#c98a4b" />
      <rect x="-25" y="-1" width="44" height="2.2" rx="1.1" fill="#ffffff" opacity="0.3" />
      <path d="M-6,-1 V-30" stroke="#6b3f1c" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M-5,-30 l15,5 l-15,5 Z" fill="#ff5a4d" />
      <rect x="2" y="-9" width="13" height="8" rx="1.5" fill="#2ec4a6" />
      <path d="M8.5,-9 v8 M2,-5 h13" stroke="#ffffff" strokeWidth="1.4" />
    </g>
  )
}

// The layers that go on top of the map: the figures on the ice, and the falling snow.
export function WinterScene({ L }) {
  const spots = L.w > L.h ? SPOTS.wide : SPOTS.tall
  const s = spots.scale
  const pct = (v, of) => `${((v / of) * 100).toFixed(2)}%`
  // Places an SVG whose viewBox is `vb` so that its (0,0) point sits at (x,y) on the map.
  const at = (x, y, vb) => ({ left: pct(x + vb[0] * s, L.w), top: pct(y + vb[1] * s, L.h), width: pct(vb[2] * s, L.w) })
  const [sx, sy, rx, ry] = spots.skater
  return (
    <>
      <div className="map-winter" aria-hidden="true">
        {/* the line her skates have cut into the ice */}
        <svg className="winter-trail" viewBox={`${-rx - 8} ${-ry - 6} ${2 * rx + 16} ${2 * ry + 12}`} style={{ left: pct(sx - rx - 8, L.w), top: pct(sy - ry - 6, L.h), width: pct(2 * rx + 16, L.w) }}>
          <ellipse rx={rx} ry={ry} fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.9" />
          <ellipse rx={rx - 3} ry={ry - 2.2} fill="none" stroke="#6fa3cc" strokeWidth="0.8" opacity="0.5" />
        </svg>
        <div style={at(...spots.fisher, [-42, -60, 92])}>
          <Fisher />
        </div>
        <div style={at(...spots.snowman, [-28, -58, 56])}>
          <Snowman />
        </div>
        <div style={at(...spots.tree, [-36, -82, 72])}>
          <NewYearTree />
        </div>
        <div className="winter-skate-x" style={{ ...at(sx, sy, [-34, -62, 68]), '--rx': rx, '--ry': ry }}>
          <div className="winter-skate-y">
            <Skater />
          </div>
        </div>
      </div>
      <div className="map-snow map-snow-far" aria-hidden="true" />
      <div className="map-snow" aria-hidden="true" />
    </>
  )
}
