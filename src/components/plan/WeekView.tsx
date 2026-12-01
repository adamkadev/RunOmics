'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { PlannedWorkout } from '@/domain/activity/types'
import type { BlockGuideProposal, NumberRange } from '@/domain/coaching/types'
import type { PlanRun } from './planRun'
import type { CrossTrainingEntry } from '@/domain/activity/crossTraining'
import type { PlanPhaseRange } from '@/application/usecases/GetTrainingPlan'
import type { UpcomingRace } from '@/application/usecases/GetGoalsData'
import type { TrainingZonesData } from '@/application/usecases/GetTrainingZones'
import { cardClass } from '@/components/ui/Card'
import { PeriodRow, PeriodTotal } from '@/components/ui/PeriodRow'
import { checkpointCycle } from '@/domain/training/cycleCheckpoint'
import { CHECKPOINT_HREF } from '@/components/checkpoint/checkpointHref'
import { addDays, isoDate } from '@/lib/calendarDate'
import { formatClock, formatDate, formatDateRange, formatPlannedKm, formatRanKm } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import type { PlanCoachingView, PlanPrescriptionView } from './planCoachingView'
import { planWeekTarget } from './weekPlanDays'
import { blockOfWeek, generalBlockWeek, phaseWeek, planPhaseSpans, progressWeek, raceCountdown, segmentFill } from './planPhaseSpans'
import { planRace } from './planRace'
import { agendaDays } from './weekAgenda'
import { AgendaRow } from './PlanDayCard'
import { useCoachWords } from '@/components/coaching/useCoachWords'
import { useSkippedDays } from '@/lib/skippedDays'

function proposalLine(proposal: BlockGuideProposal): string {
  const p = t.plan.phase
  const range = (guide: NumberRange) => `${formatClock(guide.min)}–${formatClock(guide.max)}`
  return p.guideProposal(p.repClass[proposal.repClass], range(proposal.guide), range(proposal.proposedGuide), p.proposalSource[proposal.source])
}

