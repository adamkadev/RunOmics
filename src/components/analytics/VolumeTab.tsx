'use client'

import Link from 'next/link'
import { formatDate, formatKm, formatPercent, formatRanKm } from '@/lib/formatters'
import { cardClass } from '@/components/ui/Card'
import { t } from '@/i18n'
import { AxisLabels, Card, CardHead, ChartScrub, EmptyWeek, Legend, LegendItem, THIS_WEEK_BORDER } from './AnalyticsKit'
import { LONG_RUN_MIN_RUNS, LONG_RUN_SHARE, ON_PLAN_SHARE, longRunView, weeklyDistanceView, type WeekRow, type YtdInput } from './analyticsView'

const bare = (iso: string) => formatDate(iso, { style: 'bare', year: 'never' })

/** A week the plan never asked for is a neutral grey, so "below plan" and "unplanned" never share a swatch. */
const DONE = 'var(--data-done)'
// The week in progress is a dashed grey bar filling toward its plan tick.
const CURRENT = 'color-mix(in srgb, var(--data-done) 18%, transparent)'
const BELOW_PLAN_OUTLINE = '1.5px solid var(--data-done)'
const UNPLANNED = 'var(--neutral-bar)'
const MISSED_OUTLINE = '1.5px dashed var(--axis-text)'

/** With no plan anywhere there is nothing to be off, and every week is simply a week that was run. */
const unplanned = (r: WeekRow, hasPlan: boolean) => hasPlan && r.planKm === null

const missedWeek = (r: WeekRow) => r.km === 0 && r.planKm !== null && r.planKm > 0

export function weekLabelSlots(n: number): number[] {
  if (!n) return []
  const step = Math.max(1, Math.ceil(n / 3))
  return [...[0, step, step * 2].filter((i) => i < n - 1), n - 1]
}

export function weekLabels(weeks: string[], live: boolean): string[] {
  const n = weeks.length
  return weekLabelSlots(n).map((i) => (i === n - 1 && live ? t.analytics.cards.thisWeek : bare(weeks[i]!)))
}

export const onPlan = (r: WeekRow) => r.planKm !== null && r.planKm > 0 && r.km >= r.planKm * ON_PLAN_SHARE

/** Null is a week below its plan: an outline only, since a dark fill disappears on the dark card. */
export function weekBarFill(r: WeekRow, current: boolean, hasPlan: boolean): string | null {
  if (current) return CURRENT
  if (!hasPlan || onPlan(r)) return DONE
  return unplanned(r, hasPlan) ? UNPLANNED : null
}

function VolumeStat({ value, of, label, testId }: { value: string | number; of?: string | number; label: string; testId?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5" data-testid={testId}>
      <span className="whitespace-nowrap text-[26px] font-bold leading-tight tracking-[-0.01em] text-foreground">
        {value}
        {of != null && <span className="text-base font-normal tracking-normal text-muted-foreground"> / {of}</span>}
      </span>
      <span className="text-xs leading-snug text-muted-foreground text-pretty">{label}</span>
    </div>
  )
}

