import { describe, it, expect } from 'vitest'
import { buildReplayScene, drawReplay, durationMark, formatClock, REPLAY_CUES, replayClock, replaySeconds, replayStatus } from '../homeRunsDraw'
import { encodeIntegers, encodePolyline } from '../polyline'

const labels = { title: '', subtitle: '', running: (n: number, of: number) => `${n} of ${of} out`, finished: () => '', histogram: 'by duration', elapsed: 'elapsed', minutes: (n: number) => `${n} min` }

describe('replayClock', () => {
  it('reads hours and minutes only', () => {
    expect(replayClock(0)).toBe('0:00')
    expect(replayClock(1441)).toBe('0:24')
    expect(replayClock(6060)).toBe('1:41')
  })
})

describe('formatClock', () => {
  it('reads hours, minutes and seconds', () => {
    expect(formatClock(0)).toBe('0:00:00')
    expect(formatClock(3725.9)).toBe('1:02:05')
  })
})

describe('replaySeconds', () => {
  it('holds on zero through the opening beat and reaches the longest run when the runs end', () => {
    expect(replaySeconds(0, 3600)).toBe(0)
    expect(replaySeconds(REPLAY_CUES.start, 3600)).toBe(0)
    expect(replaySeconds(REPLAY_CUES.run, 3600)).toBeCloseTo(3600)
    expect(replaySeconds(REPLAY_CUES.end, 3600)).toBeCloseTo(3600)
  })
})

describe('buildReplayScene', () => {
  const runs = [
    { track: encodePolyline([[6.1, 49.6], [6.12, 49.61]]), times: encodeIntegers([0, 600]), durationSeconds: 600 },
    { track: encodePolyline([[6.1, 49.6], [6.11, 49.62]]), times: encodeIntegers([0, 1200]), durationSeconds: 1200 },
  ]

  it('puts the shared start inside the box and rebuilds the times from their steps', () => {
    const scene = buildReplayScene(runs, { accent: '#ff7a1a', font: 'sans-serif', labels })
    const [x, y] = scene.runs[0]!.xy

    expect(x).toBeGreaterThanOrEqual(0)
    expect(x).toBeLessThanOrEqual(1)
    expect(y).toBeGreaterThanOrEqual(0)
    expect(y).toBeLessThanOrEqual(1)
    expect(scene.runs[1]!.times).toEqual([0, 1200])
    expect(scene.maxSeconds).toBe(1200)
    expect(scene.binStart).toBe(600)
    expect(scene.binCount).toBe(1)
  })

  it('labels the finish-time bars and the timer, and counts the runs still out of all of them in ink', () => {
    const scene = buildReplayScene(runs, { accent: '#ff7a1a', font: 'sans-serif', labels })
    const texts: { text: string; fill: unknown }[] = []
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, key) => (key === 'fillText' ? (text: string) => texts.push({ text, fill: target.fillStyle }) : key in target ? target[key as string] : () => ({ addColorStop: () => {} })),
      set: (target, key, value) => ((target[key as string] = value), true),
    }) as unknown as CanvasRenderingContext2D
    drawReplay(ctx, scene, 300, 1080, 1920)

    expect(texts.map((t) => t.text)).toEqual(expect.arrayContaining(['by duration', 'elapsed', '10 min', '20 min']))
    expect(texts.find((t) => t.text === '2 of 2 out')?.fill).toBe('#ffffff')
  })

  it('draws the runs alone on the page, the page floating its own text', () => {
    const scene = buildReplayScene(runs, { accent: '#ff7a1a', font: 'sans-serif', labels: { ...labels, title: 'Home runs' } })
    const texts: string[] = []
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, key) => (key === 'fillText' ? (text: string) => texts.push(text) : key in target ? target[key as string] : () => ({ addColorStop: () => {} })),
      set: (target, key, value) => ((target[key as string] = value), true),
    }) as unknown as CanvasRenderingContext2D
    drawReplay(ctx, scene, 300, 1080, 1920, 'page')

    expect(texts).toEqual([])
  })

  it('counts the runs still out and the finish-time bars for the page', () => {
    const scene = buildReplayScene(runs, { accent: '#ff7a1a', font: 'sans-serif', labels })
    const status = replayStatus(scene, 300)

    expect(status.running + status.finished).toBe(runs.length)
    expect(status.all.reduce((a, b) => a + b, 0)).toBe(runs.length)
    expect(status.done.reduce((a, b) => a + b, 0)).toBe(status.finished)
  })

  it('marks a bar under an hour in minutes and past it as a clock', () => {
    expect(durationMark(1200, (n) => `${n} min`)).toBe('20 min')
    expect(durationMark(6060, (n) => `${n} min`)).toBe('1:41')
  })
})
