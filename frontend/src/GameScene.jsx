import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { CAMERA_DEPTH, CAMERA_HEIGHT, GAME_TO_WORLD_SCALE, getMapCameraZoom, mapToWorld, worldToMap } from "./gameCoordinates.js"
import "./GameScene.css"

function Ground({ map, selectedTowerId, preview, onGroundMove, onGroundPlace }) {
  const bounds = useMemo(() => ({
    width: map.width * GAME_TO_WORLD_SCALE,
    height: map.height * GAME_TO_WORLD_SCALE,
  }), [map.height, map.width])

  const sendPointer = (event, callback) => {
    event.stopPropagation()
    callback?.(worldToMap(event.point, map))
  }

  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.15, 0]}
        receiveShadow
        onPointerMove={selectedTowerId ? (event) => sendPointer(event, onGroundMove) : undefined}
        onPointerDown={selectedTowerId ? (event) => sendPointer(event, onGroundPlace) : undefined}
      >
        <planeGeometry args={[bounds.width, bounds.height]} />
        <meshStandardMaterial color="#293f37" roughness={0.92} />
      </mesh>
      <gridHelper args={[bounds.width, map.width / map.cellSize, "#557166", "#344b40"]} position={[0, -0.13, 0]} />
      {map.buildLocations.map((site) => {
        const position = mapToWorld(site, map)
        return (
          <mesh key={`${site.x}-${site.y}`} position={[position.x, -0.1, position.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.34, 0.43, 28]} />
            <meshBasicMaterial color="#67d9c2" transparent opacity={0.58} side={THREE.DoubleSide} />
          </mesh>
        )
      })}
      {preview && (
        <group position={[mapToWorld(preview, map).x, 0, mapToWorld(preview, map).z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
            <ringGeometry args={[0.4, 0.49, 32]} />
            <meshBasicMaterial color={preview.valid ? "#75df91" : "#ff7777"} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
            <ringGeometry args={[preview.rangeWorld - 0.035, preview.rangeWorld, 96]} />
            <meshBasicMaterial color={preview.valid ? "#75df91" : "#ff7777"} transparent opacity={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </>
  )
}

function Road({ map }) {
  const segments = useMemo(() => map.path.slice(1).map((end, index) => {
    const start = map.path[index]
    const startPoint = mapToWorld(start, map)
    const endPoint = mapToWorld(end, map)
    const dx = endPoint.x - startPoint.x
    const dz = endPoint.z - startPoint.z
    const length = Math.hypot(dx, dz)
    return {
      key: `${index}-${start.x}-${start.y}-${end.x}-${end.y}`,
      x: (startPoint.x + endPoint.x) / 2,
      z: (startPoint.z + endPoint.z) / 2,
      length,
      angle: Math.atan2(dx, dz),
    }
  }), [map])
  const roadWidth = map.pathWidth * GAME_TO_WORLD_SCALE

  return (
    <group>
      {segments.map((segment) => (
        <group key={segment.key} position={[segment.x, -0.045, segment.z]} rotation={[0, segment.angle, 0]}>
          <mesh receiveShadow>
            <boxGeometry args={[roadWidth + 0.12, 0.12, segment.length + roadWidth * 0.72]} />
            <meshStandardMaterial color="#172723" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.07, 0]}>
            <boxGeometry args={[roadWidth, 0.035, segment.length + roadWidth * 0.66]} />
            <meshStandardMaterial color="#8e7954" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.092, 0]}>
            <boxGeometry args={[0.025, 0.012, segment.length]} />
            <meshBasicMaterial color="#d5bd85" />
          </mesh>
        </group>
      ))}
      {map.path.slice(1, -1).map((point, index) => {
        const position = mapToWorld(point, map)
        return (
          <mesh key={`road-joint-${index}`} position={[position.x, 0.025, position.z]}>
            <cylinderGeometry args={[roadWidth / 2, roadWidth / 2, 0.12, 16]} />
            <meshStandardMaterial color="#8e7954" roughness={0.88} />
          </mesh>
        )
      })}
    </group>
  )
}

function TerrainProps({ map }) {
  const props = useMemo(() => {
    const locations = []
    for (let row = 0; row < map.height; row += map.cellSize * 1.5) {
      for (let column = 0; column < map.width; column += map.cellSize * 1.5) {
        const x = column + map.cellSize * (0.25 + ((row + column) % 3) * 0.13)
        const y = row + map.cellSize * (0.2 + ((column + row * 2) % 4) * 0.12)
        if (map.buildLocations.some((site) => Math.hypot(site.x - x, site.y - y) < 40)) continue
        const nearRoute = map.path.slice(1).some((end, index) => {
          const start = map.path[index]
          const dx = end.x - start.x
          const dy = end.y - start.y
          const lengthSquared = dx * dx + dy * dy
          const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((x - start.x) * dx + (y - start.y) * dy) / lengthSquared))
          return Math.hypot(x - start.x - t * dx, y - start.y - t * dy) < map.pathWidth / 2 + 48
        })
        if (nearRoute || Math.hypot(x - map.base.x, y - map.base.y) < 100) continue
        locations.push({ x, y, scale: 0.35 + ((row + column) % 4) * 0.09, rotation: ((row * 7 + column * 3) % 9) * 0.7 })
      }
    }
    return locations
  }, [map])

  return props.map((rock, index) => {
    const position = mapToWorld(rock, map)
    return (
      <mesh key={`rock-${index}`} position={[position.x, 0, position.z]} rotation={[0, rock.rotation, 0]} scale={rock.scale} castShadow>
        <dodecahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color={index % 2 ? "#687765" : "#7c806f"} roughness={1} flatShading />
      </mesh>
    )
  })
}

