import { cardClass } from '@/components/ui/Card'
import { RUN_CHART_LINE } from '@/lib/colors'
import { formatDistance } from '@/lib/formatters'
import { t } from '@/i18n'

const W = 100
const H = 64
const PAD = 2
/** Pace and heart rate in lanes of their own: drawn over each other, the two lines tangle into one. */
const LANE_GAP = 8
const LANE_H = (H - LANE_GAP) / 2

function path(samples: number[], invert: boolean, top: number): string | null {
  const points = samples.filter((value) => Number.isFinite(value) && value > 0)
  if (points.length < 2) return null
  const lo = Math.min(...points)
  const hi = Math.max(...points)
  const span = hi - lo || 1
  return points
    .map((value, i) => {
      const x = (i / (points.length - 1)) * W
      const share = (value - lo) / span
      const y = top + PAD + (invert ? share : 1 - share) * (LANE_H - PAD * 2)
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(' ')
}

/** Whether either line can be drawn. */
export function hasPaceHrPreview(paceSamples: number[] | null, hrSamples: number[] | null): boolean {
  return !!(paceSamples && path(paceSamples, true, 0)) || !!(hrSamples && path(hrSamples, false, 0))
}

export function PaceHrPreview({
  paceSamples,
  hrSamples,
  distanceKm,
}: {
  paceSamples: number[] | null
  hrSamples: number[] | null
  distanceKm: number
}) {
  const s = t.activity.pacePreview
  const pace = paceSamples ? path(paceSamples, true, 0) : null
  const hr = hrSamples ? path(hrSamples, false, pace ? LANE_H + LANE_GAP : 0) : null
  if (!pace && !hr) return null

  return (
    <section className={cardClass({ className: 'flex flex-col gap-2' })} data-testid="pace-hr-preview">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-headline text-foreground">{s.title}</h3>
        <span className="shrink-0 whitespace-nowrap text-[12px] text-muted-foreground" data-testid="preview-distance">
          {`${formatDistance(distanceKm)} ${t.units.km}`}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${pace && hr ? H : LANE_H}`}
        preserveAspectRatio="none"
        className={pace && hr ? 'h-[70px] w-full' : 'h-[32px] w-full'}
        role="img"
        aria-label={s.title}
      >
        {pace && <path d={pace} fill="none" stroke={RUN_CHART_LINE.pace} strokeWidth="2.5" vectorEffect="non-scaling-stroke" data-testid="preview-pace" />}
        {hr && <path d={hr} fill="none" stroke={RUN_CHART_LINE.hr} strokeWidth="2.5" vectorEffect="non-scaling-stroke" data-testid="preview-hr" />}
      </svg>
    </section>
  )
}
