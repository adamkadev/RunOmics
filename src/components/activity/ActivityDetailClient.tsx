'use client'

import { Fragment, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import type { ActivityDetailView } from './activityViews'
import type { ActivityType } from '@/domain/activity/types'
import type { VerdictTone } from '@/domain/activity/runVerdict'
import type { NumberRange } from '@/domain/coaching/types'
import { aerobicDecoupling } from '@/domain/activity/decoupling'
import { repSet } from '@/domain/activity/repSet'
import type { QualifiedEffort } from '@/application/usecases/GetRecords'
import type { DynamicsBaseline } from '@/application/usecases/GetDynamicsBaseline'
import type { ControlledRunView } from '@/application/coaching/controlledRunView'
import { RunMapHero } from './RunMapHero'
import { RunVerdict, RUN_CHIP_CLASS } from './RunVerdict'
import { RunEffortCard, hasRunEffort } from './RunEffortCard'
import { PaceHrPreview, hasPaceHrPreview } from './PaceHrPreview'
import { KmSplits } from './KmSplits'
import { BestEfforts } from './BestEfforts'
import { RunPlace } from './RunPlace'
import { ControlledThresholdCard } from './ControlledThresholdCard'
import { RepSetCard, hasRepTargets } from './IntervalSet'
import { ConditionsChip } from './ConditionsChip'
import { SectionNav, SECTION_SCROLL_MARGIN, sectionAnchor, type SectionLink } from './SectionNav'
import type { ChartZones } from './chartStackLanes'
import { formatClock, formatDistance, formatDurationRounded } from '@/lib/formatters'
import { ChartCardSkeleton } from '@/components/ui/Skeleton'
import { StickyBar } from '@/components/ui/StickyBar'
import { TypeDot } from '@/components/ui/TypeDot'
import { cn } from '@/lib/utils'
import type { SimilarRunsData } from '@/application/usecases/GetSimilarRuns'
import { SimilarRuns } from './SimilarRuns'
import { ActivityNotes } from './ActivityNotes'
import { garminActivityUrl } from './runConditions'
import { isWatchId } from '@/lib/garminConnect'
import { RunShoe, type ShoeOption } from './RunShoe'
import type { Insight } from '@/lib/gemini'
import { t } from '@/i18n'

// Their code loads apart from the page's, while the sections above them draw.
const sectionLoading = () => <ChartCardSkeleton />
const ChartStack = dynamic(() => import('./ChartStack').then((m) => m.ChartStack), { loading: sectionLoading })
const RunningDynamics = dynamic(() => import('./RunningDynamics').then((m) => m.RunningDynamics), { loading: sectionLoading })

interface Props {
  activity: ActivityDetailView
  name: string
  /** Its session's type, where it has one. */
  shownType?: ActivityType
  dateLabel: string
  /** The watch's own comment. */
  comment?: string
  qualifiedEfforts?: QualifiedEffort[]
  aiVerdict: Insight | null
  verdictTone: VerdictTone
  dynamicsBaseline: DynamicsBaseline | null
  shoe?: (ShoeOption & { source?: 'choice' }) | null
  /** The active shoes the owner can pick for this run. */
  shoeOptions?: ShoeOption[]
  similarRuns?: SimilarRunsData | null
  /** The official result and new ground, in the Efforts section. */
  extras?: ReactNode
  footer?: ReactNode
  back?: ReactNode
  share?: ReactNode
  chartZones?: ChartZones | null
  plannedRepPace?: NumberRange | null
  /** A controlled threshold run read against its plan: its reps lead the sections. */
  controlledRun?: ControlledRunView | null
}

type SectionId = 'reps' | 'splits' | 'zones' | 'efforts' | 'charts' | 'dynamics'

interface PrimaryStat {
  value: string
  caption: string
  /** Read aloud where the unit alone doesn't say what the figure is: a time under an hour has none. */
  label?: string
}

function buildMapStats(activity: ActivityDetailView) {
  const s = t.activity.map.stats
  const stats: { label: string; value: string; unit?: string }[] = [
    { label: s.distance, value: formatDistance(activity.distanceKm), unit: t.units.km },
    { label: s.time, ...formatDurationRounded(activity.durationSeconds) },
  ]
  if (activity.paceSecPerKm) stats.push({ label: s.pace, value: formatClock(activity.paceSecPerKm), unit: t.units.perKm })
  if (activity.elevationGain != null) stats.push({ label: s.elevation, value: `+${Math.round(activity.elevationGain)}`, unit: t.units.m })
  return stats
}

/** The four figures under the title on one line, each with its unit beside it: "13.0 km", "1:05 h", "5:00 /km", "152 bpm". */
function buildPrimaryStats(activity: Pick<ActivityDetailView, 'distanceKm' | 'durationSeconds' | 'paceSecPerKm' | 'avgHeartRate'>): PrimaryStat[] {
  const time = formatDurationRounded(activity.durationSeconds)
  const stats: PrimaryStat[] = [
    { value: formatDistance(activity.distanceKm), caption: t.units.km },
    { value: time.value, caption: time.unit, label: t.activity.stats.time },
  ]
  if (activity.paceSecPerKm) stats.push({ value: formatClock(activity.paceSecPerKm), caption: t.units.perKm })
  if (activity.avgHeartRate) stats.push({ value: `${activity.avgHeartRate}`, caption: t.units.bpm })
  return stats
}

/** 26 pt where its quarter allows, else what fits h:mm:ss (3.65 em at 700) in it: (100cqi - 24px) / 4 / 3.65. */
const STAT_VALUE_SIZE = 'text-[length:min(26px,calc((100cqi_-_24px)_/_14.6))]'

function MapCardStats({ stats }: { stats: ReturnType<typeof buildMapStats> }) {
  return (
    <div className="grid grid-flow-col grid-cols-[repeat(4,auto)] grid-rows-[44px_auto] justify-between gap-x-2 gap-y-0.5 [container-type:inline-size]" data-testid="map-card-stats">
      {stats.map((stat) => (
        <Fragment key={stat.label}>
          <span className={cn('block h-8 min-w-0 self-end whitespace-nowrap font-bold leading-8 tracking-[-0.02em] tabular-nums text-foreground', STAT_VALUE_SIZE)}>
            {stat.value}
            {stat.unit && <span className="ml-[3px] text-[14px] font-normal leading-none tracking-normal text-muted-foreground">{stat.unit}</span>}
          </span>
          <span className="min-w-0 truncate text-[15px] leading-5 text-muted-foreground">{stat.label}</span>
        </Fragment>
      ))}
    </div>
  )
}

function StatRow({ stats }: { stats: PrimaryStat[] }) {
  return (
    // One line, units beside the figures: a caption row under them cost 24 pt for words the units already say.
    <div className="flex items-baseline justify-between gap-2" data-testid="run-stats">
      {stats.map((stat, i) => (
        <span key={i} className="flex min-w-0 items-baseline gap-[3px] whitespace-nowrap">
          <span data-stat-value className="text-[clamp(18px,5.9vw,22px)] font-bold leading-7 tracking-[-0.02em] tabular-nums text-foreground">
            {stat.value}
          </span>
          {stat.caption && (
            <span data-stat-label className="text-[13px] text-muted-foreground">
              {stat.caption}
            </span>
          )}
          {stat.label && <span className="sr-only">{stat.label}</span>}
        </span>
      ))}
    </div>
  )
}

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  return (
    <section id={sectionAnchor(id)} aria-label={t.activity.tabs[id === 'splits' ? 'intervals' : id]} className={cn('flex flex-col gap-3.5', SECTION_SCROLL_MARGIN)}>
      {children}
    </section>
  )
}

