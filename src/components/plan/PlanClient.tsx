'use client'

import { useMemo, useState } from 'react'
import type { PlannedWorkout } from '@/domain/activity/types'
import type { PlanRun } from './planRun'
import type { CrossTrainingEntry } from '@/domain/activity/crossTraining'
import type { PlanPhaseRange } from '@/application/usecases/GetTrainingPlan'
import type { UpcomingRace } from '@/application/usecases/GetGoalsData'
import type { TrainingZonesData } from '@/application/usecases/GetTrainingZones'
import type { PlanCoachingView, PlanPrescriptionView } from './planCoachingView'
import type { ReturnProgress } from '@/application/usecases/GetReturnProgress'
import { ReturnProgressCard } from './ReturnProgressCard'
import { lastPlannedDate } from './blockLifecycle'
import { WeekView } from './WeekView'
import { MonthView } from './MonthView'
import { addDays, isoDate, startOfWeek } from '@/lib/calendarDate'
import { useSwipeNavigation } from '@/lib/useSwipeNavigation'
import { useToday } from '@/lib/useToday'
import { useUrlParam } from '@/lib/useUrlParam'
import { CalendarDays, Calendar } from 'lucide-react'
import { GLASS_CIRCLE, GlassLayers, glassClass } from '@/components/ui/GlassSurface'
import { PageHeader } from '@/components/layout/PageHeader'
import { t } from '@/i18n'

interface Props {
  activities: PlanRun[]
  crossTraining?: CrossTrainingEntry[]
  plannedWorkouts: PlannedWorkout[]
  planPhaseRanges: PlanPhaseRange[]
  nextRace: UpcomingRace | null
  trainingZones: TrainingZonesData | null
  hrZoneBoundsBpm: readonly number[] | null
  coaching: PlanCoachingView | null
  returnProgress?: ReturnProgress | null
  /** "YYYY-MM" to the Goals page's km for that month; empty without a distance goal. */
  monthKmGoals?: Readonly<Record<string, number>>
  /** The date the page was prerendered on; see useToday. */
  today: string
  exploreAvailable?: boolean
}

type ViewMode = 'week' | 'month'

/** A real calendar day ("2026-02-31" is not), else null. */
export function planDateParam(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  return isoDate(new Date(`${value}T00:00:00`)) === value ? value : null
}

const monthKeyOf = (date: string) => date.slice(0, 7)