function Headquarters({ map, baseHealth }) {
  const base = mapToWorld(map.base, map)
  const damageColor = baseHealth < 35 ? "#873e39" : "#65787c"

  return (
    <group position={[base.x, 0, base.z]}>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[2.15, 0.16, 2.15]} />
        <meshStandardMaterial color="#25353a" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.05, 1.3, 1.05]} />
        <meshStandardMaterial color={damageColor} roughness={0.66} />
      </mesh>
      <mesh position={[0, 1.5, 0]} castShadow>
        <coneGeometry args={[0.78, 0.58, 4]} />
        <meshStandardMaterial color="#d3a75f" metalness={0.25} roughness={0.58} flatShading />
      </mesh>
      <mesh position={[0, 0.75, 0.54]}>
        <boxGeometry args={[0.32, 0.54, 0.045]} />
        <meshStandardMaterial color="#74dddb" emissive="#237f84" emissiveIntensity={0.8} />
      </mesh>
      {[[-0.92, -0.92], [0.92, -0.92], [-0.92, 0.92], [0.92, 0.92]].map(([x, z], index) => (
        <group key={`hq-wall-${index}`} position={[x, 0.38, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.4, 0.7, 0.4]} />
            <meshStandardMaterial color="#8e9b9b" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <boxGeometry args={[0.48, 0.1, 0.48]} />
            <meshStandardMaterial color="#d0b777" metalness={0.18} roughness={0.62} />
          </mesh>
        </group>
      ))}
      {[[0, -1.08, 1.76], [0, 1.08, 1.76], [-1.08, 0, 1.76], [1.08, 0, 1.76]].map(([x, z, y], index) => (
        <mesh key={`hq-bastion-${index}`} position={[x, y / 2, z]} castShadow>
          <boxGeometry args={index < 2 ? [1.1, 0.48, 0.18] : [0.18, 0.48, 1.1]} />
          <meshStandardMaterial color="#53676a" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 2.05, 0]}>
        <sphereGeometry args={[0.13, 12, 8]} />
        <meshStandardMaterial color="#77e7ff" emissive="#47d8ff" emissiveIntensity={1.4} />
      </mesh>
    </group>
  )
}

