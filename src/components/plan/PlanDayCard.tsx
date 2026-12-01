'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { setDaySkipped, useSkippedDays } from '@/lib/skippedDays'
import { useOwnerAuth } from '@/lib/useOwnerAuth'
import { SKIP_REASONS, type SkipReason } from '@/domain/wellness/checkIn'
import type { CrossTrainingKind } from '@/domain/activity/crossTraining'
import { Toast, useToast } from '@/components/ui/Toast'
import { ButtonLink, buttonClass } from '@/components/ui/Button'
import { useCoachWords } from '@/components/coaching/useCoachWords'
import { formatPace, formatRanKm } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import { coachNotesFor } from './coachNotes'
import { dayFit } from './dayFit'
import { SessionShape } from './SessionShape'
import { findRouteHref } from './sessionPace'
import { plannedLine, targetLine, type AgendaDay } from './weekAgenda'

const SessionSheet = dynamic(() => import('./SessionSheet').then((m) => m.SessionSheet), { ssr: false })

const ROW = 'grid min-h-14 w-full grid-cols-[40px_4px_minmax(0,1fr)_auto] items-center gap-3 px-3.5 text-left'
const PANEL_BUTTON = 'h-11 w-full rounded-[14px] text-[15px]'

function DateMark({ date, weekday, today }: { date: string; weekday: string; today: boolean }) {
  return (
    <span className={cn('flex flex-col items-center text-[11px] leading-[1.1]', today ? 'text-accent-text' : 'text-muted-foreground')}>
      {weekday.toLocaleUpperCase(t.locale)}
      <b className={cn('text-[17px] font-bold tabular-nums', today ? 'text-accent-text' : 'text-foreground')}>{Number(date.slice(8))}</b>
    </span>
  )
}

/** Done solid, planned dashed in the session's colour, missed dashed amber; rest draws nothing. */
function TypeBar({ day }: { day: AgendaDay }) {
  const color = day.kind?.color ?? 'var(--line-2)'
  if (day.state === 'done') return <span aria-hidden data-bar-state="done" className="h-8 rounded-[2px]" style={{ background: color }} />
  if (day.state === 'planned') return <span aria-hidden data-bar-state="planned" className="box-border h-8 rounded-[2px] border-[1.5px] border-dashed" style={{ borderColor: color }} />
  if (day.state === 'missed') return <span aria-hidden data-bar-state="missed" className="box-border h-8 rounded-[2px] border-[1.5px] border-dashed border-[var(--warn)]" />
  return <span aria-hidden />
}

function Mark({ day }: { day: AgendaDay }) {
  const s = t.sessionState
  if (day.state === 'done') {
    return (
      <span className="flex items-center gap-1 text-xs text-[var(--pos)]" data-testid="agenda-mark">
        {day.isToday && s.today}
        <Check size={15} strokeWidth={2.6} role="img" aria-label={s.done} />
      </span>
    )
  }
  if (day.isToday) return <span className="text-xs text-accent-text" data-testid="agenda-mark">{s.today}</span>
  if (day.state === 'planned') return <span className="text-xs text-muted-foreground" data-testid="agenda-mark">{s.planned}</span>
  if (day.state === 'missed') return <span className="text-xs text-[var(--warn)]" data-testid="agenda-mark">{s.missed}</span>
  return <span />
}

function RowBody({ day, weekday, others }: { day: AgendaDay; weekday: string; others: readonly CrossTrainingKind[] }) {
  const quiet = day.state === 'rest' || day.state === 'skipped' || day.state === 'moved'
  const detail = [day.detail, ...others.map((kind) => t.crossTraining.kinds[kind])].filter(Boolean).join(' · ')
  return (
    <>
      <DateMark date={day.date} weekday={weekday} today={day.isToday} />
      <TypeBar day={day} />
      <span className="flex min-w-0 flex-col text-[15px]">
        <span className={cn('truncate', quiet ? 'text-muted-foreground' : 'text-foreground')} data-testid="agenda-title">{day.title}</span>
        {detail && <small className="truncate text-xs text-muted-foreground" data-testid="agenda-detail">{detail}</small>}
      </span>
      <Mark day={day} />
    </>
  )
}

