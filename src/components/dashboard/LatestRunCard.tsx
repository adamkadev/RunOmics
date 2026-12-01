import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { VerdictTone as RunTone } from '@/domain/activity/runVerdict'
import { cardClass } from '@/components/ui/Card'
import { formatDuration, formatKm, formatPace } from '@/lib/formatters'
import { t } from '@/i18n'

/** The latest run as its own page names and judges it: today's once there is one, else yesterday's. */
export interface LatestRun {
  day: 'today' | 'yesterday'
  href: string
  title: string
  word: string
  /** The verdict whole, "Solid threshold", for the row that carries no title to share its type with. */
  verdict: string
  tone: RunTone
  distanceKm: number
  durationSeconds: number
  paceSecPerKm: number | null
  avgHeartRate: number | null
  /** The run page's written verdict, once one is in. */
  sentence: string | null
}

const RUN_TONE_COLOR: Record<RunTone, string> = {
  positive: 'var(--pos)',
  neutral: 'var(--muted-foreground)',
  caution: 'var(--warn)',
}

export function LatestRunCard({ run }: { run: LatestRun }) {
  const rest = [
    formatDuration(run.durationSeconds),
    run.paceSecPerKm ? formatPace(run.paceSecPerKm) : null,
    run.avgHeartRate ? `${run.avgHeartRate} ${t.units.bpm}` : null,
  ].filter(Boolean)
  return (
    <Link href={run.href} className={cardClass({ clickable: true, className: 'flex flex-col gap-1.5' })} data-testid="latest-run-card">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-eyebrow uppercase text-[var(--pos)]">{t.dashboard.latestRun.done[run.day]}</span>
        <span className="truncate text-[13px]" style={{ color: RUN_TONE_COLOR[run.tone] }} data-testid="latest-run-word">
          {run.word}
        </span>
      </span>
      <span className="text-[22px] font-bold leading-tight tracking-[-0.01em] text-foreground text-pretty">{run.title.replace(/ × /g, ' × ')}</span>
      <span className="text-sm tabular-nums text-[var(--text-2)]">
        <b className="font-semibold text-foreground">{formatKm(run.distanceKm, 1)} {t.units.km}</b>
        {rest.map((part) => ` · ${part}`)}
      </span>
      {run.sentence && <span className="text-sm leading-[1.4] text-foreground text-pretty" data-testid="latest-run-sentence">{run.sentence}</span>}
    </Link>
  )
}

/** Yesterday's run folded to one line opening the run: the coach read's last line, or a row of its own without one. */
export function LatestRunRow({ run, inCard = false }: { run: LatestRun; inCard?: boolean }) {
  return (
    <Link
      href={run.href}
      className={
        inCard
          ? 'flex min-h-11 items-center justify-between gap-3 border-t border-border pt-2 text-[15px] active:opacity-70'
          : 'content-card flex min-h-12 items-center justify-between gap-3 rounded-[16px] bg-card px-4 text-[15px] shadow-[var(--card-edge)] active:opacity-70'
      }
      data-testid="latest-run-row"
    >
      <span className="min-w-0 truncate text-foreground">
        <span className="font-semibold">{t.dashboard.latestRun.day[run.day]}</span> ·{' '}
        <span style={{ color: RUN_TONE_COLOR[run.tone] }}>{run.verdict}</span> ·{' '}
        <b className="font-semibold tabular-nums">
          {formatKm(run.distanceKm, 1)} {t.units.km}
        </b>
      </span>
      <ChevronRight size={16} aria-hidden className="shrink-0 text-muted-foreground" />
    </Link>
  )
}
