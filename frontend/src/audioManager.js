import { SOUND_MANIFEST } from "./soundManifest.js"

const SETTINGS_KEY = "tower-defense-audio-settings"
const DEFAULT_SETTINGS = Object.freeze({ enabled: false, muted: false, sfxVolume: 0.8, musicVolume: 0, unlocked: false })
const listeners = new Set()
const lastPlayed = new Map()
let settings = loadSettings()
let context
let unlocked = false
let masterGain
let compressor
const activeVoices = new Set()

function loadSettings() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "null")
    if (!saved || typeof saved !== "object") return DEFAULT_SETTINGS
    return Object.freeze({
      enabled: Boolean(saved.enabled),
      muted: Boolean(saved.muted),
      sfxVolume: clamp(saved.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
      musicVolume: clamp(saved.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
      unlocked: false,
    })
  } catch {
    return DEFAULT_SETTINGS
  }
}

function clamp(value, min, max, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

function notifySettings() {
  try {
    const { enabled, muted, sfxVolume, musicVolume } = settings
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ enabled, muted, sfxVolume, musicVolume }))
  } catch {
    // Audio remains available for this session when storage is blocked.
  }
  listeners.forEach((listener) => listener())
}

function applyMasterSettings() {
  if (!context || !masterGain) return
  const targetVolume = settings.muted ? 0 : settings.sfxVolume
  masterGain.gain.setTargetAtTime(targetVolume, context.currentTime, 0.025)
}

function getAudioContext() {
  const AudioContextConstructor = window.AudioContext ?? window.webkitAudioContext
  if (!AudioContextConstructor) return null
  if (!context) {
    context = new AudioContextConstructor()
    masterGain = context.createGain()
    compressor = context.createDynamicsCompressor()
    compressor.threshold.value = -12
    compressor.knee.value = 12
    compressor.ratio.value = 6
    compressor.attack.value = 0.004
    compressor.release.value = 0.12
    masterGain.connect(compressor)
    compressor.connect(context.destination)
    applyMasterSettings()
  }
  return context
}

export function getAudioSettings() {
  return settings
}

export function isAudioUnlocked() {
  return unlocked
}

export function subscribeAudioSettings(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function updateAudioSettings(update) {
  settings = Object.freeze({ ...settings, ...update })
  applyMasterSettings()
  notifySettings()
  return settings
}

export async function enableAudio() {
  settings = Object.freeze({ ...settings, enabled: true })
  notifySettings()
  try {
    const audioContext = getAudioContext()
    if (!audioContext) return false
    await audioContext.resume()
    unlocked = audioContext.state === "running"
    settings = Object.freeze({ ...settings, unlocked })
    applyMasterSettings()
    notifySettings()
    return unlocked
  } catch {
    unlocked = false
    settings = Object.freeze({ ...settings, unlocked: false })
    notifySettings()
    return false
  }
}

export async function resumeAudio() {
  if (!settings.enabled || !unlocked || !context) return false
  try {
    await context.resume()
    return context.state === "running"
  } catch {
    return false
  }
}

export function suspendAudio() {
  for (const voice of activeVoices) {
    window.clearTimeout(voice.timer)
    voice.oscillators.forEach((oscillator) => oscillator.stop())
    voice.gain.disconnect()
  }
  activeVoices.clear()
  if (context?.state === "running") context.suspend().catch(() => {})
}

export function stopAudio() {
  lastPlayed.clear()
  suspendAudio()
}

export function playSound(soundId) {
  const definition = SOUND_MANIFEST[soundId]
  if (!definition || !settings.enabled || settings.muted || settings.sfxVolume <= 0 || !unlocked || !context || context.state !== "running") return false
  const now = context.currentTime
  const lastTime = lastPlayed.get(soundId) ?? -Infinity
  if (now - lastTime < definition.cooldown || activeVoices.size >= 8) return false
  lastPlayed.set(soundId, now)

  const voice = context.createGain()
  const variation = 0.94 + Math.random() * 0.12
  voice.gain.value = 1
  voice.connect(masterGain)
  const activeVoice = { gain: voice, oscillators: [], timer: null }
  activeVoices.add(activeVoice)

  const layers = definition.layers ?? definition.notes.map((frequency, index) => ({
    waveform: definition.waveform,
    frequency,
    duration: definition.duration,
    offset: index * definition.duration * 0.72,
    volume: definition.volume,
  }))
  let voiceDuration = 0
  layers.forEach((layer) => {
    const start = now + (layer.offset ?? 0)
    const end = start + layer.duration
    voiceDuration = Math.max(voiceDuration, (layer.offset ?? 0) + layer.duration)

    const oscillator = context.createOscillator()
    oscillator.type = layer.waveform
    oscillator.frequency.setValueAtTime(layer.frequency * variation, start)
    if (layer.endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(layer.endFrequency * variation, end)
    }
    if (layer.detune) oscillator.detune.setValueAtTime(layer.detune, start)

    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(layer.volume * variation, start + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, end)

    if (layer.filter) {
      const filter = context.createBiquadFilter()
      filter.type = "lowpass"
      filter.frequency.setValueAtTime(layer.filter[0], start)
      filter.frequency.exponentialRampToValueAtTime(layer.filter[1], end)
      oscillator.connect(filter)
      filter.connect(envelope)
    } else {
      oscillator.connect(envelope)
    }
    envelope.connect(voice)
    oscillator.start(start)
    oscillator.stop(end)
    activeVoice.oscillators.push(oscillator)
  })
  activeVoice.timer = window.setTimeout(() => {
    voice.disconnect()
    activeVoices.delete(activeVoice)
  }, voiceDuration * 1000 + 50)
  return true
}
