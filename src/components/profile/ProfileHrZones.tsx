import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cardClass } from '@/components/ui/Card'
import type { AthleteProfile } from '@/infrastructure/repositories/JsonAthleteRepository'
import type { TrainingZonesData } from '@/application/usecases/GetTrainingZones'
import { formatClock as fmt, formatDate } from '@/lib/formatters'
import { t } from '@/i18n'
import { hrZoneColor, type SessionZone } from '@/lib/colors'
import { cn } from '@/lib/utils'

type Bounds = [number, number, number, number, number]

const HR_PERCENTS = [0.65, 0.8, 0.89, 0.95, 1.0]

// The rows share the columns through a subgrid, so the widest pace (« 9:38–12:07 ») sets its column's width.
const TABLE_GRID = 'grid grid-cols-[6px_minmax(0,1fr)_auto_auto] gap-x-2'
const TABLE_GRID_NO_PACE = 'grid grid-cols-[6px_minmax(0,1fr)_auto] gap-x-2.5'

/** Each zone's share of the ramp is its HR width; Z5 runs to max HR, or as wide as Z4 without one. */
export function zoneWidths(zones: { min: number; max: number | null }[], maxHr: number | undefined): number[] {
  return zones.map((z, i) => {
    if (z.max !== null) return z.max - z.min + 1
    const prev = zones[i - 1]
    if (maxHr !== undefined && maxHr > z.min) return maxHr - z.min + 1
    return prev && prev.max !== null ? prev.max - prev.min + 1 : 1
  })
}

/** Time in zones and its verdict live on Analytics alone: two windows and two verdicts disagreed. */
export const TIME_IN_ZONES_HREF = '/analytics?tab=health'

function defaultBounds(lthr: number): Bounds {
  return HR_PERCENTS.map((p) => Math.round(lthr * p)) as Bounds
}

function bpmRangeLabel(min: number, max: number | null): string {
  return max === null ? `≥ ${min}` : `${min}–${max}`
}

interface Props {
  athlete: Pick<AthleteProfile, 'lthrBpm' | 'maxHrBpm' | 'hrZoneBoundsBpm'>
  paceZones?: TrainingZonesData | null
}

export function ProfileHrZones({ athlete, paceZones }: Props) {
  const s = t.profile.trainingZones
  const lthr = athlete.lthrBpm
  const bounds = athlete.hrZoneBoundsBpm ?? (lthr !== undefined ? defaultBounds(lthr) : null)

  if (bounds === null) return null

  const paceByHrZone = new Map((paceZones?.zones ?? []).map((zone) => [zone.hrZone, zone]))
  const easyZone = paceByHrZone.get(2)
  const warmupPaceSecPerKm = easyZone ? easyZone.paceMaxSecPerKm + 1 : null

  const paceLabel = (zone: number): string | null => {
    if (zone === 1) return warmupPaceSecPerKm !== null ? `≥ ${fmt(warmupPaceSecPerKm)}` : null
    const pace = paceByHrZone.get(zone)
    return pace ? `${fmt(pace.paceMinSecPerKm)}–${fmt(pace.paceMaxSecPerKm)}` : null
  }

  // Z1 first, the order every zone list in the app uses.
  const zones = [
    { zone: 1, min: bounds[0], max: bounds[1] - 1 },
    { zone: 2, min: bounds[1], max: bounds[2] - 1 },
    { zone: 3, min: bounds[2], max: bounds[3] - 1 },
    { zone: 4, min: bounds[3], max: bounds[4] - 1 },
    { zone: 5, min: bounds[4], max: null as number | null },
  ].map((z) => ({ ...z, pace: paceLabel(z.zone) }))
  const showPace = zones.some((z) => z.pace !== null)
  const tableGrid = showPace ? TABLE_GRID : TABLE_GRID_NO_PACE
  const source = lthr !== undefined ? s.fromThreshold(lthr) : athlete.maxHrBpm !== undefined ? s.fromMax(athlete.maxHrBpm) : null

  const widths = zoneWidths(zones, athlete.maxHrBpm)

  return (
    <section className={cardClass({ className: 'flex flex-col gap-2.5' })} data-testid="training-zones">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 className="text-headline text-foreground">{s.title}</h2>
        {source && <span className="text-xs text-muted-foreground" data-testid="zones-source">{source}</span>}
      </div>

      <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-[4px]" data-testid="zone-ramp">
        {zones.map(({ zone }, i) => (
          <span key={zone} style={{ flex: widths[i], background: hrZoneColor(zone as SessionZone) }} />
        ))}
      </div>

      <div className={tableGrid}>
        {zones.map(({ zone, min, max, pace }, i) => (
          <div
            key={zone}
            className={cn('col-span-full grid min-h-[44px] grid-cols-subgrid items-center text-[14px]', i > 0 && 'border-t border-border')}
            data-testid={`zone-row-${zone}`}
          >
            <span aria-hidden className="h-[26px] w-1.5 rounded-[3px]" style={{ background: hrZoneColor(zone as SessionZone) }} />
            <span className="min-w-0 leading-tight text-foreground">
              {t.trainingZones.zoneNumber(zone)} {t.zoneLabels[zone]}
            </span>
            <span className="whitespace-nowrap text-right tabular-nums text-foreground">{bpmRangeLabel(min, max)}</span>
            {showPace && <span className="whitespace-nowrap text-right tabular-nums text-[var(--text-2)]">{pace ?? '-'}</span>}
          </div>
        ))}
        {!showPace && <p className="col-span-full border-t border-border pt-2 text-[12px] text-muted-foreground text-pretty" data-testid="hr-only">{s.hrOnly}</p>}
        {paceZones?.estimate && (
          <p className="col-span-full border-t border-border pt-2 text-[12px] text-muted-foreground text-pretty" data-testid="pace-estimate">
            {s.estimatedPaces(t.records.distances[paceZones.estimate.effort] ?? paceZones.estimate.effort, formatDate(paceZones.estimate.date))}
          </p>
        )}
      </div>

      <Link href={TIME_IN_ZONES_HREF} className="hit-44 flex items-center justify-between border-t border-border pt-2.5 text-[13px] font-medium text-foreground" data-testid="time-in-zones-link">
        {s.timeInZones}
        <ChevronRight size={16} aria-hidden className="text-subtle" />
      </Link>
    </section>
  )
}
