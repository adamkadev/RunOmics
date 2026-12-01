import { describe, expect, it } from 'vitest'
import type { WeeklyTrendPoint } from '@/application/usecases/GetAnalyticsData'
import { t } from '@/i18n'
import { formatKm } from '@/lib/formatters'
import type { AnalyticsBoardData } from '../AnalyticsClient'
import type { WeekRow } from '../analyticsView'
import { fitnessWeek, intensityDescribed, intensityRead, tabRead, volumeRead } from '../coachReadTabs'

const s = t.analytics.cards.coachRead

function point(km: number, longestKm: number, zones: Record<number, number> = { 2: 3600 }): WeeklyTrendPoint {
  return {
    date: '', label: '', distanceKm: km, sessionCount: 4, easyPace: 350, hardPace: 290, ef: null, efAdjusted: null, apparentTempC: null,
    easyAvgHr: null, hardAvgHr: null, cadenceSpm: null, groundContactMs: null, verticalOscillationMm: null, verticalRatioPct: null,
    strideLengthM: null, avgRpe: null, aer: null, ana: null, zoneSeconds: zones, longestKm, longestDate: null, runs: 4, durationSeconds: 3600,
    thresholdSessions: 0, intervalSessions: 0,
  } as WeeklyTrendPoint
}

/** Finished weeks of `km` against `planKm`, then the week under way. */
function rows(weeks: { km: number; planKm: number | null; longestKm: number; zones?: Record<number, number> }[]): WeekRow[] {
  return weeks.map((w, i) => ({ week: `2026-0${(i % 9) + 1}-01`, km: w.km, planKm: w.planKm, current: i === weeks.length - 1, point: point(w.km, w.longestKm, w.zones) }))
}

const data = { ytd: null, plan: [], missed: [] } as unknown as AnalyticsBoardData

describe('the Volume read', () => {
  it('reads weeks on plan as good news', () => {
    const read = volumeRead(data, rows([...Array(4)].map(() => ({ km: 40, planKm: 40, longestKm: 12 })).concat({ km: 10, planKm: 40, longestKm: 10 })), true)!
    expect(read).toMatchObject({ tone: 'pos', headline: s.volumeTab.onPlan })
  })

  it('reads a plan mostly not run as a caution', () => {
    const read = volumeRead(data, rows([...Array(4)].map((_, i) => ({ km: i ? 20 : 40, planKm: 40, longestKm: 6 })).concat({ km: 0, planKm: 40, longestKm: 0 })), true)!
    expect(read).toMatchObject({ tone: 'warn', headline: s.volumeTab.underPlan })
  })

  // The week under way is never "over": its first runs are all of its distance so far.
  it('leads with a long run over 35% of its week when it is a pattern, not the week under way', () => {
    const read = volumeRead(data, rows([
      { km: 30, planKm: null, longestKm: 14 },
      { km: 30, planKm: null, longestKm: 14 },
      { km: 30, planKm: null, longestKm: 8 },
      { km: 10, planKm: null, longestKm: 10 },
    ]), true)!
    expect(read).toMatchObject({ tone: 'warn', headline: s.volumeTab.longRunOver(2, 3) })
    // Worse first: the long run, then the level average.
    expect(read.rows.map((r) => r.trend)).toEqual(['declining', 'flat'])
  })
})

// Missed sessions that came together, 3 or more in 7 days, are part of the Volume case, never its claim.
describe('missed sessions in the Volume read', () => {
  const weeks = rows([...Array(4)].map(() => ({ km: 40, planKm: 40, longestKm: 12 })).concat({ km: 10, planKm: 40, longestKm: 10 }))
  const without = volumeRead(data, weeks, true)!

  it('names a stretch of them as a case against, and keeps its headline', () => {
    const read = volumeRead({ ...data, missed: ['2026-02-02', '2026-02-03', '2026-02-05', '2026-04-20'] }, weeks, true)!
    expect(read).toMatchObject({ tone: without.tone, headline: without.headline })
    // Worse first; the lone miss of April is no stretch.
    expect(read.rows[0]).toEqual({ trend: 'declining', text: s.volumeTab.missedRow(3, 'Feb 2', 'Feb 5') })
    expect(read.rows).toHaveLength(without.rows.length + 1)
  })

  it('counts every stretch and dates the last', () => {
    const missed = ['2026-02-02', '2026-02-03', '2026-02-05', '2026-03-02', '2026-03-03', '2026-03-04']
    expect(volumeRead({ ...data, missed }, weeks, true)!.rows[0]!.text).toBe(s.volumeTab.missedRows(6, 2, 'Mar 2', 'Mar 4'))
  })

  it('leaves out stretches outside its period', () => {
    expect(volumeRead({ ...data, missed: ['2025-12-01', '2025-12-02', '2025-12-03'] }, weeks, true)).toEqual(without)
  })
})

