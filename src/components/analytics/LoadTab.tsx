'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import type { FormBand } from '@/domain/training/formBand'
import { SAFE_RATIO_HI, SAFE_RATIO_LO } from '@/domain/training/loadTrend'
import { formatDate, formatDecimal, MINUS } from '@/lib/formatters'
import { TRAINING_STATUS_COLORS } from '@/lib/colors'
import { cn } from '@/lib/utils'
import { deltaTone, DELTA_TONE_COLOR } from '@/lib/deltaTone'
import type { StatTone } from '@/components/ui/Stat'
import { t } from '@/i18n'
import { Card, CardHead, ChartScrub, LegendItem, Sentence } from './AnalyticsKit'
import { loadTrendView, loadTrendYMax, overnightView, recoveryView } from './loadRecoveryView'
import { LoadFocusCard } from './LoadFocusCard'
import type { AnalyticsBoardData } from './AnalyticsClient'
import { formView, statusView, type DayWindow, type LoadDay, type LoadPeriod, type StatusDay } from './analyticsView'
import { addDays, isoDate } from '@/lib/calendarDate'

/**
 * At the Training status cells' strength, set on the card as --form-fill: full-strength Fresh bars would be the
 * loudest thing on the tab.
 */
const formFill = (band: string) => `color-mix(in srgb, var(--form-band-fill-${band}) var(--form-fill), transparent)`
export const FORM_FILL: Record<FormBand, string> = {
  veryFresh: formFill('fresh'),
  fresh: formFill('fresh'),
  neutral: formFill('neutral'),
  tired: formFill('tired'),
}
export const FORM_FILL_STRENGTH = '[--form-fill:70%] dark:[--form-fill:60%]'

/** Very fresh is caution again: fitness starts to slip. */
const FORM_TONE: Record<FormBand, StatTone> = { tired: 'warn', neutral: 'muted', fresh: 'pos', veryFresh: 'warn' }

const signed = (n: number) => (n < 0 ? `${MINUS}${Math.abs(n)}` : n > 0 ? `+${n}` : '0')


const STATUS_COLOR = TRAINING_STATUS_COLORS
const bare = (iso: string) => formatDate(iso, { style: 'bare', year: 'never' })

/** The strip and its legend, lighter than today's full-strength cell. */
export function statusTint(status: keyof typeof STATUS_COLOR): string {
  return `color-mix(in srgb, ${STATUS_COLOR[status]} 60%, transparent)`
}

/** The status card's span, as its caption names it. */
const STATUS_SPAN: Record<LoadPeriod, 'days28' | 'weeks12' | 'months12'> = { '4w': 'days28', '12w': 'weeks12', '1y': 'months12' }

function StatusCard({
  days,
  window,
  period,
  onShift,
  estimated,
}: {
  days: StatusDay[]
  window: DayWindow
  period: LoadPeriod
  onShift: (step: 1 | -1) => void
  estimated: boolean
}) {
  const s = t.analytics.cards.status
  const names = t.trainingStatus.status
  const view = statusView(days, window)
  if (!view) return null
  const cells = view.cells
  return (
    <Card testId="status-card">
      <CardHead
        title={s.title}
        caption={(estimated ? s.captionEstimated : s.caption)((window.live ? s.spanLive : s.span)[STATUS_SPAN[period]])}
        about={estimated ? s.aboutEstimated : s.about}
      />
      <Sentence>
        <b>{names[view.current]}</b>
        {!window.live
          ? s.sentenceOn(bare(window.end), view.count, view.days)
          : view.currentDate === window.end
            ? s.sentenceToday(view.count, view.days)
            : view.currentDate === isoDate(addDays(new Date(`${window.end}T00:00:00`), -1))
              ? s.sentenceYesterday(view.count, view.days)
              : s.sentenceOnLive(bare(view.currentDate), view.count, view.days)}
      </Sentence>
      <ChartScrub count={cells.length} onShift={onShift} readout={(i) => `${bare(cells[i]!.date)} · ${cells[i]!.status ? names[cells[i]!.status!] : '–'}`}>
        <div className="grid h-[22px] gap-[3px]" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }} data-testid="training-status-strip">
          {cells.map((cell, i) => {
            const today = window.live && i === cells.length - 1
            return (
              <div
                key={cell.date}
                className={cn('rounded-[4px]', today && 'state-today')}
                data-today={today || undefined}
                style={{
                  // Today alone at full strength, in the shared today ring: a heavy ink outline reads as a different mark.
                  background: cell.status ? (today ? STATUS_COLOR[cell.status] : statusTint(cell.status)) : 'var(--track)',
                }}
              />
            )
          })}
        </div>
      </ChartScrub>
      {/* Each count right after its name: spread across the card, a count reads as the next item's. */}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" data-testid="status-legend">
        {view.totals.map(({ status, days: n }) => (
          <span key={status} className="flex items-center gap-1.5" data-testid="status-legend-item">
            <LegendItem swatch="square" color={statusTint(status)}>{names[status]}</LegendItem>
            <b className="font-semibold text-foreground">{s.days(n)}</b>
          </span>
        ))}
      </div>
    </Card>
  )
}

