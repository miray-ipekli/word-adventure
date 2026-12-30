import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import { useHero } from './Hero.jsx'

function Figure({ look, turn }) {
  const hero = useHero(look)
  const ref = useRef()
  const first = useRef(true)
  useEffect(() => {
    if (!first.current) hero.cheer(900)
    first.current = false
  }, [look])
  useFrame((_, dt) => {
    ref.current.rotation.y += (turn.current - ref.current.rotation.y) * Math.min(1, dt * 9)
  })
  return (
    <group ref={ref}>
      <primitive object={hero.model} />
      <mesh position-y={-0.06} receiveShadow>
        <cylinderGeometry args={[0.72, 0.8, 0.12, 40]} />
        <meshStandardMaterial color="#f3d9a0" roughness={0.9} />
      </mesh>
    </group>
  )
}

// Comes closer while the face or the hair is chosen.
function Eye({ near }) {
  const at = useRef(near ? 1 : 0)
  useFrame(({ camera, size }, dt) => {
    // in a narrow mirror not as close, so wide hair and hats fit in
    const close = near ? MathUtils.clamp((size.width / size.height) * 1.6 - 0.65, 0.1, 1) : 0
    const k = (at.current = MathUtils.damp(at.current, close, 6, Math.min(dt, 0.1)))
    camera.position.set(0, 1.85 + 0.05 * k, 7.1 - 2.3 * k)
    camera.lookAt(0, 1.2 + 0.41 * k, 0)
  })
  return null
}

// The character in the mirror of the wardrobe: drag to turn it round.
export default function HeroStage({ look, back = 0, near = false }) {
  const turn = useRef(0.25)
  // turns round to show what was put on the back, and to the front again after other changes
  const before = useRef(back)
  useEffect(() => {
    turn.current = before.current !== back && back ? 2.65 : 0.25
    before.current = back
  }, [look])
  const drag = useRef(null)
  return (
    <div
      className="hero-stage"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, from: turn.current }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (drag.current) turn.current = drag.current.from + (e.clientX - drag.current.x) * 0.014
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <Canvas flat shadows="percentage" dpr={[1, 2]} camera={{ fov: 24, position: [0, 1.85, 7.1] }}>
        <Eye near={near} />
        <hemisphereLight args={['#e8f8ff', '#c9b98a', 1.9]} />
        <directionalLight args={['#fff0d2', 2.3]} position={[3, 5, 6]} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-1.5} shadow-camera-right={1.5} shadow-camera-top={2.5} shadow-camera-bottom={-1} shadow-bias={-0.0004} shadow-normalBias={0.02} />
        <directionalLight args={['#cfe9ff', 1.1]} position={[-4, 4, -5]} />
        <Suspense fallback={null}>
          <Figure look={look} turn={turn} />
        </Suspense>
      </Canvas>
    </div>
  )
}