describe('the Intensity read', () => {
  it('reads the one easy / moderate / hard verdict Analytics and Athlete share', () => {
    const tooModerate = intensityRead(data, rows([{ km: 30, planKm: null, longestKm: 10, zones: { 2: 7000, 3: 2000, 4: 1000 } }]))!
    expect(tooModerate).toMatchObject({ tone: 'warn', headline: s.intensityTab.tooModerate(20) })
    const inRange = intensityRead(data, rows([{ km: 30, planKm: null, longestKm: 10, zones: { 2: 9000, 3: 500, 4: 500 } }]))!
    expect(inRange).toMatchObject({ tone: 'pos', headline: s.intensityTab.inRange(90) })
    expect(inRange.rows[0]!.text).toBe(s.intensityTab.splitRow(90, 5, 5))
  })
})

describe("the second athlete's reads", () => {
  const c = t.dashboard.coachRead.comeback
  const load = [...Array(10)].map((_, i) => ({ date: `2026-11-${String(20 + i).padStart(2, '0')}`, ctl: 20 + i, atl: 60 }))
  const weeks = [{ ...point(17, 5), date: '2026-11-23', runs: 4 }]
  const board = { ...data, load, weeks, loads: [], recovery: [], nights: [], predictions: [], threshold: [] } as unknown as AnalyticsBoardData
  const days = { start: '2026-11-02', end: '2026-11-29', live: true } as never

  it('reads fitness over the seven days to the window end', () => {
    expect(fitnessWeek(load, '2026-11-29')).toBe(7)
    expect(fitnessWeek(load, '2026-11-01')).toBeNull()
  })

  it('gives the Load, Performance and Volume tabs the regularity read, never a warning', () => {
    for (const tab of ['fitness', 'performance', 'volume'] as const) {
      const read = tabRead({ tab, data: board, today: '2026-11-29', period: '4w', days, rows: [], live: true, runTarget: 2 })!
      expect(read).toEqual({ tone: 'pos', headline: c.fitness(7), rows: [] })
    }
    const flat = { ...board, load: load.map((d) => ({ ...d, ctl: 20 })) }
    expect(tabRead({ tab: 'volume', data: flat, today: '2026-11-29', period: '4w', days: null, rows: [], live: true, runTarget: 2 })!.headline).toBe(c.runs(4))
    expect(tabRead({ tab: 'volume', data: flat, today: '2026-11-29', period: '4w', days: null, rows: [], live: false, runTarget: 2 })).toEqual({ tone: 'muted', headline: c.steady, rows: [] })
  })

  it('describes her Intensity by time per zone and grades nothing', () => {
    const weekRows = rows([{ km: 20, planKm: null, longestKm: 6, zones: { 2: 3600, 3: 5400, 4: 1800 } }])
    const read = intensityDescribed(weekRows)!
    expect(read.tone).toBe('muted')
    const hours = (h: number) => t.analytics.cards.period.hours(formatKm(h, 1))
    expect(read.headline).toBe(s.intensityTab.byZone([s.intensityTab.timeIn(hours(1), 'Z1–Z2'), s.intensityTab.timeIn(hours(1.5), 'Z3'), s.intensityTab.timeIn(`30 ${t.units.min}`, 'Z4–Z5')].join(', ')))
    expect(tabRead({ tab: 'health', data: board, today: '2026-11-29', period: '12w', days: null, rows: weekRows, live: true, runTarget: 2 })).toEqual(read)
    expect(intensityRead(data, weekRows)!.tone).toBe('warn')
  })
})
