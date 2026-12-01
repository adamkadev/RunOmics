import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { BarChart2, ChevronRight, Crosshair, Footprints, Heart, House, LayoutGrid, RefreshCw, Settings, Sigma, Star, Target, TrendingUp, type LucideIcon } from 'lucide-react'
import { GlassLayers, GLASS_CIRCLE, glassClass } from '@/components/ui/GlassSurface'
import { PageHeader } from '@/components/layout/PageHeader'
import { cardClass } from '@/components/ui/Card'
import { EYEBROW_CLASS } from '@/components/ui/SectionLabel'
import { formatDate, formatDecimal, formatDuration, formatKm, formatNumber, formatPercent } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { segmentFill } from '@/components/plan/planPhaseSpans'
import { t } from '@/i18n'
import type { ProgressHubView } from './progressHubView'
import { shortDist } from '@/components/goals/shortDistance'
import { WEAR_COLOR } from '@/components/shoes/shoeWear'
import { CoachBlockName } from './CoachBlockName'
import { CHECKPOINT_HREF } from '@/components/checkpoint/checkpointHref'
import { SECOND_ATHLETE } from '@/lib/profile'

const LINK_CARD = 'text-left transition-transform duration-100 ease-out active:scale-[0.98]'

function RaceCard({ race }: { race: ProgressHubView['race'] }) {
  const h = t.profile.hub
  const time = race ? (race.predictedSeconds ?? race.targetSeconds ?? null) : null
  const caption = race && (race.predictedSeconds !== null
    ? race.targetSeconds !== null ? h.predictedTarget(formatDuration(race.targetSeconds)) : h.predictedShort
    : h.targetShort)
  return (
    <Link
      href={race?.hasPage ? '/race' : '/goals'}
      className={glassClass('regular', cn('flex items-center justify-between gap-3 rounded-[20px] px-4 py-3.5', LINK_CARD))}
      style={{ '--glass-rim': 'color-mix(in srgb, var(--accent) 40%, transparent)' } as CSSProperties}
      data-testid="race-tile"
    >
      <GlassLayers />
      {race ? (
        <>
          <span className="flex min-w-0 flex-col">
            <span className={cn(EYEBROW_CLASS, 'text-[var(--text-2)]')} data-testid="race-eyebrow">
              {shortDist(race.distance)} · {formatDate(race.date, { style: 'bare', year: 'never' })} · <span className="whitespace-nowrap">{h.inDays(race.daysUntil)}</span>
            </span>
            {race.name && <span className="break-words text-[17px] font-semibold text-foreground text-pretty" data-testid="race-name">{race.name}</span>}
          </span>
          {time !== null && (
            <span className="flex shrink-0 flex-col items-end">
              <span className="text-[22px] font-bold tabular-nums leading-tight text-foreground" data-testid={race.predictedSeconds !== null ? 'race-predicted' : 'race-target'}>
                {formatDuration(time)}
              </span>
              <span className="whitespace-nowrap text-[11px] text-[var(--text-2)]" data-testid="race-caption">{caption}</span>
            </span>
          )}
        </>
      ) : (
        <span className="text-sm text-muted-foreground">{h.noRace}</span>
      )}
    </Link>
  )
}

function BlockCard({ block }: { block: NonNullable<ProgressHubView['block']> }) {
  const h = t.profile.hub
  return (
    <Link href="/plan" className={cardClass({ className: cn('flex flex-col gap-2.5 px-4 py-3.5', LINK_CARD) })} data-testid="block-tile">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-[3px]">
          <span className={cn(EYEBROW_CLASS, 'text-[var(--plan-phase-text)]')} data-testid="block-eyebrow">{h.currentBlock}</span>
          <p className="break-words text-[15px] font-semibold text-foreground text-pretty" data-testid="block-name"><CoachBlockName fallback={block.name} general={block.general} /></p>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground" data-testid="block-week">
          {block.week === 0 ? t.plan.phase.leadIn : h.blockWeek(block.week, block.total)}
          <ChevronRight size={14} aria-hidden="true" />
        </span>
      </div>
      <div aria-hidden className="flex gap-[3px]">
        {Array.from({ length: block.total }, (_, i) => (
          <span key={i} className="relative h-[5px] flex-1 overflow-hidden rounded-full bg-[var(--line-2)]">
            <span className="absolute inset-y-0 left-0 bg-[var(--plan-phase)]" style={{ width: `${segmentFill(i, block.week, block.today) * 100}%` }} />
          </span>
        ))}
      </div>
      {block.planned > 0 && (
        <span className="text-xs text-muted-foreground" data-testid="block-sessions">{h.blockSessions(block.done, block.planned)}</span>
      )}
    </Link>
  )
}

