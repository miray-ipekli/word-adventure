// The look of the picture as a whole: the sky and its light, and everything that happens between drawing
// the island and showing it: soft shadows in corners (ambient occlusion), haze in the distance, bloom around
// bright things, and the colours of the film.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { isWinter } from '../winter/season.js'
import { SCATTER } from './sky.js'
import { now, uniforms as light } from './daylight.js'

const LIGHT = `${import.meta.env.BASE_URL}models/sky.hdr`
useLoader.preload(HDRLoader, LIGHT)

// How much the device can carry: 2 everything, 1 without ambient occlusion, 0 also without bloom.
// It only goes down, so the picture does not change back and forth.
export const quality = { level: 2 }

// The light of a photographed sky: it colours the shaded sides and is what shiny things reflect.
export function SkyLight() {
  const photo = useLoader(HDRLoader, LIGHT)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const maker = new THREE.PMREMGenerator(gl)
    const target = maker.fromEquirectangular(photo)
    scene.environment = target.texture
    maker.dispose()
    return () => {
      scene.environment = null
      target.dispose()
    }
  }, [photo, gl, scene])
  return null
}

export function SkyDome() {
  const ref = useRef()
  useFrame(({ camera }) => ref.current.position.copy(camera.position))
  const material = useMemo(() => {
    const m = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `${SCATTER}
          varying vec3 vDir;
          uniform float uStars;
          float dice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          void main() {
            vec3 dir = normalize(vDir);
            vec3 cell = floor(dir * 46.0);
            vec3 at = fract(dir * 46.0) - 0.5 - (vec3(dice(cell), dice(cell + 7.0), dice(cell + 13.0)) - 0.5) * 0.6;
            float star = step(0.93, dice(cell + 3.0)) * smoothstep(0.17, 0.02, length(at)) * smoothstep(0.02, 0.2, dir.y);
            vec3 disc = mix(vec3(9.0, 7.6, 5.2), vec3(1.9, 1.95, 2.0), uStars) * smoothstep(0.9990 - uStars * 0.001, 0.9996 - uStars * 0.001, dot(dir, uSun));
            gl_FragColor = vec4(skyColor(dir) + vec3(1.5, 1.6, 2.0) * star * uStars * (0.4 + dice(cell + 5.0)) + disc, 1.0);
          }`,
      })
    Object.assign(m.uniforms, light)
    return m
  }, [])
  useEffect(() => () => material.dispose(), [material])
  return (
    <mesh ref={ref} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[60, 24, 16]} />
    </mesh>
  )
}

const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, ...extra })

const EYE = /* glsl */ `
  uniform sampler2D tDepth;
  uniform mat4 uUnproject;
  vec3 eyeAt(vec2 uv) {
    vec4 p = uUnproject * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }`