/** A missed day marked skipped is drawn as rest on Today, Plan and the month, and stops counting as missed. */
export function SkipControl({ date }: { date: string }) {
  const skipped = useSkippedDays().get(date) ?? null
  const [choosing, setChoosing] = useState(false)
  const { toast, leaving, showToast } = useToast()
  const s = t.plan.dayCard
  const mark = (reason: SkipReason | null) => {
    setChoosing(false)
    setDaySkipped(date, reason).catch(() => showToast(t.settings.actions.error, false))
  }
  const action = buttonClass({ variant: 'secondary', className: 'h-11 rounded-[14px] px-4 text-[15px]' })
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="skip-control">
      {skipped ? (
        <>
          <span className="mr-auto text-sm text-muted-foreground" data-testid="skipped-mark">{s.skippedFor(s.skipReasons[skipped])}</span>
          <button type="button" onClick={() => mark(null)} className={action} data-testid="skip-toggle">{s.undoSkip}</button>
        </>
      ) : choosing ? (
        SKIP_REASONS.map((reason) => (
          <button key={reason} type="button" onClick={() => mark(reason)} className={cn(action, 'flex-1')} data-testid={`skip-${reason}`}>
            {s.skipReasons[reason]}
          </button>
        ))
      ) : (
        <button type="button" onClick={() => setChoosing(true)} className={cn(action, 'w-full')} data-testid="skip-toggle">{s.markSkipped}</button>
      )}
      <Toast toast={toast} leaving={leaving} />
    </div>
  )
}

function Panel({ children, testId }: { children: ReactNode; testId: string }) {
  return <div className="flex flex-col gap-2.5 border-t border-border bg-foreground/[0.03] px-3.5 pb-3.5 pt-3" data-testid={testId}>{children}</div>
}

function RanPanel({ day, hrZoneBoundsBpm }: { day: AgendaDay; hrZoneBoundsBpm: readonly number[] | null }) {
  const a = day.acts
  const km = a.reduce((sum, run) => sum + run.distanceKm, 0)
  const seconds = a.reduce((sum, run) => sum + run.durationSeconds, 0)
  const timed = a.filter((run) => run.avgHeartRate !== null && run.durationSeconds > 0)
  const timedSeconds = timed.reduce((sum, run) => sum + run.durationSeconds, 0)
  const hr = timedSeconds > 0 ? timed.reduce((sum, run) => sum + run.avgHeartRate! * run.durationSeconds, 0) / timedSeconds : null
  const fit = dayFit(a, day.workouts[0] ?? null, hrZoneBoundsBpm)
  const parts = [
    km > 0 && seconds > 0 ? formatPace(seconds / km) : null,
    hr !== null ? `${Math.round(hr)} ${t.units.bpm}` : null,
    fit ? (fit === 'asPlanned' ? t.plan.dayCard.asPlanned : t.plan.dayCard.fit[fit]) : null,
  ].filter(Boolean)
  return (
    <>
      <p className="text-sm text-[var(--text-2)]" data-testid="done-line">
        {t.plan.dayCard.done} <b className="font-semibold text-foreground">{`${formatRanKm(km)} ${t.units.km}`}</b>
        {parts.map((part) => ` · ${part}`).join('')}
      </p>
      {a.map((run) => (
        <ButtonLink key={run.id} href={`/activities/${run.id}`} className={PANEL_BUTTON}>
          {a.length > 1 ? t.plan.dayCard.viewNamed(run.description || t.activityTypes[run.type]) : t.plan.agenda.viewRun}
        </ButtonLink>
      ))}
    </>
  )
}

