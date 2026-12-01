'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { WeeklyTrendPoint } from '@/application/usecases/GetAnalyticsData'
import type { HeatImpactData } from '@/application/usecases/GetHeatImpact'
import { formatClock, formatDate, formatDecimal, formatDeltaFixed, formatDuration, MINUS, PLUS_MINUS } from '@/lib/formatters'
import { deltaColor, deltaTone } from '@/lib/deltaTone'
import { cardClass } from '@/components/ui/Card'
import type { StatTone } from '@/components/ui/Stat'
import { t } from '@/i18n'
import { AxisLabels, Card, CardHead, ChartScrub, Headline, Legend, LegendItem, STAT_TONE, Sentence, Spark } from './AnalyticsKit'
import { linePath } from '@/lib/linePath'
import type { RunBests } from '@/domain/activity/paceCurve'
import { PaceCurveCard } from './PaceCurveCard'
import {
  efficiencyView,
  heatView,
  paceShift,
  predictionRows,
  predictionTrend,
  rpeView,
  smooth,
  thin,
  thresholdShift,
  vo2View,
  weeksIn,
  type DayWindow,
  type GoalRaceInput,
  type LoadPeriod,
  type PaceShift,
  type PredictionDay,
} from './analyticsView'
import { FORM_DECIMALS, formLead, formRows } from './trendView'

const bare = (iso: string) => formatDate(iso, { style: 'bare', year: 'never' })

/** A pace change under this is no change: deltaTone's own band for pace. */
const PACE_FLAT_SEC = 3

/** A change in time, as the rows print it: "33 s", or "9:17" past a minute. */
export function changeAmount(seconds: number): string {
  const abs = Math.abs(Math.round(seconds))
  return abs >= 60 ? formatDuration(abs) : t.analytics.cards.summary.secs(abs)
}

/** "+33 s", "−1:10", or "0 s": a signed change that fits its column. */
export function signedChange(delta: number | null): string | null {
  if (delta === null) return null
  const r = Math.round(delta)
  if (r === 0) return t.analytics.cards.summary.secs(0)
  return `${r > 0 ? '+' : MINUS}${changeAmount(r)}`
}

/** Month initials under a weekly chart, or dates for a four-week one. */
export function timeLabels(dates: string[]): string[] {
  if (dates.length <= 6) return dates.map(bare)
  const labels: string[] = []
  let month = ''
  for (const date of dates) {
    const m = date.slice(0, 7)
    if (m !== month) {
      month = m
      labels.push(formatDate(`${m}-01`, { precision: 'month', year: 'never' }))
    }
  }
  // The first month is usually a partial one at the left edge.
  const shown = labels.length > 6 ? labels.slice(1) : labels
  const step = Math.ceil(shown.length / 6)
  return shown.filter((_, i) => i % step === 0)
}

/** VO₂max's home is Athlete & zones: its stat here is a summary that opens it. */
const VO2_HOME = '/athlete'

/** "−13 s" or "held": a change too small to name is held, so a tile never says "−1 s" beside a flat tone. */
export function paceNotes(threshold: PaceShift | null, easy: PaceShift | null): { threshold: string | null; easy: string | null } {
  const note = (shift: PaceShift | null, flatBelow: number) =>
    !shift || shift.delta === null ? null : Math.abs(Math.round(shift.delta)) < flatBelow ? t.analytics.cards.summary.held : signedChange(shift.delta)
  return { threshold: note(threshold, 1), easy: note(easy, PACE_FLAT_SEC) }
}

function SummaryTile({ label, value, unit, note, tone }: { label: ReactNode; value: string; unit?: string; note: string | null; tone: StatTone }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-xs text-muted-foreground">{label}</span>
      <b className="whitespace-nowrap text-[26px] font-bold leading-tight tracking-[-0.01em] tabular-nums text-foreground">
        {value}
        {unit && <small className="ml-1 text-xs font-normal text-muted-foreground">{unit}</small>}
      </b>
      {note && (
        <span className="truncate whitespace-nowrap text-xs" style={{ color: NOTE_COLOR[tone] }} data-testid="summary-delta" data-tone={tone}>
          {note}
        </span>
      )}
    </span>
  )
}