// Looks from every point at 10 places close by and counts how many of them stand in the way of the light.
const OCCLUSION = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uStep;
  uniform float uScale;
  ${EYE}
  void main() {
    vec3 p = eyeAt(vUv);
    if (p.z < -75.0) { gl_FragColor = vec4(1.0); return; }
    vec3 r = eyeAt(vUv + vec2(uStep.x, 0.0)) - p, l = p - eyeAt(vUv - vec2(uStep.x, 0.0));
    vec3 u = eyeAt(vUv + vec2(0.0, uStep.y)) - p, d = p - eyeAt(vUv - vec2(0.0, uStep.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    const float RADIUS = 0.55;
    float size = RADIUS * uScale / -p.z;
    float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float sum = 0.0;
    for (int i = 0; i < 10; i++) {
      float k = (float(i) + 0.5) / 10.0, a = turn + k * 21.0;
      vec3 v = eyeAt(vUv + vec2(cos(a), sin(a)) * k * size * uStep) - p;
      float dd = dot(v, v);
      sum += max(0.0, dot(v, n) - 0.012 - 0.0012 * -p.z) / (dd + 0.012) * pow(max(0.0, 1.0 - dd / (RADIUS * RADIUS)), 2.0) * 0.34;
    }
    gl_FragColor = vec4(clamp(1.0 - sum * 0.62, 0.0, 1.0));
  }`

// Smooths the grain away, but not across the edge of a thing.
const SMOOTH = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uStep;
  uniform sampler2D tMap;
  ${EYE}
  void main() {
    float z = eyeAt(vUv).z, sum = 0.0, all = 0.0;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
      vec2 at = vUv + (vec2(x, y) + 0.5) * uStep;
      float w = 1.0 / (0.03 + abs(eyeAt(at).z - z));
      sum += texture2D(tMap, at).r * w;
      all += w;
    }
    gl_FragColor = vec4(sum / all);
  }`

const BRIGHT = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uStep;
  uniform sampler2D tMap;
  uniform float uFrom;
  void main() {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec3 c = min(texture2D(tMap, vUv + (vec2(i % 2, i / 2) - 0.5) * 2.0 * uStep).rgb, 12.0);
      float l = max(c.r, max(c.g, c.b));
      sum += c * max(0.0, l - uFrom) / max(l, 0.001);
    }
    gl_FragColor = vec4(sum / 4.0, 1.0);
  }`
const SMALLER = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uStep;
  uniform sampler2D tMap;
  void main() {
    vec3 c = texture2D(tMap, vUv).rgb * 4.0;
    for (int i = 0; i < 4; i++) c += texture2D(tMap, vUv + (vec2(i % 2, i / 2) - 0.5) * 2.0 * uStep).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0);
  }`
const LARGER = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uStep;
  uniform sampler2D tMap;
  void main() {
    vec3 c = vec3(0.0);
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += texture2D(tMap, vUv + vec2(x, y) * uStep).rgb * float((2 - abs(x)) * (2 - abs(y)));
    gl_FragColor = vec4(c / 16.0, 1.0);
  }`

const FILM = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tMap, tShade, tGlow;
  uniform float uShade, uGlow, uHaze, uFocus, uSaturation;
  uniform mat4 uWorld;
  uniform vec3 uLow, uHigh;
  ${EYE}
  ${SCATTER}
  void main() {
    vec3 c = texture2D(tMap, vUv).rgb;
    if (uShade + uHaze > 0.0) {
      vec3 p = eyeAt(vUv);
      float far = length(p);
      if (far < 110.0) {
        // corners get darker and a little warmer, never black
        float shade = mix(1.0, texture2D(tShade, vUv).r, uShade);
        c *= pow(vec3(shade), vec3(0.9, 1.05, 1.12));
        // what lies behind the middle of the view fades into the air
        float air = max(0.0, far - uFocus) * uHaze;
        c = c * outOfSight(air) + scatter(normalize((uWorld * vec4(p, 0.0)).xyz * vec3(1.0, 0.0, 1.0)), air);
      }
    }
    c += texture2D(tGlow, vUv).rgb * uGlow;
    // colour grading: cool shadows, warm lights, a soft curve, a bit more colour
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= mix(uLow, uHigh, smoothstep(0.02, 0.75, l));
    c = max(vec3(0.0), mix(vec3(l), c, uSaturation));
    c = mix(c, c * c * (3.0 - 2.0 * min(c, 1.0)), 0.16 * step(c, vec3(1.0)));
    // the brightest parts bend towards white instead of being cut off
    vec3 over = max(c - 0.78, 0.0);
    c = min(c, 0.78) + 0.22 * (1.0 - exp(-over / 0.22));
    vec2 q = vUv - 0.5;
    c *= 1.0 - 0.32 * smoothstep(0.22, 0.75, dot(q, q) * 1.5);
    c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    // a trace of noise, so the sky has no stripes
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);
  }`

const target = (type, more) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, ...more })
const GLOWS = 4