function BaseDestruction({ map }) {
  const base = mapToWorld(map.base, map)
  const elapsed = useRef(0)
  const flash = useRef()
  const fireball = useRef()
  const shockwave = useRef()
  const debrisRefs = useRef([])
  const smokeRefs = useRef([])
  const debris = useMemo(() => Array.from({ length: 10 }, (_, index) => {
    const angle = index * Math.PI * 2 / 10 + 0.15
    return {
      x: Math.cos(angle),
      z: Math.sin(angle),
      speed: 1.7 + (index % 4) * 0.42,
      lift: 3.2 + (index % 3) * 0.7,
      spin: (index % 2 ? 1 : -1) * (2 + index % 3),
    }
  }), [])

  useFrame((_, delta) => {
    elapsed.current += delta
    const time = elapsed.current

    if (flash.current) {
      const flashProgress = Math.min(time / 0.32, 1)
      flash.current.scale.setScalar(0.2 + flashProgress * 2.5)
      flash.current.material.opacity = 1 - flashProgress
    }
    if (fireball.current) {
      const progress = Math.min(time / 0.9, 1)
      fireball.current.scale.setScalar(0.15 + Math.sin(progress * Math.PI) * 1.7)
      fireball.current.material.opacity = 1 - progress
    }
    if (shockwave.current) {
      shockwave.current.scale.setScalar(0.15 + Math.min(time, 1.2) * 3.2)
      shockwave.current.material.opacity = Math.max(0, 0.85 * (1 - time / 1.2))
    }

    debrisRefs.current.forEach((piece, index) => {
      if (!piece) return
      const pieceData = debris[index]
      const age = Math.min(time, 2.2)
      piece.position.set(
        pieceData.x * pieceData.speed * age,
        Math.max(0.14, 0.5 + pieceData.lift * age - 2.7 * age * age),
        pieceData.z * pieceData.speed * age,
      )
      piece.rotation.set(pieceData.spin * age, pieceData.spin * age * 0.7, pieceData.spin * age * 0.45)
      piece.material.opacity = Math.max(0, 1 - time / 2.2)
      piece.visible = time < 2.2
    })

    smokeRefs.current.forEach((cloud, index) => {
      if (!cloud) return
      const age = Math.max(0, time - 0.18)
      cloud.position.y = 0.8 + age * (0.42 + index * 0.06)
      cloud.scale.setScalar(0.28 + age * (0.2 + index * 0.018))
      cloud.material.opacity = Math.max(0, 0.34 * (1 - age / 5))
      cloud.visible = age < 5
    })
  })

  return (
    <group position={[base.x, 0, base.z]}>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.12, 1.2, 0.16, 8]} />
        <meshStandardMaterial color="#252d30" metalness={0.55} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.19, 0]} rotation={[0.2, 0.55, 0]} castShadow>
        <boxGeometry args={[0.85, 0.22, 0.58]} />
        <meshStandardMaterial color="#4a3b35" metalness={0.48} roughness={0.78} />
      </mesh>
      <mesh position={[-0.38, 0.18, 0.34]} rotation={[0, -0.4, 0.3]} castShadow>
        <dodecahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color="#59615d" metalness={0.6} roughness={0.72} flatShading />
      </mesh>
      <mesh position={[0.42, 0.17, -0.28]} rotation={[0.4, 0.8, -0.2]} castShadow>
        <dodecahedronGeometry args={[0.24, 0]} />
        <meshStandardMaterial color="#72513c" metalness={0.48} roughness={0.72} flatShading />
      </mesh>
      <mesh ref={shockwave} position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.86, 48]} />
        <meshBasicMaterial color="#75eaff" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={flash} position={[0, 0.95, 0]}>
        <sphereGeometry args={[0.5, 16, 12]} />
        <meshBasicMaterial color="#f4ffff" transparent opacity={1} />
      </mesh>
      <mesh ref={fireball} position={[0, 0.82, 0]}>
        <icosahedronGeometry args={[0.6, 1]} />
        <meshStandardMaterial color="#ff712e" emissive="#ff3c13" emissiveIntensity={2.4} roughness={0.38} transparent opacity={1} />
      </mesh>
      {debris.map((piece, index) => (
        <mesh key={`base-debris-${index}`} ref={(mesh) => { debrisRefs.current[index] = mesh }}>
          <boxGeometry args={[0.2 + (index % 3) * 0.07, 0.14 + (index % 2) * 0.08, 0.16]} />
          <meshStandardMaterial color={index % 2 ? "#9b6844" : "#78817b"} metalness={0.52} roughness={0.72} transparent opacity={1} />
        </mesh>
      ))}
      {Array.from({ length: 4 }, (_, index) => (
        <mesh key={`base-smoke-${index}`} ref={(mesh) => { smokeRefs.current[index] = mesh }} position={[(index - 1.5) * 0.22, 0.8, (index % 2 ? 0.18 : -0.18)]}>
          <sphereGeometry args={[0.55, 10, 8]} />
          <meshStandardMaterial color="#394344" transparent opacity={0.34} roughness={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

function EnemySilhouette({ typeId, damaged }) {
  const armor = damaged ? "#9e574f" : "#879894"
  const dark = "#354747"
  const trim = "#d2ad62"

  if (typeId === "tank" || typeId === "armoured_tank") {
    const heavy = typeId === "armoured_tank"
    return (
      <group>
        <mesh position={[0, heavy ? 0.42 : 0.34, 0]} castShadow>
          <boxGeometry args={heavy ? [0.9, 0.46, 0.76] : [0.76, 0.34, 0.66]} />
          <meshStandardMaterial color={armor} metalness={0.58} roughness={0.48} flatShading />
        </mesh>
        {[-1, 1].map((side) => <group key={side} position={[side * (heavy ? 0.48 : 0.41), 0.19, 0]}>
          <mesh castShadow><boxGeometry args={[0.16, 0.42, 0.82]} /><meshStandardMaterial color={dark} metalness={0.6} /></mesh>
          {[-0.27, -0.09, 0.09, 0.27].map((z) => <mesh key={z} position={[0, 0, z]}><cylinderGeometry args={[0.075, 0.075, 0.18, 10]} /><meshStandardMaterial color={trim} metalness={0.65} /></mesh>)}
        </group>)}
        <mesh position={[0, heavy ? 0.73 : 0.57, -0.03]} castShadow><cylinderGeometry args={heavy ? [0.27, 0.34, 0.22, 8] : [0.23, 0.29, 0.18, 8]} /><meshStandardMaterial color={heavy ? "#6f7778" : "#d2ad62"} metalness={0.55} /></mesh>
        <mesh position={[0, heavy ? 0.74 : 0.6, 0.29]} castShadow><boxGeometry args={heavy ? [0.17, 0.15, 0.62] : [0.12, 0.12, 0.56]} /><meshStandardMaterial color={dark} metalness={0.72} /></mesh>
        {heavy && [-1, 1].map((side) => <mesh key={side} position={[side * 0.35, 0.68, 0.05]} rotation={[0, 0, side * -0.18]} castShadow><boxGeometry args={[0.2, 0.44, 0.42]} /><meshStandardMaterial color="#a89161" metalness={0.5} /></mesh>)}
      </group>
    )
  }

  if (typeId === "swarm" || typeId === "splitter") {
    const carrier = typeId === "splitter"
    return (
      <group>
        <mesh position={[0, 0.55, 0]} rotation={[0.25, 0.4, 0]} castShadow>
          {carrier ? <icosahedronGeometry args={[0.35, 0]} /> : <octahedronGeometry args={[0.28, 0]} />}
          <meshStandardMaterial color={carrier ? "#bb8054" : armor} metalness={0.58} roughness={0.38} flatShading />
        </mesh>
        <mesh position={[0, 0.55, 0.25]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color={carrier ? "#ffc875" : "#75e6ff"} emissive={carrier ? "#a6531b" : "#317a91"} emissiveIntensity={1.2} /></mesh>
        {Array.from({ length: carrier ? 3 : 4 }, (_, index) => {
          const angle = index * Math.PI * 2 / (carrier ? 3 : 4)
          const radius = carrier ? 0.5 : 0.39
          return <group key={index} position={[Math.cos(angle) * radius, carrier ? 0.44 + index % 2 * 0.24 : 0.56, Math.sin(angle) * radius]}>
            <mesh castShadow><sphereGeometry args={[carrier ? 0.12 : 0.1, 8, 6]} /><meshStandardMaterial color={carrier ? "#c8945c" : "#a6b2a8"} metalness={0.5} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.36, 6]} /><meshStandardMaterial color={dark} /></mesh>
          </group>
        })}
      </group>
    )
  }

  if (typeId === "ghost" || typeId === "teleporter") {
    const phantom = typeId === "ghost"
    return (
      <group>
        {phantom ? <mesh position={[0, 0.56, 0]} rotation={[0.4, 0, 0.7]} castShadow><octahedronGeometry args={[0.39, 0]} /><meshStandardMaterial color="#82c9d8" metalness={0.24} roughness={0.22} transparent opacity={0.58} emissive="#3191a8" emissiveIntensity={0.75} /></mesh>
          : <mesh position={[0, 0.53, 0]} rotation={[0, 0, 0.78]} castShadow><octahedronGeometry args={[0.37, 0]} /><meshStandardMaterial color="#a794df" metalness={0.55} roughness={0.26} emissive="#6149c5" emissiveIntensity={0.45} /></mesh>}
        {[0, 1].map((index) => <mesh key={index} position={[0, 0.48, 0]} rotation={[Math.PI / 2 + (phantom ? 0 : index * 0.62), 0, 0]}><torusGeometry args={[phantom ? 0.48 + index * 0.12 : 0.48 + index * 0.14, 0.025, 6, 32]} /><meshStandardMaterial color={phantom ? "#60d6e4" : "#b391ff"} emissive={phantom ? "#29a6b8" : "#754dff"} emissiveIntensity={1.1} transparent opacity={phantom ? 0.55 : 0.85} /></mesh>)}
        <mesh position={[0, 0.55, 0.33]}><sphereGeometry args={[0.07, 10, 8]} /><meshBasicMaterial color={phantom ? "#c8fbff" : "#f1d5ff"} /></mesh>
      </group>
    )
  }

  if (typeId === "boss") {
    return (
      <group scale={1.45}>
        <mesh position={[0, 0.68, 0]} castShadow><boxGeometry args={[0.78, 0.72, 0.5]} /><meshStandardMaterial color={armor} metalness={0.62} roughness={0.38} flatShading /></mesh>
        <mesh position={[0, 1.12, 0.04]} castShadow><coneGeometry args={[0.32, 0.38, 6]} /><meshStandardMaterial color="#ceaa68" metalness={0.55} /></mesh>
        <mesh position={[0, 1.13, 0.32]}><boxGeometry args={[0.32, 0.1, 0.04]} /><meshStandardMaterial color="#ff543f" emissive="#ff3219" emissiveIntensity={1.8} /></mesh>
        {[-1, 1].map((side) => <group key={side} position={[side * 0.55, 0.68, 0]}>
          <mesh castShadow><boxGeometry args={[0.4, 0.56, 0.5]} /><meshStandardMaterial color={side < 0 ? "#785d75" : "#687a80"} metalness={0.68} flatShading /></mesh>
          <mesh position={[0, -0.56, -0.02]} castShadow><boxGeometry args={[0.22, 0.58, 0.24]} /><meshStandardMaterial color={dark} metalness={0.5} /></mesh>
          <mesh position={[side * 0.16, 0.1, 0.22]}><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial color="#ff653e" emissive="#f03b1a" emissiveIntensity={1.4} /></mesh>
        </group>)}
        <mesh position={[0, 0.56, 0.27]}><octahedronGeometry args={[0.15, 0]} /><meshStandardMaterial color="#ff7955" emissive="#e94224" emissiveIntensity={1.1} /></mesh>
      </group>
    )
  }

  if (typeId === "runner") {
    return (
      <group>
        <mesh position={[0, 0.48, 0]} rotation={[0.18, 0, 0]} castShadow><capsuleGeometry args={[0.19, 0.43, 4, 8]} /><meshStandardMaterial color="#d4a956" metalness={0.38} roughness={0.35} /></mesh>
        <mesh position={[0, 0.77, 0.12]} rotation={[0.18, 0, 0]} castShadow><coneGeometry args={[0.17, 0.34, 5]} /><meshStandardMaterial color={armor} metalness={0.55} flatShading /></mesh>
        <mesh position={[0, 0.78, 0.28]}><boxGeometry args={[0.2, 0.05, 0.035]} /><meshStandardMaterial color="#ffe77a" emissive="#d3a52c" emissiveIntensity={1.1} /></mesh>
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.29, 0.5, -0.08]} rotation={[0.1, 0, side * 0.38]} castShadow><boxGeometry args={[0.12, 0.48, 0.1]} /><meshStandardMaterial color={dark} metalness={0.45} /></mesh>)}
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.13, 0.19, 0.08]} rotation={[0.15, 0, side * 0.16]} castShadow><boxGeometry args={[0.13, 0.36, 0.14]} /><meshStandardMaterial color="#d4a956" metalness={0.44} /></mesh>)}
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.3, 0.9, -0.15]} rotation={[0, 0, side * -0.6]} castShadow><boxGeometry args={[0.12, 0.44, 0.11]} /><meshStandardMaterial color="#e5bb67" metalness={0.5} /></mesh>)}
      </group>
    )
  }

  const isShield = typeId === "shield_bearer"
  const isRegenerator = typeId === "regenerator"
  const isHealer = typeId === "healer"
  return (
    <group>
      <mesh position={[0, 0.38, 0]} castShadow><boxGeometry args={[isHealer ? 0.37 : 0.42, 0.46, 0.28]} /><meshStandardMaterial color={isRegenerator ? "#607e68" : armor} metalness={0.52} roughness={0.42} /></mesh>
      <mesh position={[0, 0.73, 0.04]} castShadow><boxGeometry args={[0.3, 0.25, 0.27]} /><meshStandardMaterial color={isHealer ? "#a7b7a2" : "#d3b46f"} metalness={0.32} roughness={0.4} /></mesh>
      <mesh position={[0, 0.75, 0.19]}><boxGeometry args={[isShield ? 0.2 : 0.17, 0.06, 0.035]} /><meshStandardMaterial color={isHealer ? "#b8ff9a" : isRegenerator ? "#7eff88" : "#75e6ff"} emissive={isHealer ? "#59e544" : isRegenerator ? "#29c54c" : "#3cc3f0"} emissiveIntensity={1.1} /></mesh>
      {[-0.13, 0.13].map((x) => <group key={x} position={[x, 0.13, 0]}>
        <mesh castShadow><boxGeometry args={[0.13, 0.28, 0.16]} /><meshStandardMaterial color={dark} metalness={0.45} /></mesh>
        <mesh position={[0, -0.12, 0.055]}><boxGeometry args={[0.18, 0.08, 0.24]} /><meshStandardMaterial color={trim} metalness={0.45} /></mesh>
      </group>)}
      {[-0.27, 0.27].map((x) => <mesh key={x} position={[x, 0.39, 0.04]} rotation={[0, 0, x * 0.35]} castShadow><boxGeometry args={[0.12, 0.35, 0.14]} /><meshStandardMaterial color="#667777" metalness={0.5} /></mesh>)}
      {isShield && <group position={[0.43, 0.52, 0.24]} rotation={[0, 0, -0.1]}>
        <mesh><circleGeometry args={[0.38, 6]} /><meshStandardMaterial color="#418fc0" metalness={0.35} roughness={0.24} transparent opacity={0.7} side={THREE.DoubleSide} emissive="#14547b" emissiveIntensity={0.45} /></mesh>
        <mesh position={[0, 0, 0.012]}><torusGeometry args={[0.35, 0.035, 6, 6]} /><meshStandardMaterial color="#a3ebff" emissive="#47c5ff" emissiveIntensity={0.8} /></mesh>
      </group>}
      {isRegenerator && <group position={[0, 0.56, -0.25]}>
        {[-0.18, 0.18].map((x) => <mesh key={x} position={[x, 0.08, 0]} castShadow><cylinderGeometry args={[0.12, 0.18, 0.48, 6]} /><meshStandardMaterial color="#62a979" emissive="#277d43" emissiveIntensity={0.4} /></mesh>)}
        <mesh position={[0, 0.06, 0]}><torusGeometry args={[0.42, 0.025, 6, 24]} /><meshStandardMaterial color="#76ff91" emissive="#25d952" emissiveIntensity={1.4} /></mesh>
      </group>}
      {isHealer && <group position={[0, 1.04, 0]}>
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.4, -0.04, 0]} rotation={[0, 0, side * -0.2]} castShadow><boxGeometry args={[0.2, 0.48, 0.1]} /><meshStandardMaterial color="#85b99c" metalness={0.35} /></mesh>)}
        <mesh position={[0, 0.13, 0]}><boxGeometry args={[0.08, 0.32, 0.07]} /><meshStandardMaterial color="#b9ff9d" emissive="#61e84a" emissiveIntensity={1.3} /></mesh>
        <mesh position={[0, 0.13, 0]}><boxGeometry args={[0.32, 0.08, 0.07]} /><meshStandardMaterial color="#b9ff9d" emissive="#61e84a" emissiveIntensity={1.3} /></mesh>
      </group>}
    </group>
  )
}