/** Settings-style: a tinted glyph, the page's name, one value right-aligned with a short line under it. */
export function HubRow({
  href,
  icon: Icon,
  tint,
  label,
  value,
  sub,
  line,
  valueColor,
  testId,
}: {
  href: string
  icon: LucideIcon
  tint: string
  label: string
  value?: ReactNode
  sub?: ReactNode
  /** A 4 pt drawing of the row's data, under its name. */
  line?: ReactNode
  valueColor?: string
  testId: string
}) {
  return (
    <Link
      href={href}
      className="grid min-h-[50px] grid-cols-[30px_minmax(0,1fr)_auto_10px] items-center gap-3 px-3.5 py-2 text-[15px] transition-colors active:bg-[var(--fill-4)]"
      data-testid={testId}
    >
      <span aria-hidden className="flex size-[30px] items-center justify-center rounded-[9px]" style={{ background: `color-mix(in srgb, ${tint} 18%, transparent)`, color: tint }}>
        <Icon size={17} strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-foreground">{label}</span>
        {line && <span className="mt-[5px] block" data-testid={`${testId}-line`}>{line}</span>}
      </span>
      <span className="flex flex-col items-end text-right">
        {value !== undefined && value !== '' && (
          <span className="font-semibold tabular-nums text-foreground" style={valueColor ? { color: valueColor } : undefined} data-testid={`${testId}-value`}>
            {value}
          </span>
        )}
        {sub && <span className="whitespace-nowrap text-[11px] text-muted-foreground" data-testid={`${testId}-sub`}>{sub}</span>}
      </span>
      <ChevronRight size={16} aria-hidden="true" className="text-subtle" />
    </Link>
  )
}

/** A 4 pt bar, filled to `pct`. */
function DataBar({ pct, color, testId }: { pct: number; color: string; testId?: string }) {
  return (
    <span aria-hidden className="relative block h-1 w-full rounded-full bg-[var(--line-2)]" data-testid={testId}>
      <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </span>
  )
}

