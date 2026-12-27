import assert from "node:assert/strict"
import test from "node:test"
import { GAME_TO_WORLD_SCALE, getMapCameraZoom, mapToWorld, worldToMap } from "./gameCoordinates.js"

const map = { width: 960, height: 640 }

test("map center maps to the Three.js world origin", () => {
  assert.deepEqual(mapToWorld({ x: 480, y: 320 }, map), { x: 0, z: 0 })
})

test("map coordinates round-trip through the ground plane", () => {
  const mapPoint = { x: 160, y: 560 }
  const worldPoint = mapToWorld(mapPoint, map)
  assert.deepEqual(worldToMap(worldPoint, map), mapPoint)
})

test("map up/down orientation is preserved in world z", () => {
  assert.ok(mapToWorld({ x: 480, y: 0 }, map).z < 0)
  assert.ok(mapToWorld({ x: 480, y: 640 }, map).z > 0)
})

test("orthographic zoom fills a wide canvas while keeping the full map visible", () => {
  const viewportWidth = 1440
  const viewportHeight = 900
  const zoom = getMapCameraZoom(viewportWidth, viewportHeight, map.width, map.height)

  assert.equal(viewportWidth / zoom, map.width * GAME_TO_WORLD_SCALE * 1.04)
  assert.ok(viewportHeight / zoom > map.height * GAME_TO_WORLD_SCALE * 0.84)
  assert.ok(zoom > 1)
})

test("orthographic zoom fits the projected map height when the canvas is wide", () => {
  const viewportWidth = 1800
  const viewportHeight = 900
  const zoom = getMapCameraZoom(viewportWidth, viewportHeight, map.width, map.height)
  const projectedMapHeight = map.height * GAME_TO_WORLD_SCALE * 27 / Math.hypot(27, 17)

  assert.equal(viewportHeight / zoom, projectedMapHeight * 1.04)
  assert.ok(viewportWidth / zoom > map.width * GAME_TO_WORLD_SCALE)
})
