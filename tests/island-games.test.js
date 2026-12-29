import assert from 'node:assert/strict'
import test from 'node:test'
import { DIVES } from '../src/lib/games.js'
import { beachSpot, clearOfGames, DEEP, diveLevel, heightAt, PLATEAU, PLOTS, scatter, shore, TABLE, tableView } from '../src/island/terrain.js'

test('Pip and the caught crates are on the sand, the falling crate is over the water', () => {
  for (const tall of [true, false]) {
    const { pip, pile, crate, camera, look } = beachSpot(tall)
    for (const p of [pip, pile]) assert.ok(shore(p.x, p.z) > 0.3 && heightAt(p.x, p.z) < PLATEAU)
    assert.ok(shore(crate.x, crate.z) < 0)
    // seen from the sea, Pip is on the left and the pile on the right
    const side = (p) => (p.x - camera.x) * -(look.z - camera.z) + (p.z - camera.z) * (look.x - camera.x)
    assert.ok(side(pip) < 0 && side(pile) > 0)
  }
})

test('the picnic table stands on flat grass, away from the buildings, on every screen', () => {
  for (const [w, h] of [[360, 640], [412, 839], [800, 1200], [1280, 800], [1920, 1080], [844, 390]]) {
    const view = tableView(w, h)
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) assert.equal(heightAt(TABLE.x + (a * view.w) / 2, TABLE.z + b * (view.d / 2 + 0.3)), PLATEAU)
    // the board fits on the screen
    assert.ok(view.w * view.ppu <= w * 0.9 && view.d * view.ppu * 0.88 <= h * 0.65, `${w}×${h}`)
  }
  for (const p of PLOTS) assert.ok(Math.hypot(p.x - TABLE.x, p.z - TABLE.z) > 2.5)
})

test('no tree or rock is left in the places of the games', () => {
  const beach = beachSpot()
  const kept = Object.values(scatter()).flat().filter((it) => clearOfGames(it.x, it.z))
  assert.ok(kept.length > 100)
  for (const it of kept) for (const p of [beach.pip, beach.pile, beach.crate, TABLE]) assert.ok(Math.hypot(it.x - p.x, it.z - p.z) > 1)
})

test('the dive goes down with every right answer and ends on the seabed', () => {
  assert.equal(Math.abs(diveLevel(0)), 0)
  assert.ok(diveLevel(60) < diveLevel(55))
  for (const level of [1, 2, 3]) {
    assert.equal(diveLevel(DIVES[level].meters, level), -DEEP.bottom[level])
    assert.equal(diveLevel(900, level), -DEEP.bottom[level])
  }
})
