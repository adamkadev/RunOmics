import Link from 'next/link'
import type { ReactNode } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { cardClass } from '@/components/ui/Card'
import { GOALS_RACES_HREF } from '@/components/goals/goalsHref'
import { Stat, StatGrid } from '@/components/ui/Stat'
import { CardTitle } from '@/components/ui/SectionLabel'
import { shortDist } from '@/components/goals/shortDistance'
import { MINUS, formatClock, formatDate, formatDelta, formatDuration, formatPace } from '@/lib/formatters'
import { deltaColor } from '@/lib/deltaTone'
import { linePath } from '@/lib/linePath'
import { cn } from '@/lib/utils'
import { daysBetween, evenSplit, pacingCheckpoints, predictionChange, type PredictionPoint } from '@/domain/race/pacing'
import type { RacePageData } from '@/application/usecases/GetRacePage'
import { formBand } from '@/domain/training/formBand'
import type { FormForecast, FormPoint } from '@/domain/training/formForecast'
import { t } from '@/i18n'
import { raceDisplayName } from '@/components/goals/raceName'

const bare = (iso: string) => formatDate(iso, { style: 'bare', year: 'never' })

function signed(seconds: number): string {
  const rounded = Math.round(seconds)
  const abs = Math.abs(rounded)
  return `${rounded < 0 ? MINUS : rounded > 0 ? '+' : ''}${abs < 60 ? `${abs} s` : formatClock(abs)}`
}

