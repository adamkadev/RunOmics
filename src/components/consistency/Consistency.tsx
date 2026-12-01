'use client'

import { useState, type ReactNode } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { cardClass } from '@/components/ui/Card'
import { EYEBROW_CLASS } from '@/components/ui/SectionLabel'
import { PeriodControl } from '@/components/analytics/AnalyticsKit'
import { formatDate, formatDecimal, formatWeekdayLong } from '@/lib/formatters'
import { useUrlParam } from '@/lib/useUrlParam'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import { parseRange, rangesFor, type ConsistencyRange, type ConsistencyView, type ConsistencyWeek } from './consistencyView'
import { WeekSheet } from './WeekSheet'

const CARD_TITLE = 'text-headline text-foreground'
/** A weekday's accent, a step under the anchor's: the ramp's mid tint. */
export const ACCENT_DIM = 'color-mix(in srgb, var(--accent) var(--level-mid), transparent)'

/** 2024-01-01 was a Monday. */
function weekdayName(index: number): string {
  return formatWeekdayLong(`2024-01-0${index + 1}`)
}

/** "4 done · streak kept", or the runs still needed to keep it. */
export function thisWeekLine(view: Pick<ConsistencyView, 'thisWeek' | 'target' | 'streakWeeks'>): string {
  const c = t.consistency
  const { runs, planned } = view.thisWeek
  const toKeep = Math.max(0, view.target - runs)
  const status = toKeep === 0 ? c.streakKept : view.streakWeeks > 0 ? c.keeps(toKeep) : planned > 0 ? c.planned(planned) : null
  return [runs > 0 && c.thisWeekRuns(runs), status].filter(Boolean).join(' · ')
}

function Stat({ value, of, caption }: { value: ReactNode; of?: string; caption: string }) {
  return (
    <p className="flex min-w-0 flex-col">
      <span className="tabular-nums">
        <b className="text-[26px] font-bold leading-tight text-foreground">{value}</b>
        {of && <span className="text-muted-foreground">{of}</span>}
      </span>
      <span className="whitespace-nowrap text-xs text-muted-foreground">{caption}</span>
    </p>
  )
}

function StreakCard({ view }: { view: ConsistencyView }) {
  const c = t.consistency
  const { runs, planned } = view.thisWeek
  // One dot a run, done or planned, as the chart under it draws the week; with no plan, the target's.
  const circles = Math.min(7, planned > 0 ? runs + planned : Math.max(view.target, runs))
  return (
    <section className={cardClass({ className: 'flex flex-col gap-2.5' })} data-testid="consistency-streak">
      <span className={cn(EYEBROW_CLASS, 'text-muted-foreground')}>{`${c.streakEyebrow} · ${c.legend.onTarget(view.target)}`}</span>
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-1.5">
          <span className="text-[40px] font-bold leading-none tracking-[-0.02em] tabular-nums text-foreground" data-testid="streak-weeks">
            {view.streakWeeks}
          </span>
          <span className="text-[17px] font-medium text-[var(--text-2)]">{c.weeks(view.streakWeeks)}</span>
        </p>
        <div className="flex shrink-0 flex-col items-end gap-1 text-[13px] text-[var(--text-2)]" data-testid="consistency-this-week">
          <span className="flex gap-[5px]" role="img" aria-label={c.thisWeekLabel(runs, view.target)}>
            {Array.from({ length: circles }, (_, i) => (
              <span
                key={i}
                data-filled={i < runs || undefined}
                className={cn('box-border size-3 rounded-full', i < runs ? 'bg-accent' : 'border-[1.5px] border-dashed border-accent')}
              />
            ))}
          </span>
          <span data-testid="this-week-line">{thisWeekLine(view)}</span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 border-t border-border pt-2.5" data-testid="consistency-stats">
        <Stat value={view.weeksOnTarget} of={c.weeksOf(view.weeksCounted)} caption={c.weeksOnTarget} />
        <Stat value={formatDecimal(view.runsPerWeek, 1)} caption={c.runsPerWeek} />
        <Stat value={view.runs} caption={c.runs(view.runs)} />
      </div>
    </section>
  )
}

