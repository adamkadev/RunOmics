import { describe, expect, it } from 'vitest'
import type { WorkoutStep } from '@/domain/activity/types'
import { t } from '@/i18n'
import type { PlanWorkoutView } from '../planWorkoutView'
import type { DayKind } from '../sessionKind'
import { targetLine } from '../weekAgenda'

const view = (structure: WorkoutStep[] | null, effort: string | null = null): PlanWorkoutView => ({
  key: 'w',
  date: '2026-11-28',
  title: 'Session',
  duration: null,
  distanceM: null,
  effort,
  target: null,
  description: null,
  notes: [],
  structure,
  hr: null,
  activityId: null,
})

const QUALITY: DayKind = { type: 'Threshold', kind: 'quality', color: 'var(--zone-4)', text: 'var(--zone-4-text)' }
const EASY: DayKind = { type: 'Base', kind: 'easy', color: 'var(--zone-2)', text: 'var(--zone-2-text)' }

describe('targetLine', () => {
  it('gives the rep pace and the jog between reps', () => {
    const steps: WorkoutStep[] = [
      { kind: 'warmup', minutes: 15 },
      ...[1, 2, 3].flatMap((rep): WorkoutStep[] => [{ kind: 'effort', minutes: 6, rep, paceSecPerKm: [267, 275] }, { kind: 'recovery', minutes: 2 }]),
      { kind: 'cooldown', minutes: 10 },
    ]
    expect(targetLine(view(steps), QUALITY)).toEqual({ lead: t.plan.agenda.repsAt, pace: '4:27–4:35 /km', tail: t.plan.agenda.jogBetween(t.plan.steps.minutes(2)) })
  })

  it('calls a run/walk break a walk, with no warning in it', () => {
    const steps: WorkoutStep[] = [1, 2, 3].flatMap((rep): WorkoutStep[] => [{ kind: 'effort', minutes: 8, rep, paceSecPerKm: [470, 525] }, { kind: 'recovery', minutes: 1 }])
    expect(targetLine(view(steps), EASY)).toEqual({ lead: t.plan.agenda.runAt, pace: '7:50–8:45 /km', tail: t.plan.agenda.walkBetween(t.plan.steps.minutes(1)) })
  })

  it('reads a one-step session’s pace from its effort line, and says nothing without one', () => {
    expect(targetLine(view(null, 'Z2 easy · 5:30-6:24 /km'), EASY)).toEqual({ lead: t.plan.agenda.runAt, pace: '5:30–6:24 /km', tail: t.plan.agenda.end })
    expect(targetLine(view(null), EASY)).toBeNull()
  })
})
