// Pictures of the explorer's character, taken from the real 3D model: the face for the avatar, and what
// a choice changes for the wardrobe. One small renderer draws them one after another and goes away when idle.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HERO, statue } from './hero.js'

const FRAMES = { face: { w: 160, h: 160, y: 1.68, half: 0.69 }, near: { w: 160, h: 160, y: 1.63, half: 0.5 }, hair: { w: 160, h: 160, y: 1.68, half: 0.8 }, feet: { w: 160, h: 160, y: 0.24, half: 0.4, turn: 0.5 }, body: { w: 120, h: 156, y: 1.15, half: 1.2 }, back: { w: 120, h: 156, y: 1.33, half: 1.4, turn: 2.65 } }
const IDLE = 4000

let stage = null
let file = null
let closing = 0
let queue = Promise.resolve()

function open() {
  if (stage) return stage
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  const scene = new THREE.Scene()
  const sun = new THREE.DirectionalLight('#fff0d2', 2.3)
  sun.position.set(3, 5, 7)
  scene.add(new THREE.HemisphereLight('#e8f8ff', '#c9b98a', 1.9), sun)
  stage = { gl, scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50) }
  return stage
}

function close() {
  stage?.gl.dispose()
  stage?.gl.forceContextLoss()
  stage = null
}

async function draw(text, kind) {
  file ??= new GLTFLoader().loadAsync(HERO).catch((e) => {
    file = null
    throw e
  })
  const model = (await file).scene
  clearTimeout(closing)
  closing = setTimeout(close, IDLE)
  const { gl, scene, camera } = open()
  const f = FRAMES[kind]
  const mesh = statue(model, text)
  mesh.rotation.y = f.turn ?? 0.22
  scene.add(mesh)
  Object.assign(camera, { left: (-f.half * f.w) / f.h, right: (f.half * f.w) / f.h, top: f.half, bottom: -f.half })
  camera.position.set(0, f.y + 1.2, 12)
  camera.lookAt(0, f.y, 0)
  camera.updateProjectionMatrix()
  gl.setSize(f.w, f.h, false)
  gl.render(scene, camera)
  const url = gl.domElement.toDataURL('image/webp', 0.9)
  scene.remove(mesh)
  mesh.geometry.dispose()
  mesh.skeleton.dispose()
  return url
}

export function takePicture(text, kind) {
  // a short pause after each picture, so the screen stays quick
  const next = queue.then(() => draw(text, kind))
  queue = next.catch(() => {}).then(() => new Promise((r) => setTimeout(r)))
  return next
}
