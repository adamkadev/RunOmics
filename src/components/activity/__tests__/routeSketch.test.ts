import { describe, expect, it } from 'vitest'
import { routeSketch } from '../routeSketch'

const PADDING = { top: 56, right: 24, bottom: 56, left: 24 }
const points = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])])

describe('routeSketch', () => {
  it('fits the route inside the padded frame, centred, north up', () => {
    const sketch = routeSketch([[6.0, 49.1], [6.3, 49.1], [6.3, 49.12]], 375, 300, PADDING)!
    const xy = points(sketch.d)
    const xs = xy.map(([x]) => x!)
    const ys = xy.map(([, y]) => y!)
    expect(Math.min(...xs)).toBeCloseTo(24, 0)
    expect(Math.max(...xs)).toBeCloseTo(351, 0)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(56)
    expect(Math.max(...ys)).toBeLessThanOrEqual(244)
    expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(150, 0)
    expect(xy[2]![1]).toBeLessThan(xy[1]![1]!)
    expect(sketch.start[0]).toBeCloseTo(xy[0]![0]!, 0)
  })

  it('stops zooming at the map’s cap, so a short route is drawn small', () => {
    const sketch = routeSketch([[6.1, 49.1], [6.10001, 49.1]], 375, 300, PADDING)!
    const [first, second] = points(sketch.d)
    expect(second![0]! - first![0]!).toBeLessThan(2)
  })

  it('draws nothing for a single point or an unsized frame', () => {
    expect(routeSketch([[6.1, 49.1]], 375, 300, PADDING)).toBeNull()
    expect(routeSketch([[6.1, 49.1], [6.2, 49.2]], 0, 300, PADDING)).toBeNull()
  })
})
