'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { weeklyTargetKm, type WeekTarget } from '@/domain/training/weekTarget'
import { formatRanKm, formatPlannedKm } from '@/lib/formatters'
import { useToday } from '@/lib/useToday'
import { useSkippedDays } from '@/lib/skippedDays'
import type { SkipReason } from '@/domain/wellness/checkIn'
import { cardClass } from '@/components/ui/Card'
import { cn } from '@/lib/utils'
import { weekStripDays, type WeekStripDay } from './weekStrip'
import { t } from '@/i18n'

const TRACK_PX = 90
const MAX_BAR_PX = 66
const MIN_BAR_PX = 8

interface Bar {
  day: WeekStripDay
  /** In px. */
  height: number
  label: string | null
}

export function thisWeekBars(target: WeekTarget, today: string, kinds: Record<string, string>, skipped: ReadonlyMap<string, SkipReason> = new Map()): Bar[] {
  // A missed day marked skipped in Plan is a rest day here.
  const strip = weekStripDays(target.days, today, kinds).map((day) => (day.state === 'missed' && skipped.has(day.date) ? { ...day, state: 'rest' as const } : day))
  const peak = Math.max(1, ...target.days.map((day) => Math.max(day.ranKm, day.plannedKm ?? 0)))
  const px = (km: number) => Math.max(MIN_BAR_PX, Math.round((km / peak) * MAX_BAR_PX))
  return target.days.map((source, i) => {
    const day = strip[i]!
    // A day without a run draws nothing: a stub would read as a very short run.
    if (day.state === 'rest') return { day, height: 0, label: null }
    if (day.state === 'done') return source.runs > 0 ? { day, height: px(source.ranKm), label: formatPlannedKm(source.ranKm) } : { day, height: 0, label: null }
    const km = source.plannedKm ?? 0
    // A missed day keeps its km over the amber bar, so it says what was missed.
    return { day, height: px(km), label: km > 0 ? formatPlannedKm(km) : null }
  })
}

function barStyle({ day, height }: Bar): CSSProperties {
  switch (day.state) {
    case 'rest':
      return { height: 4, background: 'var(--line-2)', borderRadius: 2 }
    case 'done':
      return { height, background: day.color, borderRadius: 8 }
    case 'missed':
      return { height, border: '1.5px dashed var(--warn)', borderRadius: 8 }
    default:
      return {
        height,
        border: `1.5px dashed ${day.color}`,
        borderRadius: 8,
      }
  }
}

export function ThisWeekCard({
  target,
  today: serverToday,
  sessionKinds = {},
  summary = 'km',
}: {
  target: WeekTarget
  today: string
  sessionKinds?: Record<string, string>
  /** "3 runs · 12.1 km" in place of the km against the week's target. */
  summary?: 'km' | 'runs'
}) {
  const s = t.dashboard.thisWeek
  const today = useToday(serverToday)
  const skipped = useSkippedDays()
  const bars = thisWeekBars(target, today, sessionKinds, skipped)
  const targetKm = weeklyTargetKm(target)
  const runs = target.days.reduce((sum, day) => sum + day.runs, 0)

  return (
    // The card opens Plan › Week; a missed bar opens its own day, above it.
    <section className={cardClass({ className: 'relative flex flex-col gap-3.5' })} data-testid="this-week-card">
      <Link href="/plan?view=week" aria-label={t.plan.openPlanner} className="absolute inset-0 rounded-[24px] active:bg-[var(--fill-4)]" data-testid="this-week-link" />
      <div className="pointer-events-none relative flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 className="text-headline text-foreground">{s.title}</h2>
        {summary === 'runs' ? (
          runs > 0 && (
            <p className="text-sm tabular-nums" data-testid="week-runs">
              <b className="font-semibold text-foreground">{s.runs(runs)}</b> <span className="text-muted-foreground">· {formatRanKm(target.ranKm)} {t.units.km}</span>
            </p>
          )
        ) : target.ranKm === 0 && targetKm !== null ? (
          <p className="text-sm tabular-nums text-text-2" data-testid="week-in-progress">
            <b className="font-semibold text-foreground">{formatPlannedKm(targetKm)}</b> {t.units.km} · <span className="text-accent-text">{t.plan.month.plannedWord}</span>
          </p>
        ) : (
          <p className="text-sm tabular-nums text-muted-foreground">
            <b className="font-semibold text-foreground">{formatRanKm(target.ranKm)}</b>
            {targetKm !== null ? ` / ${formatPlannedKm(targetKm)} ${t.units.km}` : ` ${t.units.km}`}
          </p>
        )}
      </div>

      <ul className="pointer-events-none relative grid grid-cols-7 items-end gap-2" style={{ height: TRACK_PX }} data-testid="week-bars">
        {bars.map((bar) => {
          const isMissed = bar.day.state === 'missed'
          const content = (
            <>
              {bar.label && (
                <span
                  aria-hidden
                  className={cn('text-center text-xs font-semibold tabular-nums', isMissed ? 'text-[var(--warn)]' : bar.day.state === 'planned' ? 'text-muted-foreground' : 'text-foreground')}
                >
                  {bar.label}
                </span>
              )}
              <span aria-hidden className="relative box-border block" data-state={bar.day.state} data-testid="week-bar" style={barStyle(bar)}>
                {bar.day.isToday && bar.day.state === 'planned' && (
                  <span className="absolute inset-0 rounded-[3.5px] opacity-[0.12]" data-testid="today-tint" style={{ background: bar.day.color }} />
                )}
              </span>
            </>
          )
          return (
            <li key={bar.day.date} aria-label={isMissed ? undefined : bar.day.label} className="flex min-w-0 flex-col items-stretch gap-1">
              {isMissed ? (
                <Link
                  href={`/plan?date=${bar.day.date}`}
                  aria-label={bar.day.label}
                  className="pointer-events-auto flex flex-col items-stretch gap-1 active:opacity-70"
                  data-testid="missed-bar-link"
                >
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          )
        })}
      </ul>

      <div aria-hidden className="pointer-events-none relative grid grid-cols-7 justify-items-center gap-2 text-[13px] text-[var(--axis-text)]">
        {bars.map(({ day }) => (
          <span
            key={day.date}
            className={cn(
              // Today: 20 pt, its ring 28 across.
              'box-border flex size-7 items-center justify-center rounded-full',
              day.isToday && 'size-5 state-today my-1 font-semibold text-accent-text',
              day.idle && 'opacity-40',
            )}
          >
            {day.letter}
          </span>
        ))}
      </div>

    </section>
  )
}