const NOTE_COLOR: Record<StatTone, string> = { pos: 'var(--pos)', warn: 'var(--warn)', neg: 'var(--neg)', muted: 'var(--muted-foreground)' }

function SummaryStrip({ vo2, threshold, easy }: { vo2: ReturnType<typeof vo2View>; threshold: PaceShift | null; easy: PaceShift | null }) {
  const s = t.analytics.cards.summary
  const notes = paceNotes(threshold, easy)
  const vo2Delta = vo2?.delta ?? null
  const vo2Note =
    vo2Delta === null
      ? null
      : s.vo2Change(vo2Delta === 0 ? `${PLUS_MINUS}${formatDecimal(0, 1)}` : vo2Delta > 0 ? `+${formatDecimal(vo2Delta, 1)}` : `${MINUS}${formatDecimal(Math.abs(vo2Delta), 1)}`)
  if (!vo2 && !threshold && !easy) return null
  return (
    <section className={cardClass({ className: 'grid grid-cols-3 gap-2' })} data-testid="performance-summary">
      {vo2 && (
        // The whole tile opens VO₂max's home, a 44 pt target and more.
        <Link href={VO2_HOME} className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="vo2-link">
          <SummaryTile label={
              <span className="inline-flex items-center gap-0.5">
                {s.vo2max}
                <ChevronRight size={12} strokeWidth={2.4} aria-hidden />
              </span>
            } value={formatDecimal(vo2.value, 1)} note={vo2Note} tone={STAT_TONE[deltaTone('vo2max', vo2Delta)]} />
        </Link>
      )}
      {threshold && <SummaryTile label={s.threshold} value={formatClock(threshold.now)} unit={t.units.perKm} note={notes.threshold} tone={STAT_TONE[deltaTone('pace', threshold.delta)]} />}
      {easy && <SummaryTile label={s.easyPace} value={formatClock(easy.now)} unit={t.units.perKm} note={notes.easy} tone={STAT_TONE[deltaTone('pace', easy.delta)]} />}
    </section>
  )
}

/** A comeback's run/walk says nothing yet about a 10 km or longer. */
const REPRISE_DISTANCES = new Set(['5k'])

/** The second athlete runs 3 to 5 km: a half or a marathon time says nothing to her. */
const SHORT_DISTANCES = new Set(['5k', '10k'])