const NO_SHOES: ShoeOption[] = []

export function ActivityDetailClient({
  activity,
  name,
  shownType,
  dateLabel,
  comment,
  qualifiedEfforts,
  aiVerdict,
  verdictTone,
  dynamicsBaseline,
  shoe = null,
  shoeOptions = NO_SHOES,
  similarRuns = null,
  extras,
  footer,
  back,
  share,
  chartZones = null,
  plannedRepPace = null,
  controlledRun = null,
}: Props) {
  const type = shownType ?? activity.type
  const hasCharts = !!(activity.elevationProfile || activity.paceSamples || activity.cadenceSamples || activity.hrSamples)
  const hasSplits = !!(activity.splits && activity.splits.length > 0)
  const hasDynamics = !!(
    activity.strideLengthM != null ||
    activity.groundContactMs != null ||
    activity.verticalOscillationMm != null ||
    activity.verticalRatioPct != null
  )
  const decoupling = aerobicDecoupling(activity)
  const hasZones = hasRunEffort({ hrZones: activity.hrZones, aer: activity.aerTrainingEffect, ana: activity.anaTrainingEffect, decoupling })
  const hasPreview = hasPaceHrPreview(activity.paceSamples, activity.hrSamples)
  const hasBestEfforts = Object.entries(activity.bestEfforts ?? {}).some(([key, value]) => key !== '1mile' && value != null)

  const set = !controlledRun && activity.splits ? repSet(activity.splits, plannedRepPace) : null
  // A Base run's intervals are run/walk or strides, not reps to grade: they stay in its splits.
  const liftedSet = type !== 'Base' && hasRepTargets(set) ? set : null
  const hasReps = !!controlledRun || !!liftedSet

  const scrollToCharts = hasCharts
    ? () => document.getElementById(sectionAnchor('charts'))?.scrollIntoView({ block: 'start' })
    : undefined

  const sectionShown: Record<SectionId, boolean> = {
    reps: hasReps,
    splits: hasSplits || hasPreview,
    zones: hasZones,
    efforts: hasBestEfforts || !!extras || !!similarRuns,
    charts: hasCharts,
    dynamics: hasDynamics,
  }
  const links: SectionLink<SectionId>[] = (Object.keys(sectionShown) as SectionId[])
    .filter((id) => sectionShown[id])
    .map((id) => ({ id, label: t.activity.tabs[id === 'splits' ? 'intervals' : id] }))

  return (
    <>
      <RunMapHero
        route={activity.route ?? null}
        back={back}
        share={share}
        conditions={activity.weather ? <ConditionsChip weather={activity.weather} /> : undefined}
        card={
          <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex min-w-0 items-center gap-1.5">
                <TypeDot type={type} />
                <span className="min-w-0 truncate text-[17px] font-bold text-foreground">{name}</span>
              </span>
              <span className="shrink-0 text-[13px] text-muted-foreground">{dateLabel}</span>
            </div>
            <MapCardStats stats={buildMapStats(activity)} />
          </div>
        }
      />

      {/* 20 pt over the map's foot, past the page's 12 pt gap. */}
      <header className="relative -mt-8 flex flex-col gap-0.5">
        <p data-title-sub className="flex flex-wrap items-center gap-x-1.5 text-[13px] leading-5 text-[var(--text-2)]" data-testid="activity-subtitle">
          <TypeDot type={type} />
          {/* A title that starts with its type ("Easy run…", "Footing") says it already. */}
          {!name.trim().toLowerCase().startsWith(t.activityTypes[type].toLowerCase()) && (
            <>
              {t.activityTypes[type]}
              <span aria-hidden>·</span>
            </>
          )}
          {dateLabel}
          <RunPlace activityId={activity.id} start={activity.route?.[0] ?? null} />
        </p>
        <h1 data-title-late className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-foreground">
          {name}
        </h1>
        {/* Under the title too, so it fades with the date line rather than
            show cut under the compact title bar. */}
        {comment && (
          <p data-title-sub className="text-sm text-muted-foreground">{comment}</p>
        )}
      </header>

      <StatRow stats={buildPrimaryStats(activity)} />

      <RunVerdict activity={activity} type={type} tone={verdictTone} aiVerdict={aiVerdict}>
        {activity.hrUntrusted ? (
          <span className={cn(RUN_CHIP_CLASS, 'font-semibold text-[var(--warn)]')} data-testid="run-hr-untrusted">
            {t.activity.dataQuality.hrUntrusted[activity.hrUntrusted]}
          </span>
        ) : (
          !activity.avgHeartRate && (
            <span className={cn(RUN_CHIP_CLASS, 'font-semibold text-[var(--warn)]')}>{t.activity.dataQuality.estimated}</span>
          )
        )}
        <span className={RUN_CHIP_CLASS} data-testid="run-effort">
          {activity.rpe !== null ? t.activities.row.rpeValue(activity.rpe) : `${t.activity.effort.label} ${t.activity.effort.notLogged}`}
        </span>
        <RunShoe
          activityId={activity.id}
          shoe={shoe}
          options={shoeOptions}
          garminUrl={isWatchId(activity.id) && !activity.gearPending ? garminActivityUrl(activity.id) : null}
        />
        <ActivityNotes activityId={activity.id} />
      </RunVerdict>

      {links.length > 1 && (
        <StickyBar top="var(--sticky-top, var(--top-scrim))" className="-mb-2">
          <SectionNav sections={links} label={t.activity.tabs.groupLabel} />
        </StickyBar>
      )}

      {sectionShown.reps && (
        <Section id="reps">
          {controlledRun ? (
            <ControlledThresholdCard view={controlledRun} />
          ) : (
            liftedSet && <RepSetCard set={liftedSet} />
          )}
        </Section>
      )}

      {sectionShown.splits && (
        <Section id="splits">
          <PaceHrPreview
            paceSamples={activity.paceSamples}
            hrSamples={activity.hrSamples}
            distanceKm={activity.distanceKm}
          />
          <KmSplits activity={activity} plannedRepPace={plannedRepPace} repsOnOverview={hasReps} />
        </Section>
      )}

      {sectionShown.zones && (
        <Section id="zones">
          <RunEffortCard
            hrZones={activity.hrZones}
            aer={activity.aerTrainingEffect}
            ana={activity.anaTrainingEffect}
            decoupling={decoupling}
            onShowCharts={scrollToCharts}
          />
        </Section>
      )}

      {sectionShown.efforts && (
        <Section id="efforts">
          {activity.bestEfforts && <BestEfforts bestEfforts={activity.bestEfforts} qualifiedEfforts={qualifiedEfforts} />}
          {extras}
          {similarRuns && <SimilarRuns data={similarRuns} />}
        </Section>
      )}

      {sectionShown.charts && (
        <Section id="charts">
          <ChartStack
            distanceKm={activity.distanceKm}
            hrSamples={activity.hrSamples}
            avgHr={activity.avgHeartRate}
            paceSamples={activity.paceSamples}
            avgPaceSecPerKm={activity.paceSecPerKm}
            cadenceSamples={activity.cadenceSamples}
            avgCadence={activity.cadenceSpm}
            elevationProfile={activity.elevationProfile}
            elevationGain={activity.elevationGain}
            zones={chartZones}
          />
        </Section>
      )}

      {sectionShown.dynamics && (
        <Section id="dynamics">
          <RunningDynamics activity={activity} baseline={dynamicsBaseline} />
        </Section>
      )}

      {footer}
    </>
  )
}
