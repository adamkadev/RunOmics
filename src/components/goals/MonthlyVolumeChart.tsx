'use client'

import type { CSSProperties } from 'react'
import type { MonthGoal } from '@/application/usecases/GetGoalsData'
import { cardClass } from '@/components/ui/Card'
import { Legend, LegendItem } from '@/components/ui/Legend'
import { formatKm, monthName } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import { monthInitials } from './monthInitials'

/** The Analytics weekly bars' rule: a short month is an outline only, since a dark fill disappears on the dark card. */
const DONE = 'var(--data-done)'
const MONTH_BAR: Record<'hit' | 'short', CSSProperties> = {
  hit: { background: DONE },
  short: { border: `1.5px solid ${DONE}` },
}

const pct = (km: number, max: number) => `${Math.min((km / max) * 100, 100)}%`

/** One scale for every bar: normalised to its own target, a month that beat it would look like one that met it. */
export function volumePlotMaxKm(months: MonthGoal[]): number {
  const peak = months.reduce((max, mg) => Math.max(max, mg.actualKm, mg.targetKm), 0)
  return peak > 0 ? peak * 1.08 : 1
}

export function inProgressMonth(months: MonthGoal[], year: number, now = new Date()): MonthGoal | null {
  if (year !== now.getFullYear()) return null
  return months.find((mg) => mg.month === now.getMonth() + 1) ?? null
}

/** The finished months, and those that met their plan; the month under way counts in neither. */
export function monthsOnPlan(months: MonthGoal[], current: MonthGoal | null): { hit: number; done: number } {
  const done = months.filter((mg) => mg.status !== 'pending' && mg.month !== current?.month)
  return { hit: done.filter((mg) => mg.actualKm >= mg.targetKm).length, done: done.length }
}

export function MonthlyVolumeChart({ monthlyGoals, year, today }: { monthlyGoals: MonthGoal[]; year: number; today: string }) {
  const elapsed = monthlyGoals.filter((mg) => mg.status !== 'pending')
  if (elapsed.length === 0) return null

  const m = t.goals.monthlyVolume
  const scaleMax = volumePlotMaxKm(elapsed)
  const current = inProgressMonth(elapsed, year, new Date(`${today}T00:00:00`))
  const onPlan = monthsOnPlan(elapsed, current)
  const initials = monthInitials()
  const byMonth = new Map(monthlyGoals.map((mg) => [mg.month, mg]))

  return (
    <section className={cardClass({ className: 'flex flex-col gap-2.5' })} data-testid="monthly-volume">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-headline text-foreground">{m.title}</h2>
        <span className="text-xs text-muted-foreground">{m.vsPlan}</span>
      </div>
      {onPlan.done > 0 && (
        <p className="tabular-nums" data-testid="months-on-plan">
          <b className="text-[26px] font-bold text-foreground">{onPlan.hit}</b>
          <span className="text-muted-foreground">/{onPlan.done}</span>{' '}
          <span className="text-xs text-muted-foreground">{m.onPlan}</span>
        </p>
      )}

      <div className="grid h-[110px] grid-cols-12 gap-[5px]">
        {initials.map((initial, i) => {
          const mg = byMonth.get(i + 1)
          const isCurrent = current?.month === i + 1
          const label = (
            <span className={cn('text-center text-[11px]', isCurrent ? 'text-accent-text' : 'text-muted-foreground')} aria-hidden>
              {initial}
            </span>
          )
          if (!mg || mg.status === 'pending') {
            return (
              <div key={i} className="flex flex-col justify-end gap-1">
                <span aria-hidden className="h-0.5 rounded-full bg-[var(--line-2)]" />
                {label}
              </div>
            )
          }
          const title = `${monthName(mg.month)}: ${m.km(formatKm(mg.actualKm), formatKm(mg.targetKm))} ${t.units.km}`
          const hit = mg.actualKm >= mg.targetKm
          return (
            <div key={i} className="flex flex-col justify-end gap-1">
              <div className="relative flex-1">
                <div
                  className={cn('absolute inset-x-0 bottom-0 box-border rounded-[5px]', isCurrent && 'border-[1.5px] border-dashed border-accent')}
                  title={title}
                  data-testid={isCurrent ? 'running-month' : undefined}
                  data-status={isCurrent ? undefined : hit ? 'hit' : 'short'}
                  style={{
                    height: pct(mg.actualKm, scaleMax),
                    minHeight: mg.actualKm > 0 ? 3 : 0,
                    ...(isCurrent ? { background: 'color-mix(in srgb, var(--accent) 18%, transparent)' } : MONTH_BAR[hit ? 'hit' : 'short']),
                  }}
                />
              </div>
              {label}
            </div>
          )
        })}
      </div>

      <Legend>
        <LegendItem swatch="square" color={DONE}>{m.hit}</LegendItem>
        <LegendItem swatch="outline" color={DONE}>{m.short}</LegendItem>
        {current && (
          <LegendItem swatch="dashRing" color="var(--accent)">
            <span data-testid="running-legend">{m.running}</span>
          </LegendItem>
        )}
      </Legend>
    </section>
  )
}