/** The chart's width in its own units: 27 columns of a 9-unit dot, 3 apart. */
const CHART_W = 324
/** Room around the dots for the tapped week's outline. */
const PAD = 4

/** Up to this many weeks, a comeback's first ones, each column widens to share the chart. */
const WIDE_UP_TO = 12
const WIDE_MAX = 48
const WIDE_GAP = 8

/** `dot` is a run's height and `width` its width, `step` the distance between columns, `pitch` between rows. */
export function dotGeometry(columns: number): { dot: number; width: number; step: number; pitch: number } {
  const dot = Math.min(9, CHART_W / Math.max(1, columns) - 2)
  const width = columns <= WIDE_UP_TO ? Math.min(WIDE_MAX, (CHART_W - WIDE_GAP * (columns - 1)) / Math.max(1, columns)) : dot
  const step = columns > 1 ? (CHART_W - width) / (columns - 1) : 0
  return { dot, width, step, pitch: dot + dot / 3 }
}

/** Null is a week under target: an outline only, since a dark fill disappears on the dark card. */
export function runDotFill(week: Pick<ConsistencyWeek, 'onTarget' | 'current'>): string | null {
  if (week.current) return 'var(--accent)'
  return week.onTarget ? 'var(--data-done)' : null
}

/** A folded break's width in chart units: room for its label whatever the range. */
const PAUSE_W = 36

/** Columns each entry takes: a break as many as its label needs. */
export function columnSlots(weeks: readonly Pick<ConsistencyWeek, 'pauseWeeks'>[]): number[] {
  const pauses = weeks.filter((week) => week.pauseWeeks > 0).length
  const pauseSlots = pauses === 0 ? 0 : Math.max(3, Math.ceil((PAUSE_W * (weeks.length - pauses)) / Math.max(1, CHART_W - PAUSE_W * pauses)))
  return weeks.map((week) => (week.pauseWeeks > 0 ? pauseSlots : 1))
}