function build(gl) {
  const wide = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType
  const scene = target(wide, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) })
  const shade = [0, 1].map(() => target(THREE.UnsignedByteType))
  const down = Array.from({ length: GLOWS }, () => target(wide))
  const eye = { tDepth: scene.depthTexture, uUnproject: new THREE.Matrix4(), uStep: new THREE.Vector2() }
  const mats = {
    occlusion: pass(OCCLUSION, { ...eye, uScale: 1 }),
    smooth: pass(SMOOTH, { ...eye, tMap: shade[0].texture }),
    bright: pass(BRIGHT, { tMap: scene.texture, uStep: new THREE.Vector2(), uFrom: 1 }),
    smaller: pass(SMALLER, { tMap: null, uStep: new THREE.Vector2() }),
    larger: pass(LARGER, { tMap: null, uStep: new THREE.Vector2() }, { blending: THREE.AdditiveBlending, transparent: true }),
    film: pass(FILM, { tMap: scene.texture, tShade: shade[1].texture, tGlow: down[0].texture, tDepth: scene.depthTexture, uUnproject: eye.uUnproject, uWorld: new THREE.Matrix4(), uShade: 1, uGlow: 1, uHaze: 0, uFocus: 0, uSaturation: 1, uLow: new THREE.Vector3(), uHigh: new THREE.Vector3() }),
  }
  Object.assign(mats.film.uniforms, { uSun: light.uSun, uAir: light.uAir, uGlowLow: light.uGlowLow })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mats.film)
  quad.frustumCulled = false
  const stage = new THREE.Scene().add(quad)
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const size = new THREE.Vector2()
  const now = new THREE.Vector2()

  const resize = () => {
    gl.getDrawingBufferSize(now)
    if (now.equals(size)) return
    size.copy(now)
    const part = (n) => [Math.max(1, Math.round(size.x / n)), Math.max(1, Math.round(size.y / n))]
    scene.setSize(size.x, size.y)
    shade.forEach((t) => t.setSize(...part(2)))
    down.forEach((t, i) => t.setSize(...part(4 * 2 ** i)))
  }
  const draw = (material, to, clear = true) => {
    quad.material = material
    gl.setRenderTarget(to)
    gl.autoClear = clear
    gl.render(stage, flat)
  }
  const from = (material, t) => {
    if (material.uniforms.tMap && t) material.uniforms.tMap.value = t.texture
    material.uniforms.uStep.value.set(1 / (t ?? scene).width, 1 / (t ?? scene).height)
  }
  return {
    film: mats.film.uniforms,
    bright: mats.bright.uniforms,
    render(world, camera, level) {
      resize()
      gl.info.autoReset = false
      gl.info.reset()
      const auto = gl.autoClear
      gl.autoClear = true
      gl.setRenderTarget(scene)
      gl.render(world, camera)
      // ShaderMaterial keeps its own copies of plain values, so every pass gets the matrix here
      for (const m of [mats.occlusion, mats.smooth, mats.film]) m.uniforms.uUnproject.value.copy(camera.projectionMatrixInverse)
      mats.film.uniforms.uWorld.value.copy(camera.matrixWorld)
      if (level > 1) {
        from(mats.occlusion, shade[0])
        mats.occlusion.uniforms.uScale.value = (camera.projectionMatrix.elements[5] * shade[0].height) / 2
        draw(mats.occlusion, shade[0])
        from(mats.smooth, shade[0])
        draw(mats.smooth, shade[1])
      }
      if (level > 0) {
        from(mats.bright, scene)
        draw(mats.bright, down[0])
        for (let i = 1; i < GLOWS; i++) {
          from(mats.smaller, down[i - 1])
          draw(mats.smaller, down[i])
        }
        for (let i = GLOWS - 1; i > 0; i--) {
          from(mats.larger, down[i])
          draw(mats.larger, down[i - 1], false)
        }
      }
      draw(mats.film, null)
      gl.autoClear = auto
    },
    dispose() {
      gl.info.autoReset = true
      scene.depthTexture.dispose()
      for (const t of [scene, ...shade, ...down]) t.dispose()
      for (const m of Object.values(mats)) m.dispose()
      quad.geometry.dispose()
    },
  }
}

// Takes over the drawing of every picture (that is what the 1 at the end means).
export function Film({ under }) {
  const gl = useThree((s) => s.gl)
  const film = useMemo(() => build(gl), [gl])
  useEffect(() => () => film.dispose(), [film])
  useFrame(() => {
    const winter = isWinter()
    film.bright.uFrom.value = winter && !under ? 1.5 - 0.35 * now.lamp : 1.15
    film.film.uSaturation.value = (under ? 1.06 : winter ? 1.02 : 1.03) * now.color
    film.film.uLow.value.set(...(under ? [0.9, 1, 1.1] : winter ? [0.95, 0.99, 1.09] : [0.97, 0.99, 1.06])).multiply(now.low)
    film.film.uHigh.value.set(...(under ? [1, 1.02, 1.02] : winter ? [1.03, 1, 0.965] : [1.035, 1.005, 0.95])).multiply(now.high)
  })
  const odd = useRef(false)
  useFrame(({ scene, camera, controls }) => {
    // the shadows are drawn anew in every second picture, which nobody sees but the device feels
    odd.current = !odd.current
    gl.shadowMap.autoUpdate = false
    if (odd.current) gl.shadowMap.needsUpdate = true
    const { level } = quality
    film.film.uShade.value = level > 1 ? 0.82 : 0
    film.film.uGlow.value = level > 0 ? 0.55 : 0
    film.film.uHaze.value = under ? 0 : 0.045
    film.film.uFocus.value = (controls?.target ? camera.position.distanceTo(controls.target) : 20) + 5
    film.render(scene, camera, level)
  }, 1)
  return null
}