function PredictionsCard({
  days,
  window,
  period,
  race,
  reprise = false,
  shortRaces = false,
}: {
  days: PredictionDay[]
  window: DayWindow
  period: LoadPeriod
  race: GoalRaceInput | null
  reprise?: boolean
  shortRaces?: boolean
}) {
  const s = t.analytics.cards.predictions
  const names = t.records.distances
  const rows = predictionRows(days, window).filter((row) => (!reprise || REPRISE_DISTANCES.has(row.distance)) && (!shortRaces || SHORT_DISTANCES.has(row.distance)))
  if (!rows.length) return null
  const trend = predictionTrend(rows)
  const words = t.analytics.cards.period.words[period]!
  const who = s.count(trend?.count ?? rows.length)
  const moved =
    trend && (trend.kind === 'improved' || trend.kind === 'slipped')
      ? {
          words:
            trend.of === 1
              ? (trend.kind === 'improved' ? s.oneImproved : s.oneSlipped)(names[trend.top]!)
              : trend.count < trend.of
                ? (trend.kind === 'improved' ? s.someImprovedBy : s.someSlippedBy)(trend.count, trend.of, names[trend.top]!)
                : (trend.kind === 'improved' ? s.improvedBy : s.slippedBy)(who, names[trend.top]!),
          amount: changeAmount(trend.by),
        }
      : null
  const lead =
    trend === null ? null
    : moved ? (
      <>
        {moved.words}
        <b>{moved.amount}</b>.
      </>
    )
    : trend.kind === 'mixed' ? s.mixed(trend.faster, trend.count, words)
    : s.held(who, words)
  const goalRow = race ? rows.find((r) => r.distance === race.distance) : undefined
  const gap = goalRow && race?.targetSeconds ? goalRow.seconds - race.targetSeconds : null
  // Warn off the target and pos inside it, as Goals' season rows colour the same gap.
  const goal =
    gap !== null && race?.targetSeconds
      ? (gap > 0 ? s.offTarget : s.onTarget)(names[race.distance]!, formatDuration(Math.round(Math.abs(gap))), formatDuration(race.targetSeconds))
      : null
  return (
    <Card testId="predictions-card">
      <CardHead title={s.title} caption={s.caption(words)} about={s.about} />
      {(lead || goal) && (
        <p className="text-[15px] leading-[1.4] text-foreground text-pretty [&_b]:font-bold" data-testid="predictions-sentence">
          {lead}
          {lead && goal && ' '}
          {goal && (
            <>
              {goal[0]}
              <b style={{ color: gap! > 0 ? 'var(--warn)' : 'var(--pos)' }} data-testid="predictions-gap">
                {goal[1]}
              </b>
              {goal[2]}
            </>
          )}
        </p>
      )}
      <div data-testid="predictions-grid">
        {rows.map((row) => (
          <div
            key={row.distance}
            className="grid min-h-10 grid-cols-[72px_minmax(0,1fr)_64px_52px] items-center gap-2 border-t border-border text-sm"
            data-testid={`prediction-${row.distance}`}
          >
            <span className="text-foreground">{names[row.distance]}</span>
            <Spark values={thin(row.series)} lowerUp height={20} color="var(--data-done)" width={2} />
            <b className="whitespace-nowrap text-right font-bold tabular-nums text-foreground" data-testid="prediction-time">
              {formatDuration(Math.round(row.seconds))}
            </b>
            <span
              className="whitespace-nowrap text-right tabular-nums"
              style={{ color: deltaColor('race', row.delta, { value: row.seconds }) }}
              data-testid="prediction-delta"
            >
              {signedChange(row.delta) ?? ''}
            </span>
          </div>
        ))}
      </div>
      {/* Flat lines need no key: the note is there so a rising line reads as faster. */}
      {rows.some((r) => r.delta !== null && Math.round(r.delta) !== 0) && <p className="text-xs text-muted-foreground" data-testid="predictions-footnote">{s.footnote}</p>}
      {race && (
        // A date, not a warning: muted, as every caption.
        <span className="text-xs text-muted-foreground" data-testid="predictions-race">
          {s.race(names[race.distance]!)}
          {bare(race.date)} · {s.inDays(race.daysUntil)}
        </span>
      )}
      {reprise && <p className="text-xs text-muted-foreground" data-testid="predictions-later">{s.unlockLater}</p>}
    </Card>
  )
}

/** A trend row as Race predictions draws one: the name, its line, the value now and its change. */
function TrendRow({ label, line, value, unit, change, changeColor, testId }: { label: string; line: ReactNode; value: string; unit: string; change: string; changeColor: string; testId: string }) {
  return (
    <div className="col-span-3 grid grid-cols-subgrid items-center border-t border-border py-2.5" data-testid={testId}>
      <span className="text-sm font-medium leading-tight text-foreground">{label}</span>
      {line}
      <span className="flex items-baseline justify-end gap-3">
        <span className="whitespace-nowrap text-right text-[15px] font-semibold leading-none text-foreground">
          {value}
          <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>
        </span>
        <span className="w-[44px] whitespace-nowrap text-right text-xs leading-tight" style={{ color: changeColor }} data-testid="trend-change">
          {change}
        </span>
      </span>
    </div>
  )
}

const TREND_GRID = 'grid grid-cols-[minmax(0,104px)_minmax(0,1fr)_auto] gap-x-3'

