import type { PlannedWorkout } from '@/domain/activity/types'
import type { SkipReason } from '@/domain/wellness/checkIn'
import type { WeekTargetDayState } from '@/domain/training/weekTarget'
import type { TrainingZonesData } from '@/application/usecases/GetTrainingZones'
import { WALK_PACE_FLOOR_SEC_PER_KM } from '@/domain/coaching/sessionDistance'
import { sessionHrCapBpm } from '@/domain/training/hrTarget'
import { isGenericName, namedType, sessionLabel } from '@/lib/activityTitle'
import { formatClock, formatDuration, formatDurationWords, formatPlannedKm, formatRanKm, formatWeekday } from '@/lib/formatters'
import { t } from '@/i18n'
import type { PlanRun } from './planRun'
import type { PlanPrescriptionView } from './planCoachingView'
import { coachWorkoutView, plannedWorkoutView, type PlanWorkoutView } from './planWorkoutView'
import { dayKind, type DayKind } from './sessionKind'
import { sessionTitle } from './sessionTitle'
import { stepLength } from './workoutSteps'
import { effortPace } from './sessionPace'
import { sessionParts, stepSeconds, workoutSummary } from './workoutSummary'

/** `moved`: the session was run on another day, whose row carries the run. */
type AgendaState = 'done' | 'planned' | 'missed' | 'skipped' | 'rest' | 'moved'

export interface AgendaDay {
  date: string
  isToday: boolean
  state: AgendaState
  kind: DayKind | null
  title: string
  detail: string | null
  acts: PlanRun[]
  workouts: PlanWorkoutView[]
  ranOn: string | null
  standsFor: string | null
  skipReason: SkipReason | null
}

interface AgendaMaps {
  byDate: ReadonlyMap<string, PlanRun[]>
  byDatePlanned: ReadonlyMap<string, PlannedWorkout>
  byDateCoach?: ReadonlyMap<string, PlanPrescriptionView[]>
}

export function dayWorkouts(date: string, { byDatePlanned, byDateCoach }: AgendaMaps, trainingZones: TrainingZonesData | null): PlanWorkoutView[] {
  const plan = byDatePlanned.get(date) ?? null
  const coach = (byDateCoach?.get(date) ?? []).filter((v) => v.state !== 'cancelled')
  if (coach.length > 0) return coach.map((view) => coachWorkoutView(view, trainingZones, coach.length === 1 ? plan : null))
  return plan ? [plannedWorkoutView(plan, trainingZones)] : []
}

/** "16 km · 1 h 35 · HR ≤ 163". */
export function plannedLine(workout: PlanWorkoutView, hrZoneBoundsBpm: readonly number[] | null): string {
  const summary = workoutSummary(workout)
  const cap = sessionHrCapBpm(workout.hr, hrZoneBoundsBpm)
  return [
    summary.distanceM ? `${formatPlannedKm(summary.distanceM / 1000)} ${t.units.km}` : null,
    summary.durationSeconds ? formatDurationWords(summary.durationSeconds) : null,
    cap !== null ? t.plan.agenda.hrCap(cap) : null,
  ].filter(Boolean).join(' · ')
}

export const workoutTitle = (workout: PlanWorkoutView) => sessionLabel(workoutSummary(workout).title)

function runTitle(run: PlanRun, byDatePlanned: ReadonlyMap<string, PlannedWorkout>): string {
  if (run.description && run.description !== t.activityTypes[run.type]) return run.description
  return sessionTitle(byDatePlanned.get(run.date)?.name, run.type) ?? t.activityTypes[run.type]
}

/** A run that kept a generic name ("Easy", the watch's) takes its session's; one named for another kind keeps its own. */
function doneTitle(run: PlanRun, session: PlanWorkoutView | null, byDatePlanned: ReadonlyMap<string, PlannedWorkout>): string {
  const own = sessionLabel(runTitle(run, byDatePlanned))
  const generic = !!session && isGenericName(own) && (namedType(run.description) ?? run.type) === run.type
  return generic ? workoutTitle(session) : own
}

