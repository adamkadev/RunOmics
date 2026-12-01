import Link from 'next/link'
import { ChevronRight, Thermometer } from 'lucide-react'
import { tileSegments } from '@/components/plan/WorkoutStructure'
import { sessionZone, zoneColor } from '@/lib/colors'
import { cardClass } from '@/components/ui/Card'
import { ButtonLink } from '@/components/ui/Button'
import { formatWeekday } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import { planDayHref, type NextSession, type SessionCard } from './nextSession'

function IntensityBar({ workout }: { workout: NonNullable<SessionCard['workout']> }) {
  const zone = workout.type ? sessionZone(workout) : null
  return (
    <div aria-hidden className="mt-2 flex h-2 gap-[3px]" data-testid="today-structure-bar">
      {tileSegments(workout.structure ?? [], zone).map((segment, i) => (
        <span key={i} className="min-w-[3px] rounded-[4px]" style={{ flexGrow: segment.weight, flexBasis: 0, background: segment.fill }} />
      ))}
    </div>
  )
}

function isStructured(workout: NonNullable<SessionCard['workout']>): boolean {
  return (workout.structure?.length ?? 0) > 1
}

function SessionBlock({ card, button = false }: { card: SessionCard; button?: boolean }) {
  const chevron = button ? null : <ChevronRight size={18} aria-hidden className="shrink-0 text-muted-foreground" />
  return (
    <>
      {card.eyebrow && (
        <span className="flex items-center justify-between gap-3">
          <span className="text-eyebrow uppercase text-muted-foreground">{card.eyebrow}</span>
          {chevron}
        </span>
      )}
      <span className="flex flex-col gap-0.5">
        <span className="flex min-w-0 items-center justify-between gap-3">
          <span
            className={cn('line-clamp-2 min-w-0 break-words text-pretty text-foreground', card.eyebrow ? 'text-headline' : 'text-title-1')}
            data-testid="session-title"
          >
            {card.title.replace(/ × /g, '\u00a0×\u00a0')}
          </span>
          {!card.eyebrow && chevron}
        </span>
        {(card.km || card.detail) && (
          <span className="text-[15px] leading-5 tabular-nums text-[var(--text-2)]" data-testid="session-detail">
            {card.km && <span className="font-semibold text-foreground">{card.km} {t.units.km}</span>}
            {card.km && card.detail && ' · '}
            {card.detail}
          </span>
        )}
      </span>
      {card.workout && isStructured(card.workout) && <IntensityBar workout={card.workout} />}
    </>
  )
}

function Heat({ heat }: { heat: NonNullable<SessionCard['heat']> }) {
  return (
    <span className="mt-1 flex items-start gap-1.5 text-footnote text-[var(--text-2)] [text-wrap:pretty]" data-testid="session-heat">
      <Thermometer size={14} strokeWidth={2} aria-hidden className="mt-[2px] shrink-0 text-[var(--warn)]" />
      <span>{t.heatAhead.line(heat.apparentTempC, t.heatAhead.time(heat.hour), heat.costSecPerKm)}</span>
    </span>
  )
}

/** Before today's run its session takes the card, and the steps open from a button rather than the whole card. */
function TodayRunCard({ card }: { card: SessionCard }) {
  return (
    <section data-testid="session-card" data-date={card.date} className={cardClass({ className: 'flex flex-col gap-1.5' })}>
      <SessionBlock card={card} button />
      {card.heat && <Heat heat={card.heat} />}
      <ButtonLink href={card.href} variant="secondary" className="mt-2 h-11 w-full rounded-[14px] text-[15px]" data-testid="session-see-steps">
        {t.dashboard.seeSteps}
      </ButtonLink>
    </section>
  )
}

export function TodaySessionCard({ card, today }: { card: SessionCard; today?: string }) {
  if (card.date === today && !card.rest) return <TodayRunCard card={card} />
  return (
    <Link
      href={card.href}
      data-testid="session-card"
      data-date={card.date}
      className={cardClass({ clickable: true, className: 'flex flex-col gap-1.5' })}
    >
      {card.rest ? (
        <>
          <span className="text-title-1 text-foreground" data-testid="session-rest">{t.dashboard.todayHero.restDay}</span>
          <span className="text-[15px] leading-5 text-[var(--text-2)] [text-wrap:pretty]" data-testid="session-rest-line">{card.rest}</span>
          <span className="mt-2 flex flex-col gap-1.5 border-t border-border pt-3" data-testid="session-next">
            <SessionBlock card={card} />
          </span>
        </>
      ) : (
        <SessionBlock card={card} />
      )}
      {card.heat && <Heat heat={card.heat} />}
    </Link>
  )
}

/** The next session folded to one row: "Sun · Long run · 16 km · HR ≤ 163". */
export function NextSessionRow({ next, hrCap }: { next: NextSession; hrCap: number | null }) {
  const color = next.workout?.type ? zoneColor(sessionZone(next.workout)) : 'var(--text-2)'
  return (
    <Link
      href={planDayHref(next.date)}
      className="content-card flex min-h-12 items-center justify-between gap-3 rounded-[16px] bg-card px-4 text-[15px] shadow-[var(--card-edge)] active:opacity-70"
      data-testid="next-session-row"
      data-date={next.date}
    >
      <span className="min-w-0 truncate text-foreground">
        <span className="font-semibold" style={{ color }}>{formatWeekday(next.date)}</span> · {next.title}
        {next.km && <> · <b className="font-semibold tabular-nums">{next.km} {t.units.km}</b></>}
        {hrCap && <span className="tabular-nums text-muted-foreground"> · {t.dashboard.nextRow.hrCap(hrCap)}</span>}
      </span>
      <ChevronRight size={16} aria-hidden className="shrink-0 text-muted-foreground" />
    </Link>
  )
}
