import assert from "node:assert/strict"
import test from "node:test"

const audioState = { oscillators: [], gains: [], filters: [], context: null }

class FakeAudioParam {
  constructor() {
    this.value = 0
    this.lastTarget = null
  }

  setValueAtTime(value) { this.value = value }
  setTargetAtTime(value) { this.lastTarget = value }
  exponentialRampToValueAtTime(value) { this.value = value }
}

class FakeAudioNode {
  constructor() {
    this.gain = new FakeAudioParam()
    this.frequency = new FakeAudioParam()
    this.detune = new FakeAudioParam()
    this.threshold = new FakeAudioParam()
    this.knee = new FakeAudioParam()
    this.ratio = new FakeAudioParam()
    this.attack = new FakeAudioParam()
    this.release = new FakeAudioParam()
    this.connections = []
    audioState.gains.push(this)
  }

  connect(node) { this.connections.push(node) }
  disconnect() { this.disconnected = true }
  start() { this.started = true }
  stop() { this.stopped = true }
}

class FakeAudioContext {
  constructor() {
    this.state = "suspended"
    this.currentTime = 1
    this.destination = new FakeAudioNode()
    audioState.context = this
  }

  createGain() { return new FakeAudioNode() }
  createDynamicsCompressor() { return new FakeAudioNode() }
  createBiquadFilter() {
    const filter = new FakeAudioNode()
    audioState.filters.push(filter)
    return filter
  }
  createOscillator() {
    const oscillator = new FakeAudioNode()
    audioState.oscillators.push(oscillator)
    return oscillator
  }
  async resume() { this.state = "running" }
  async suspend() { this.state = "suspended" }
}

globalThis.window = {
  AudioContext: FakeAudioContext,
  localStorage: { getItem: () => null, setItem: () => {} },
  setTimeout,
  clearTimeout,
}

const audio = await import("./audioManager.js")

test("requires a user gesture, then creates audible cue nodes and resumes safely", async () => {
  assert.equal(audio.playSound("audioTest"), false)
  assert.equal(await audio.enableAudio(), true)
  assert.equal(audio.isAudioUnlocked(), true)
  assert.equal(audio.getAudioSettings().unlocked, true)
  assert.equal(audio.playSound("audioTest"), true)
  assert.equal(audioState.oscillators.length, 3)
  assert.ok(audioState.gains.some((gain) => gain.connections.length > 0))
})

test("sci-fi firing cues synthesize layered frequency sweeps and filtered textures", async () => {
  const startingOscillators = audioState.oscillators.length
  const startingFilters = audioState.filters.length

  assert.equal(audio.playSound("piercingFire"), true)
  assert.equal(audio.playSound("boss"), true)
  const newOscillators = audioState.oscillators.slice(startingOscillators)
  const newFilters = audioState.filters.slice(startingFilters)

  assert.equal(newOscillators.length, 7)
  assert.ok(newOscillators.some((oscillator) => oscillator.frequency.value < 200))
  assert.ok(newOscillators.some((oscillator) => oscillator.detune.value !== 0))
  assert.ok(newFilters.length >= 4)
  assert.ok(newFilters.every((filter) => filter.connections.length > 0))
})

test("mute and effects volume apply immediately; stopping suspends and clears active voices", async () => {
  audio.updateAudioSettings({ muted: true })
  const masterGain = audioState.gains.find((gain) => gain.gain.lastTarget === 0)
  assert.ok(masterGain)
  assert.equal(audio.playSound("uiClick"), false)

  audio.updateAudioSettings({ muted: false, sfxVolume: 0.4 })
  assert.equal(masterGain.gain.lastTarget, 0.4)
  audio.stopAudio()
  assert.equal(audioState.context.state, "suspended")
  assert.ok(audioState.oscillators.every((oscillator) => oscillator.stopped))
})