function RunsPerWeek({ view, selected, onSelect }: { view: ConsistencyView; selected: string | null; onSelect: (week: string) => void }) {
  const c = t.consistency
  const { weeks, target } = view
  const slots = columnSlots(weeks)
  const slotAt = slots.reduce<number[]>((list, n, i) => [...list, i === 0 ? 0 : list[i - 1]! + slots[i - 1]!], [])
  const { dot, width, step, pitch } = dotGeometry(slots.reduce((sum, n) => sum + n, 0))
  const rows = Math.max(target + 1, ...weeks.map((week) => week.runs + week.planned))
  const height = rows * pitch - pitch + dot
  const x = (i: number) => slotAt[i]! * step
  const y = (k: number) => height - k * pitch - dot
  const pct = (units: number) => `${((units + PAD) / (CHART_W + 2 * PAD)) * 100}%`
  const streak = weeks.flatMap((week, i) => (week.inStreak ? [i] : []))
  const short = (week: ConsistencyWeek) => formatDate(week.start, { style: 'bare', year: 'never' })
  // A row of its own under the runs: stacked on them, a session would read as a run toward the target.
  const withOthers = weeks.some((week) => week.others > 0)

  return (
    <section className={cardClass({ className: 'flex flex-col gap-2.5' })} data-testid="consistency-weeks">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={CARD_TITLE}>{c.perWeek}</h2>
        <span className="shrink-0 text-xs text-muted-foreground">{c.target(target)}</span>
      </div>
      <svg
        viewBox={`${-PAD} ${-PAD} ${CHART_W + 2 * PAD} ${height + 2 * PAD}`}
        className="block h-auto w-full overflow-visible"
        data-testid="runs-chart"
      >
        {weeks.map((week, i) => {
          if (week.pauseWeeks > 0) {
            const span = (slots[i]! - 1) * step + width
            return (
              <g key={week.start} role="img" aria-label={c.pauseLabel(week.pauseWeeks)} data-testid="week-pause" data-week={week.start}>
                <rect x={x(i)} y={y(0) + dot / 2 - 0.75} width={span} height={1.5} rx={0.75} fill="var(--line-2)" />
                <text
                  x={x(i) + span / 2}
                  y={y(0) - 3}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--muted-foreground)"
                >
                  {t.allTime.pause}
                </text>
              </g>
            )
          }
          const fill = runDotFill(week)
          const open = () => onSelect(week.start)
          return (
            <g
              key={week.start}
              role="button"
              tabIndex={0}
              aria-label={week.others > 0 ? `${c.weekLabel(short(week), week.runs)}, ${t.crossTraining.count(week.others)}` : c.weekLabel(short(week), week.runs)}
              onClick={open}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                open()
              }}
              className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-[var(--ring)]"
              data-testid="week-column"
              data-week={week.start}
              data-on-target={week.onTarget || undefined}
            >
              {/* The whole column is the target, not only its dots. */}
              <rect
                x={x(i) - Math.max(step - width, 0) / 2 - 1}
                y={-PAD}
                width={Math.max(step, width) + 2}
                height={height + 2 * PAD}
                rx={3}
                fill="transparent"
                stroke={selected === week.start ? 'var(--muted-foreground)' : 'transparent'}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
                data-testid={selected === week.start ? 'week-selected' : undefined}
              />
              {Array.from({ length: week.runs }, (_, k) => (
                fill ? (
                  <rect key={`r${k}`} x={x(i)} y={y(k)} width={width} height={dot} rx={dot / 3} fill={fill} data-testid="run-dot" />
                ) : (
                  <rect
                    key={`r${k}`}
                    x={x(i) + 0.5}
                    y={y(k) + 0.5}
                    width={width - 1}
                    height={dot - 1}
                    rx={dot / 3}
                    fill="none"
                    stroke="var(--data-done)"
                    vectorEffect="non-scaling-stroke"
                    data-testid="run-dot"
                  />
                )
              ))}
              {week.runs === 0 && week.planned === 0 && (
                <rect x={x(i)} y={y(0)} width={width} height={dot} rx={dot / 3} fill="var(--line-2)" data-testid="empty-week" />
              )}
              {Array.from({ length: week.planned }, (_, k) => (
                <rect
                  key={`p${k}`}
                  x={x(i) + 0.5}
                  y={y(week.runs + k) + 0.5}
                  width={width - 1}
                  height={dot - 1}
                  rx={dot / 3}
                  fill="none"
                  stroke="var(--accent)"
                  strokeDasharray="2 2"
                  vectorEffect="non-scaling-stroke"
                  data-testid="planned-dot"
                />
              ))}
            </g>
          )
        })}
      </svg>
      {withOthers && (
        <svg viewBox={`${-PAD} 0 ${CHART_W + 2 * PAD} ${dot}`} className="block h-auto w-full overflow-visible" aria-hidden data-testid="others-row">
          {weeks.map((week, i) =>
            week.others > 0 ? <circle key={week.start} cx={x(i) + width / 2} cy={dot / 2} r={dot / 3} fill="var(--zone-1)" data-testid="other-mark" /> : null,
          )}
        </svg>
      )}
      <div className="relative h-[3px]" aria-hidden>
        {streak.length > 0 && (
          <span
            className="absolute inset-y-0 rounded-full bg-accent"
            data-testid="streak-underline"
            style={{ left: pct(x(streak[0]!)), right: `calc(100% - ${pct(x(streak.at(-1)!) + width)})` }}
          />
        )}
      </div>
      <div className="relative h-4 text-[11px] leading-4 text-muted-foreground" aria-hidden data-testid="month-labels">
        {weeks.map((week, i) =>
          week.month && x(i) < CHART_W * THIS_WEEK_FROM ? (
            <span key={week.start} className="absolute whitespace-nowrap" style={{ left: pct(x(i)) }}>
              {formatDate(week.month, { precision: 'month', year: 'never' }).replace(/\.$/, '')}
            </span>
          ) : null,
        )}
        <span className="absolute right-0 whitespace-nowrap">{c.thisWeek}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground" data-testid="consistency-legend">
        <span className="flex items-center gap-1">
          <span aria-hidden className="size-2 rounded-[2px] bg-[var(--data-done)]" />
          {c.legend.onTarget(target)}
        </span>
        <span className="flex items-center gap-1">
          <span aria-hidden className="box-border size-2 rounded-[2px] border border-[var(--data-done)]" />
          {c.legend.under}
        </span>
        <span className="flex items-center gap-1">
          <span aria-hidden className="h-[3px] w-2.5 rounded-full bg-accent" />
          {c.legend.streak}
        </span>
        {withOthers && (
          <span className="flex items-center gap-1">
            <span aria-hidden className="size-1.5 rounded-full bg-[var(--zone-1)]" />
            {t.crossTraining.legend}
          </span>
        )}
      </div>
    </section>
  )
}

