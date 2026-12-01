import { describe, expect, it } from 'vitest'
import type { WorkoutStep } from '@/domain/activity/types'
import { t } from '@/i18n'
import { comebackRead, withWrittenVerdict, driverChips, returnBlock, returnHighlight, stepBars, stepLabels } from '../todayView'
import { carriesStopSignal } from '@/domain/coaching/stopSignals'

const RUN_WALK: WorkoutStep[] = [
  { kind: 'warmup', minutes: 5 },
  { kind: 'effort', minutes: 8, rep: 1 },
  { kind: 'recovery', minutes: 2, rep: 1 },
  { kind: 'effort', minutes: 8, rep: 2 },
  { kind: 'recovery', minutes: 2, rep: 2 },
  { kind: 'effort', minutes: 8, rep: 3 },
  { kind: 'cooldown', minutes: 5 },
]

describe('todayView', () => {
  it('draws each step to its length, the running tall', () => {
    expect(stepBars(RUN_WALK).map((bar) => [bar.seconds, bar.tall])).toEqual([
      [300, false], [480, true], [120, false], [480, true], [120, false], [480, true], [300, false],
    ])
  })

  it('labels warm-up, the reps and cool-down', () => {
    const s = t.dashboard.sessionFirst.steps
    expect(stepLabels(RUN_WALK, 'run/walk')).toEqual([`5′ ${s.warmup}`, '3 × 8′', `5′ ${s.cooldown}`])
  })

  it('names a single block of running by the session', () => {
    const steps: WorkoutStep[] = [{ kind: 'warmup', minutes: 5 }, { kind: 'effort', minutes: 30 }, { kind: 'cooldown', minutes: 5 }]
    expect(stepLabels(steps, 'easy run')[1]).toBe('30′ easy run')
  })

  it('counts the block\'s sessions run, a cancelled one not set', () => {
    expect(returnBlock(['completed', 'completed', 'missed', 'prescribed', 'cancelled'])).toEqual({ done: 2, of: 4 })
    expect(returnBlock(['cancelled'])).toBeNull()
  })

  it('names the day of a highlight within the week, and nothing without one', () => {
    const line = returnHighlight({ key: 'nonstop5k', date: '2026-11-28', activityId: 'a' }, '2026-11-29')
    expect(line).toContain(t.returnProgress.milestones.nonstop5k)
    expect(line?.charAt(0)).toBe(line?.charAt(0).toLocaleUpperCase())
    expect(returnHighlight(null, '2026-11-29')).toBeNull()
  })

  it('puts the drivers out of range first, and none without readings', () => {
    const window = { start: '2026-11-02', end: '2026-11-29', days: 28, live: true }
    expect(driverChips({ recovery: [], nights: [] }, window)).toEqual([])
    const nights = Array.from({ length: 28 }, (_, i) => ({ date: `2026-11-${String(i + 2).padStart(2, '0')}`, asleepMinutes: i === 27 ? 300 : 480 }))
    const chips = driverChips({ recovery: [], nights }, window)
    expect(chips).toHaveLength(1)
    expect(chips[0]).toMatchObject({ warn: true })
    expect(chips[0]!.label).toContain(t.analytics.cards.loadCompact.sleep)
  })
})

describe('comebackRead', () => {
  const c = t.dashboard.coachRead.comeback

  it('names the fitness gained, first', () => {
    expect(comebackRead(4.2, 4, 2)).toEqual({ read: { tone: 'pos', headline: c.fitness(4), rows: [] }, state: 'comeback', chips: [] })
  })

  it("names the week's runs once they reach the target, else stays steady", () => {
    expect(comebackRead(0.3, 2, 2).read.headline).toBe(c.runs(2))
    expect(comebackRead(-2, 1, 2).read).toEqual({ tone: 'muted', headline: c.steady, rows: [] })
    expect(comebackRead(null, 0, 2).read.headline).toBe(c.steady)
  })

  it('never warns about load', () => {
    for (const read of [comebackRead(5, 0, 2), comebackRead(0, 3, 2), comebackRead(0, 0, 2)]) {
      expect(read.read.tone).not.toBe('warn')
      expect(carriesStopSignal(read.read.headline)).toBe(false)
    }
  })

  it('labels the read with the week once the return is over', () => {
    expect(comebackRead(0, 4, 2, 'week')).toEqual({ read: { tone: 'pos', headline: c.runs(4), rows: [] }, state: 'week', chips: [] })
    expect(t.dashboard.coachRead.state.week).not.toMatch(/reprise|back/i)
  })
})

describe('withWrittenVerdict', () => {
  const read = (tone: 'pos' | 'muted' | 'warn') => ({ read: { tone, headline: 'Load in range.', rows: [] }, state: 'in' as const, chips: [] })
  const written = { headline: 'Steady work is paying off', body: 'Keep the long run easy.' }

  it('writes the day in its own words on a calm day', () => {
    expect(withWrittenVerdict(read('muted'), written)!.read).toEqual({ tone: 'muted', headline: written.headline, note: written.body, rows: [] })
  })

  it('keeps the rule sentence on a warning, and without a written verdict', () => {
    expect(withWrittenVerdict(read('warn'), written)!.read.headline).toBe('Load in range.')
    expect(withWrittenVerdict(read('pos'), null)!.read.headline).toBe('Load in range.')
    expect(withWrittenVerdict(null, written)).toBeNull()
  })
})
