import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react'
import type { TrainingStatus } from '@/application/usecases/GetTrainingStatus'
import { STATUS_DELTA_DAYS } from '@/domain/training/status'
import { deltaTone, DELTA_TONE_COLOR, type DeltaMetric } from '@/lib/deltaTone'
import { formatDelta, formatPlannedKm, formatRanKm } from '@/lib/formatters'
import { cardClass } from '@/components/ui/Card'
import { VerdictEyebrow } from '@/components/ui/Verdict'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import type { TodayCoachRead as CoachReadData } from './todayView'

export const loadMetricHref = (metric: 'form' | 'fitness' | 'fatigue') => `/analytics?tab=fitness&metric=${metric}`

function Delta({ metric, delta, current, days }: { metric: DeltaMetric; delta: number; current: number; days: number }) {
  const rounded = Math.round(delta)
  if (rounded === 0) return <span className="text-xs font-medium text-muted-foreground">{t.dashboard.readiness.steady(days)}</span>
  const tone = deltaTone(metric, delta, { value: current })
  const Arrow = rounded > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span data-testid="metric-delta" data-tone={tone} className="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums" style={{ color: DELTA_TONE_COLOR[tone] }}>
      <Arrow size={12} strokeWidth={2} aria-hidden className="shrink-0" />
      {t.dashboard.readiness.deltaWeek(Math.abs(rounded), days)}
    </span>
  )
}

/** The second athlete's card: her week's runs and km, and fitness without a verdict colour. */
export interface WeekNumbers {
  runs: number
  target: number
  km: number
  plannedKm: number | null
}

function Figure({ label, value, sub, testId }: { label: string; value: ReactNode; sub?: ReactNode; testId: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-px" data-testid={testId}>
      <span className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
      <span className="flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap">
        <span className="text-[26px] font-bold leading-tight tabular-nums text-foreground">{value}</span>
        {sub}
      </span>
    </div>
  )
}

function WeekMetrics({ week, status, ruled }: { week: WeekNumbers; status: TrainingStatus; ruled: boolean }) {
  const c = t.dashboard.coachRead
  const delta = Math.round(status.ctlDeltaShown)
  // Before the week's first run its figures would read 0, which her card never shows: the plan stands in.
  const fresh = week.runs === 0
  const Arrow = delta > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <div className={cn('flex flex-col gap-1', ruled && 'border-t border-border pt-2')}>
      <div aria-label={c.weekMetrics} role="group" className="grid grid-cols-3 gap-2" data-testid="coach-read-metrics">
        {fresh ? (
          <Figure label={c.runsPlanned} testId="metric-runs" value={week.target} />
        ) : (
          <Figure
            label={c.runs}
            testId="metric-runs"
            value={
              <>
                {week.runs}
                <span className="text-[13px] font-normal text-muted-foreground"> / {week.target}</span>
              </>
            }
          />
        )}
        {fresh ? (
          week.plannedKm !== null && <Figure label={c.kmPlanned} testId="metric-km" value={formatPlannedKm(week.plannedKm)} />
        ) : (
          <Figure label={c.km} testId="metric-km" value={formatRanKm(week.km)} />
        )}
        <Link href={loadMetricHref('fitness')} data-testid="metric-fitness" className="flex min-h-11 min-w-0 flex-col gap-px rounded-md active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{t.dashboard.readiness.ctl}</span>
          <span className="flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap">
            <span className="text-[26px] font-bold leading-tight tabular-nums text-foreground">{Math.round(status.ctl)}</span>
            {delta === 0 ? (
              <span className="text-xs font-medium text-muted-foreground">{t.dashboard.readiness.steady(STATUS_DELTA_DAYS.fitness)}</span>
            ) : (
              <span data-testid="metric-delta" className="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                <Arrow size={12} strokeWidth={2} aria-hidden className="shrink-0" />
                {t.dashboard.readiness.deltaWeek(Math.abs(delta), STATUS_DELTA_DAYS.fitness)}
              </span>
            )}
          </span>
        </Link>
      </div>
      <Link href={loadMetricHref('form')} data-testid="form-and-load" className="inline-flex min-h-11 items-center gap-0.5 self-start rounded-md text-sm font-medium text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {c.formAndLoad}
        <ChevronRight size={14} strokeWidth={2.2} aria-hidden className="shrink-0" />
      </Link>
    </div>
  )
}

function Metric({ label, metric, value, sub }: { label: string; metric: 'form' | 'fitness' | 'fatigue'; value: ReactNode; sub?: ReactNode }) {
  return (
    <Link
      href={loadMetricHref(metric)}
      data-testid={`metric-${metric}`}
      className="flex min-h-11 min-w-0 flex-col gap-px rounded-md active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
      <span className="flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap">
        <span className="text-[26px] font-bold leading-tight tabular-nums text-foreground">{value}</span>
        {sub}
      </span>
    </Link>
  )
}

export function TodayCoachRead({
  coach,
  status,
  footer,
  week = null,
}: {
  coach: CoachReadData | null
  status: TrainingStatus | null
  footer?: ReactNode
  week?: WeekNumbers | null
}) {
  if (!coach && !status) return null
  const s = t.dashboard.readiness
  const c = t.dashboard.coachRead
  // After a long break form is the break itself, so it gets no number until there is a reading.
  const showForm = status && !status.buildingBack
  return (
    <section className={cardClass({ className: 'flex flex-col gap-2' })} aria-label={t.analytics.cards.coachRead.eyebrow} data-testid="today-coach-read">
      {coach && (
        <>
          <VerdictEyebrow tone={coach.read.tone}>
            {t.analytics.cards.coachRead.eyebrow}
            {coach.state && ` · ${c.state[coach.state]}`}
          </VerdictEyebrow>
          <p className="text-[19px] font-semibold leading-[1.25] text-foreground text-pretty" data-testid="coach-read-headline">
            {coach.read.headline}
          </p>
          {coach.read.note && (
            <p className="text-[15px] leading-[1.35] text-[var(--text-2)] text-pretty" data-testid="coach-read-note">
              {coach.read.note}
            </p>
          )}
          {coach.chips.length > 0 && (
            <ul aria-label={c.drivers} className="flex flex-wrap gap-1.5 text-xs" data-testid="coach-read-chips">
              {coach.chips.map((chip) => (
                <li
                  key={chip.label}
                  data-warn={chip.warn || undefined}
                  className={cn(
                    'rounded-full px-[9px] py-1 tabular-nums',
                    chip.warn ? 'bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-[var(--warn)]' : 'bg-background text-[var(--text-2)]',
                  )}
                >
                  {chip.label}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {status && week && <WeekMetrics week={week} status={status} ruled={!!coach} />}
      {status && !week && (
        <div
          aria-label={c.metrics}
          role="group"
          className={cn('grid gap-2', coach && 'border-t border-border pt-2', showForm ? 'grid-cols-3' : 'grid-cols-2')}
          data-testid="coach-read-metrics"
        >
          {showForm && <Metric label={s.formLabel} metric="form" value={formatDelta(Math.round(status.tsbNow))} />}
          <Metric
            label={s.ctl}
            metric="fitness"
            value={Math.round(status.ctl)}
            sub={<Delta metric="fitness" delta={status.ctlDeltaShown} current={status.ctl} days={STATUS_DELTA_DAYS.fitness} />}
          />
          <Metric
            label={s.atl}
            metric="fatigue"
            value={Math.round(status.atl)}
            sub={<Delta metric="fatigue" delta={status.atlDelta} current={status.atl} days={STATUS_DELTA_DAYS.fatigue} />}
          />
        </div>
      )}
      {footer}
    </section>
  )
}