/** Past this share of the width, a month label gives way to This week. */
const THIS_WEEK_FROM = 0.78

const WEEKDAY_BAR_PX = 86
function RunningWeek({ view }: { view: ConsistencyView }) {
  const c = t.consistency
  const narrow = new Intl.DateTimeFormat(t.locale, { weekday: 'narrow', timeZone: 'UTC' })
  const most = Math.max(1, ...view.weekdays)
  return (
    <section className={cardClass({ className: 'flex flex-col gap-2.5' })} aria-label={c.runningWeek} data-testid="consistency-weekdays">
      {view.anchor !== null ? (
        <p className="text-[15px] text-foreground" data-testid="weekday-sentence">
          <b className="font-bold">{c.anchor(weekdayName(view.anchor))}</b>
          {c.anchorWeeks(view.weekdays[view.anchor]!, view.weeksCounted)}
        </p>
      ) : (
        view.topDays.length > 0 && (
          <p className="text-[15px] text-foreground" data-testid="weekday-sentence">
            {c.mostOften(view.topDays.map(weekdayName))}
          </p>
        )
      )}
      <ul className="grid grid-cols-7 items-end gap-1.5">
        {view.weekdays.map((weeks, i) => {
          const anchor = i === view.anchor
          const stub = weeks === 0
          return (
            <li key={i} className="flex flex-col items-center gap-1" aria-label={c.weekdayLabel(weekdayName(i), weeks)} data-testid="weekday">
              {/* An empty day is its grey stub alone: no "0" over it. */}
              <span aria-hidden className="min-h-[1lh] text-[13px] font-bold tabular-nums text-foreground">{stub ? '' : weeks}</span>
              <span
                aria-hidden
                data-testid="weekday-bar"
                data-anchor={anchor || undefined}
                data-stub={stub || undefined}
                className="block w-full rounded-md"
                style={{
                  height: stub ? 2 : Math.max(8, Math.round((weeks / most) * WEEKDAY_BAR_PX)),
                  background: stub ? 'var(--line-2)' : anchor ? 'var(--accent)' : ACCENT_DIM,
                }}
              />
              <span aria-hidden className="text-[11px] text-muted-foreground">
                {narrow.format(new Date(Date.UTC(2024, 0, 1 + i)))}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function Consistency({
  views,
  today,
  sinceReturn = false,
  back,
}: {
  views: Partial<Record<ConsistencyRange, ConsistencyView>>
  today: string
  sinceReturn?: boolean
  back?: ReactNode
}) {
  const c = t.consistency
  const { ranges, fallback } = rangesFor(sinceReturn)
  const [rangeParam, setRangeParam] = useUrlParam('range')
  const range = parseRange(rangeParam, ranges, fallback)
  const setRange = (next: ConsistencyRange) => setRangeParam(next === fallback ? null : next)
  const [week, setWeek] = useState<string | null>(null)
  const view = views[range]!
  const copy = { label: c.rangeLabel, button: c.rangeButton, short: c.rangesMenu, words: c.rangesSpoken }

  return (
    <>
      <PageHeader back={back} title={t.pages.consistency.title} action={<PeriodControl periods={ranges} value={range} onChange={setRange} copy={copy} />} />
      <div className="flex flex-col gap-3">
        {view.weeks.length === 0 ? (
          <section className={cardClass({ dashed: true, className: 'py-10 text-center' })}>
            <p className="text-sm text-subtle">{c.empty}</p>
          </section>
        ) : (
          <>
            <StreakCard view={view} />
            <RunsPerWeek view={view} selected={week} onSelect={setWeek} />
            <RunningWeek view={view} />
          </>
        )}
      </div>
      {week && <WeekSheet key={week} view={view} weekStart={week} today={today} onClose={() => setWeek(null)} />}
    </>
  )
}
