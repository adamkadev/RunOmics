'use client'

import type { FitnessAgeView } from '@/application/usecases/GetFitnessAge'
import { ChartScrub } from '@/components/analytics/AnalyticsKit'
import { cardClass } from '@/components/ui/Card'
import { formatDate, formatDecimal } from '@/lib/formatters'
import { linePath } from '@/lib/linePath'
import { t } from '@/i18n'

const W = 1000
const H = 40
const bare = (iso: string) => formatDate(iso, { style: 'bare', year: 'never' })

function Trend({ trend, age }: { trend: FitnessAgeView['trend']; age: number | null }) {
  const values = trend.map((s) => s.years)
  // The real age is on the scale, so the line reads as younger or older than it.
  const scale = age === null ? values : [...values, age]
  const pad = Math.max(0.5, (Math.max(...scale) - Math.min(...scale)) * 0.1)
  const min = Math.min(...scale) - pad
  const max = Math.max(...scale) + pad
  const y = (v: number) => H - ((v - min) / (max - min)) * H
  return (
    <ChartScrub count={trend.length} mode="line" readout={(i) => `${bare(trend[i]!.date)} · ${formatDecimal(trend[i]!.years, 1)}`}>
      <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block overflow-visible" aria-hidden data-testid="fitness-age-trend">
        {age !== null && <line x1="0" x2={W} y1={y(age)} y2={y(age)} stroke="var(--muted-foreground)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" data-testid="fitness-age-real" />}
        <path d={linePath(values, min, max, W, H)} fill="none" stroke="var(--foreground)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </ChartScrub>
  )
}

export function FitnessAgeCard({ view, reprise = false }: { view: FitnessAgeView; reprise?: boolean }) {
  const a = t.settings.athlete
  const now = Math.round(view.now)
  const younger = view.age === null ? null : view.age - now
  const band = younger === null ? null : younger > 0 ? a.fitnessAgeBand.younger(younger) : younger < 0 ? a.fitnessAgeBand.older(-younger) : a.fitnessAgeBand.onPar
  // A reprise reads the break's detraining: the number stands, unjudged.
  const tone = reprise || younger === null || younger === 0 ? 'var(--muted-foreground)' : younger > 0 ? 'var(--pos)' : 'var(--warn)'
  return (
    <section className={cardClass({ className: 'flex flex-col gap-1 pb-2.5' })} data-testid="fitness-age-card">
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-[15px] font-semibold text-foreground">
          <span>{a.fitnessAge}</span>
          <b className="text-[20px] font-bold tabular-nums" data-testid="fitness-age-value">{now}</b>
          {band && <span className="text-[13px] font-normal" style={{ color: tone }}>{band}</span>}
        </p>
        {view.achievable !== null && (
          <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground" data-testid="fitness-age-achievable">
            {a.achievableFitnessAge} {Math.round(view.achievable)}
          </span>
        )}
      </div>
      {view.trend.length > 0 && <Trend trend={view.trend} age={view.age} />}
    </section>
  )
}