function RunningFormCard({ weeks, period }: { weeks: WeeklyTrendPoint[]; period: LoadPeriod }) {
  const s = t.analytics.charts.runningForm
  const rows = formRows(weeks)
  if (!rows.length) return null
  const lead = formLead(rows)
  const sentence = lead
    ? s.reading[lead.delta! > 0 ? 'up' : 'down'](s.metrics[lead.metric]!, formatDecimal(Math.abs(lead.delta!), FORM_DECIMALS[lead.metric]), s.unit[lead.metric]!)
    : s.reading.flat(s.title)
  return (
    <Card className="gap-2" testId="running-form-card">
      <CardHead title={s.title} caption={t.analytics.cards.predictions.caption(t.analytics.cards.period.words[period]!)} about={rows.map((r) => s.footnote[r.metric]).join(' ')} />
      <Sentence className="mb-1.5" testId="running-form-sentence">{sentence}</Sentence>
      <div className={TREND_GRID}>
        {rows.map((row) => (
          <TrendRow
            key={row.metric}
            testId={`form-${row.metric}`}
            label={s.metrics[row.metric]!}
            line={<Spark values={smooth(row.series).filter((v): v is number => v !== null)} />}
            value={formatDecimal(row.now, FORM_DECIMALS[row.metric])}
            unit={s.unit[row.metric]!}
            change={row.delta === null ? '' : formatDeltaFixed(row.delta, FORM_DECIMALS[row.metric])}
            changeColor={row.moved ? 'var(--text-2)' : 'var(--muted-foreground)'}
          />
        ))}
      </div>
    </Card>
  )
}

/** The least air above and below the lines, in s/km; 5% of their range when that is more. */
export const PACE_PAD_MIN = 5
const PACE_PAD_SHARE = 0.05
/** The domain's limits land on a multiple of this many seconds. */
const PACE_ROUND = 5

/**
 * From the drawn, smoothed paces, not the raw weeks, whose outliers leave the lines in the top half. The labels are
 * the two edges and the middle; the domain grows by 5 s when needed to keep the middle on a 5 s pace.
 */
export function paceAxis(paces: readonly number[]): { lo: number; hi: number; ticks: [number, number, number] } {
  const min = Math.min(...paces)
  const max = Math.max(...paces)
  const pad = Math.max(PACE_PAD_MIN, (max - min) * PACE_PAD_SHARE)
  const lo = Math.floor((min - pad) / PACE_ROUND) * PACE_ROUND
  const rounded = Math.ceil((max + pad) / PACE_ROUND) * PACE_ROUND
  const hi = (rounded - lo) % (2 * PACE_ROUND) === 0 ? rounded : rounded + PACE_ROUND
  return { lo, hi, ticks: [lo, (lo + hi) / 2, hi] }
}

function PacePart({ parts, delta }: { parts: readonly [string, string, string]; delta: number | null }) {
  return (
    <>
      {parts[0]}
      <b style={delta === null ? undefined : { color: deltaColor('pace', delta) }}>{parts[1]}</b>
      {parts[2]}
    </>
  )
}

