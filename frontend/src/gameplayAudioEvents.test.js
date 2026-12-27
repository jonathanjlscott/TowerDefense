import test from "node:test"
import assert from "node:assert/strict"
import { getGameplayAudioEvents } from "./gameplayAudioEvents.js"

const towers = [{ id: "basic", unlockWave: 1 }, { id: "rapid", unlockWave: 4 }]

function status(overrides = {}) {
  return {
    status: "running",
    paused: false,
    wave: 1,
    baseHealth: 100,
    towers: [{ id: "tower-1", typeId: "basic" }],
    enemies: [],
    shots: [],
    ...overrides,
  }
}

test("does not replay existing shots or play events on the initial snapshot", () => {
  const current = status({ shots: [{ id: 1, towerId: "tower-1" }] })
  assert.deepEqual(getGameplayAudioEvents(null, current, towers), [])
  assert.deepEqual(getGameplayAudioEvents(current, current, towers), [])
})

test("fires once per new confirmed shot and signals unlocks crossed by a wave update", () => {
  const previous = status()
  const current = status({ wave: 4, shots: [{ id: 1, towerId: "tower-1" }] })
  assert.deepEqual(getGameplayAudioEvents(previous, current, towers), ["waveStart", "unlock", "basicFire"])
  assert.deepEqual(getGameplayAudioEvents(current, current, towers), [])
})

test("maps confirmed firing events for all six tower types to distinct sounds", () => {
  const types = ["basic", "rapid", "cannon", "splash", "detector", "piercing"]
  const sounds = types.map((typeId, id) => getGameplayAudioEvents(
    status({ towers: [{ id: `tower-${id}`, typeId }] }),
    status({ towers: [{ id: `tower-${id}`, typeId }], shots: [{ id: id + 1, towerId: `tower-${id}` }] }),
  )[0])
  assert.equal(new Set(sounds).size, types.length)
  assert.deepEqual(sounds, ["basicFire", "rapidFire", "cannonFire", "splashFire", "detectorFire", "piercingFire"])
})

test("signals boss arrival, low health, and outcome transitions", () => {
  const previous = status({ baseHealth: 40 })
  const current = status({
    baseHealth: 25,
    enemies: [{ id: "boss-1", typeId: "boss" }],
    status: "lost",
  })
  assert.deepEqual(getGameplayAudioEvents(previous, current, towers), ["boss", "baseAttack", "lowHealth", "defeat"])
})

test("does not play gameplay cues while paused", () => {
  const previous = status()
  const current = status({ paused: true, wave: 4, shots: [{ id: 1, towerId: "tower-1" }] })
  assert.deepEqual(getGameplayAudioEvents(previous, current, towers), [])
})
