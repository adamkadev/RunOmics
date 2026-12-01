import type { WorkoutStep } from '@/domain/activity/types'
import type { AnalyticsBoardData } from '@/components/analytics/AnalyticsClient'
import { loadRead, regularityRead, type TabRead } from '@/components/analytics/coachReadTabs'
import { dayWindow, formView, type DayWindow } from '@/components/analytics/analyticsView'
import { loadCoachHeadline, loadTrendView, loadTrendYMax, overnightView, recoveryView } from '@/components/analytics/loadRecoveryView'
import { stepSeconds } from '@/components/plan/workoutSummary'
import { formatDate, formatDurationWords, formatWeekdayLong } from '@/lib/formatters'
import { addDays, isoDate } from '@/lib/calendarDate'
import type { ReturnMilestone } from '@/domain/training/returnProgress'
import { t } from '@/i18n'

/** Analytics › Load opens on four weeks, so Today reads the same window. */
const LOAD_PERIOD = '4w'

type LoadInputs = Pick<AnalyticsBoardData, 'load' | 'loads' | 'recovery' | 'nights'>

export type CoachState = keyof typeof t.dashboard.coachRead.state

export interface DriverChip {
  label: string
  warn: boolean
}

export interface TodayCoachRead {
  read: TabRead
  state: CoachState | null
  chips: DriverChip[]
}

function stateOf(data: LoadInputs, today: string, window: DayWindow): CoachState | null {
  const trend = loadTrendView(data.loads, window, loadTrendYMax(data.loads, today))
  const form = formView(data.load, window)
  const tired = !!form && (form.band === 'tired' || form.bars.filter((bar) => bar.band === 'tired').length * 2 > form.bars.length)
  const head = loadCoachHeadline(trend, recoveryView(data.recovery, window), tired)
  return head?.kind ?? trend?.state ?? null
}

export function driverChips(data: Pick<LoadInputs, 'recovery' | 'nights'>, window: DayWindow): DriverChip[] {
  const c = t.analytics.cards.loadCompact
  const rhr = recoveryView(data.recovery, window)?.restingHr
  const night = overnightView(data.nights, window)
  const chips: DriverChip[] = []
  if (rhr) chips.push({ label: `${c.restingHr} ${rhr.now}${rhr.side === 'high' ? ' ↑' : rhr.side === 'low' ? ' ↓' : ''}`, warn: rhr.side === 'high' })
  if (night?.sleep) chips.push({ label: `${c.sleep} ${formatDurationWords(night.sleep.last * 60)}`, warn: night.sleep.short })
  if (night?.hrv) chips.push({ label: `${c.hrv} ${night.hrv.now} ${t.units.ms}`, warn: night.hrv.side === 'low' })
  return chips.sort((a, b) => Number(b.warn) - Number(a.warn))
}

/** The Load tab's own coach read, so Today and Analytics can never say different things. */
export function todayCoachRead(data: LoadInputs, today: string): TodayCoachRead | null {
  const window = dayWindow(today, LOAD_PERIOD)
  // loadRead reads only the load series and resting HR of the board.
  const read = loadRead(data as AnalyticsBoardData, today, window, LOAD_PERIOD)
  if (!read) return null
  return { read, state: stateOf(data, today, window), chips: driverChips(data, window) }
}

/** Against a small base the Load read would only warn; the second athlete keeps this read once her return is over. */
export function comebackRead(fitnessDelta: number | null, runs: number, target: number, state: 'comeback' | 'week' = 'comeback'): TodayCoachRead {
  return { read: regularityRead(fitnessDelta, runs, target), state, chips: [] }
}

/**
 * The day's written verdict in the read's words, on a day the read raises no warning: a warning keeps the rule's
 * sentence, so Today and Analytics never say different things when it matters.
 */
export function withWrittenVerdict(coach: TodayCoachRead | null, written: { headline: string; body: string } | null): TodayCoachRead | null {
  if (!coach || !written || coach.read.tone === 'warn') return coach
  return { ...coach, read: { ...coach.read, headline: written.headline, note: written.body } }
}

export interface StepBar {
  seconds: number
  tall: boolean
}

export function stepBars(steps: readonly WorkoutStep[]): StepBar[] {
  return steps.map((step) => ({ seconds: stepSeconds(step), tall: step.kind === 'effort' }))
}

const minutes = (seconds: number) => `${Math.round(seconds / 60)}′`

/** Warm-up, the running between, cool-down: "5′ warm-up · 3 × 8′ · 5′ cool-down". */
export function stepLabels(steps: readonly WorkoutStep[], main: string): string[] {
  const s = t.dashboard.sessionFirst.steps
  const labels: string[] = []
  let i = 0
  while (i < steps.length) {
    const step = steps[i]!
    if (step.kind === 'warmup' || step.kind === 'cooldown') {
      labels.push(`${minutes(stepSeconds(step))} ${s[step.kind]}`)
      i++
      continue
    }
    const run: WorkoutStep[] = []
    while (i < steps.length && (steps[i]!.kind === 'effort' || steps[i]!.kind === 'recovery')) run.push(steps[i++]!)
    const efforts = run.filter((r) => r.kind === 'effort')
    if (efforts.length === 1) labels.push(`${minutes(stepSeconds(efforts[0]!))} ${main}`)
    else if (efforts.length > 1) labels.push(`${efforts.length} × ${minutes(stepSeconds(efforts[0]!))}`)
  }
  return labels
}

export interface ReturnBlock {
  done: number
  of: number
}

/** Sessions the coach set in the block and how many were run; none when the block has no session. */
export function returnBlock(states: readonly string[]): ReturnBlock | null {
  const set = states.filter((state) => state !== 'cancelled')
  if (set.length === 0) return null
  return { done: set.filter((state) => state === 'completed').length, of: set.length }
}

/** Within a week the day is named ("Saturday"), past it the date. */
export function returnHighlight(milestone: ReturnMilestone | null | undefined, today: string): string | null {
  if (!milestone) return null
  const weekAgo = isoDate(addDays(new Date(`${today}T00:00:00`), -6))
  const when = milestone.date >= weekAgo ? formatWeekdayLong(milestone.date) : formatDate(milestone.date, { style: 'bare', year: 'never' })
  return t.dashboard.returnCard.highlight(when.charAt(0).toLocaleUpperCase(t.locale) + when.slice(1), t.returnProgress.milestones[milestone.key])
}