export type FormMetric = 'form' | 'fitness' | 'fatigue'

const FOCUS_MS = 2400
const FOCUS_CLASS = 'bg-[var(--surface-2)] shadow-[0_0_0_4px_var(--surface-2)]'

export interface LoadTabProps {
  /** A figure Today linked to, scrolled to and lit for a moment. */
  focus?: FormMetric | null
  window: DayWindow
  period: LoadPeriod
  onShift: (step: 1 | -1) => void
  today: string
  data: AnalyticsBoardData
  reprise?: boolean
  /** The second athlete's: no number takes a verdict colour, and an estimated training status stays hidden. */
  neutral?: boolean
}

const WARN = 'var(--warn)'

/** A move as an arrow and its size: ↗ 6, ↘ 23, → 0. */
function Move({ delta, metric, span, neutral }: { delta: number; metric: 'fitness' | 'fatigue'; span: string; neutral: boolean }) {
  const r = Math.round(delta)
  const Arrow = r > 0 ? ArrowUpRight : r < 0 ? ArrowDownRight : ArrowRight
  return (
    <span className="inline-flex items-center tabular-nums" style={{ color: neutral ? 'var(--muted-foreground)' : DELTA_TONE_COLOR[deltaTone(metric, r)] }}>
      <Arrow size={12} strokeWidth={1.8} aria-hidden />
      {Math.abs(r)}
      <span className="ml-1 text-muted-foreground">{t.analytics.cards.form.deltaIn(span)}</span>
    </span>
  )
}

