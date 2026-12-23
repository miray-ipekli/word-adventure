import { useId } from 'react'

// Pip the parrot, drawn in SVG in four stages: egg, chick, young parrot, captain (a tricorn hat).
// Facing right, lit from the top left like the map. `mood` only switches CSS animations
// (see .parrot in styles.css): idle (bob and blink), happy (a hop), cheer (hops and flaps),
// oops (a puzzled head tilt), grow (a sparkly scale-in when Pip reaches a new stage).
export default function Parrot({ stage = 'egg', mood = 'idle', label, className = '' }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const g = (name) => `pp-${name}-${id}`
  const url = (name) => `url(#${g(name)})`

  return (
    <svg
      className={`parrot stage-${stage} mood-${mood} ${className}`}
      viewBox="0 0 120 120"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      <defs>
        <radialGradient id={g('green')} cx="0.32" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#9CF27F" />
          <stop offset="0.55" stopColor="#3FC45E" />
          <stop offset="1" stopColor="#1E8F4E" />
        </radialGradient>
        <radialGradient id={g('belly')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFF08A" />
          <stop offset="1" stopColor="#FFAF3A" />
        </radialGradient>
        <linearGradient id={g('wing')} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#5CC4FF" />
          <stop offset="1" stopColor="#2453C9" />
        </linearGradient>
        <linearGradient id={g('beak')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#FFD27A" />
          <stop offset="1" stopColor="#E88A1A" />
        </linearGradient>
        <radialGradient id={g('shell')} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#FFF4DA" />
          <stop offset="1" stopColor="#EBCF96" />
        </radialGradient>
        <linearGradient id={g('hat')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#36457A" />
          <stop offset="1" stopColor="#141C3A" />
        </linearGradient>
        <linearGradient id={g('wood')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B07A45" />
          <stop offset="1" stopColor="#6B4220" />
        </linearGradient>
      </defs>

      <ellipse className="pp-shadow" cx="60" cy="114" rx="30" ry="4.5" fill="#0B2440" opacity="0.18" />

      <g className="pp-all">
        {stage === 'egg' && <Egg url={url} />}
        {stage === 'chick' && <Chick url={url} />}
        {(stage === 'young' || stage === 'captain') && <Grown url={url} captain={stage === 'captain'} />}
      </g>

      <g className="pp-sparkles" fill="#FFD447">
        <path d="M18 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
        <path d="M100 18 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
        <path d="M104 74 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4z" />
      </g>
    </svg>
  )
}

function Eye({ cx, cy, r }) {
  return (
    <g className="pp-eye">
      <circle cx={cx} cy={cy} r={r} fill="#1F2A44" />
      <circle cx={cx + r * 0.35} cy={cy - r * 0.38} r={r * 0.36} fill="#fff" />
    </g>
  )
}

function Egg({ url }) {
  return (
    <g className="pp-egg">
      <path d="M60 20 C82 20 93 56 93 76 C93 99 78 112 60 112 C42 112 27 99 27 76 C27 56 38 20 60 20 Z" fill={url('shell')} />
      <ellipse cx="45" cy="62" rx="5" ry="6.5" fill="#7BD389" opacity="0.75" />
      <ellipse cx="72" cy="86" rx="7" ry="5.5" fill="#5CC4FF" opacity="0.7" />
      <ellipse cx="66" cy="44" rx="3.5" ry="4" fill="#FF8FA3" opacity="0.7" />
      <ellipse cx="44" cy="94" rx="3.5" ry="3" fill="#FFC23D" opacity="0.8" />
      {/* a crack, with a glimpse of green through it */}
      <path className="pp-crack" d="M41 52 L49 46 L55 54 L62 45 L69 53 L77 47" fill="none" stroke="#B88A4E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M52 30 C46 33 42 40 41 46" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
    </g>
  )
}

function Chick({ url }) {
  return (
    <g className="pp-head">
      {/* tiny wings first so the body overlaps them */}
      <ellipse className="pp-wing pp-wing-l" cx="35" cy="78" rx="8" ry="12" fill={url('wing')} />
      <ellipse className="pp-wing pp-wing-r" cx="85" cy="78" rx="8" ry="12" fill={url('wing')} />
      <circle cx="60" cy="72" r="27" fill={url('green')} />
      {/* fluffy tuft */}
      <path d="M52 47 C49 38 55 35 58 43 C57 33 66 32 64 44 C68 37 74 40 68 48 Z" fill="#FF6B5B" />
      <ellipse cx="60" cy="80" rx="15" ry="13" fill={url('belly')} opacity="0.9" />
      <Eye cx={50} cy={68} r={5} />
      <Eye cx={70} cy={68} r={5} />
      <circle cx="44" cy="78" r="3.4" fill="#FF8FA3" opacity="0.6" />
      <circle cx="76" cy="78" r="3.4" fill="#FF8FA3" opacity="0.6" />
      <path d="M55 74 C58 72 62 72 65 74 C64 79 62 82 60 84 C58 82 56 79 55 74 Z" fill={url('beak')} />
      {/* the shell it hatched from */}
      <path
        d="M30 90 L37 83 L44 91 L52 82 L60 91 L68 82 L76 91 L83 83 L90 90 C90 106 77 114 60 114 C43 114 30 106 30 90 Z"
        fill={url('shell')}
      />
      <ellipse cx="45" cy="102" rx="3.5" ry="3" fill="#7BD389" opacity="0.7" />
      <ellipse cx="74" cy="104" rx="4.5" ry="3.5" fill="#5CC4FF" opacity="0.6" />
    </g>
  )
}

function Grown({ url, captain }) {
  return (
    <>
      {/* perch */}
      <rect x="22" y="102" width="78" height="8" rx="4" fill={url('wood')} />
      <path d="M92 103 C98 96 106 96 110 99 C104 101 99 103 92 103 Z" fill="#4CC764" />
      {/* tail feathers */}
      <path d="M50 88 C42 100 36 110 31 119 L41 118 C47 109 53 100 59 91 Z" fill="#FF5A4E" />
      <path d="M57 90 C52 101 49 110 47 119 L56 118 C59 108 61 100 65 92 Z" fill="#2E6BE0" />
      {/* feet */}
      <ellipse cx="57" cy="102" rx="4.5" ry="3" fill="#E89A55" />
      <ellipse cx="69" cy="102" rx="4.5" ry="3" fill="#E89A55" />
      {/* body and belly */}
      <ellipse cx="62" cy="74" rx="24" ry="29" fill={url('green')} />
      <ellipse cx="70" cy="81" rx="13" ry="19" fill={url('belly')} />
      {/* wing */}
      <g className="pp-wing">
        <path d="M44 60 C35 74 37 93 51 103 C58 93 61 77 57 62 C53 55 47 55 44 60 Z" fill={url('wing')} />
        <path d="M43 86 C45 94 48 99 51 103 C53 97 54 92 54 88 C50 90 46 89 43 86 Z" fill="#FF5A4E" opacity="0.9" />
        <path d="M47 66 C46 74 46 80 48 86" fill="none" stroke="#9AD8FF" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      </g>
      {/* head */}
      <g className="pp-head">
        {!captain && (
          <>
            <path d="M57 25 C52 14 58 7 63 4 C62 12 63 18 66 23 Z" fill="#FF5A4E" />
            <path d="M64 23 C64 13 70 8 76 7 C73 13 72 18 70 24 Z" fill="#FFA43A" />
          </>
        )}
        <circle cx="66" cy="42" r="21" fill={url('green')} />
        <ellipse cx="75" cy="41" rx="10" ry="11" fill="#F3FFF1" />
        <Eye cx={76} cy={39} r={4.6} />
        <circle cx="70" cy="50" r="3" fill="#FF8FA3" opacity="0.55" />
        <path d="M83 34 C93 33 99 41 96 52 C94 47 90 45 85 46 Z" fill={url('beak')} />
        <path d="M84 46 C89 46 92 49 91 53 C88 54 85 52 83 49 Z" fill="#B8681A" />
        {captain && (
          <g className="pp-hat">
            <path d="M52 22 C46 11 38 10 32 15 C40 15 45 18 50 25 Z" fill="#FF5A4E" />
            <path d="M50 27 C52 11 79 9 83 26 Z" fill={url('hat')} />
            <path d="M39 29 C54 21 75 20 93 27 C89 34 46 35 39 29 Z" fill={url('hat')} />
            <path d="M41 28.5 C55 22 74 21.5 91 27" fill="none" stroke="#FFC23D" strokeWidth="2" strokeLinecap="round" />
            <circle cx="67" cy="20" r="3.6" fill="#FFC23D" />
          </g>
        )}
      </g>
    </>
  )
}