function HubGroup({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  return (
    <section className="flex flex-col gap-2.5" data-testid={testId}>
      <h2 className={cn(EYEBROW_CLASS, 'mx-1.5 mt-1.5 text-muted-foreground')}>{title}</h2>
      <div className={cardClass({ padding: 'none', overflow: true, className: 'divide-y divide-border' })}>{children}</div>
    </section>
  )
}

export interface HubSlots {
  checkpoint?: { line: string; better: number | null; inProgress: { week: number; end: string } | null } | null
  explored?: { name: string; pct: number } | null
  homeRuns?: { runCount: number; lastDate: string; preview: string } | null
  /** A return from a break: the longest non-stop run against the next step. */
  comeback?: { minutes: number; goal: number | null } | null
  /** The second athlete's tab bar has no Analytics, so her hub carries the way in. */
  analytics?: boolean
}

function checkpointRow(checkpoint: NonNullable<HubSlots['checkpoint']>): { value?: string; sub?: string } {
  const h = t.profile.hub
  const cycle = checkpoint.inProgress
  if (checkpoint.better) return { value: h.better(checkpoint.better), sub: cycle ? h.checkpointWeek(cycle.week) : checkpoint.line }
  return cycle ? { value: h.checkpointWeek(cycle.week) } : { sub: checkpoint.line }
}

/** Glyphs are chrome, so the accent may tint them; the rest take the zone ramp and the status amber. */
const TINT = {
  goals: 'var(--accent)',
  comeback: 'var(--accent)',
  checkpoint: 'var(--zone-4)',
  consistency: 'var(--zone-2)',
  records: 'var(--warn)',
  athlete: 'var(--zone-5)',
  explored: 'var(--accent)',
  homeRuns: 'var(--zone-1)',
  analytics: 'var(--zone-2)',
  shoes: 'var(--warn)',
  allTime: 'var(--data-done)',
} as const

export function ProgressHub({ view, checkpoint = null, explored = null, homeRuns = null, comeback = null, analytics = SECOND_ATHLETE }: { view: ProgressHubView } & HubSlots) {
  const h = t.profile.hub
  const { hero, vo2max, consistency, shoes, allTime, records } = view
  const newest = records.reduce<(typeof records)[number] | null>((best, r) => (r.date && (!best?.date || r.date > best.date) ? r : best), null)
  const checkpointWords = checkpoint && checkpointRow(checkpoint)
  const shoe = shoes.find((s) => s.status !== 'ok') ?? shoes[0] ?? null
  const short = hero.projection && hero.goalKm !== null && hero.projection.yearKm < hero.goalKm
  const runs = consistency.thisWeek.runs

  return (
    <div className="flex flex-col gap-2.5">
      <PageHeader
        title={t.nav.items.profile}
        className="mb-0"
        action={
          <Link
            href="/settings"
            aria-label={h.settings}
            data-testid="settings-gear"
            // The compact bar reads this to keep the gear at the top right once the page scrolls.
            data-bar-action="settings"
            className={glassClass('bar', cn(GLASS_CIRCLE, 'lg:hidden'))}
          >
            <GlassLayers />
            <Settings size={20} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        }
      />

      {!view.race && view.block ? <BlockCard block={view.block} /> : <RaceCard race={view.race} />}

      <HubGroup title={h.groupSeason} testId="hub-season">
        {comeback && (
          <HubRow
            href="/records?tab=return"
            icon={TrendingUp}
            tint={TINT.comeback}
            label={t.returnProgress.cardTitle}
            value={h.comebackValue(comeback.minutes)}
            line={<DataBar pct={comeback.goal === null ? 100 : (comeback.minutes / comeback.goal) * 100} color="var(--data-done)" testId="comeback-bar" />}
            sub={comeback.goal === null ? h.comebackDone : h.comebackNext(comeback.goal)}
            testId="comeback-row"
          />
        )}
        <HubRow
          href={hero.goalKm !== null ? '/goals' : '/all-time'}
          icon={Target}
          tint={TINT.goals}
          label={hero.goalKm !== null ? h.goals : h.thisYear}
          value={hero.goalKm !== null ? formatKm(hero.km) : `${formatKm(hero.km)} ${t.units.km}`}
          sub={hero.goalKm !== null ? h.ofGoal(formatKm(hero.goalKm)) : undefined}
          line={hero.goalKm !== null && hero.km > 0 ? <DataBar pct={(hero.km / hero.goalKm) * 100} color="var(--data-done)" testId="goal-bar" /> : undefined}
          valueColor={short ? 'var(--warn)' : undefined}
          testId="year-row"
        />
        {checkpoint && checkpointWords && (
          <HubRow
            href={CHECKPOINT_HREF}
            icon={RefreshCw}
            tint={TINT.checkpoint}
            label={t.checkpoint.title}
            value={checkpointWords.value}
            valueColor={checkpoint.better ? 'var(--pos)' : undefined}
            sub={checkpointWords.sub}
            testId="checkpoint-row"
          />
        )}
        <HubRow
          href="/consistency"
          icon={LayoutGrid}
          tint={TINT.consistency}
          label={h.consistency}
          value={consistency.streakWeeks > 0 ? h.streakWeeks(consistency.streakWeeks) : h.noStreakShort}
          sub={runs > 0 ? h.runsThisWeek(runs) : h.targetThisWeek(consistency.thisWeek.target)}
          testId="consistency-row"
        />
      </HubGroup>

      <HubGroup title={h.groupYou} testId="hub-you">
        <HubRow
          href="/records"
          icon={Star}
          tint={TINT.records}
          label={h.records}
          value={newest ? `${h.recordLabels[newest.key] ?? newest.label} ${formatDuration(newest.seconds)}` : records.length > 0 ? h.recordCount(records.length) : h.noRecords}
          sub={newest?.date ? formatDate(newest.date, { style: 'bare', year: 'never' }) : undefined}
          testId="records-row"
        />
        {analytics && (
          <HubRow href="/analytics" icon={BarChart2} tint={TINT.analytics} label={h.analytics} value={h.analyticsValue} testId="analytics-row" />
        )}
        <HubRow href="/athlete" icon={Heart} tint={TINT.athlete} label={h.athleteZones} value={vo2max ? `${h.vo2max} ${formatDecimal(vo2max.value, 1)}` : ''} testId="athlete-row" />
        {explored && (
          <HubRow
            href="/activities?view=map&layer=districts"
            icon={Crosshair}
            tint={TINT.explored}
            label={h.exploredIn(explored.name)}
            value={formatPercent(explored.pct)}
            testId="explored-row"
          />
        )}
        {homeRuns && (
          <HubRow
            href="/home-runs"
            icon={House}
            tint={TINT.homeRuns}
            label={t.homeRuns.title}
            value={formatNumber(homeRuns.runCount)}
            sub={h.lastOn(formatDate(homeRuns.lastDate, { style: 'bare', year: 'never' }))}
            testId="home-runs-row"
          />
        )}
      </HubGroup>

      <HubGroup title={h.groupGear} testId="hub-gear">
        {shoe && (
          <HubRow
            // Every pair, the worn one leading the list with its tag: its own page alone hid the others.
            href="/shoes"
            icon={Footprints}
            tint={TINT.shoes}
            label={`${h.shoes} · ${shoe.name}`}
            value={shoe.status !== 'ok' ? t.shoes.status[shoe.status].toLocaleLowerCase(t.locale) : `${formatKm(shoe.km)} ${t.units.km}`}
            valueColor={shoe.status !== 'ok' ? WEAR_COLOR[shoe.status] : undefined}
            testId="shoes-row"
          />
        )}
        <HubRow href="/all-time" icon={Sigma} tint={TINT.allTime} label={h.allTime} value={`${formatKm(allTime.km)} ${t.units.km}`} sub={t.common.runs(allTime.runs)} testId="all-time-row" />
      </HubGroup>
    </div>
  )
}
