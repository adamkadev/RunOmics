import { isRunWalkPlan } from '@/domain/activity/runWalk'
import { sessionZone, zoneColor } from '@/lib/colors'
import { formatPlannedKm } from '@/lib/formatters'
import { cardClass } from '@/components/ui/Card'
import { ButtonLink } from '@/components/ui/Button'
import { t } from '@/i18n'
import type { SessionCard } from './nextSession'
import { stepBars, stepLabels, type ReturnBlock } from './todayView'

/** Easy and run/walk sessions are run by feel: the talk test, never a pace. */
const TALK_ZONE_MAX = 2

export function SessionFirstCard({ card }: { card: SessionCard }) {
  const s = t.dashboard.sessionFirst
  const workout = card.workout
  const steps = workout?.structure ?? []
  const zone = workout?.type ? sessionZone(workout) : 2
  const runWalk = !!workout && isRunWalkPlan({ date: card.date, name: workout.title, type: workout.type, steps })
  const name = runWalk ? s.names.runWalk : s.names.easy
  const seconds = workout?.duration?.seconds ?? null
  const title = seconds && zone <= TALK_ZONE_MAX ? s.title(Math.round(seconds / 60), name) : card.title
  const sub = [zone <= TALK_ZONE_MAX ? s.talkPace : null, workout?.distanceM ? s.about(formatPlannedKm(workout.distanceM / 1000)) : null].filter(Boolean).join(' · ')
  const bars = stepBars(steps)
  const labels = steps.length > 1 ? stepLabels(steps, name) : []
  const fill = zoneColor(zone)
  return (
    <section className={cardClass({ className: 'flex flex-col gap-3' })} aria-label={s.eyebrow} data-testid="session-first-card" data-date={card.date}>
      <p className="text-eyebrow uppercase text-muted-foreground">{s.eyebrow}</p>
      <p className="text-[28px] font-bold leading-[1.15] tracking-[-0.01em] text-foreground text-pretty" data-testid="session-first-title">
        {title}
      </p>
      {sub && <p className="text-[15px] text-[var(--text-2)] text-pretty">{sub}</p>}
      {bars.length > 1 && (
        <div aria-hidden className="flex h-7 items-end gap-[3px]" data-testid="session-steps">
          {bars.map((bar, i) => (
            <span
              key={i}
              data-tall={bar.tall || undefined}
              className="min-w-[3px] rounded-[4px]"
              style={{ flexGrow: bar.seconds, flexBasis: 0, height: bar.tall ? 28 : 12, background: bar.tall ? fill : 'var(--line-2)' }}
            />
          ))}
        </div>
      )}
      {labels.length > 0 && (
        <div className="flex justify-between gap-2 whitespace-nowrap text-xs text-muted-foreground" data-testid="session-step-labels">
          {labels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      )}
      <ButtonLink href={card.href} className="h-11 w-full rounded-[14px] text-[15px]" data-testid="session-first-open">
        {s.open}
      </ButtonLink>
    </section>
  )
}

export function ReturnCard({ block, highlight }: { block: ReturnBlock; highlight: string | null }) {
  const s = t.dashboard.returnCard
  return (
    <section className={cardClass({ className: 'flex flex-col gap-2' })} aria-label={t.returnProgress.cardTitle} data-testid="return-card">
      <p className="text-eyebrow uppercase text-muted-foreground">{s.eyebrow}</p>
      <p className="flex items-baseline gap-2">
        <span className="text-[26px] font-bold leading-tight tabular-nums text-foreground" data-testid="return-done">{block.done}</span>
        <span className="text-[var(--text-2)]">{s.done(block.of)}</span>
      </p>
      <div aria-hidden className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${block.of}, minmax(0, 1fr))` }} data-testid="return-sessions">
        {Array.from({ length: block.of }, (_, i) => (
          <span key={i} className="h-2 rounded-[3px]" style={{ background: i < block.done ? 'var(--data-done)' : 'var(--line-2)' }} />
        ))}
      </div>
      {highlight && <p className="text-[15px] text-foreground text-pretty" data-testid="return-highlight">{highlight}</p>}
    </section>
  )
}


