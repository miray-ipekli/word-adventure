import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { dress, HERO } from './hero.js'
import { heightAt } from './terrain.js'

const PEOPLE = `${import.meta.env.BASE_URL}models/people.glb`
const BODY = 'Rogue' // whose skeleton and moves the character has

// The character with its moves. `cheer()` lets it jump for joy, `walk` (0-1) mixes in the steps.
export function useHero(look) {
  const [people, parts] = useLoader(GLTFLoader, [PEOPLE, HERO])
  const hero = useMemo(() => {
    const model = cloneSkinned(people.scene.getObjectByName(BODY))
    model.position.set(0, 0, 0)
    const mixer = new THREE.AnimationMixer(model)
    const clip = (move) => mixer.clipAction(people.animations.find((a) => a.name === `${BODY}:${move}`))
    return { model, mixer, idle: clip('Idle'), steps: clip('Walking_A'), joy: clip('Cheer'), until: 0, blink: 2, glad: 0, walk: 0, mesh: null }
  }, [people])
  useMemo(() => {
    const old = hero.mesh
    hero.mesh = dress(hero.model, parts.scene, look, old)
  }, [hero, parts, look])
  useEffect(() => {
    hero.idle.play()
    hero.steps.play()
    return () => hero.mixer.stopAllAction()
  }, [hero])
  useEffect(() => () => hero.mesh.geometry.dispose(), [hero])
  hero.cheer = (ms = 2200) => {
    hero.until = performance.now() + ms
    hero.joy.reset().play()
  }
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    hero.glad = THREE.MathUtils.damp(hero.glad, performance.now() < hero.until ? 1 : 0, 11, dt)
    hero.joy.setEffectiveWeight(hero.glad)
    hero.steps.setEffectiveWeight(hero.walk * (1 - hero.glad))
    hero.idle.setEffectiveWeight((1 - hero.walk) * (1 - hero.glad))
    hero.mixer.update(dt)
    // the eyes close for a moment, now and then twice
    hero.blink -= dt
    if (hero.blink < -0.17) hero.blink = Math.random() < 0.2 ? 0.12 : 1.8 + Math.random() * 3.4
    hero.mesh.morphTargetInfluences[0] = hero.blink < 0 ? Math.min(1, Math.sin((-hero.blink / 0.17) * Math.PI) * 1.6) : 0
  })
  return hero
}

const turnTo = (o, want, k) => {
  const d = want - o.rotation.y
  o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k)
}

// The explorer on the island. With `at` ({ x, z, turn }) it stands there, else it strolls along `route`.
// It is glad together with Pip (`moment`).
export default function Hero({ look, at, route, moment, scale = 0.34, onTap }) {
  const hero = useHero(look)
  const ref = useRef()
  const way = useRef({ leg: 0, t: 0, wait: 3 })
  const born = useRef(0)
  useEffect(() => {
    if (['happy', 'cheer', 'hello'].includes(moment.mood)) hero.cheer(moment.mood === 'cheer' ? 2600 : 1300)
  }, [moment.n])
  const key = at ? `${at.x},${at.z}` : 'home'
  useEffect(() => {
    born.current = 0
    way.current = { leg: 0, t: 0, wait: 3 }
    ref.current.rotation.y = at?.turn ?? 0
  }, [key])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    const o = ref.current
    born.current = Math.min(1, born.current + dt * 3)
    o.scale.setScalar(scale * (0.3 + 0.7 * Math.sin((born.current * Math.PI) / 2)))
    if (at) {
      hero.walk = 0
      o.position.set(at.x, heightAt(at.x, at.z), at.z)
      return
    }
    const w = way.current
    const [a, b] = [route[w.leg % route.length], route[(w.leg + 1) % route.length]]
    const glad = performance.now() < hero.until
    if (w.wait > 0) w.wait -= dt
    else if (!glad) {
      w.t += (0.5 * dt) / Math.hypot(b[0] - a[0], b[1] - a[1])
      if (w.t >= 1) Object.assign(w, { t: 0, leg: w.leg + 1, wait: 4 })
    }
    const walking = w.wait <= 0 && !glad
    hero.walk = THREE.MathUtils.damp(hero.walk, walking ? 1 : 0, 8, dt)
    const [p, q] = [route[w.leg % route.length], route[(w.leg + 1) % route.length]]
    const x = p[0] + (q[0] - p[0]) * w.t
    const z = p[1] + (q[1] - p[1]) * w.t
    o.position.set(x, heightAt(x, z), z)
    // looks at the player while it waits
    turnTo(o, walking ? Math.atan2(q[0] - p[0], q[1] - p[1]) : 0.2, dt * 6)
  })
  return (
    <group
      ref={ref}
      onClick={(e) => {
        if (e.delta > 8 || !onTap) return
        e.stopPropagation()
        onTap()
      }}
    >
      <primitive object={hero.model} />
    </group>
  )
}