function PaceTrendCard({ weeks, easy, workout, onShift }: { weeks: WeeklyTrendPoint[]; easy: PaceShift | null; workout: PaceShift | null; onShift: (step: 1 | -1) => void }) {
  const s = t.analytics.cards.paceTrend
  // The lines as drawn, so the domain fits what is on the chart.
  const easyLine = smooth(weeks.map((w) => w.easyPace))
  const hardLine = smooth(weeks.map((w) => w.hardPace))
  const paces = [...easyLine, ...hardLine].filter((v): v is number => v !== null)
  if (!easy || paces.length < 2) return null
  const { lo, hi, ticks } = paceAxis(paces)
  const W = 1000
  const H = 120
  // Faster is up: a pace's height from the top is its share of the way to the slowest.
  const yOf = (pace: number) => (H * (pace - lo)) / (hi - lo)
  // Faster is up: the axis runs from the slowest pace at the bottom.
  const path = (line: (number | null)[]) => linePath(line.map((v) => (v === null ? null : -v)), -hi, -lo, W, H)
  const shift = easy.delta === null || Math.abs(Math.round(easy.delta)) < PACE_FLAT_SEC ? null : Math.round(easy.delta)
  const easyParts = shift === null ? s.easyHeld : shift < 0 ? s.easyFaster(`${Math.abs(shift)} s`) : s.easySlower(`${shift} s`)
  const wShift = workout?.delta ?? null
  const wHeld = wShift !== null && Math.abs(wShift) < 5
  const workoutParts = wShift === null ? null : wHeld ? s.workoutHeld : wShift < 0 ? s.workoutFaster(`${Math.abs(wShift)} s`) : s.workoutSlower(`${wShift} s`)
  return (
    <Card testId="pace-trend-card">
      <CardHead title={s.title} caption={s.caption} about={s.about} />
      <Sentence>
        <PacePart parts={easyParts} delta={shift} />
        {workoutParts && <PacePart parts={workoutParts} delta={wHeld ? null : wShift} />}
      </Sentence>
      {/* Outside the scrub, so a touch still reads the week under it; the outer two paces sit on the chart's edges, so
          a little room above and below for them. */}
      <div className="flex gap-2 py-1.5">
        <div className="relative w-8 shrink-0 text-[11px] leading-none text-muted-foreground" style={{ height: H }} aria-hidden data-testid="pace-axis">
          {ticks.map((pace) => (
            <span key={pace} className="absolute right-0 -translate-y-1/2" style={{ top: `${(yOf(pace) / H) * 100}%` }}>
              {formatClock(pace)}
            </span>
          ))}
        </div>
        <ChartScrub
          className="min-w-0 flex-1"
          count={weeks.length}
          mode="line"
          onShift={onShift}
          readout={(i) => {
            const w = weeks[i]!
            return [t.analytics.cards.scrubWeek(bare(w.date)), w.easyPace && `${s.easy} ${formatClock(w.easyPace)}`, w.hardPace && `${s.workout} ${formatClock(w.hardPace)}`].filter(Boolean).join(' · ')
          }}
        >
          <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block overflow-visible" aria-hidden>
            {ticks.map((pace) => (
              <line key={pace} x1="0" x2={W} y1={yOf(pace)} y2={yOf(pace)} stroke="var(--line-2)" vectorEffect="non-scaling-stroke" data-testid="pace-gridline" />
            ))}
            {/* Workouts Z4, easy runs Z2: the two run types' own zones. */}
            <path d={path(hardLine)} fill="none" stroke="var(--zone-4)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <path d={path(easyLine)} fill="none" stroke="var(--zone-2)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
        </ChartScrub>
      </div>
      <AxisLabels className="ml-10" labels={timeLabels(weeks.map((w) => w.date))} />
      <Legend className="gap-x-4">
        <LegendItem swatch="dot" color="var(--zone-2)">
          {s.easy} <b className="font-semibold text-foreground">{formatClock(easy.now)}</b>
        </LegendItem>
        {workout && (
          <LegendItem swatch="dot" color="var(--zone-4)">
            {s.workout} <b className="font-semibold text-foreground">{formatClock(workout.now)}</b>
          </LegendItem>
        )}
      </Legend>
    </Card>
  )
}

/** The smallest efficiency range the chart spreads over its height, in m a beat. */
const EFFICIENCY_MIN_SPAN = 0.04

