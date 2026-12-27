export const GAME_TO_WORLD_SCALE = 0.025
export const CAMERA_HEIGHT = 27
export const CAMERA_DEPTH = 17
const CAMERA_FIT_MARGIN = 1.04

export function getMapCameraZoom(viewportWidth, viewportHeight, mapWidth, mapHeight) {
  const projectedMapHeight = mapHeight * GAME_TO_WORLD_SCALE * CAMERA_HEIGHT / Math.hypot(CAMERA_HEIGHT, CAMERA_DEPTH)
  const horizontalZoom = viewportWidth / (mapWidth * GAME_TO_WORLD_SCALE * CAMERA_FIT_MARGIN)
  const verticalZoom = viewportHeight / (projectedMapHeight * CAMERA_FIT_MARGIN)
  return Math.min(horizontalZoom, verticalZoom)
}

export function mapToWorld(point, map) {
  return {
    x: (point.x - map.width / 2) * GAME_TO_WORLD_SCALE,
    z: (point.y - map.height / 2) * GAME_TO_WORLD_SCALE,
  }
}

export function worldToMap(point, map) {
  return {
    x: point.x / GAME_TO_WORLD_SCALE + map.width / 2,
    y: point.z / GAME_TO_WORLD_SCALE + map.height / 2,
  }
}