function BigStat({ value, caption, color, testId, state }: { value: ReactNode; caption: string; color?: string; testId: string; state?: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-[26px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-foreground" style={{ color }} data-testid={testId} data-state={state}>
        {value}
      </span>
      <span className="whitespace-nowrap text-xs text-muted-foreground">{caption}</span>
    </div>
  )
}

/** A recovery figure as Load's numbers read: its name, the value, then one status word. */
function RecoveryStat({ label, value, unit, word, warn, testId }: { label: string; value: ReactNode; unit: string; word: string; warn: boolean; testId: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5" data-testid={testId}>
      <span className="truncate text-xs text-muted-foreground">{label}</span>
      <b className="whitespace-nowrap text-[20px] font-bold leading-tight tabular-nums text-foreground">
        {value} <small className="text-xs font-medium text-muted-foreground">{unit}</small>
      </b>
      <span className="text-xs font-semibold" style={{ color: warn ? WARN : 'var(--pos)' }} data-testid={`${testId}-word`}>
        {word}
      </span>
    </div>
  )
}

const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`

function LoadCard({
  pairs,
  load,
  window,
  period,
  yMax,
  estimated,
  neutral,
}: {
  pairs: AnalyticsBoardData['loads']
  load: LoadDay[]
  window: DayWindow
  period: LoadPeriod
  yMax: number
  estimated: boolean
  neutral: boolean
}) {
  const s = t.analytics.cards.loadCompact
  const view = loadTrendView(pairs, window, yMax)
  if (!view) return null
  // The window's fitness change, the one the Form card names: a weekly slope beside it told another story.
  const form = formView(load, window)
  const ramp = form ? form.fitnessDelta : null
  const out = !neutral && view.state !== 'in'
  const ratioOut = !neutral && (view.ratio < SAFE_RATIO_LO || view.ratio > SAFE_RATIO_HI)
  const W = 320
  const H = 76
  const pts = view.points
  // The domain is what is drawn, 10 % either side: from zero, the line and its band sit in the chart's top half.
  const lowest = Math.min(...pts.map((p) => Math.min(p.acute, p.lo)))
  const highest = Math.max(...pts.map((p) => Math.max(p.acute, p.hi)))
  const pad = Math.max(1, (highest - lowest) * 0.1)
  const x = (i: number) => (pts.length > 1 ? (i / (pts.length - 1)) * W : W / 2)
  const y = (v: number) => H - ((v - lowest + pad) / (highest - lowest + 2 * pad)) * H
  const band = `${pts.map((p, i) => `${x(i)},${y(p.hi)}`).join(' ')} ${[...pts].reverse().map((p, i) => `${x(pts.length - 1 - i)},${y(p.lo)}`).join(' ')}`
  return (
    <Card testId="load-card">
      <CardHead title={s.title} caption={s.caption} about={estimated ? t.analytics.cards.loadTrend.aboutEstimated : t.analytics.cards.loadTrend.about} />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-3">
        <BigStat value={view.acute} caption={s.safe(view.lo, view.hi)} color={out ? WARN : undefined} testId="load-trend-value" state={view.state} />
        <BigStat value={formatDecimal(view.ratio, 2)} caption={s.ratio} color={ratioOut ? WARN : undefined} testId="load-ratio" />
        {ramp !== null && <BigStat value={signed(ramp)} caption={s.fitnessIn(t.analytics.cards.form.spanShort[period])} color={neutral ? undefined : DELTA_TONE_COLOR[deltaTone('fitness', ramp)]} testId="fitness-ramp" />}
      </div>
      {/* The chart sets its height; the out-of-range dots lie over it. */}
      <div className="relative">
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block overflow-visible" aria-hidden data-testid="load-mini">
          <polygon points={band} fill="color-mix(in srgb, var(--data-done) 14%, transparent)" strokeLinejoin="round" />
          <polyline points={pts.map((p, i) => `${x(i)},${y(p.acute)}`).join(' ')} fill="none" stroke="var(--foreground)" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="absolute inset-0" aria-hidden>
          {pts.map((p, i) =>
            !neutral && p.out && i >= pts.length - 3 ? (
              <span key={p.date} className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${(x(i) / W) * 100}%`, top: y(p.acute), background: WARN }} />
            ) : null,
          )}
        </div>
      </div>
    </Card>
  )
}

