import { TOWER_FIRE_SOUND } from "./soundManifest.js"

export function getGameplayAudioEvents(previous, current, towerDefinitions = []) {
  if (!previous || !current) return []

  const events = []
  const gameplayActive = !current.paused
  if (gameplayActive) {
    if (current.status === "running" && current.wave > previous.wave) {
      events.push("waveStart")
      if (towerDefinitions.some((tower) => previous.wave < tower.unlockWave && current.wave >= tower.unlockWave)) {
        events.push("unlock")
      }
    }

    const knownEnemyIds = new Set((previous.enemies ?? []).map((enemy) => enemy.id))
    const currentEnemyIds = new Set((current.enemies ?? []).map((enemy) => enemy.id))
    if ((current.enemies ?? []).some((enemy) => enemy.typeId === "boss" && !knownEnemyIds.has(enemy.id))) {
      events.push("boss")
    }

    const towerTypes = new Map((current.towers ?? []).map((tower) => [tower.id, tower.typeId]))
    const previousShotIds = new Set((previous.shots ?? []).map((shot) => shot.id))
    for (const shot of current.shots ?? []) {
      if (previousShotIds.has(shot.id)) continue
      const fireSound = TOWER_FIRE_SOUND[towerTypes.get(shot.towerId)]
      if (fireSound) events.push(fireSound)
      if ((shot.hitIds ?? []).some((enemyId) => !currentEnemyIds.has(enemyId))) events.push("enemyDestroyed")
    }

    if (current.baseHealth < previous.baseHealth) {
      events.push("baseAttack")
      if (previous.baseHealth > 30 && current.baseHealth <= 30) events.push("lowHealth")
    }
  }
  if (previous.status !== "won" && current.status === "won") events.push("victory")
  if (previous.status !== "lost" && current.status === "lost") events.push("defeat")
  return events
}
