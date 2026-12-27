import { Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { enableAudio, getAudioSettings, isAudioUnlocked, playSound, resumeAudio, stopAudio, subscribeAudioSettings, suspendAudio, updateAudioSettings } from "./audioManager.js"
import { GAME_TO_WORLD_SCALE } from "./gameCoordinates.js"
import { getGameplayAudioEvents } from "./gameplayAudioEvents.js"
import "./App.css"

const GameScene = lazy(() => import("./GameScene.jsx"))

async function requestJson(url, options) {
  const response = await fetch(url, options)
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.detail ?? `HTTP ${response.status}`)
  }
  return response.json()
}

function placementPreview(point, map, towers, selectedFootprintRadius) {
  const nearestSite = map.buildLocations
    .map((site) => ({ site, distance: Math.hypot(site.x - point.x, site.y - point.y) }))
    .sort((first, second) => first.distance - second.distance)[0]
  if (!nearestSite || nearestSite.distance > 24) return { ...point, valid: false }

  const { site } = nearestSite
  const tooCloseToRoute = map.path.slice(1).some((end, index) => {
    const start = map.path[index]
    const dx = end.x - start.x
    const dy = end.y - start.y
    const lengthSquared = dx * dx + dy * dy
    const fraction = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((site.x - start.x) * dx + (site.y - start.y) * dy) / lengthSquared))
    return Math.hypot(site.x - (start.x + fraction * dx), site.y - (start.y + fraction * dy)) < map.pathWidth / 2 + 18
  })
  const tooCloseToBase = Math.hypot(site.x - map.base.x, site.y - map.base.y) < map.base.size / 2 + 18
  const occupied = towers.some((tower) =>
    Math.hypot(site.x - tower.x, site.y - tower.y) < selectedFootprintRadius + tower.footprintRadius,
  )
  return { x: site.x, y: site.y, valid: !tooCloseToRoute && !tooCloseToBase && !occupied }
}