export function agendaDays(
  days: readonly WeekTargetDayState[],
  maps: AgendaMaps,
  today: string,
  skipped: ReadonlyMap<string, SkipReason>,
  trainingZones: TrainingZonesData | null,
  hrZoneBoundsBpm: readonly number[] | null,
): AgendaDay[] {
  return days.map((day) => {
    const acts = maps.byDate.get(day.date) ?? []
    const workouts = dayWorkouts(day.date, maps, trainingZones)
    const session = workouts[0] ?? (day.standsFor ? (dayWorkouts(day.standsFor, maps, trainingZones)[0] ?? null) : null)
    const kind = dayKind(day.date, acts, maps.byDatePlanned, maps.byDateCoach)
    const skipReason = day.state === 'missed' ? (skipped.get(day.date) ?? null) : null
    const state: AgendaState = skipReason ? 'skipped' : day.state
    const base = { date: day.date, isToday: day.date === today, kind, acts, workouts, ranOn: day.ranOn ?? null, standsFor: day.standsFor ?? null, skipReason }
    if (acts.length > 0) {
      const km = acts.reduce((sum, a) => sum + a.distanceKm, 0)
      const seconds = acts.reduce((sum, a) => sum + a.durationSeconds, 0)
      const standsFor = day.standsFor ? t.plan.dayCard.standsFor(formatWeekday(day.standsFor, true)) : null
      return { ...base, state: 'done', title: doneTitle(acts[0]!, session, maps.byDatePlanned), detail: [`${formatRanKm(km)} ${t.units.km}`, seconds > 0 ? formatDuration(seconds) : null, standsFor].filter(Boolean).join(' · ') }
    }
    if (session && workouts.length > 0 && day.ranOn) {
      return { ...base, state: 'moved', title: workoutTitle(session), detail: t.plan.dayCard.ranOn(formatWeekday(day.ranOn, true)) }
    }
    if (session && workouts.length > 0) {
      const detail = skipReason ? t.plan.dayCard.skippedFor(t.plan.dayCard.skipReasons[skipReason]) : plannedLine(session, hrZoneBoundsBpm)
      return { ...base, state, title: workoutTitle(session), detail: detail || null }
    }
    return { ...base, state: 'rest', title: t.plan.agenda.rest, detail: null }
  })
}

interface TargetLine {
  lead: string
  pace: string
  tail: string
}

const range = ([low, high]: [number, number]) => `${formatClock(low)}–${formatClock(high)}`

/** "Reps at 4:27–4:35 /km, 2′ easy jog between.": the one pace a session is run to, and its breaks. */
export function targetLine(workout: PlanWorkoutView, kind: DayKind): TargetLine | null {
  const a = t.plan.agenda
  const steps = (workout.structure ?? []).filter((step, i, list) => !(i === list.length - 1 && step.kind === 'recovery'))
  const { body, reps, strides } = sessionParts(steps)
  const repPace = !strides ? reps[0]?.paceSecPerKm : undefined
  const lead = kind.kind === 'quality' ? a.repsAt : a.runAt
  if (repPace) {
    const recovery = steps.find((step) => step.kind === 'recovery')
    const walk = recovery ? (recovery.paceSecPerKm ? recovery.paceSecPerKm[0] >= WALK_PACE_FLOOR_SEC_PER_KM : kind.kind === 'easy') : false
    const tail = recovery ? (walk ? a.walkBetween : a.jogBetween)(stepLength(stepSeconds(recovery))) : a.end
    return { lead, pace: t.plan.row.pace(range(repPace)), tail }
  }
  const main = body?.paceSecPerKm ?? workoutSummary(workout).paces[0]?.pace
  if (main) return { lead: a.runAt, pace: t.plan.row.pace(range(main)), tail: a.end }
  const effort = effortPace(workout.effort)
  return effort ? { lead: a.runAt, pace: effort, tail: a.end } : null
}
