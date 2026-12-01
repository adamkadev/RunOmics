import { describe, it, expect } from 'vitest'
import { buildAreaIndex } from '../coverage'
import { projectX, projectY } from '../grid'
import { HOME_GUARD_M, STREET_DETOUR, SWEEP_DETOUR, planRoute, type LonLat, type RoutePlan } from '../routePlan'
import { PROJ, areaFile, at, cells, rect, unit } from './areaFixture'

const index = buildAreaIndex(
  areaFile([
    unit('test-home', 'Home', rect(0, 0, 1500, 1500), cells(0, 9, 0, 9)),
    unit('test-mid', 'Mid', rect(1500, 0, 3000, 1500), cells(10, 19, 0, 9)),
    unit('test-far', 'Far', rect(3000, 0, 4500, 1500), cells(20, 29, 0, 9)),
  ]),
)
const NONE: ReadonlySet<number> = new Set()
const HOME = at(300, 300)
const SEEDS = [1, 2, 3, 4, 5]

const metres = ([lon, lat]: LonLat): [number, number] => [projectX(PROJ, lon), projectY(PROJ, lat)]
const between = (a: LonLat, b: LonLat) => {
  const [ax, ay] = metres(a)
  const [bx, by] = metres(b)
  return Math.hypot(ax - bx, ay - by)
}

function tour(plan: RoutePlan | null) {
  if (plan?.kind !== 'tour') throw new Error(`expected a tour, got ${JSON.stringify(plan)}`)
  return plan
}

describe('planRoute', () => {
  const loopM = (origin: LonLat, vias: LonLat[]) =>
    [origin, ...vias, origin].slice(1).reduce((sum, point, k, rest) => sum + between(k === 0 ? origin : rest[k - 1]!, point), 0) * STREET_DETOUR

  it('sweeps the quartier through its streets never run, nearest first, within the distance asked', () => {
    const origin = at(2250, 750)
    const plan = tour(planRoute(index, NONE, { unitId: 'test-far', origin, home: HOME, distanceM: 6000, seeds: SEEDS }))
    for (const vias of plan.vias) {
      expect(vias.length).toBeGreaterThan(2)
      expect(metres(vias[0]!)[0]).toBeGreaterThan(3000)
      expect(loopM(origin, vias)).toBeLessThanOrEqual(6000)
    }
    expect(new Set(plan.vias.map((v) => JSON.stringify(v))).size).toBeGreaterThan(1)
    expect(planRoute(index, NONE, { unitId: 'test-far', origin, home: HOME, distanceM: 6000, seeds: SEEDS })).toEqual(plan)
  })

  it('asks first for the start of the chain that fits the sweep detour, the rest kept to lengthen a short loop', () => {
    const origin = at(2250, 750)
    const plan = tour(planRoute(index, NONE, { unitId: 'test-far', origin, home: HOME, distanceM: 6000, seeds: SEEDS }))
    expect(plan.firsts).toHaveLength(SEEDS.length)
    plan.vias.forEach((vias, k) => {
      const first = plan.firsts![k]!
      expect(first).toBeGreaterThanOrEqual(1)
      expect(first).toBeLessThan(vias.length)
      expect((loopM(origin, vias.slice(0, first)) / STREET_DETOUR) * SWEEP_DETOUR).toBeLessThanOrEqual(6000)
    })
  })

  it('sends a via near home only to a street never run', () => {
    const visited = new Set(cells(0, 9, 0, 9, [[1, 1]]))
    const plan = tour(planRoute(index, visited, { unitId: 'test-home', origin: at(2250, 750), home: HOME, distanceM: 8000, seeds: SEEDS }))
    for (const via of plan.vias.flat()) {
      const [x, y] = metres(via)
      const run = !(Math.floor(x / 150) === 1 && Math.floor(y / 150) === 1)
      if (run) expect(between(via, HOME)).toBeGreaterThanOrEqual(HOME_GUARD_M)
    }
    expect(plan.vias.flat().some((via) => metres(via).map((m) => Math.floor(m / 150)).join(',') === '1,1')).toBe(true)
  })

  it("goes for the quartier's last streets never run", () => {
    const visited = new Set(cells(20, 29, 0, 9, [[25, 5], [28, 2]]))
    const plan = tour(planRoute(index, visited, { unitId: 'test-far', origin: at(2250, 750), home: HOME, distanceM: 8000, seeds: SEEDS }))
    for (const vias of plan.vias) {
      const reached = vias.map((v) => metres(v).map((m) => Math.floor(m / 150)).join(','))
      expect(reached).toEqual(expect.arrayContaining(['25,5', '28,2']))
    }
  })

  it('keeps to the quartier while it has new ground, and reaches past it once it has none', () => {
    const origin = at(2250, 750)
    const short = tour(planRoute(index, NONE, { unitId: 'test-far', origin, home: HOME, distanceM: 5000, seeds: SEEDS }))
    for (const via of short.vias.flat()) expect(metres(via)[0]).toBeGreaterThanOrEqual(3000)
    const visited = new Set(cells(20, 29, 0, 9, [[20, 5]]))
    const long = tour(planRoute(index, visited, { unitId: 'test-far', origin, home: HOME, distanceM: 6000, seeds: SEEDS }))
    for (const vias of long.vias) expect(vias.some((via) => metres(via)[0] < 3000)).toBe(true)
  })

  it('says how far a loop must be when the quartier is out of reach, and that distance reaches it', () => {
    const origin = at(450, 750)
    const ask = (distanceM: number) => planRoute(index, NONE, { unitId: 'test-far', origin, home: at(450, 1650), distanceM, seeds: SEEDS })
    const tooFar = ask(3000)
    expect(tooFar).toEqual({ kind: 'tooFar', minKm: expect.any(Number) })
    const minKm = (tooFar as { minKm: number }).minKm
    expect(minKm % 0.5).toBe(0)
    expect(tour(ask(minKm * 1000)).vias[0]!.length).toBeGreaterThan(0)
  })

  it('is null for an unknown unit', () => {
    expect(planRoute(index, NONE, { unitId: 'nope', origin: HOME, home: HOME, distanceM: 6000, seeds: SEEDS })).toBeNull()
  })
})