function FormCard({
  load,
  nights,
  tracker,
  window,
  period,
  reprise,
  focus,
  neutral,
}: {
  load: LoadDay[]
  nights: AnalyticsBoardData['recovery']
  tracker: AnalyticsBoardData['nights']
  window: DayWindow
  period: LoadPeriod
  reprise: boolean
  focus: FormMetric | null
  neutral: boolean
}) {
  const s = t.analytics.cards.form
  const view = formView(load, window)
  const ref = useRef<HTMLElement>(null)
  const [faded, setFaded] = useState<FormMetric | null>(null)
  const lit = focus !== faded ? focus : null
  const shown = !!view
  useEffect(() => {
    if (!focus || !shown) return
    const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    // A frame later, so the shell's scroll-to-top on a pushed page does not undo it.
    const frame = requestAnimationFrame(() => ref.current?.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' }))
    const timer = setTimeout(() => setFaded(focus), FOCUS_MS)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [focus, shown])
  if (!view) return null
  const mark = (metric: FormMetric) => ({ 'data-metric': metric, 'data-focused': lit === metric || undefined, className: cn('rounded-[6px] transition-colors duration-500', lit === metric && FOCUS_CLASS) })
  const rhr = recoveryView(nights, window)?.restingHr ?? null
  const night = overnightView(tracker, window)
  const c = t.analytics.cards.loadCompact
  const bars = view.bars
  const scale = Math.max(10, ...bars.map((b) => Math.abs(b.form)))
  // Back from a break, both start near zero and the change would only repeat the value.
  const delta = (value: number, change: number, metric: 'fitness' | 'fatigue') =>
    reprise && change === value ? <span className="text-muted-foreground">{s.sinceReturn}</span> : <Move metric={metric} delta={change} span={s.spanShort[period]} neutral={neutral} />
  const recovery = [
    rhr && <RecoveryStat key="rhr" testId="form-rhr" label={c.restingHr} value={rhr.now} unit={t.units.bpm} word={rhr.side ? c.check : c.ok} warn={!!rhr.side} />,
    night?.sleep && <RecoveryStat key="sleep" testId="form-sleep" label={c.sleep} value={clock(night.sleep.last)} unit={t.units.hour} word={night.sleep.short ? c.short : c.ok} warn={night.sleep.short} />,
    night?.hrv && <RecoveryStat key="hrv" testId="form-hrv" label={c.hrv} value={night.hrv.now} unit={t.units.ms} word={night.out ? c.check : c.ok} warn={night.out} />,
  ].filter(Boolean)
  return (
    <Card className={FORM_FILL_STRENGTH} testId="form-card" ref={ref}>
      <CardHead title={s.title} caption={s.caption} about={s.about} />
      <div className="flex items-end gap-[18px]">
        <span {...mark('form')}>
          <span className="block text-[40px] font-bold leading-none tracking-[-0.02em] tabular-nums" data-testid="form-value" style={{ color: !neutral && FORM_TONE[view.band] === 'warn' ? WARN : undefined }}>
            {signed(view.form)}
          </span>
        </span>
        <span className="flex flex-col text-[13px] leading-normal text-[var(--text-2)]">
          <span {...mark('fitness')}>
            {s.fitness} <b className="font-bold text-foreground">{view.fitness}</b> <span data-testid="fitness-delta">{delta(view.fitness, view.fitnessDelta, 'fitness')}</span>
          </span>
          <span {...mark('fatigue')}>
            {s.fatigue} <b className="font-bold text-foreground">{view.fatigue}</b> <span data-testid="fatigue-delta">{delta(view.fatigue, view.fatigueDelta, 'fatigue')}</span>
          </span>
        </span>
      </div>
      {/* Above the zero line fresh, below it tired: a tired day no longer reads as a tall good bar. */}
      <div className="relative flex h-[30px]" style={{ gap: bars.length > 30 ? 1 : 3 }} data-testid="form-strip">
        {bars.map((bar) => (
          <span key={bar.date} className="relative min-w-0 flex-1">
            <span
              data-band={bar.band}
              data-side={bar.form < 0 ? 'below' : 'above'}
              className="absolute inset-x-0 rounded-[2px]"
              style={{
                height: `max(2px, ${(Math.abs(bar.form) / scale) * 50}%)`,
                ...(bar.form < 0 ? { top: '50%' } : { bottom: '50%' }),
                background: FORM_FILL[neutral ? 'neutral' : bar.band],
              }}
            />
          </span>
        ))}
      </div>
      {recovery.length > 0 && (
        <div className="grid grid-cols-3 gap-2 border-t border-border pt-2.5" data-testid="form-recovery">
          {recovery}
        </div>
      )}
    </Card>
  )
}

export function LoadTab({ window, period, onShift, today, data, reprise = false, focus = null, neutral = false }: LoadTabProps) {
  const yMax = loadTrendYMax(data.loads, today)
  return (
    <div className="flex flex-col gap-3.5">
      <LoadCard pairs={data.loads} load={data.load} window={window} period={period} yMax={yMax} estimated={data.estimated.loads} neutral={neutral} />
      <FormCard load={data.load} nights={data.recovery} tracker={data.nights} window={window} period={period} reprise={reprise} focus={focus} neutral={neutral} />
      {/* The watch's own status as its chart, not a sentence in the coach card; the app's own estimate grades her load. */}
      {!(neutral && data.estimated.status) && <StatusCard days={data.status} window={window} period={period} onShift={onShift} estimated={data.estimated.status} />}
      {/* The sync keeps only the latest balance, so a window back in time has none. */}
      {window.live && <LoadFocusCard balance={data.balance} today={today} />}
    </div>
  )
}