function WeeklyDistanceCard({ rows, live, onShift }: { rows: WeekRow[]; live: boolean; onShift: (step: 1 | -1) => void }) {
  const s = t.analytics.cards.weekly
  const view = weeklyDistanceView(rows)
  if (!view) return null
  const { last } = view
  const wide = rows.length > 20
  const H = wide ? 150 : 120
  const gap = wide ? 2 : 5
  const radius = wide ? 2 : 5
  // At a year (52 bars) the plan ticks and the missed and planned outlines are noise: the bars' colours alone say
  // on, below or off plan.
  const marks = !wide
  const hasCurrent = marks && live && rows.some((r) => r.current && (r.km > 0 || r.planKm !== null))
  const hasPlan = rows.some((r) => r.planKm !== null)
  const hasMissed = marks && rows.some(missedWeek)
  const hasUnplanned = rows.some((r) => r.km > 0 && unplanned(r, hasPlan))
  const avgWeeks = rows.filter((r) => !r.current).length
  const when = last.current ? s.thisWeek : s.weekOf(bare(last.week))
  return (
    <Card className="gap-3.5" testId="weekly-card">
      <CardHead title={s.title} caption={hasPlan ? s.caption : undefined} about={s.about} />
      <div className="grid grid-cols-3 gap-2.5" data-testid="weekly-stats">
        {last.current && last.km === 0 && last.planKm !== null ? (
          <VolumeStat value={formatKm(last.planKm)} label={`${s.underWeek(when)} · ${t.plan.month.inProgressWord}`} testId="weekly-in-progress" />
        ) : (
          <VolumeStat value={formatRanKm(last.km)} of={last.planKm !== null ? formatKm(last.planKm) : undefined} label={s.underWeek(when)} />
        )}
        {view.avg !== null && <VolumeStat value={formatKm(view.avg)} label={s.underAvg(avgWeeks)} />}
        {view.onPlan && <VolumeStat value={view.onPlan.hit} of={view.onPlan.of} label={s.underOnPlan} />}
      </div>
      <ChartScrub
        count={rows.length}
        onShift={onShift}
        readout={(i) => {
          const r = rows[i]!
          return `${t.analytics.cards.scrubWeek(bare(r.week))} · ${formatRanKm(r.km)}${r.planKm !== null ? ` / ${formatKm(r.planKm)}` : ''} ${t.units.km}`
        }}
      >
        <div className="grid items-end" style={{ height: H, gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))`, gap }} data-testid="weekly-bars">
          {rows.map((r) => {
            const current = r.current && live
            const planH = r.planKm !== null ? Math.min(H, (r.planKm / view.yMax) * H) : 0
            const fill = weekBarFill(r, current, hasPlan)
            return (
              <div key={r.week} className="relative flex flex-col justify-end" style={{ height: H }}>
                {marks && r.planKm !== null && (
                  // A ring in the card's colour keeps the tick clear of a bar top level with it.
                  <div className="absolute -inset-x-0.5 z-[1] h-0.5 rounded-[1px] bg-foreground shadow-[0_0_0_2px_var(--card)]" style={{ bottom: planH + 1 }} data-testid="plan-tick" />
                )}
                {r.km > 0 ? (
                  <div
                    data-current={current ? '' : undefined}
                    data-on-plan={onPlan(r) ? '' : undefined}
                    className="box-border"
                    style={{
                      borderRadius: radius,
                      height: Math.max(3, (r.km / view.yMax) * H),
                      background: fill ?? undefined,
                      border: current ? THIS_WEEK_BORDER : fill ? undefined : BELOW_PLAN_OUTLINE,
                    }}
                  />
                ) : marks && current ? (
                  <div data-current="" className="box-border" style={{ borderRadius: radius, height: 3, border: THIS_WEEK_BORDER }} />
                ) : marks && missedWeek(r) ? (
                  <div aria-hidden data-testid="empty-week" data-missed="" className="box-border" style={{ borderRadius: radius, height: Math.max(6, planH), border: MISSED_OUTLINE }} />
                ) : (
                  <EmptyWeek />
                )}
              </div>
            )
          })}
        </div>
      </ChartScrub>
      <div className="flex flex-col gap-2.5">
        <AxisLabels labels={weekLabels(rows.map((r) => r.week), live)} at={weekLabelSlots(rows.length)} slots={rows.length} className="text-[11px] text-[var(--axis-text)]" />
        <Legend className="gap-x-3.5 gap-y-2 text-[var(--text-2)]">
          {hasPlan && <LegendItem swatch="square" size={9} color={DONE}>{s.onOrAbove}</LegendItem>}
          {hasPlan ? <LegendItem swatch="outline" color={DONE}>{s.belowPlan}</LegendItem> : <LegendItem swatch="square" size={9} color={DONE}>{s.done}</LegendItem>}
          {hasUnplanned && <LegendItem swatch="square" size={9} color={UNPLANNED}>{s.unplanned}</LegendItem>}
          {hasMissed && <LegendItem swatch="dashRing" size={9} color="var(--muted-foreground)">{s.missed}</LegendItem>}
          {hasCurrent && <LegendItem swatch="dashRing" size={9} color="var(--data-done)">{s.planned}</LegendItem>}
          {marks && hasPlan && <LegendItem swatch="line" color="var(--foreground)">{s.plan}</LegendItem>}
        </Legend>
      </div>
    </Card>
  )
}

/** Two lines: the year so far, then the projection and the goal it is measured against, as Goals words them. */
function YtdRow({ ytd }: { ytd: YtdInput }) {
  const s = t.analytics.cards.ytd
  const { km, goalKm: goal, projection } = ytd
  return (
    <Link
      href="/goals"
      className={cardClass({ className: 'flex items-center justify-between gap-3 transition-colors hover:bg-[var(--surface-2)]' })}
      data-testid="ytd-link"
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-eyebrow uppercase text-muted-foreground">{s.title}</span>
        <span className="text-[20px] font-bold leading-tight text-foreground" data-testid="ytd-km">
          {formatKm(km)} {t.units.km}
        </span>
      </span>
      {(projection || goal !== null) && (
        <span className="text-right text-[13px] leading-snug text-[var(--text-2)]" data-testid="ytd-verdict">
          {projection && <span className="block">{s.onPaceFor(formatKm(projection.projectedYearKm))}</span>}
          {goal !== null && <span className="block">{s.goal(formatKm(goal))}</span>}
        </span>
      )}
    </Link>
  )
}

/** The long run chart's top: at least half the week, so the 35% guide sits in its lower two thirds. */
const LONG_RUN_TOP = 0.55

function LongRunCard({ rows, live, onShift, reprise }: { rows: WeekRow[]; live: boolean; onShift: (step: 1 | -1) => void; reprise: boolean }) {
  const s = t.analytics.cards.longRun
  const longRuns = longRunView(rows)
  if (!longRuns) return null
  // A comeback's short weeks always break the share rule: no warning while the athlete builds back.
  const view = reprise ? { ...longRuns, over: 0, bars: longRuns.bars.map((b) => ({ ...b, over: false })) } : longRuns
  const H = 70
  const wide = rows.length > 20
  // Each bar is the long run's share of its week, against the 35% rule.
  const shares = rows.map((r, i) => (r.km > 0 ? view.bars[i]!.km / r.km : 0))
  const top = Math.max(LONG_RUN_TOP, ...shares)
  // The guide stands only where a week is judged by it; an unjudged bar across it is greyed, so it never reads as over.
  const ruled = view.judged > 0
  return (
    <Card className="gap-2.5" testId="long-run-card">
      <CardHead
        title={s.title}
        about={s.about}
        caption={
          <span style={view.over ? { color: 'var(--warn)' } : undefined} data-testid="long-run-over">
            {ruled ? s.overOf(view.over, view.judged) : s.noRule(LONG_RUN_MIN_RUNS)}
          </span>
        }
      />
      <ChartScrub
        count={rows.length}
        onShift={onShift}
        readout={(i) => `${t.analytics.cards.scrubWeek(bare(rows[i]!.week))} · ${formatRanKm(view.bars[i]!.km)} ${t.units.km}${shares[i] ? ` · ${Math.round(shares[i]! * 100)}%` : ''}`}
      >
        <div className="relative grid items-end" style={{ height: H, gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))`, gap: wide ? 2 : 5 }} data-testid="long-run-bars">
          {ruled && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 z-[1] border-t border-dashed border-[var(--axis-text)]" style={{ bottom: (LONG_RUN_SHARE / top) * H }} data-testid="long-run-guide">
              <span className="absolute -top-[13px] right-0 text-[11px] leading-none tabular-nums text-muted-foreground" data-testid="long-run-guide-label">
                {formatPercent(LONG_RUN_SHARE * 100)}
              </span>
            </div>
          )}
          {view.bars.map((bar, i) => {
            const current = bar.current && live
            return bar.km > 0 ? (
              <div
                key={rows[i]!.week}
                data-over={bar.over ? '' : undefined}
                data-judged={bar.judged ? '' : undefined}
                data-current={current ? '' : undefined}
                className="box-border"
                style={{
                  borderRadius: wide ? 2 : 4,
                  height: Math.max(3, (shares[i]! / top) * H),
                  background: bar.over ? 'var(--warn)' : current ? CURRENT : ruled && !bar.judged ? UNPLANNED : DONE,
                  outline: current ? THIS_WEEK_BORDER : undefined,
                  outlineOffset: current ? 1 : undefined,
                }}
              />
            ) : (
              <EmptyWeek key={rows[i]!.week} />
            )
          })}
        </div>
      </ChartScrub>
    </Card>
  )
}

export interface VolumeTabProps {
  rows: WeekRow[]
  live: boolean
  onShift: (step: 1 | -1) => void
  reprise?: boolean
  ytd: YtdInput | null
}

export function VolumeTab({ rows, live, onShift, ytd, reprise = false }: VolumeTabProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <WeeklyDistanceCard rows={rows} live={live} onShift={onShift} />
      <LongRunCard rows={rows} live={live} onShift={onShift} reprise={reprise} />
      {ytd && <YtdRow ytd={ytd} />}
    </div>
  )
}