function EnemyUnit({ enemy, map, paused }) {
  const group = useRef()
  const motion = useRef({ x: enemy.x, y: enemy.y, progress: 1 })
  const localPosition = useMemo(() => mapToWorld({ x: enemy.x, y: enemy.y }, map), [enemy.x, enemy.y, map])
  const waypoint = map.path[Math.min(enemy.waypointIndex + 1, map.path.length - 1)]
  const direction = mapToWorld(waypoint, map)
  const origin = mapToWorld(map.path[Math.min(enemy.waypointIndex, map.path.length - 1)], map)
  const heading = Math.atan2(direction.x - origin.x, direction.z - origin.z)

  useFrame((_, delta) => {
    if (!group.current) return
    const state = motion.current
    if (state.x !== enemy.x || state.y !== enemy.y) {
      state.x = enemy.x
      state.y = enemy.y
      state.fromX = group.current.position.x
      state.fromZ = group.current.position.z
      state.toX = localPosition.x
      state.toZ = localPosition.z
      state.progress = 0
    }
    if (!paused && state.progress < 1) state.progress = Math.min(1, state.progress + delta / 0.16)
    group.current.position.x = THREE.MathUtils.lerp(state.fromX ?? localPosition.x, state.toX ?? localPosition.x, state.progress)
    group.current.position.z = THREE.MathUtils.lerp(state.fromZ ?? localPosition.z, state.toZ ?? localPosition.z, state.progress)
    group.current.rotation.y = heading
  })

  const healthFraction = Math.max(0, enemy.hp / enemy.maxHp)
  const damaged = healthFraction < 0.5
  return (
    <group ref={group} position={[localPosition.x, 0.02, localPosition.z]}>
      <EnemySilhouette typeId={enemy.typeId} damaged={damaged} />
      {enemy.lifecycle === "attackingBase" && <mesh position={[0, 1.36, 0]}><sphereGeometry args={[0.08, 10, 8]} /><meshBasicMaterial color="#ff675b" /></mesh>}
      <mesh position={[0, 1.5, 0]}><planeGeometry args={[0.7, 0.055]} /><meshBasicMaterial color="#15211f" side={THREE.DoubleSide} /></mesh>
      <mesh position={[-0.35 + 0.35 * healthFraction, 1.502, 0.002]}><planeGeometry args={[0.7 * healthFraction, 0.035]} /><meshBasicMaterial color="#75df91" side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

function Turret({ tower, target, map, paused }) {
  const head = useRef()
  const position = mapToWorld(tower, map)
  const targetPosition = target ? mapToWorld(target, map) : null
  const weaponColor = {
    basic: "#d2a957",
    rapid: "#e28a49",
    cannon: "#8b7472",
    splash: "#a6a056",
    detector: "#63bec0",
    piercing: "#b18bdb",
  }[tower.typeId] ?? "#d2a957"

  useFrame((_, delta) => {
    if (!head.current || !targetPosition || paused) return
    const desired = Math.atan2(targetPosition.x - position.x, targetPosition.z - position.z)
    const diff = THREE.MathUtils.euclideanModulo(desired - head.current.rotation.y + Math.PI, Math.PI * 2) - Math.PI
    head.current.rotation.y += diff * Math.min(1, delta * 8)
  })

  return (
    <group position={[position.x, 0, position.z]}>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.48, 0.58, 0.24, 8]} />
        <meshStandardMaterial color="#35494a" metalness={0.62} roughness={0.46} flatShading />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.36, 0.46, 0.12, 8]} />
        <meshStandardMaterial color={weaponColor} metalness={0.48} roughness={0.43} />
      </mesh>
      <group ref={head} position={[0, 0.39, 0]}>
        {tower.typeId === "basic" && <group>
          <mesh castShadow><cylinderGeometry args={[0.3, 0.38, 0.24, 8]} /><meshStandardMaterial color="#718889" metalness={0.58} flatShading /></mesh>
          <mesh position={[0, 0, 0.43]} castShadow><boxGeometry args={[0.22, 0.18, 0.8]} /><meshStandardMaterial color="#293b3d" metalness={0.72} /></mesh>
          <mesh position={[0, 0, 0.84]}><cylinderGeometry args={[0.075, 0.09, 0.12, 8]} /><meshStandardMaterial color="#f7bb58" emissive="#a05019" emissiveIntensity={0.7} /></mesh>
          <mesh position={[0, 0.17, 0.25]}><boxGeometry args={[0.3, 0.12, 0.27]} /><meshStandardMaterial color={weaponColor} metalness={0.6} /></mesh>
        </group>}
        {tower.typeId === "rapid" && <group>
          <mesh castShadow><boxGeometry args={[0.56, 0.3, 0.48]} /><meshStandardMaterial color="#586b70" metalness={0.65} flatShading /></mesh>
          {[-0.17, 0.17].map((x) => <group key={x} position={[x, 0.02, 0.43]}>
            <mesh position={[0, 0, 0.35]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.075, 0.095, 0.76, 8]} /><meshStandardMaterial color={weaponColor} metalness={0.72} /></mesh>
            <mesh position={[0, 0, 0.73]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.11, 0.11, 0.09, 8]} /><meshStandardMaterial color="#f6c978" emissive="#ad511a" emissiveIntensity={0.45} /></mesh>
          </group>)}
          <mesh position={[0, 0.21, -0.13]}><boxGeometry args={[0.25, 0.15, 0.2]} /><meshStandardMaterial color="#d9e3dc" metalness={0.6} /></mesh>
        </group>}
        {tower.typeId === "cannon" && <group>
          <mesh castShadow><boxGeometry args={[0.62, 0.36, 0.56]} /><meshStandardMaterial color="#646d70" metalness={0.55} roughness={0.6} flatShading /></mesh>
          <mesh position={[0, 0.02, 0.49]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.17, 0.2, 0.9, 10]} /><meshStandardMaterial color="#343d40" metalness={0.72} /></mesh>
          <mesh position={[0, 0.02, 0.95]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.22, 0.2, 0.18, 10]} /><meshStandardMaterial color={weaponColor} metalness={0.62} /></mesh>
          <mesh position={[0, -0.24, -0.12]} castShadow><boxGeometry args={[0.38, 0.2, 0.45]} /><meshStandardMaterial color="#b8a58a" metalness={0.48} /></mesh>
        </group>}
        {tower.typeId === "splash" && <group>
          <mesh castShadow><boxGeometry args={[0.52, 0.28, 0.43]} /><meshStandardMaterial color="#67715b" metalness={0.52} flatShading /></mesh>
          {[-0.18, 0.18].map((x) => <group key={x} position={[x, 0.03, 0.28]} rotation={[Math.PI / 2 - 0.28, 0, x * 0.65]}>
            <mesh position={[0, 0, 0.32]} castShadow><cylinderGeometry args={[0.15, 0.17, 0.7, 7]} /><meshStandardMaterial color={weaponColor} metalness={0.5} roughness={0.55} /></mesh>
            <mesh position={[0, 0, 0.69]}><cylinderGeometry args={[0.17, 0.17, 0.08, 7]} /><meshStandardMaterial color="#e8c66d" emissive="#cf6332" emissiveIntensity={0.5} /></mesh>
          </group>)}
          <mesh position={[0, 0.24, -0.17]}><boxGeometry args={[0.36, 0.18, 0.2]} /><meshStandardMaterial color="#c2a662" metalness={0.45} /></mesh>
        </group>}
        {tower.typeId === "detector" && <group>
          <mesh position={[0, 0.08, 0]} castShadow><boxGeometry args={[0.46, 0.26, 0.42]} /><meshStandardMaterial color="#4a6d70" metalness={0.6} /></mesh>
          <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.055, 0.075, 0.42, 8]} /><meshStandardMaterial color="#cad7d0" metalness={0.68} /></mesh>
          <mesh position={[0, 0.59, 0]} rotation={[0.2, 0, 0]} castShadow><cylinderGeometry args={[0.34, 0.11, 0.13, 12]} /><meshStandardMaterial color={weaponColor} metalness={0.52} roughness={0.34} /></mesh>
          <mesh position={[0, 0.68, 0.02]}><torusGeometry args={[0.24, 0.022, 6, 24]} /><meshStandardMaterial color="#a2fff1" emissive="#3dddc8" emissiveIntensity={1.2} /></mesh>
          <mesh position={[0.31, 0.73, 0.02]}><sphereGeometry args={[0.055, 8, 6]} /><meshBasicMaterial color="#c4fff2" /></mesh>
        </group>}
        {tower.typeId === "piercing" && <group>
          <mesh castShadow><boxGeometry args={[0.43, 0.25, 0.56]} /><meshStandardMaterial color="#514760" metalness={0.65} flatShading /></mesh>
          {[-0.13, 0.13].map((x) => <mesh key={x} position={[x, 0.045, 0.42]} castShadow><boxGeometry args={[0.055, 0.09, 1.0]} /><meshStandardMaterial color={weaponColor} metalness={0.72} emissive="#744bb4" emissiveIntensity={0.75} /></mesh>)}
          <mesh position={[0, 0.1, 0.92]}><boxGeometry args={[0.36, 0.15, 0.1]} /><meshStandardMaterial color="#ecdaff" emissive="#a96cff" emissiveIntensity={1.8} /></mesh>
          <mesh position={[0, -0.18, -0.08]} castShadow><boxGeometry args={[0.54, 0.13, 0.4]} /><meshStandardMaterial color="#817392" metalness={0.58} /></mesh>
        </group>}
      </group>
      {[0, 1, 2, 3].map((index) => <mesh key={`turret-bolt-${index}`} position={[Math.cos(index * Math.PI / 2) * 0.42, 0.27, Math.sin(index * Math.PI / 2) * 0.42]}>
        <sphereGeometry args={[0.045, 8, 6]} /><meshStandardMaterial color="#b9c8be" metalness={0.7} roughness={0.32} />
      </mesh>)}
    </group>
  )
}