/** Phase over block, its weeks and the 12-week count in one card, the count's line opening the checkpoint. */
function PhaseCard({ phase, name, week, total, progress, today, race, cycle, proposals = [] }: { phase: string | null; name: string; week: number; total: number; progress: number; today: string; race: string | null; cycle: string | null; proposals?: BlockGuideProposal[] }) {
  const p = t.plan.phase
  const weekOf = p.weekOf(total)
  return (
    <section className={cardClass({ padding: 'none', className: 'relative flex flex-col gap-2.5 px-3.5 py-3' })} data-testid="phase-line">
      {phase && (
        <p className="-mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--plan-phase-text)]" data-testid="phase-eyebrow">
          <span aria-hidden className="size-1.5 rounded-full bg-[var(--plan-phase)]" />
          {phase}
        </p>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 className="text-headline text-foreground">{name}</h2>
        <p className="text-xs text-muted-foreground">
          {week === 0 ? p.leadIn : `${weekOf.before} ${week} ${weekOf.after}`}
          {race && ` · ${race}`}
        </p>
      </div>
      <div aria-hidden className="flex gap-[3px]" data-testid="phase-segments">
        {/* Filled to today; the week shown is outlined so a past or coming week reads as itself. */}
        {Array.from({ length: total }, (_, i) => {
          const fill = segmentFill(i, progress, today)
          const viewed = i === week - 1 && week !== progress
          return (
            <span
              key={i}
              data-done={fill === 1 || undefined}
              data-current={i === progress - 1 || undefined}
              data-viewed={viewed || undefined}
              className={cn('relative h-[5px] flex-1 overflow-hidden rounded-full bg-[var(--line-2)]', viewed && 'outline outline-1 outline-offset-1 outline-foreground/70')}
            >
              {fill > 0 && <span className="absolute inset-y-0 left-0 bg-[var(--plan-phase)]" style={{ width: `${fill * 100}%` }} />}
            </span>
          )
        })}
      </div>
      {proposals.map((proposal) => (
        <p key={`${proposal.source}:${proposal.repClass}`} className="text-xs text-muted-foreground" data-testid="phase-proposal">{proposalLine(proposal)}</p>
      ))}
      {cycle && (
        <Link href={CHECKPOINT_HREF} className="hit-44 flex items-center justify-between gap-2 border-t border-border pt-2.5 text-[13px] text-foreground" data-testid="phase-cycle">
          {cycle}
          <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
        </Link>
      )}
    </section>
  )
}

interface Props {
  weekStart: Date
  byDate: Map<string, PlanRun[]>
  byDateOther?: ReadonlyMap<string, CrossTrainingEntry[]>
  byDatePlanned: Map<string, PlannedWorkout>
  byDateCoach?: ReadonlyMap<string, PlanPrescriptionView[]>
  coaching?: PlanCoachingView | null
  today: string
  atPresent: boolean
  onToday: () => void
  onPrevWeek?: () => void
  onNextWeek?: () => void
  canGoForward?: boolean
  planPhaseRanges: PlanPhaseRange[]
  nextRace?: UpcomingRace | null
  trainingZones?: TrainingZonesData | null
  hrZoneBoundsBpm?: readonly number[] | null
  exploreAvailable?: boolean
}

export function WeekView({
  weekStart,
  byDate,
  byDateOther,
  byDatePlanned,
  byDateCoach,
  coaching = null,
  today,
  atPresent,
  onToday,
  onPrevWeek,
  onNextWeek,
  canGoForward = false,
  planPhaseRanges,
  nextRace,
  trainingZones = null,
  hrZoneBoundsBpm = null,
  exploreAvailable = false,
}: Props) {
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => isoDate(addDays(weekStart, i))), [weekStart])
  const firstDay = dates[0]!
  const lastDay = dates[6]!

  const target = useMemo(
    () => planWeekTarget(dates, { byDate, byDatePlanned, byDateCoach: byDateCoach ?? new Map() }, today, null),
    [dates, byDate, byDatePlanned, byDateCoach, today]
  )

  const skipped = useSkippedDays()
  const pastBlock = useMemo(() => {
    if (!coaching) return null
    const shown = blockOfWeek([...(coaching.pastBlocks ?? []), coaching.plan.block], firstDay)
    return shown && shown !== coaching.plan.block ? (shown as { name: string; startDate: string; endDate: string }) : null
  }, [coaching, firstDay])
  const phase = useMemo(() => {
    const week = phaseWeek(planPhaseSpans(coaching, planPhaseRanges), firstDay)
    return coaching ? generalBlockWeek(week, pastBlock ?? coaching.plan.block, firstDay) : week
  }, [coaching, planPhaseRanges, firstDay, pastBlock])
  const words = useCoachWords(coaching !== null)
  const blockName = phase?.span.key === 'general' ? (pastBlock ? pastBlock.name : words?.block.name) || null : null
  const cycleLine = useMemo(() => {
    if (!coaching) return null
    const shownDay = today >= firstDay && today <= lastDay ? today : today < firstDay ? firstDay : lastDay
    const cycle = checkpointCycle(coaching.plan.macrocycleStartDate ?? coaching.plan.block.startDate, shownDay)
    return cycle.mode === 'rolling' || cycle.complete ? null : t.plan.phase.checkpoint(cycle.week, formatDate(cycle.current.end, { style: 'bare', year: 'never' }))
  }, [coaching, today, firstDay, lastDay])
  const race = useMemo(() => {
    const next = planRace(coaching, nextRace, today)
    return next ? raceCountdown(next, today) : null
  }, [coaching, nextRace, today])

  const days = useMemo(
    () => agendaDays(target.days, { byDate, byDatePlanned, byDateCoach }, today, skipped, trainingZones, hrZoneBoundsBpm),
    [target, byDate, byDatePlanned, byDateCoach, today, skipped, trainingZones, hrZoneBoundsBpm],
  )
  const planKm = target.planKm
  const p = t.plan

  return (
    <div className="flex flex-col gap-3">
      {phase && (
        <PhaseCard
          phase={blockName && phase.span.shortName}
          name={blockName ?? phase.span.name}
          week={phase.week}
          total={phase.total}
          progress={progressWeek(phase.span, phase.total, today)}
          today={today}
          race={race}
          cycle={cycleLine}
          proposals={phase.span.key === 'general' && !pastBlock ? words?.block.guideProposals : undefined}
        />
      )}

      <PeriodRow
        // A week that touches this year needs no year: "Dec 28 – Jan 3" across New Year, not both years in full.
        label={formatDateRange(firstDay, lastDay, { year: [firstDay, lastDay].some((d) => d.startsWith(today.slice(0, 4))) ? 'never' : 'auto' })}
        today={atPresent ? null : { label: p.today, onClick: onToday }}
        prevLabel={p.prevPeriod}
        nextLabel={p.nextPeriod}
        onPrev={() => onPrevWeek?.()}
        onNext={() => onNextWeek?.()}
        nextDisabled={!canGoForward}
        total={
          <span data-testid="week-summary">
            {atPresent && target.ranKm === 0 && planKm !== null ? (
              <PeriodTotal done={formatPlannedKm(planKm)} unit={`${t.units.km} ${p.month.plannedWord}`} />
            ) : (
              <PeriodTotal done={formatRanKm(target.ranKm)} of={planKm === null ? null : formatPlannedKm(planKm)} unit={t.units.km} />
            )}
          </span>
        }
      />

      <ul aria-label={p.agenda.label} className={cardClass({ padding: 'none', className: 'overflow-hidden' })} data-testid="week-agenda">
        {days.map((day, i) => (
          <AgendaRow
            key={day.date}
            day={day}
            weekday={p.weekdays[i] ?? ''}
            others={(byDateOther?.get(day.date) ?? []).map((entry) => entry.kind)}
            hrZoneBoundsBpm={hrZoneBoundsBpm}
            exploreAvailable={exploreAvailable}
          />
        ))}
      </ul>
    </div>
  )
}
