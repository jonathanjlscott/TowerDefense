export const SOUND_MANIFEST = {
  audioTest: { cooldown: 0.2, layers: [
    { waveform: "triangle", frequency: 523, endFrequency: 659, duration: 0.2, volume: 0.2, filter: [1800, 3600] },
    { waveform: "sine", frequency: 784, endFrequency: 1046, duration: 0.22, offset: 0.12, volume: 0.14 },
    { waveform: "sine", frequency: 1046, endFrequency: 784, duration: 0.24, offset: 0.25, volume: 0.12 },
  ] },
  uiClick: { cooldown: 0.04, layers: [
    { waveform: "sine", frequency: 920, endFrequency: 620, duration: 0.045, volume: 0.12 },
    { waveform: "triangle", frequency: 1840, endFrequency: 1240, duration: 0.035, volume: 0.035 },
  ] },
  towerSelect: { cooldown: 0.08, layers: [
    { waveform: "triangle", frequency: 420, endFrequency: 700, duration: 0.09, volume: 0.1, filter: [900, 2800] },
    { waveform: "sine", frequency: 840, endFrequency: 1400, duration: 0.1, offset: 0.035, volume: 0.045 },
  ] },
  placement: { cooldown: 0.12, layers: [
    { waveform: "triangle", frequency: 125, endFrequency: 250, duration: 0.11, volume: 0.11, filter: [450, 1400] },
    { waveform: "sine", frequency: 520, endFrequency: 780, duration: 0.1, offset: 0.035, volume: 0.1 },
    { waveform: "sine", frequency: 1040, endFrequency: 920, duration: 0.08, offset: 0.08, volume: 0.045 },
  ] },
  invalid: { cooldown: 0.15, layers: [
    { waveform: "sawtooth", frequency: 310, endFrequency: 190, duration: 0.12, volume: 0.075, filter: [900, 500] },
    { waveform: "square", frequency: 155, endFrequency: 95, duration: 0.1, offset: 0.02, volume: 0.035, filter: [400, 260] },
  ] },
  unlock: { cooldown: 0.2, layers: [
    { waveform: "sine", frequency: 392, endFrequency: 440, duration: 0.27, volume: 0.11 },
    { waveform: "triangle", frequency: 587, endFrequency: 659, duration: 0.25, offset: 0.08, volume: 0.09, filter: [1200, 3000] },
    { waveform: "sine", frequency: 880, endFrequency: 1175, duration: 0.34, offset: 0.16, volume: 0.08 },
    { waveform: "sine", frequency: 1320, endFrequency: 1760, duration: 0.38, offset: 0.25, volume: 0.045 },
  ] },
  waveStart: { cooldown: 0.2, layers: [
    { waveform: "sawtooth", frequency: 82, endFrequency: 123, duration: 0.32, volume: 0.1, filter: [180, 520] },
    { waveform: "triangle", frequency: 164, endFrequency: 246, duration: 0.28, offset: 0.08, volume: 0.07, filter: [500, 1500] },
    { waveform: "sine", frequency: 492, endFrequency: 492, duration: 0.12, offset: 0.22, volume: 0.04 },
  ] },
  boss: { cooldown: 0.5, layers: [
    { waveform: "sawtooth", frequency: 55, endFrequency: 43, duration: 0.48, volume: 0.13, detune: -9, filter: [300, 170] },
    { waveform: "sawtooth", frequency: 55, endFrequency: 43, duration: 0.48, volume: 0.13, detune: 9, filter: [300, 170] },
    { waveform: "triangle", frequency: 110, endFrequency: 82, duration: 0.42, offset: 0.05, volume: 0.1, filter: [500, 230] },
    { waveform: "sine", frequency: 220, endFrequency: 165, duration: 0.36, offset: 0.16, volume: 0.045 },
  ] },
  basicFire: { cooldown: 0.09, layers: [
    { waveform: "square", frequency: 170, endFrequency: 72, duration: 0.055, volume: 0.045, filter: [1200, 320] },
    { waveform: "sine", frequency: 680, endFrequency: 260, duration: 0.04, offset: 0.004, volume: 0.035 },
  ] },
  rapidFire: { cooldown: 0.055, layers: [
    { waveform: "square", frequency: 230, endFrequency: 95, duration: 0.04, volume: 0.035, filter: [1500, 420] },
    { waveform: "triangle", frequency: 460, endFrequency: 180, duration: 0.035, offset: 0.004, volume: 0.025 },
  ] },
  cannonFire: { cooldown: 0.18, layers: [
    { waveform: "sawtooth", frequency: 92, endFrequency: 42, duration: 0.2, volume: 0.12, filter: [800, 180] },
    { waveform: "triangle", frequency: 46, endFrequency: 34, duration: 0.22, volume: 0.12 },
    { waveform: "square", frequency: 184, endFrequency: 66, duration: 0.09, offset: 0.015, volume: 0.045, filter: [600, 240] },
  ] },
  splashFire: { cooldown: 0.16, layers: [
    { waveform: "sawtooth", frequency: 105, endFrequency: 360, duration: 0.2, volume: 0.085, filter: [420, 1800] },
    { waveform: "triangle", frequency: 210, endFrequency: 720, duration: 0.18, offset: 0.025, volume: 0.06, filter: [700, 2600] },
    { waveform: "sine", frequency: 70, endFrequency: 48, duration: 0.12, offset: 0.14, volume: 0.04 },
  ] },
  detectorFire: { cooldown: 0.1, layers: [
    { waveform: "sine", frequency: 1320, endFrequency: 1760, duration: 0.1, volume: 0.075 },
    { waveform: "triangle", frequency: 660, endFrequency: 990, duration: 0.13, offset: 0.025, volume: 0.06, filter: [1800, 4200] },
    { waveform: "sine", frequency: 2640, endFrequency: 1980, duration: 0.07, offset: 0.045, volume: 0.025 },
  ] },
  piercingFire: { cooldown: 0.12, layers: [
    { waveform: "sawtooth", frequency: 1800, endFrequency: 240, duration: 0.13, volume: 0.07, filter: [5000, 1500] },
    { waveform: "sine", frequency: 3600, endFrequency: 480, duration: 0.09, volume: 0.025 },
    { waveform: "triangle", frequency: 120, endFrequency: 70, duration: 0.1, offset: 0.015, volume: 0.06, filter: [700, 250] },
  ] },
  enemyDestroyed: { cooldown: 0.08, layers: [
    { waveform: "sawtooth", frequency: 260, endFrequency: 62, duration: 0.15, volume: 0.07, filter: [1600, 260] },
    { waveform: "triangle", frequency: 520, endFrequency: 130, duration: 0.12, offset: 0.015, volume: 0.045 },
    { waveform: "sine", frequency: 85, endFrequency: 42, duration: 0.13, volume: 0.055 },
  ] },
  baseAttack: { cooldown: 0.8, layers: [
    { waveform: "sawtooth", frequency: 140, endFrequency: 82, duration: 0.23, volume: 0.1, detune: -5, filter: [900, 260] },
    { waveform: "sawtooth", frequency: 140, endFrequency: 82, duration: 0.23, volume: 0.1, detune: 5, filter: [900, 260] },
    { waveform: "triangle", frequency: 280, endFrequency: 164, duration: 0.2, offset: 0.025, volume: 0.055 },
  ] },
  lowHealth: { cooldown: 4, layers: [
    { waveform: "sine", frequency: 880, endFrequency: 690, duration: 0.16, volume: 0.09 },
    { waveform: "triangle", frequency: 440, endFrequency: 345, duration: 0.18, volume: 0.055 },
    { waveform: "sine", frequency: 880, endFrequency: 690, duration: 0.16, offset: 0.24, volume: 0.09 },
    { waveform: "triangle", frequency: 440, endFrequency: 345, duration: 0.18, offset: 0.24, volume: 0.055 },
  ] },
  victory: { cooldown: 0.5, layers: [
    { waveform: "sine", frequency: 392, endFrequency: 523, duration: 0.32, volume: 0.1 },
    { waveform: "triangle", frequency: 587, endFrequency: 784, duration: 0.34, offset: 0.12, volume: 0.075, filter: [1200, 3200] },
    { waveform: "sine", frequency: 784, endFrequency: 1046, duration: 0.42, offset: 0.24, volume: 0.08 },
    { waveform: "sine", frequency: 1175, endFrequency: 1568, duration: 0.5, offset: 0.36, volume: 0.055 },
  ] },
  defeat: { cooldown: 0.5, layers: [
    { waveform: "sawtooth", frequency: 392, endFrequency: 196, duration: 0.3, volume: 0.075, filter: [1100, 320] },
    { waveform: "triangle", frequency: 294, endFrequency: 147, duration: 0.34, offset: 0.12, volume: 0.075 },
    { waveform: "sawtooth", frequency: 196, endFrequency: 98, duration: 0.38, offset: 0.24, volume: 0.065, filter: [650, 180] },
    { waveform: "sine", frequency: 98, endFrequency: 49, duration: 0.45, offset: 0.36, volume: 0.065 },
  ] },
}

export const TOWER_FIRE_SOUND = {
  basic: "basicFire",
  rapid: "rapidFire",
  cannon: "cannonFire",
  splash: "splashFire",
  detector: "detectorFire",
  piercing: "piercingFire",
}