/** No `?date=` is today, following it over midnight; no `?view=` is the week. */
export function PlanClient({ activities, crossTraining = [], plannedWorkouts, planPhaseRanges, nextRace, trainingZones, hrZoneBoundsBpm, coaching, returnProgress = null, monthKmGoals = {}, today: serverToday, exploreAvailable = false }: Props) {
  const today = useToday(serverToday)
  const [viewParam, setViewParam] = useUrlParam('view')
  const [dateParam, setDateParam] = useUrlParam('date')
  const mode: ViewMode = viewParam === 'month' ? 'month' : 'week'
  const selectedDate = planDateParam(dateParam) ?? today
  const weekStart = useMemo(() => startOfWeek(new Date(`${selectedDate}T00:00:00`)), [selectedDate])
  // null: the selected day's month.
  const [pagedMonth, setPagedMonth] = useState<string | null>(null)
  const monthKey = pagedMonth ?? monthKeyOf(selectedDate)
  const year = Number(monthKey.slice(0, 4))
  const month = Number(monthKey.slice(5, 7)) - 1
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')

  function setMode(next: ViewMode) {
    setPagedMonth(null)
    setViewParam(next === 'week' ? null : next)
  }

  function selectDate(date: string) {
    setDateParam(date === today ? null : date)
  }

  const byDate = useMemo(() => {
    const map = new Map<string, PlanRun[]>()
    for (const a of activities) {
      const list = map.get(a.date) ?? []
      list.push(a)
      map.set(a.date, list)
    }
    return map
  }, [activities])

  const byDateOther = useMemo(() => {
    const map = new Map<string, CrossTrainingEntry[]>()
    for (const entry of crossTraining) map.set(entry.date, [...(map.get(entry.date) ?? []), entry])
    return map
  }, [crossTraining])

  const byDatePlanned = useMemo(() => {
    const map = new Map<string, PlannedWorkout>()
    for (const p of plannedWorkouts) map.set(p.date, p)
    return map
  }, [plannedWorkouts])

  const byDateCoach = useMemo(() => {
    const map = new Map<string, PlanPrescriptionView[]>()
    for (const view of [...(coaching?.pastWorkouts ?? []), ...(coaching?.workouts ?? [])]) map.set(view.prescription.date, [...(map.get(view.prescription.date) ?? []), view])
    return map
  }, [coaching])

  // The watch's calendar counts too: a deployment with no coach plan still has sessions ahead of this week.
  const lastPlanned = useMemo(
    () => lastPlannedDate(coaching, [...plannedWorkouts.map((p) => p.date), ...(coaching?.workouts ?? []).map((v) => v.prescription.date)]),
    [coaching, plannedWorkouts]
  )
  const thisWeek = isoDate(startOfWeek(new Date(`${today}T00:00:00`)))
  const atPresent = mode === 'week' ? isoDate(weekStart) === thisWeek : monthKey === monthKeyOf(today)
  const beforePresent = mode === 'week' ? isoDate(weekStart) < thisWeek : monthKey < monthKeyOf(today)
  // Forward stops at the plan's last week or month from wherever the athlete is: past it, every day read as rest.
  const canGoForward =
    beforePresent || (lastPlanned ? (mode === 'week' ? isoDate(addDays(weekStart, 6)) < lastPlanned : monthKey < lastPlanned.slice(0, 7)) : false)

  function shift(delta: number) {
    setDirection(delta > 0 ? 'forward' : 'backward')
    if (mode === 'week') {
      const monday = isoDate(addDays(weekStart, delta * 7))
      const next = isoDate(addDays(new Date(`${selectedDate}T00:00:00`), delta * 7))
      selectDate(monday === thisWeek ? today : next)
    } else {
      const d = new Date(year, month + delta, 1)
      setPagedMonth(monthKeyOf(isoDate(d)))
    }
  }

  function goToday() {
    setDirection(selectedDate < today ? 'forward' : 'backward')
    setPagedMonth(null)
    setDateParam(null)
  }

  function openWeekAt(date: string) {
    setDirection('forward')
    setPagedMonth(null)
    selectDate(date)
    setViewParam(null)
  }

  const swipeHandlers = useSwipeNavigation(() => shift(-1), () => shift(1), { canNext: canGoForward })

  return (
    <div className="flex flex-col gap-3 pb-14 lg:pb-0">
      <PageHeader
        title={t.pages.plan.title}
        action={
          <button
            type="button"
            onClick={() => setMode(mode === 'week' ? 'month' : 'week')}
            aria-label={mode === 'week' ? t.plan.agenda.monthView : t.plan.agenda.weekView}
            aria-pressed={mode === 'month'}
            // Names the icon it shows, so the compact bar draws the same one once the header scrolls away.
            data-bar-action={mode === 'week' ? 'calendar-month' : 'calendar-week'}
            data-testid="plan-calendar"
            className={glassClass('bar', GLASS_CIRCLE)}
          >
            <GlassLayers />
            {mode === 'week' ? <CalendarDays size={20} strokeWidth={1.8} aria-hidden="true" /> : <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />}
          </button>
        }
      />

      <div
        key={mode === 'week' ? `week:${isoDate(weekStart)}` : `month:${monthKey}`}
        className="overflow-hidden"
        style={{ animation: `var(--animate-cal-${direction})` }}
        {...swipeHandlers}
      >
        {mode === 'week' ? (
          <WeekView
            weekStart={weekStart}
            byDate={byDate}
            byDateOther={byDateOther}
            byDatePlanned={byDatePlanned}
            byDateCoach={byDateCoach}
            today={today}
            atPresent={atPresent}
            onToday={goToday}
            onPrevWeek={() => shift(-1)}
            onNextWeek={() => shift(1)}
            canGoForward={canGoForward}
            planPhaseRanges={planPhaseRanges}
            nextRace={nextRace}
            trainingZones={trainingZones}
            hrZoneBoundsBpm={hrZoneBoundsBpm}
            coaching={coaching}
            exploreAvailable={exploreAvailable}
          />
        ) : (
          <MonthView
            year={year}
            month={month}
            byDate={byDate}
            byDatePlanned={byDatePlanned}
            byDateCoach={byDateCoach}
            coaching={coaching}
            planPhaseRanges={planPhaseRanges}
            goalKm={monthKmGoals[monthKey] ?? null}
            today={today}
            atPresent={atPresent}
            onToday={goToday}
            onSelectDay={openWeekAt}
            onPrev={() => shift(-1)}
            onNext={() => shift(1)}
            canGoForward={canGoForward}
          />
        )}
      </div>

      {returnProgress && <ReturnProgressCard progress={returnProgress} today={today} />}
    </div>
  )
}