function App() {
  const [status, setStatus] = useState(null)
  const [audioError, setAudioError] = useState("")
  const initializationStarted = useRef(false)
  const previousAudioStatus = useRef(null)
  const terminalAudioTimeout = useRef(null)
  const audioSettings = useSyncExternalStore(subscribeAudioSettings, getAudioSettings, getAudioSettings)
  const [statusError, setStatusError] = useState("")
  const [config, setConfig] = useState(null)
  const [configError, setConfigError] = useState("")
  const [map, setMap] = useState(null)
  const [mapError, setMapError] = useState("")
  const [loadingMap, setLoadingMap] = useState(true)
  const [actionError, setActionError] = useState("")
  const [selectedTowerId, setSelectedTowerId] = useState("")
  const [placementPreviewState, setPlacementPreviewState] = useState(null)

  const generateMap = useCallback(async () => {
    setLoadingMap(true)
    setMapError("")
    try {
      const result = await requestJson("/api/game/new", { method: "POST" })
      stopAudio()
      window.clearTimeout(terminalAudioTimeout.current)
      setStatus(result.status)
      setMap(result.map)
      setSelectedTowerId("")
      setPlacementPreviewState(null)
    } catch (reason) {
      setMapError(reason.message)
    } finally {
      setLoadingMap(false)
    }
  }, [])

  const updatePlacementPreview = (point) => {
    if (!selectedTowerId || !map) return null
    const tower = config?.towers.find((entry) => entry.id === selectedTowerId)
    const placement = placementPreview(point, map, status?.towers ?? [], tower?.footprintRadius ?? 0)
    const preview = { ...placement, rangeWorld: (tower?.rangePixels ?? 0) * GAME_TO_WORLD_SCALE }
    setPlacementPreviewState(preview)
    return preview
  }

  const placeSelectedTower = async (point) => {
    if (!selectedTowerId || !map) return
    const preview = updatePlacementPreview(point)
    if (!preview?.valid) {
      playSound("invalid")
      setActionError("Choose an available build site.")
      return
    }
    setActionError("")
    try {
      setStatus(await requestJson("/api/game/towers/place", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ towerId: selectedTowerId, x: preview.x, y: preview.y }),
      }))
      playSound("placement")
      setSelectedTowerId("")
      setPlacementPreviewState(null)
    } catch (reason) {
      playSound("invalid")
      setActionError(reason.message)
    }
  }

  const startWave = async () => {
    setActionError("")
    try {
      const nextStatus = await requestJson("/api/game/waves/start", { method: "POST" })
      setStatus(nextStatus)
      if (nextStatus.map) setMap(nextStatus.map)
    } catch (reason) {
      setActionError(reason.message)
    }
  }

  const togglePause = async () => {
    setActionError("")
    try {
      const nextStatus = await requestJson("/api/game/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: !status.paused }),
      })
      setStatus(nextStatus)
      if (nextStatus.paused) {
        suspendAudio()
        setSelectedTowerId("")
        setPlacementPreviewState(null)
      } else {
        await resumeAudio()
      }
    } catch (reason) {
      setActionError(reason.message)
    }
  }

  const startNewGame = async () => {
    setActionError("")
    setLoadingMap(true)
    try {
      const result = await requestJson("/api/game/new", { method: "POST" })
      stopAudio()
      window.clearTimeout(terminalAudioTimeout.current)
      setStatus(result.status)
      setMap(result.map)
      setSelectedTowerId("")
      setPlacementPreviewState(null)
      setMapError("")
    } catch (reason) {
      setActionError(reason.message)
    } finally {
      setLoadingMap(false)
    }
  }

  useEffect(() => {
    if (initializationStarted.current) return
    initializationStarted.current = true
    generateMap()
    fetch("/api/game/config")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json()
      })
      .then(setConfig)
      .catch((reason) => setConfigError(reason.message))
  }, [generateMap])

  useEffect(() => () => {
    window.clearTimeout(terminalAudioTimeout.current)
    stopAudio()
  }, [])

  useEffect(() => {
    if (!status) return
    const previous = previousAudioStatus.current
    if (previous) {
      for (const sound of getGameplayAudioEvents(previous, status, config?.towers)) playSound(sound)
    }
    previousAudioStatus.current = status
    if (status.paused) suspendAudio()
    else if (status.status === "won" || status.status === "lost") {
      window.clearTimeout(terminalAudioTimeout.current)
      terminalAudioTimeout.current = window.setTimeout(stopAudio, 1500)
    } else if (status.status === "running") {
      window.clearTimeout(terminalAudioTimeout.current)
      resumeAudio()
    }
  }, [config?.towers, status])

  useEffect(() => {
    if (status?.status !== "running") return undefined
    let previousTime = performance.now()
    let requestInFlight = false
    const timer = window.setInterval(async () => {
      if (requestInFlight) return
      requestInFlight = true
      const currentTime = performance.now()
      const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, 0.25)
      previousTime = currentTime
      try {
        setStatus(await requestJson("/api/game/tick", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ elapsedSeconds }),
        }))
      } catch (reason) {
        setStatusError(reason.message)
      } finally {
        requestInFlight = false
      }
    }, 200)
    return () => window.clearInterval(timer)
  }, [status?.status])

  return (
    <main className="game-shell">
      <header>
        <p className="eyebrow">Tower Defense</p>
        <h1>Defend the base</h1>
      </header>
      <section className="game-topbar" aria-label="Game status and controls">
        {statusError && <p className="status error">Backend unavailable: {statusError}</p>}
        {status && (
          <>
            <section className="status-card" aria-label="Game status">
              <div><span>Status</span><strong>{status.status}</strong></div>
              <div><span>Base health</span><strong>{status.baseHealth}</strong></div>
              <div><span>Currency</span><strong>{status.currency}</strong></div>
              <div><span>Wave</span><strong>{status.wave}/{status.maxWave}</strong></div>
            </section>
            <div className="game-controls">
              <p className="status">{status.pendingSpawns} queued · {status.enemies.length} enemies</p>
              <div className="audio-controls" aria-label="Audio settings">
                <button type="button" onClick={async () => {
                  if (!isAudioUnlocked() && !await enableAudio()) {
                    setAudioError("Audio is unavailable or blocked by this browser. Check browser sound permissions.")
                  } else {
                    setAudioError("")
                    playSound("audioTest")
                  }
                }}>
                  {audioSettings.enabled && isAudioUnlocked() ? "Test sound" : "Enable sound"}
                </button>
                <button type="button" disabled={!audioSettings.enabled || !isAudioUnlocked()} onClick={() => updateAudioSettings({ muted: !audioSettings.muted })}>
                  {audioSettings.muted ? "Unmute" : "Mute"}
                </button>
                <label>Effects <input type="range" min="0" max="1" step="0.05" value={audioSettings.sfxVolume} onChange={(event) => updateAudioSettings({ sfxVolume: Number(event.target.value) })} /></label>
                <label title="Background music is not implemented">Music <input type="range" min="0" max="1" step="0.05" value={audioSettings.musicVolume} disabled /></label>
              </div>
              {audioError && <p className="status error" role="status">{audioError}</p>}
              <div className="control-buttons">
                <button type="button" onClick={startWave} disabled={status.status === "running" || status.status === "won" || status.status === "lost"}>
                  {status.status === "running" ? "Wave in progress" : status.status === "wave_complete" ? "Start next wave" : status.status === "won" ? "Victory" : status.status === "lost" ? "Base lost" : "Start wave"}
                </button>
                <button type="button" onClick={togglePause} disabled={status.status !== "running"}>
                  {status.paused ? "Resume" : "Pause"}
                </button>
                <button type="button" onClick={startNewGame}>New game</button>
              </div>
            </div>
            {actionError && <p className="status error">{actionError}</p>}
            {status.recentEvents?.length > 0 && <p className="game-events" aria-live="polite">{status.recentEvents.join(" · ")}</p>}
          </>
        )}
      </section>

      <div className="gameplay-layout">
      <section className="map-section" aria-label="Randomly generated game map">
        <div className="map-heading">
          <div>
            <h2>Battlefield</h2>
            <p>Build sites sit beside the route. Path and sprite dimensions are provisional.</p>
          </div>
          <button type="button" onClick={generateMap} disabled={loadingMap}>
            {loadingMap ? "Generating..." : "New random map"}
          </button>
        </div>
        {mapError && <p className="status error">Could not generate map: {mapError}</p>}
        {map && (
          <div className="map-frame scene-frame" role="img" aria-label={`3D battlefield, route enters from the ${map.startEdge} edge and leads to the fortified headquarters`}>
            <Suspense fallback={<p className="scene-fallback">Loading 3D battlefield...</p>}>
              <GameScene
                map={map}
                status={status}
                selectedTowerId={selectedTowerId}
                preview={selectedTowerId ? placementPreviewState : null}
                onGroundMove={updatePlacementPreview}
                onGroundPlace={placeSelectedTower}
              />
            </Suspense>
            <div className="scene-compass" aria-hidden="true">ENTRY · {map.startEdge.toUpperCase()}</div>
          </div>
        )}
        {map && (
          <p className="map-legend">Route length: {map.pathLengthCells} tiles · width: {map.pathWidth}px · sprite: {map.spriteSize}px · {map.buildLocations.length} build sites</p>
        )}
      </section>

      <aside className="roster-panel" aria-label="Unit and tower roster">
        <section>
          <h2>Tower shop</h2>
          {configError && <p className="status error">Could not load game roster: {configError}</p>}
          {!config && !configError && <p className="roster-note">Loading roster...</p>}
          {config && (
            <div className="roster-list">
              {config.towers.map((tower) => {
                const unlocked = Boolean(status) && status.wave >= tower.unlockWave
                const affordable = Boolean(status) && status.currency >= tower.cost
                const unavailable = !unlocked || !affordable || status?.paused || status?.status === "won" || status?.status === "lost"
                return (
                  <article className={`roster-card tower-card${unlocked ? "" : " tower-locked"}`} key={tower.id}>
                    <div className="roster-title"><strong>{tower.name}</strong><span>{tower.cost} gold</span></div>
                    <p>{tower.role} · {tower.damage} damage · {tower.attacksPerSecond}/s · {tower.rangeUnits} range units</p>
                    <p className="tower-availability">
                      {!unlocked ? `Unlocks at wave ${tower.unlockWave}` : !affordable ? "Unlocked · Not enough currency" : `Unlocked at wave ${tower.unlockWave}`}
                      {tower.splashRadiusUnits && ` · ${tower.splashRadiusUnits} splash`}
                    </p>
                    <button
                      type="button"
                      aria-pressed={selectedTowerId === tower.id}
                      disabled={unavailable}
                      onClick={() => {
                        const selecting = selectedTowerId !== tower.id
                        setSelectedTowerId(selecting ? tower.id : "")
                        setPlacementPreviewState(null)
                        setActionError("")
                        playSound(selecting ? "towerSelect" : "uiClick")
                      }}
                    >
                      {!unlocked ? `Locked · Wave ${tower.unlockWave}` : !affordable ? `Need ${tower.cost - status.currency} more gold` : selectedTowerId === tower.id ? "Selected — click a build site" : `Select · ${tower.cost} gold`}
                    </button>
                  </article>
                )
              })}
              {selectedTowerId && <button type="button" onClick={() => { setSelectedTowerId(""); setPlacementPreviewState(null) }}>Cancel placement</button>}
            </div>
          )}
        </section>

        <section>
          <h2>Enemy units</h2>
          {config && (
            <div className="roster-list">
              {config.enemies.map((enemy) => (
                <article className="roster-card enemy-card" key={enemy.id}>
                  <div className="roster-title"><strong>{enemy.name}</strong><span>{enemy.reward} gold</span></div>
                  <p>{enemy.ability} · From wave {enemy.introWave}</p>
                  <div className="roster-stats">
                    <span>{enemy.hp} HP</span>
                    <span>{enemy.speed}× speed</span>
                    <span>{enemy.armor} armor</span>
                    {enemy.shield && <span>{enemy.shield} shield</span>}
                    {enemy.regenPerSecond && <span>{enemy.regenPerSecond} HP/s regen</span>}
                    {enemy.healPerSecond && <span>{enemy.healPerSecond} HP/s heal</span>}
                    {enemy.requiresDetection && <span>Requires detection</span>}
                    {enemy.splitChildren && <span>Splits into {enemy.splitChildren}</span>}
                    {enemy.teleportInterval && <span>Jumps every {enemy.teleportInterval}s</span>}
                    {enemy.summonInterval && <span>Summons every {enemy.summonInterval}s</span>}
                    <span>{enemy.baseAttackDamage} base dmg / {enemy.baseAttackIntervalSeconds}s</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        {config && <p className="roster-note">Start: {config.startingCurrency} gold · {config.startingBaseHealth} base HP · {config.hpScalePerWave}× HP per wave after introduction · Boss at wave {config.maxWave}. Armour applies to shield and HP damage.</p>}
      </aside>
      </div>
    </main>
  )
}

export default App