function Tower({ tower, enemies, map, paused }) {
  const target = enemies.find((enemy) => enemy.id === tower.targetId) ?? enemies
    .filter((enemy) => Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= tower.rangePixels)
    .sort((first, second) => second.waveProgress - first.waveProgress)[0]
  const position = mapToWorld(tower, map)

  return (
    <group>
      <mesh position={[position.x, -0.055, position.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[tower.rangePixels * GAME_TO_WORLD_SCALE - 0.025, tower.rangePixels * GAME_TO_WORLD_SCALE, 80]} />
        <meshBasicMaterial color="#e0be70" transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>
      <Turret tower={tower} target={target} map={map} paused={paused} />
    </group>
  )
}

function ShotProjectile({ shot, map, paused, onComplete }) {
  const mesh = useRef()
  const progress = useRef(0)
  const completed = useRef(false)
  const start = mapToWorld({ x: shot.fromX, y: shot.fromY }, map)
  const end = mapToWorld({ x: shot.toX, y: shot.toY }, map)

  useFrame((_, delta) => {
    if (paused || completed.current || !mesh.current) return
    progress.current = Math.min(1, progress.current + delta / 0.24)
    mesh.current.position.set(
      THREE.MathUtils.lerp(start.x, end.x, progress.current),
      0.85,
      THREE.MathUtils.lerp(start.z, end.z, progress.current),
    )
    if (progress.current >= 1) {
      completed.current = true
      onComplete(shot.id)
    }
  })

  return (
    <mesh ref={mesh} position={[start.x, 0.85, start.z]}>
      <sphereGeometry args={[0.095, 8, 6]} />
      <meshBasicMaterial color="#fff2a1" />
    </mesh>
  )
}

function ShotEffects({ shots, map, paused }) {
  const [activeShots, setActiveShots] = useState([])
  const lastSeenId = useRef(0)
  const initialized = useRef(false)

  useEffect(() => {
    if (!shots) return
    if (!initialized.current) {
      initialized.current = true
      lastSeenId.current = Math.max(0, ...shots.map((shot) => shot.id))
      return
    }
    const unseen = shots.filter((shot) => shot.id > lastSeenId.current)
    if (!unseen.length) return
    lastSeenId.current = Math.max(...unseen.map((shot) => shot.id))
    setActiveShots((current) => [...current, ...unseen.map((shot) => ({ ...shot }))].slice(-24))
  }, [shots])

  return activeShots.map((shot) => (
    <ShotProjectile
      key={shot.id}
      shot={shot}
      map={map}
      paused={paused}
      onComplete={(shotId) => setActiveShots((current) => current.filter((entry) => entry.id !== shotId))}
    />
  ))
}

function Battlefield({ map, status, selectedTowerId, preview, onGroundMove, onGroundPlace }) {
  return (
    <>
      <color attach="background" args={["#182a29"]} />
      <fog attach="fog" args={["#182a29", 22, 55]} />
      <ambientLight intensity={1.45} />
      <directionalLight
        position={[-7, 13, -6]}
        intensity={2.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
      />
      <hemisphereLight args={["#d5ebff", "#304036", 0.7]} />
      <Ground map={map} selectedTowerId={selectedTowerId} preview={preview} onGroundMove={onGroundMove} onGroundPlace={onGroundPlace} />
      <TerrainProps map={map} />
      <Road map={map} />
      {status?.baseHealth <= 0
        ? <BaseDestruction map={map} />
        : <Headquarters map={map} baseHealth={status?.baseHealth ?? 100} />}
      {status?.towers.map((tower) => <Tower key={tower.id} tower={tower} enemies={status.enemies} map={map} paused={status.paused} />)}
      {status?.enemies.map((enemy) => <EnemyUnit key={enemy.id} enemy={enemy} map={map} paused={status.paused} />)}
      <ShotEffects shots={status?.shots} map={map} paused={status?.paused ?? false} />
    </>
  )
}

function CameraFraming({ map }) {
  const { camera, size } = useThree()

  useLayoutEffect(() => {
    // R3F configures orthographic frustum bounds in pixels; adapt zoom after mount and resize.
    // oxlint-disable-next-line react/immutability
    camera.zoom = getMapCameraZoom(size.width, size.height, map.width, map.height)
    camera.updateProjectionMatrix()
    camera.lookAt(0, 0, 0)
  }, [camera, map.height, map.width, size.height, size.width])

  return null
}

export default function GameScene({ map, status, selectedTowerId, preview, onGroundMove, onGroundPlace }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      orthographic
      fallback={<p className="scene-fallback">WebGL is unavailable; the 3D battlefield cannot be displayed in this browser.</p>}
      camera={{ position: [0, CAMERA_HEIGHT, CAMERA_DEPTH], near: 0.1, far: 100 }}
    >
      <CameraFraming map={map} />
      <Battlefield
        map={map}
        status={status}
        selectedTowerId={selectedTowerId}
        preview={preview}
        onGroundMove={onGroundMove}
        onGroundPlace={onGroundPlace}
      />
    </Canvas>
  )
}