function TrendLine({ points, target, label }: { points: PredictionPoint[]; target: number | null; label: string }) {
  const values = points.map((p) => p.seconds)
  const lo = Math.min(...values, target ?? Infinity)
  const hi = Math.max(...values, target ?? -Infinity)
  // By date, not by index: a gap in Garmin's series keeps its width.
  const first = points[0]!.date
  const byDay: (number | null)[] = Array.from({ length: daysBetween(first, points.at(-1)!.date) + 1 }, () => null)
  for (const p of points) byDay[daysBetween(first, p.date)] = -p.seconds
  const pad = (hi - lo) * 0.15 || 5
  const W = 320
  const H = 40
  // Faster is up: a smaller time sits higher.
  const y = (s: number) => H - ((hi + pad - s) / (hi - lo + 2 * pad)) * H
  return (
    <svg role="img" aria-label={label} width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-3.5 block" data-testid="race-trend-line">
      {target !== null && (
        <line x1={0} x2={W} y1={y(target)} y2={y(target)} stroke="var(--band)" strokeWidth="1" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
      )}
      <path d={linePath(byDay, -(hi + pad), -(lo - pad), W, H)} fill="none" stroke="var(--foreground)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** In % of the scale's width: the ends leave room for a centred label. */
const SCALE_FROM = 8
const SCALE_TO = 92
/** Closer than this, two labels on the scale would overlap. */
const SCALE_MIN_GAP = 30

/** Each time's place on the scale in %, faster to the left, nudged apart so no two labels overlap. */
export function scalePositions(seconds: readonly number[]): number[] {
  const lo = Math.min(...seconds)
  const hi = Math.max(...seconds)
  const order = seconds.map((s, i) => ({ s, i })).sort((a, b) => a.s - b.s || a.i - b.i)
  const at = order.map(({ s }) => (hi === lo ? (SCALE_FROM + SCALE_TO) / 2 : SCALE_FROM + ((s - lo) / (hi - lo)) * (SCALE_TO - SCALE_FROM)))
  for (let k = 1; k < at.length; k++) at[k] = Math.max(at[k]!, at[k - 1]! + SCALE_MIN_GAP)
  at[at.length - 1] = Math.min(at.at(-1)!, SCALE_TO)
  for (let k = at.length - 2; k >= 0; k--) at[k] = Math.min(at[k]!, at[k + 1]! - SCALE_MIN_GAP)
  const out: number[] = []
  order.forEach(({ i }, k) => {
    out[i] = Math.round(at[k]!)
  })
  return out
}

type ScalePoint = { key: string; label: string; seconds: number; dot: string }

function RaceScale({ points }: { points: ScalePoint[] }) {
  const left = scalePositions(points.map((p) => p.seconds))
  return (
    <div
      role="img"
      aria-label={t.race.scaleLabel(points.map((p) => `${p.label} ${formatDuration(p.seconds)}`).join(', '))}
      className="relative mx-1.5 mt-1 h-14"
      data-testid="race-scale"
    >
      <span aria-hidden className="absolute inset-x-0 top-[22px] h-0.5 bg-[var(--line-2)]" />
      {points.map((p, i) => (
        <span
          key={p.key}
          aria-hidden
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-center text-[11px] tabular-nums text-muted-foreground"
          style={{ left: `${left[i]}%` }}
          data-testid="race-scale-point"
          data-point={p.key}
        >
          {p.label}
          <i className={cn('mx-auto mb-1 mt-[3px] box-border block size-3 rounded-full', p.dot)} />
          {formatDuration(p.seconds)}
        </span>
      ))}
    </div>
  )
}

function FormLine({ points }: { points: FormPoint[] }) {
  const values = points.map((p) => p.tsb)
  const pad = 5
  const lo = Math.min(...values, 0) - pad
  const hi = Math.max(...values, 0) + pad
  const W = 1000
  const H = 64
  const todayIndex = points.findLastIndex((p) => !p.planned)
  const done = values.map((v, i) => (i <= todayIndex ? v : null))
  const ahead = values.map((v, i) => (i >= todayIndex ? v : null))
  const zero = H - ((0 - lo) / (hi - lo)) * H
  return (
    <div className="flex flex-col gap-1">
      <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block" aria-hidden data-testid="race-form-line">
        <line x1={0} x2={W} y1={zero} y2={zero} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={linePath(done, lo, hi, W, H)} fill="none" stroke="var(--foreground)" strokeWidth="1.75" vectorEffect="non-scaling-stroke" />
        <path d={linePath(ahead, lo, hi, W, H)} fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex justify-between text-[11px] text-muted-foreground">
        <span>{bare(points[0]!.date)}</span>
        <span>{t.race.formRaceDay}</span>
      </div>
    </div>
  )
}

function RaceDayForm({ form }: { form: FormForecast }) {
  const r = t.race
  const readiness = t.dashboard.readiness
  if (form.kind !== 'forecast') return null
  return (
    <section className={cardClass({ className: 'flex flex-col gap-3' })} data-testid="race-form" data-state={form.kind}>
      <CardTitle as="h2">{r.formTitle}</CardTitle>
      <StatGrid columns={3}>
        <Stat
          label={readiness.formLabel}
          value={<span data-testid="race-form-tsb">{formatDelta(Math.round(form.raceDay.tsb))}</span>}
          meaning={t.formBand[formBand(form.raceDay.tsb)]}
        />
        <Stat label={readiness.ctl} value={Math.round(form.raceDay.ctl)} />
        <Stat label={readiness.atl} value={Math.round(form.raceDay.atl)} />
      </StatGrid>
      {form.points.length >= 2 && <FormLine points={form.points} />}
      <p className="text-[12px] text-muted-foreground text-pretty">
        {r.formToday(formatDelta(Math.round(form.tsbToday)))} {r.formCaption}
      </p>
    </section>
  )
}

export function NoRace({ back }: { back?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5">
      <PageHeader back={back} title={t.race.title} className="mb-1.5" />
      <section className={cardClass({ className: 'flex flex-col gap-1.5' })} data-testid="race-none">
        <CardTitle as="h2">{t.race.noneTitle}</CardTitle>
        <p className="text-sm text-muted-foreground text-pretty">{t.race.none}</p>
        <Link href={GOALS_RACES_HREF} className="hit-44 self-start text-sm font-medium text-accent-text" data-testid="race-none-action">
          {t.goals.emptyAction}
        </Link>
      </section>
    </div>
  )
}

function countdown(days: number): string {
  if (days <= 0) return t.nextRace.today
  if (days === 1) return t.nextRace.tomorrow
  return t.race.daysLeft(days)
}

export function RaceView({ data, back }: { data: RacePageData; back?: ReactNode }) {
  const r = t.race
  const { race, distanceKm, daysUntil, predictedSeconds, targetSeconds, pb, trend, estimate, form } = data
  const predicted = estimate ? r.estimated : r.predicted
  const gap = predictedSeconds !== null && targetSeconds !== null ? predictedSeconds - targetSeconds : null
  const change = predictionChange(trend)
  const columns = [
    ...(targetSeconds !== null ? [{ label: r.target, seconds: targetSeconds }] : []),
    ...(predictedSeconds !== null ? [{ label: predicted, seconds: predictedSeconds }] : []),
  ]
  const name = raceDisplayName(race)
  const distance = shortDist(race.distance)
  const scale: ScalePoint[] = [
    ...(predictedSeconds !== null ? [{ key: 'predicted', label: predicted, seconds: predictedSeconds, dot: 'bg-foreground' }] : []),
    ...(targetSeconds !== null ? [{ key: 'target', label: r.target, seconds: targetSeconds, dot: 'border-2 border-foreground' }] : []),
    ...(pb ? [{ key: 'best', label: r.best, seconds: pb.seconds, dot: 'bg-[var(--band)]' }] : []),
  ]
  const showTrend = trend.length >= 2
  const hasCard = predictedSeconds !== null || scale.length >= 2 || showTrend

  return (
    <div className="flex flex-col gap-3">
      <PageHeader back={back} title={name} titleProps={{ 'data-bar-title': name }}>
        <p className="text-[13px] leading-[18px] text-[var(--text-2)]" data-testid="race-facts">
          {[name.includes(distance) ? null : distance, formatDate(race.date, { year: 'never' }), race.location].filter(Boolean).join(' · ')}
          {' · '}
          <b className="font-semibold text-foreground">{countdown(daysUntil)}</b>
        </p>
      </PageHeader>

      {hasCard && (
        <section className={cardClass({ className: 'flex flex-col gap-2.5' })} data-testid="race-stand">
          {gap !== null && (
            <p className="text-eyebrow uppercase" style={{ color: gap > 0 ? 'var(--warn)' : 'var(--pos)' }} data-testid="race-gap">
              {(gap > 0 ? r.toFind : r.inHand)(formatClock(Math.abs(gap)))}
            </p>
          )}
          {predictedSeconds !== null && (
            <p className="flex items-baseline gap-2" data-testid="race-predicted">
              <span className="text-[40px] font-bold leading-none tracking-[-0.02em] tabular-nums text-foreground">{formatDuration(predictedSeconds)}</span>
              <span className="text-sm text-[var(--text-2)]">{estimate ? r.estimatedCaption : r.predictedCaption}</span>
            </p>
          )}
          {scale.length >= 2 && <RaceScale points={scale} />}
          {showTrend && (
            <TrendLine
              points={trend}
              target={targetSeconds}
              label={change ? r.trendLabel(signed(change.seconds), change.weeks) : r.title}
            />
          )}
          {showTrend && change && (
            <p className="text-[13px] text-muted-foreground" data-testid="race-trend-change">
              {Math.round(change.seconds) === 0 ? (
                r.trendFlat(change.weeks)
              ) : (
                <>
                  <b className="text-[15px] font-semibold" style={{ color: deltaColor('race', change.seconds, { value: trend.at(-1)!.seconds }) }}>
                    {signed(change.seconds)}
                  </b>{' '}
                  {r.trendIn(change.weeks)}
                </>
              )}
            </p>
          )}
          {estimate && (
            <p className="text-[12px] text-muted-foreground text-pretty" data-testid="race-estimate">
              {r.estimatedBy(t.records.distances[estimate.effort] ?? estimate.effort, formatDate(estimate.date))}
            </p>
          )}
        </section>
      )}

      <RaceDayForm form={form} />

      {columns.length > 0 && (
        <section className={cardClass({ className: 'flex flex-col gap-2' })} data-testid="race-pacing">
          <CardTitle as="h2">{r.pacingTitle}</CardTitle>
          <p className="text-xs text-muted-foreground text-pretty">{r.pacingCaption}</p>
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="py-1.5 text-left font-normal">{r.split}</th>
                {columns.map((c) => <th key={c.label} scope="col" className="py-1.5 text-right font-normal">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border">
                <th scope="row" className="py-2 text-left font-normal text-muted-foreground">{r.pace}</th>
                {columns.map((c) => <td key={c.label} className="py-2 text-right font-semibold text-foreground">{formatPace(c.seconds / distanceKm)}</td>)}
              </tr>
              {pacingCheckpoints(distanceKm).map((km) => (
                <tr key={km} className="border-t border-border" data-testid="race-split">
                  <th scope="row" className="py-2 text-left font-normal text-foreground">{km === distanceKm ? r.finish : `${km} ${t.units.km}`}</th>
                  {columns.map((c) => <td key={c.label} className="py-2 text-right text-foreground">{formatDuration(evenSplit(c.seconds, distanceKm, km))}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
