'use client'

import Link from 'next/link'
import { Trophy, ArrowRight, Calendar } from 'lucide-react'
import { EYEBROW_CLASS, SectionDivider } from '@/components/ui/SectionLabel'
import { cardClass } from '@/components/ui/Card'
import type { YearData } from '@/application/usecases/GetGoalsData'
import { formatDuration, formatDate, formatKm, formatPace } from '@/lib/formatters'
import { Unit } from '@/components/ui/Stat'
import { MonthlyVolumeChart } from './MonthlyVolumeChart'
import { SeasonTimeline, type SeasonBlock } from './SeasonTimeline'
import { shortDist } from './shortDistance'
import { t } from '@/i18n'
import { OutcomePill } from './OutcomePill'
import { cn } from '@/lib/utils'

const TITLE = 'text-[15px] font-semibold text-foreground'

function GoalStat({ value, of, caption, color, testId }: { value: string; of?: string; caption: string; color?: string; testId: string }) {
  return (
    <p className="flex min-w-0 flex-col">
      <span className="tabular-nums">
        <b className="text-[26px] font-bold leading-tight" style={{ color: color ?? 'var(--foreground)' }} data-testid={testId}>{value}</b>
        {of && <span className="text-muted-foreground">{of}</span>}
      </span>
      <span className="whitespace-nowrap text-xs text-muted-foreground">{caption}</span>
    </p>
  )
}

interface Props {
  yearData: YearData
  today: string
  block?: SeasonBlock | null
}

export function YearView({ yearData, today, block = null }: Props) {
  const { goals, pbs, upcomingRaces, totalDistanceKm, projection, monthlyGoals } = yearData
  const p = t.goals.projection

  const annualDistanceKm = goals?.annualDistanceKm ?? 0
  const pctOf = (km: number) => (annualDistanceKm > 0 ? Math.min((km / annualDistanceKm) * 100, 100) : 0)
  const annualProgress = pctOf(totalDistanceKm)
  const projectedPercent = projection && annualDistanceKm > 0 ? pctOf(projection.projectedYearKm) : null
  // deltaKm arrives absolute and `status` can be on track above the goal, so the sign comes from the projection.
  const signedDeltaKm = projection ? projection.projectedYearKm - annualDistanceKm : 0
  // A projection is not a result: ink, unless it falls short of the goal.
  const projectionColor = signedDeltaKm < 0 ? 'var(--warn)' : 'var(--foreground)'
  const reachedByKm = annualDistanceKm > 0 && totalDistanceKm >= annualDistanceKm ? Math.round(totalDistanceKm - annualDistanceKm) : null
  const hasRaceDistanceCards = (goals?.targets.length ?? 0) > 0 || upcomingRaces.length > 0
  // A year not yet started has nothing to show against its goal.
  const notStarted = yearData.year > Number(today.slice(0, 4)) && totalDistanceKm === 0
  const leftKm = annualDistanceKm > 0 && reachedByKm === null ? Math.round(annualDistanceKm - totalDistanceKm) : null
  const yearOver = yearData.year < Number(today.slice(0, 4))

  return (
    <div className="flex flex-col gap-3">
      {goals && !notStarted && (
        <section className={cardClass({ className: 'flex flex-col gap-2.5' })} data-testid="goal-card">
          <h2 className={cn(EYEBROW_CLASS, 'text-muted-foreground')}>{t.goals.distanceGoal}</h2>
          <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
            <span className="text-[40px] font-bold leading-none tracking-[-0.02em] tabular-nums text-foreground">
              {/* No count-up: a frame mid-way would read 1,040 of a 1,116 year beside "+116 km". */}
              {formatKm(totalDistanceKm)}
            </span>
            <span className="text-[17px] font-medium text-[var(--text-2)]">{t.goals.ofKm(formatKm(annualDistanceKm))}</span>
            {reachedByKm !== null && <OutcomePill tone="pos" className="self-center">{t.goals.reached(formatKm(reachedByKm))}</OutcomePill>}
          </p>
          <div
            className="relative h-2 rounded-[4px] bg-[var(--line-2)]"
            role="img"
            aria-label={projection ? p.projected(formatKm(projection.projectedYearKm)) : t.goals.ofKm(formatKm(annualDistanceKm))}
          >
            <span className="absolute inset-y-0 left-0 rounded-[4px] bg-[var(--data-done)]" data-testid="goal-fill" style={{ width: `${annualProgress}%` }} />
            {projectedPercent !== null && projectedPercent > annualProgress && (
              <span
                data-testid="goal-projection"
                className="absolute inset-y-0 box-border rounded-r-[4px] border-[1.5px] border-dashed border-[var(--data-done)]"
                style={{ left: `${annualProgress}%`, width: `${projectedPercent - annualProgress}%` }}
              />
            )}
          </div>
          {(leftKm !== null || projection) && (
            <div className="grid grid-cols-3 gap-2 border-t border-border pt-2.5" data-testid="goal-stats">
              {leftKm !== null && <GoalStat value={formatKm(leftKm)} caption={yearOver ? p.short : p.toGo} testId="goal-left" />}
              {projection && (
                <GoalStat value={formatKm(projection.projectedYearKm)} caption={p.projectedCaption} color={projectionColor} testId="projection-verdict" />
              )}
              {projection && (
                <GoalStat value={formatKm(projection.weeklyRate)} of={`/${formatKm(projection.weeklyNeeded)}`} caption={p.weekly} testId="goal-weekly" />
              )}
            </div>
          )}
        </section>
      )}

      {hasRaceDistanceCards && <SeasonTimeline yearData={yearData} today={today} block={block} />}

      {goals && !notStarted && monthlyGoals.length > 0 && (
        <MonthlyVolumeChart monthlyGoals={monthlyGoals} year={yearData.year} today={today} />
      )}

      {!hasRaceDistanceCards && (
        pbs.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <SectionDivider as="h2" className="px-1">
              {t.goals.seasonRaces}
            </SectionDivider>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {pbs.map(({ entry, activity }) => {
                return (
                  <Link
                    key={entry.activityId}
                    href={`/activities/${entry.activityId}`}
                    className={cardClass({ className: 'group flex flex-col gap-1.5 transition-colors hover:border-[var(--line-2)]' })}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={TITLE}>{shortDist(entry.distance)}</span>
                      <ArrowRight size={16} className="shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                    </div>
                    <p className="text-[26px] font-semibold leading-tight text-foreground">
                      {formatDuration(entry.seconds)}
                      {activity.paceSecPerKm && <Unit>{formatPace(activity.paceSecPerKm)}</Unit>}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar size={12} className="shrink-0" aria-hidden />
                      <span>{formatDate(activity.date)}</span>
                      {activity.description && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="truncate">{activity.description}</span>
                        </>
                      )}
                    </p>
                  </Link>
                )
              })}
            </div>
          </section>
        ) : (
          <section className={cardClass({ dashed: true, className: 'p-10 text-center' })}>
            <Trophy size={24} className="mx-auto mb-3 text-subtle" aria-hidden />
            <p className="text-sm text-subtle">{t.goals.emptyPbs(yearData.year)}</p>
          </section>
        )
      )}
    </div>
  )
}
