import type { AreaIndex } from './coverage'
import { cellIndices, projectX, projectY, unproject } from './grid'

export type LonLat = [number, number]
type Point = [number, number]

/** The planner never picks a via closer to home than this: the runner chose the start, not the vias. */
export const HOME_GUARD_M = 600
/** A run on streets is about this much longer than the straight lines between its points. */
export const STREET_DETOUR = 1.3
/** A chain of close vias zig-zags through blocks and snaps to streets off each cell's centre: a 9 km ask ran 15.5. */
export const SWEEP_DETOUR = 1.8
const DRAWS = 96
/** Two legs closer than this in bearing make an out-and-back. */
const MIN_SPREAD_RAD = Math.PI / 6
const OUT_AND_BACK_COST = 0.5
const OUTSIDE_UNIT_COST = 0.1
/** ORS takes up to 50 points a request; a loop through more than this reads as a zig-zag anyway. */
const MAX_VIAS = 16
/** Streets within this of a via are run on the way to it. */
const VIA_SPACING_M = 300
/** The nearest new streets a seed may open on. */
const OPENING_CHOICES = 3

export interface RoutePlanRequest {
  unitId: string
  /** The point tapped on the map: the loop starts and ends there. */
  origin: LonLat
  home: LonLat | null
  distanceM: number
  seeds: number[]
}

/**
 * `vias[k]` is for `seeds[k]`; an empty list asks for a plain round trip from the origin. A sweep's chain runs past the
 * distance and `firsts[k]` of its vias are asked for first: the rest lengthen a loop the streets made short.
 */
export type RoutePlan = { kind: 'tour'; vias: LonLat[][]; firsts?: number[] } | { kind: 'tooFar'; minKm: number }

interface Cell {
  key: number
  at: Point
}

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** mulberry32: the same seed draws the same vias, so a batch can be asked for again. */
function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tourCost(d: Point, a: Point, b: Point, perimeter: number, cellM: number): number {
  const length = dist(d, a) + dist(a, b) + dist(b, d)
  const cost = Math.abs(length - perimeter) / perimeter
  const ax = a[0] - d[0]
  const ay = a[1] - d[1]
  const bx = b[0] - d[0]
  const by = b[1] - d[1]
  const spread = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by))
  const outAndBack = spread < MIN_SPREAD_RAD && dist(d, a) > cellM && dist(d, b) > cellM
  return outAndBack ? cost + OUT_AND_BACK_COST : cost
}

export function planRoute(index: AreaIndex, visited: ReadonlySet<number>, request: RoutePlanRequest): RoutePlan | null {
  const unitIdx = index.units.findIndex((u) => u.id === request.unitId)
  const unit = index.units[unitIdx]
  if (!unit || unit.runnable.size === 0) return null

  const { proj } = index
  const xy = ([lon, lat]: LonLat): Point => [projectX(proj, lon), projectY(proj, lat)]
  const cellAt = (key: number): Cell => {
    const [i, j] = cellIndices(key)
    return { key, at: [(i + 0.5) * proj.cellM, (j + 0.5) * proj.cellM] }
  }
  const toLonLat = ([x, y]: Point): LonLat => unproject(proj, x, y)

  const departure = xy(request.origin)
  const home = request.home ? xy(request.home) : null
  // Ground already run near home is passed on the way out anyway; a street never run there is the point of the loop.
  const allowed = (cell: Cell) => !home || dist(cell.at, home) >= HOME_GUARD_M || !visited.has(cell.key)
  const inUnit = [...unit.runnable].map(cellAt).filter(allowed)
  if (inUnit.length === 0) return { kind: 'tour', vias: request.seeds.map(() => []) }

  const fresh = inUnit.filter((cell) => !visited.has(cell.key))
  const detour = fresh.length > 0 ? SWEEP_DETOUR : STREET_DETOUR
  const perimeter = request.distanceM / detour
  const reachable = fresh.length > 0 ? fresh : inUnit
  const nearest = Math.min(...reachable.map((cell) => dist(departure, cell.at)))
  if (2 * nearest > perimeter) {
    return { kind: 'tooFar', minKm: Math.ceil(((2 * nearest + 2 * proj.cellM) * detour) / 500) / 2 }
  }

  // New ground around the quartier, for a loop longer than what is left in it.
  const around: Cell[] = []
  for (const [key, owner] of index.runnableUnit) {
    if (owner === unitIdx || visited.has(key)) continue
    const cell = cellAt(key)
    if (dist(departure, cell.at) <= perimeter / 2 && allowed(cell)) around.push(cell)
  }

  if (fresh.length === 0) {
    const vias = request.seeds.map((seed) => twoVias(departure, inUnit, around, perimeter, proj.cellM, random(seed)).map((cell) => toLonLat(cell.at)))
    return { kind: 'tour', vias }
  }
  const reach = request.distanceM / STREET_DETOUR
  const chains = request.seeds.map((seed) => sweep(departure, fresh, around, perimeter, reach, random(seed)))
  return { kind: 'tour', vias: chains.map((chain) => chain.map((cell) => toLonLat(cell.at))), firsts: chains.map((chain) => fitting(departure, chain, perimeter)) }
}

