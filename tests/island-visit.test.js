import assert from 'node:assert/strict'
import test from 'node:test'
import { heightAt, PLATEAU, PLOTS, scatter, visitSpot } from '../src/island/terrain.js'

test('the resident and Pip stand on the grass, apart, in front of every building', () => {
  for (const p of PLOTS) {
    const { resident, pip, camera } = visitSpot(p)
    for (const s of [resident, pip]) assert.equal(heightAt(s.x, s.z), PLATEAU, p.id)
    assert.ok(Math.hypot(resident.x - pip.x, resident.z - pip.z) > 0.8)
    // both stand between the building and the camera
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
    assert.ok(far(pip, camera) < far(p, camera) - 1)
  }
})

test('no palm hides the people of a lesson, on tall and wide screens', () => {
  for (const p of PLOTS)
    for (const far of [8, 10.5]) {
      const { camera, pip, resident } = visitSpot(p, far)
      for (const who of [pip, resident])
        for (const t of scatter().palm) {
          const [dx, dz] = [who.x - camera.x, who.z - camera.z]
          const k = Math.min(1, Math.max(0, ((t.x - camera.x) * dx + (t.z - camera.z) * dz) / (dx * dx + dz * dz)))
          assert.ok(Math.hypot(camera.x + dx * k - t.x, camera.z + dz * k - t.z) > 1.2, p.id)
        }
    }
})

test('no tree stands between the camera and the people of a lesson', () => {
  const trees = [...scatter().tree_single_A, ...scatter().tree_single_B]
  for (const p of PLOTS) {
    const { camera, pip, resident } = visitSpot(p, 8)
    for (const who of [pip, resident])
      for (const t of trees) {
        const [dx, dz] = [who.x - camera.x, who.z - camera.z]
        const k = Math.min(1, Math.max(0, ((t.x - camera.x) * dx + (t.z - camera.z) * dz) / (dx * dx + dz * dz)))
        assert.ok(Math.hypot(camera.x + dx * k - t.x, camera.z + dz * k - t.z) > 0.45, p.id)
      }
  }
})