function AheadPanel({ day, onSteps, routeHref }: { day: AgendaDay; onSteps: () => void; routeHref: string | null }) {
  const workout = day.workouts[0]!
  const line = day.kind ? targetLine(workout, day.kind) : null
  return (
    <>
      {(workout.structure?.length ?? 0) > 1 && day.kind && <SessionShape workout={workout} color={day.kind.color} height={30} />}
      {line && (
        <p className="text-sm text-[var(--text-2)]" data-testid="target-line">
          {line.lead} <b className="font-semibold text-foreground">{line.pace}</b>{line.tail}
        </p>
      )}
      <div className={cn('grid gap-2', routeHref ? 'grid-cols-2' : 'grid-cols-1')}>
        <button type="button" onClick={onSteps} aria-haspopup="dialog" className={buttonClass({ className: PANEL_BUTTON })} data-testid="steps-notes">
          {t.plan.agenda.stepsNotes}
        </button>
        {routeHref && (
          // Not prefetched: Activities carries every run.
          <ButtonLink href={routeHref} prefetch={false} variant="secondary" className={PANEL_BUTTON} data-testid="find-route">
            {t.plan.session.findRoute}
          </ButtonLink>
        )}
      </div>
    </>
  )
}

/** Today opens in place; a run past opens itself, a session ahead its sheet, a missed one its skip. */
export function AgendaRow({
  day,
  weekday,
  others = [],
  hrZoneBoundsBpm = null,
  exploreAvailable = false,
}: {
  day: AgendaDay
  weekday: string
  others?: readonly CrossTrainingKind[]
  hrZoneBoundsBpm?: readonly number[] | null
  exploreAvailable?: boolean
}) {
  const { isOwner } = useOwnerAuth()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [skipOpen, setSkipOpen] = useState(false)
  const workout = day.workouts[0] ?? null
  const notes = coachNotesFor(useCoachWords(workout?.state !== undefined && workout !== null), workout?.key ?? '', day.date, workout?.title)
  const routeHref = workout && exploreAvailable && day.kind?.type !== 'Race' ? findRouteHref(workout) : null
  const ranToday = day.isToday && day.acts.length > 0
  const shown = ranToday && workout ? { ...day, detail: `${t.plan.dayCard.planned} ${plannedLine(workout, hrZoneBoundsBpm)}` } : day
  const body = <RowBody day={shown} weekday={weekday} others={others} />
  const sheet = sheetOpen && workout && day.kind && (
    <SessionSheet workout={workout} kind={day.kind} notes={notes} hrZoneBoundsBpm={hrZoneBoundsBpm} routeHref={routeHref} onClose={() => setSheetOpen(false)} />
  )

  let row: ReactNode
  if (ranToday) {
    row = (
      <Panel testId="agenda-today">
        <div className={cn(ROW, 'px-0')}>{body}</div>
        <RanPanel day={day} hrZoneBoundsBpm={hrZoneBoundsBpm} />
      </Panel>
    )
  } else if (day.isToday && day.state === 'planned' && workout) {
    row = (
      <Panel testId="agenda-today">
        <div className={cn(ROW, 'px-0')}>{body}</div>
        <AheadPanel day={day} onSteps={() => setSheetOpen(true)} routeHref={routeHref} />
      </Panel>
    )
  } else if (day.acts.length > 0) {
    row = <Link href={`/activities/${day.acts[0]!.id}`} className={ROW}>{body}</Link>
  } else if (day.state === 'planned' && workout) {
    row = <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className={ROW}>{body}</button>
  } else if ((day.state === 'missed' || day.state === 'skipped') && isOwner) {
    row = (
      <>
        <button type="button" onClick={() => setSkipOpen((open) => !open)} aria-expanded={skipOpen} className={ROW}>{body}</button>
        {skipOpen && <Panel testId="agenda-missed"><SkipControl date={day.date} /></Panel>}
      </>
    )
  } else {
    row = <div className={ROW}>{body}</div>
  }

  return (
    <li className="border-t border-border first:border-t-0" data-testid={`day-${day.date}`} data-state={day.state} data-today={day.isToday || undefined}>
      {row}
      {sheet}
    </li>
  )
}
