import type { CameraPadding } from '@/lib/routeFrame'

/** MapLibre's tile size: the world is 512 px wide at zoom 0. */
const WORLD_PX = 512

function mercator([lon, lat]: [number, number]): [number, number] {
  const phi = (Math.max(Math.min(lat, 85.0511), -85.0511) * Math.PI) / 180
  return [(lon + 180) / 360, (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2]
}

interface RouteSketch {
  d: string
  start: [number, number]
}

/** The route framed as MapLibre's fitBounds frames it, so the drawn line lies where the tiles' line will. */
export function routeSketch(route: [number, number][], width: number, height: number, padding: CameraPadding, maxZoom = 15): RouteSketch | null {
  if (route.length < 2 || width <= 0 || height <= 0) return null
  const points = route.map(mercator)
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const availW = Math.max(width - padding.left - padding.right, 1)
  const availH = Math.max(height - padding.top - padding.bottom, 1)
  const maxScale = WORLD_PX * 2 ** maxZoom
  const scale = Math.min(maxX > minX ? availW / (maxX - minX) : maxScale, maxY > minY ? availH / (maxY - minY) : maxScale, maxScale)
  const cx = padding.left + availW / 2
  const cy = padding.top + availH / 2
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  const at = ([x, y]: [number, number]): [number, number] => [cx + (x - midX) * scale, cy + (y - midY) * scale]
  const projected = points.map(at)
  const d = projected.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return { d, start: projected[0]! }
}