function EfficiencyCard({ allWeeks, weeks, end, onShift }: { allWeeks: WeeklyTrendPoint[]; weeks: WeeklyTrendPoint[]; end: string; onShift: (step: 1 | -1) => void }) {
  const s = t.analytics.cards.efficiency
  const view = efficiencyView(allWeeks, weeks, end)
  if (!view) return null
  const rpe = rpeView(allWeeks, end)
  const values = [...view.adjusted, ...view.measured].filter((v): v is number => v !== null)
  // The lines' own range, 10 % either side; the floor keeps a level month from filling the chart with noise.
  const mid = (Math.min(...values) + Math.max(...values)) / 2
  const half = Math.max(Math.max(...values) - Math.min(...values), EFFICIENCY_MIN_SPAN) * 0.6
  const min = mid - half
  const max = mid + half
  const W = 1000
  const H = 72
  const sentence =
    view.trend === 'dipping'
      ? `${s.dipping}${view.heatCost !== null && view.heatCost >= 0.01 ? s.dippingHeat(formatDecimal(view.heatCost, 2)) : s.dippingNoHeat}`
      : view.trend === 'rising'
        ? s.rising
        : s.steady
  const rpeMax = Math.max(...(rpe?.bars.filter((v): v is number => v !== null) ?? [1]), 1)
  return (
    <Card testId="efficiency-card">
      <CardHead title={s.title} caption={s.caption} about={s.about} />
      <Headline
        value={formatDecimal(view.now, 2)}
        note={
          view.delta4w !== null || view.delta12w !== null ? (
            <span data-testid="efficiency-deltas">
              {[
                [view.delta4w, s.in4w],
                [view.delta12w, s.in12w],
              ]
                .filter((part): part is [number, string] => part[0] !== null)
                .map(([delta, span], i) => (
                  <span key={span}>
                    {i > 0 && ' · '}
                    <span style={{ color: deltaColor('efficiency', delta) }}>
                      {formatDeltaFixed(delta, 2)}
                      {span}
                    </span>
                  </span>
                ))}
            </span>
          ) : undefined
        }
      />
      <Sentence>{sentence}</Sentence>
      <ChartScrub
        count={view.dates.length}
        mode="line"
        onShift={onShift}
        readout={(i) => [t.analytics.cards.scrubWeek(bare(view.dates[i]!)), view.adjusted[i] != null && `${s.adjusted} ${formatDecimal(view.adjusted[i]!, 2)}`].filter(Boolean).join(' · ')}
      >
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block overflow-visible" aria-hidden>
          <path d={linePath(smooth(view.measured), min, max, W, H)} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <path d={linePath(smooth(view.adjusted), min, max, W, H)} fill="none" stroke="var(--foreground)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </ChartScrub>
      <Legend className="gap-x-4">
        <LegendItem swatch="line" color="var(--foreground)">{s.adjusted}</LegendItem>
        {/* Where no heat was taken out the two lines are one, and a key for the hidden one would point at nothing. */}
        {view.measured.some((m, i) => m != null && view.adjusted[i] != null && Math.abs(m - view.adjusted[i]!) >= 0.005) && (
          <LegendItem swatch="dash" color="var(--muted-foreground)">{s.measured}</LegendItem>
        )}
      </Legend>
      {rpe && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 border-t border-border pt-3" data-testid="rpe-row">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">{s.rpe}</span>
            <span className="text-xs text-muted-foreground">{s.rpeLine(formatDecimal(rpe.avg, 1), s.rpeTrend[rpe.trend]!)}</span>
          </div>
          <div className="flex h-[26px] items-end gap-[3px]" aria-hidden>
            {rpe.bars.map((v, i) => (
              <div key={i} className="w-[7px] rounded-[2px]" style={{ height: v === null ? 2 : Math.max(2, (v / rpeMax) * 24), background: i === rpe.bars.length - 1 ? 'var(--foreground)' : 'var(--series-2)' }} />
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}

/** A cost under this many seconds a km is noise, and goes unsaid. */
const COST_WORTH_SAYING = 5

/** A heat loss past this many seconds a km is worth a caution; less stays muted. */
export const HEAT_WARN_SEC = 10

export function heatColor(row: { best: boolean; cost: number | null }): string {
  if (row.best) return 'var(--pos)'
  return row.cost !== null && row.cost > HEAT_WARN_SEC ? 'var(--warn)' : 'var(--muted-foreground)'
}

/** Each band's bar is the seconds a km it loses against your best temperature band at the same heart rate. */
function HeatCostCard({ data }: { data: HeatImpactData | null }) {
  const s = t.analytics.cards.heatCost
  const view = heatView(data)
  if (!view) return null
  const labels = t.analytics.charts.heatImpact.bands
  const range = view.warm ? (view.warm.lo === view.warm.hi ? `${view.warm.hi}` : `${view.warm.lo}–${view.warm.hi}`) : null
  // A band without a run is a sentence, not an empty row: three of five read as a broken card.
  const empty = view.rows.filter((row) => row.pace === null).map((row) => labels[row.id] ?? row.id)
  return (
    <Card className="gap-2.5" testId="heat-card">
      <CardHead title={s.title} caption={s.caption(view.refHeartRate)} about={s.about} />
      <div className="mb-1">
        {(() => {
          const best = view.rows.find((row) => row.best)
          const cold = view.cold !== null && view.cold >= COST_WORTH_SAYING ? view.cold : null
          const warm = view.warm !== null && view.warm.hi >= COST_WORTH_SAYING ? range : null
          if (view.warm === null && view.cold === null) return <Sentence>{s.noWarm}</Sentence>
          if (cold === null && warm === null) return <Sentence>{s.little}</Sentence>
          const bold = ([a, b, c]: [string, string, string]) => (
            <>
              {a}
              <b className="font-semibold text-foreground">{b}</b>
              {c}
            </>
          )
          return (
            <p className="text-[13px] leading-[1.45] text-[var(--text-2)]" data-testid="heat-summary">
              {best && s.fastest(labels[best.id] ?? '')}
              {cold !== null && bold(s.coldCosts(String(cold)))}
              {warm !== null && bold(s.warmCosts(warm, cold !== null))}
              .
            </p>
          )
        })()}
      </div>
      <div className="flex flex-col gap-2.5">
        {view.rows.flatMap((row) => (row.pace === null ? [] : [{ ...row, pace: row.pace }])).map((row) => {
          const color = heatColor(row)
          return (
            <div key={row.id} className="grid grid-cols-[60px_minmax(0,1fr)_96px] items-center gap-3 text-[13px] sm:grid-cols-[72px_minmax(0,1fr)_110px] sm:gap-3.5" data-testid={`heat-${row.id}`}>
              <span className="whitespace-nowrap text-[var(--text-2)]">{labels[row.id]}</span>
              <div className="relative h-2 rounded-full bg-[var(--line-2)]">
                {row.best ? (
                  <span aria-hidden className="absolute left-0 top-1/2 size-2.5 -translate-y-1/2 rounded-full" style={{ background: color }} data-testid="heat-zero" />
                ) : (
                  row.cost !== null && <div className="h-full rounded-full" style={{ width: `${Math.min(1, row.cost / view.scale) * 100}%`, background: color }} data-testid="heat-bar" />
                )}
              </div>
              <span className="text-right">
                <b className="font-semibold text-foreground">{formatClock(row.pace)}</b>{' '}
                <span style={{ color }} data-testid="heat-loss">
                  {row.best ? s.best : s.plus(row.cost!)}
                </span>
              </span>
            </div>
          )
        })}
      </div>
      {empty.length > 0 && <p className="text-xs text-muted-foreground" data-testid="heat-untested">{s.noRunsIn(empty)}</p>}
      <p className="pt-1 text-xs text-muted-foreground" data-testid="heat-key">{s.barKey}</p>
    </Card>
  )
}

export interface PerformanceTabProps {
  window: DayWindow
  period: LoadPeriod
  onShift: (step: 1 | -1) => void
  today: string
  weeks: WeeklyTrendPoint[]
  vo2max: { value: number | null; samples: { date: string; vo2max: number }[] }
  threshold: { date: string; pace: number }[]
  predictions: PredictionDay[]
  race: GoalRaceInput | null
  heat: HeatImpactData | null
  paceBests: RunBests[]
  reprise?: boolean
  shortRaces?: boolean
}

export function PerformanceTab({ window, period, onShift, today, weeks, vo2max, threshold, predictions, race, heat, paceBests, reprise = false, shortRaces = false }: PerformanceTabProps) {
  const inWindow = weeksIn(weeks, window)
  const easy = paceShift(inWindow, (w) => w.easyPace)
  const workout = paceShift(inWindow, (w) => w.hardPace)
  return (
    <div className="flex flex-col gap-3.5">
      <SummaryStrip vo2={vo2View(window.live ? vo2max.value : null, vo2max.samples, window.live ? today : window.end)} threshold={thresholdShift(threshold, window)} easy={easy} />
      <PredictionsCard days={predictions} window={window} period={period} race={window.live ? race : null} reprise={reprise} shortRaces={shortRaces} />
      <PaceCurveCard runs={paceBests} window={window} period={period} threshold={threshold} onShift={onShift} />
      <PaceTrendCard weeks={inWindow} easy={easy} workout={workout} onShift={onShift} />
      <EfficiencyCard allWeeks={weeks} weeks={inWindow} end={window.end} onShift={onShift} />
      <RunningFormCard weeks={inWindow} period={period} />
      <HeatCostCard data={heat} />
    </div>
  )
}
