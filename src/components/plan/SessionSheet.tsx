'use client'

import { MapPin } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { ButtonLink } from '@/components/ui/Button'
import { formatWeekday } from '@/lib/formatters'
import { t } from '@/i18n'
import type { CoachNotes } from './coachNotes'
import type { PlanWorkoutView } from './planWorkoutView'
import { kindLabel, type DayKind } from './sessionKind'
import { SessionShape } from './SessionShape'
import { stepRows } from './workoutSteps'
import { workoutSummary } from './workoutSummary'
import { plannedLine, workoutTitle } from './weekAgenda'
import { HILLS, effortPace } from './sessionPace'

// Loaded when the sheet first opens.
export function SessionSheet({
  workout,
  kind,
  notes,
  hrZoneBoundsBpm,
  routeHref,
  onClose,
}: {
  workout: PlanWorkoutView
  kind: DayKind
  notes: CoachNotes | null
  hrZoneBoundsBpm: readonly number[] | null
  routeHref: string | null
  onClose: () => void
}) {
  const summary = workoutSummary(workout)
  const title = workoutTitle(workout)
  const totalSeconds = summary.durationSeconds ?? 0
  const rows = stepRows({ steps: workout.structure, type: kind.type, kind: kind.kind, color: kind.color, totalSeconds, pace: effortPace(workout.effort), hills: HILLS.test(summary.title) })
  const [amount, ...rest] = plannedLine(workout, hrZoneBoundsBpm).split(' · ')
  const note = notes ? [...notes.session, ...notes.steps.flatMap((step) => step.notes)] : []

  return (
    <Sheet onClose={onClose} titleId="session-sheet-title" testId="session-sheet" detent="large">
      <div className="flex flex-col gap-3.5 pb-2">
        <div>
          <p className="text-eyebrow uppercase" style={{ color: kind.text }} data-testid="session-eyebrow">
            {`${formatWeekday(workout.date, true)} · ${kindLabel(kind.type, kind.kind)}`}
          </p>
          <h2 id="session-sheet-title" className="mt-1 break-words text-[28px] font-bold leading-[1.2] text-foreground text-pretty">{title}</h2>
          {amount && (
            <p className="mt-1 text-sm text-[var(--text-2)]" data-testid="session-amount">
              <b className="font-semibold text-foreground">{amount}</b>
              {rest.map((part) => ` · ${part}`).join('')}
            </p>
          )}
        </div>
        {(workout.structure?.length ?? 0) > 1 && <SessionShape workout={workout} color={kind.color} height={34} />}
        <ol data-testid="workout-steps">
          {rows.map((row) => (
            <li key={row.key} className="grid min-h-[52px] grid-cols-[4px_minmax(0,1fr)_auto] items-center gap-3 border-t border-border first:border-t-0">
              <span aria-hidden className="h-8 rounded-[2px]" style={{ background: row.fill }} />
              <span className="flex min-w-0 flex-col">
                <span className="text-[15px] font-semibold text-foreground">{row.title}</span>
                {row.detail && <span className="text-xs text-muted-foreground">{row.detail}</span>}
              </span>
              <span className="text-sm tabular-nums text-[var(--text-2)]">{row.duration}</span>
            </li>
          ))}
        </ol>
        {note.length > 0 && (
          <section className="flex flex-col gap-1.5 rounded-[18px] border border-border bg-[var(--surface-2)] px-4 py-3.5" data-testid="coach-note">
            <h3 className="text-eyebrow uppercase text-muted-foreground">{t.plan.agenda.coachNote}</h3>
            {note.map((line, i) => <p key={i} className="text-[15px] leading-[1.45] text-foreground">{line}</p>)}
          </section>
        )}
        {notes?.week && <p className="text-[13px] leading-[1.45] text-muted-foreground" data-testid="coach-week">{notes.week}</p>}
        {routeHref && (
          // Not prefetched: Activities carries every run.
          <ButtonLink href={routeHref} prefetch={false} size="lg" className="w-full gap-2 rounded-2xl" data-testid="find-route">
            <MapPin size={18} strokeWidth={2.2} aria-hidden="true" />
            {t.plan.session.findRoute}
          </ButtonLink>
        )}
      </div>
    </Sheet>
  )
}
