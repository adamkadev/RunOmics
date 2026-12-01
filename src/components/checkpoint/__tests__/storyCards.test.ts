import { describe, expect, it } from 'vitest'
import type { CycleCheckpoint } from '@/application/usecases/GetCycleCheckpoint'
import { checkpointCycle } from '@/domain/training/cycleCheckpoint'
import { t } from '@/i18n'
import { formatMonthShortYear } from '@/lib/formatters'
import { checkpointView } from '../checkpointView'
import { checkpointStory } from '../storyCards'

const DATA: CycleCheckpoint = {
  cycle: checkpointCycle('2026-10-15', '2026-11-04'),
  generalPreparation: true,
  volume: { kmPerWeek: { previous: 34.3, current: 54.5 }, runsPerWeek: { previous: 4, current: 5 } },
  threshold: { minutesPerWeek: { previous: 30, current: 42 }, guides: [], soFar: null },
  efficiency: null,
  easyHr: null,
  fiveK: { previous: { date: '2026-09-05', seconds: 1_292, vdot: 47 }, current: { date: '2026-11-01', seconds: 1_196, vdot: 50 } },
  vo2max: { previous: { date: '2026-10-01', value: 56.2 }, current: { date: '2026-11-01', value: 58.2 } },
  thresholdPace: null,
  lthr: null,
  restingHr: null,
  ctl: null,
  previousRunWeeks: 12,
}

const story = (data: CycleCheckpoint) => checkpointStory(checkpointView(data, '2026-11-04'))

describe('checkpointStory', () => {
  it('tells the cycle in five cards, where you are first and what comes next last', () => {
    expect(story(DATA).map((card) => card.key)).toEqual(['where', 'speed', 'volume', 'threshold', 'next'])
  })

  it('opens on the week of the cycle and the markers counted', () => {
    const [where] = story(DATA)
    expect(where!.headline).toBe(t.checkpoint.story.weekOf(DATA.cycle.week))
    expect(where!.segments).toEqual({ count: 12, done: DATA.cycle.week })
    expect(where!.summary).toEqual({ good: 5, worse: 0, flat: 0 })
  })

  it('heads speed with the 5K check, struck time beside the new one, the other markers under it', () => {
    const speed = story(DATA).find((card) => card.key === 'speed')!
    expect(speed.headline).toBe(t.checkpoint.story.fiveK('1:36', true))
    expect(speed.figure).toEqual({ before: '21:32', after: '19:56' })
    expect(speed.bars!.before).toBe(1)
    expect(speed.rows.map((row) => [row.label, row.before, row.after])).toEqual([[t.checkpoint.metrics.vo2max, '56.2', '58.2']])
  })

  it('sets the week’s km against the cycle before, the runs under it', () => {
    const volume = story(DATA).find((card) => card.key === 'volume')!
    expect(volume.headline).toBe(t.checkpoint.story.kmWeekAgainst('54.5', '34.3'))
    expect(volume.rows.map((row) => row.key)).toEqual(['runs'])
  })

  it('ends on the weeks to the checkpoint', () => {
    const next = story(DATA).at(-1)!
    expect(next.headline).toBe(t.checkpoint.story.weeksLeft(Math.ceil((Date.parse(DATA.cycle.current.end) - Date.parse('2026-11-04')) / 604_800_000)))
  })

  it('leads her speed card with her best 5 km and her easy pace when no 5K check was run', () => {
    const highlight = { ...DATA, threshold: null, fiveK: null, bestFiveK: { date: '2026-11-01', seconds: 1_980, fasterBefore: '2026-01-10' }, easyPaceTrend: { from: 540, to: 525 } }
    const speed = story(highlight).find((card) => card.key === 'speed')!
    expect(speed.headline).toBe(t.checkpoint.story.bestFiveKSince(formatMonthShortYear('2026-01-10')))
    expect(speed.rows.map((row) => [row.key, row.before, row.after])).toEqual([['bestFiveK', null, '33:00'], ['easyPace', '9:00', '8:45'], ['vo2max', '56.2', '58.2']])
    expect(story({ ...highlight, bestFiveK: { date: '2026-11-01', seconds: 1_980, fasterBefore: null } }).find((card) => card.key === 'speed')!.headline).toBe(t.checkpoint.story.bestFiveK)
    expect(story({ ...highlight, bestFiveK: null }).find((card) => card.key === 'speed')!.headline).toBe(t.checkpoint.story.markers)
  })

  it('keeps the 5K check leading when there is one', () => {
    const speed = story({ ...DATA, bestFiveK: { date: '2026-11-01', seconds: 1_196, fasterBefore: null }, easyPaceTrend: { from: 300, to: 290 } }).find((card) => card.key === 'speed')!
    expect(speed.headline).toBe(t.checkpoint.story.fiveK('1:36', true))
  })

  it('skips the cards a sparse deployment has nothing for', () => {
    const sparse = story({ ...DATA, threshold: null, fiveK: null, vo2max: null, previousRunWeeks: 2 })
    expect(sparse.map((card) => card.key)).toEqual(['where', 'volume', 'next'])
    expect(sparse[1]!.headline).toBe(t.checkpoint.story.kmWeek('54.5'))
    expect(sparse[1]!.figure).toBeNull()
  })
})