/** How many of the chain's vias a loop through them, back to the start, keeps within `perimeter`; at least one. */
function fitting(departure: Point, chain: readonly Cell[], perimeter: number): number {
  let length = 0
  let at = departure
  let count = 0
  for (const cell of chain) {
    length += dist(at, cell.at)
    at = cell.at
    if (length + dist(at, departure) > perimeter) break
    count += 1
  }
  return Math.max(1, count)
}

/**
 * Through the quartier's streets never run, nearest first, while the loop back still fits `reach`: two random
 * points almost never pass the last scattered streets of a quartier. Its new ground first, then the new ground
 * around it. Each seed opens on another of the nearest streets within `perimeter`, so a batch offers different loops.
 */
function sweep(departure: Point, fresh: readonly Cell[], around: readonly Cell[], perimeter: number, reach: number, next: () => number): Cell[] {
  const chosen: Cell[] = []
  let at = departure
  let length = 0
  for (const pool of [fresh, around]) {
    let left = [...pool]
    while (left.length > 0 && chosen.length < MAX_VIAS) {
      left.sort((a, b) => dist(at, a.at) - dist(at, b.at))
      const fits = (cell: Cell) => dist(at, cell.at) + dist(cell.at, departure) <= perimeter
      const openers = chosen.length === 0 ? left.slice(0, OPENING_CHOICES).filter(fits) : []
      const pick = openers.length > 0 ? openers[Math.floor(next() * openers.length)]! : left[0]!
      const leg = dist(at, pick.at)
      // Out of distance: the loop ends here, rather than skip to ground outside a quartier not yet done.
      if (length + leg + dist(pick.at, departure) > reach) return chosen
      chosen.push(pick)
      length += leg
      at = pick.at
      // The street between two vias is run anyway: the cells it passes need no via of their own.
      left = left.filter((cell) => cell !== pick && dist(cell.at, pick.at) > VIA_SPACING_M)
    }
  }
  return chosen
}

/** A quartier run end to end: two points of it, or one of it and one of the new ground around, at the loop's size. */
function twoVias(departure: Point, inUnit: readonly Cell[], around: readonly Cell[], perimeter: number, cellM: number, next: () => number): Cell[] {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!
  let best: [Cell, Cell] | null = null
  let bestCost = Infinity
  for (let k = 0; k < DRAWS; k++) {
    const a = pick(inUnit)
    const outside = around.length > 0 && next() < 0.5
    const b = outside ? pick(around) : pick(inUnit)
    if (a.key === b.key) continue
    const cost = tourCost(departure, a.at, b.at, perimeter, cellM) + (outside ? OUTSIDE_UNIT_COST : 0)
    if (cost < bestCost) {
      bestCost = cost
      best = [a, b]
    }
  }
  return best ?? [inUnit[0]!]
}
