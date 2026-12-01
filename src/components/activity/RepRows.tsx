import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Rep number · track · pace · heart rate. */
export const REP_ROW = 'grid w-full items-center gap-x-2 grid-cols-[20px_minmax(0,1fr)_44px_36px] text-[14px]'

/** Percentages along the track, faster to the right: the band is the target, the tick the rep, amber off it. */
export function TargetTrack({ at, band, off }: { at: number | null; band: { start: number; end: number } | null; off: boolean }) {
  return (
    <span className="relative block h-2 w-full rounded-full bg-[var(--track)]" data-testid="rep-track">
      {band && (
        <span
          aria-hidden="true"
          data-testid="rep-band"
          className="absolute inset-y-0 rounded-full bg-[var(--band)]"
          style={{ left: `${band.start}%`, width: `${Math.max(band.end - band.start, 1)}%` }}
        />
      )}
      {at !== null && (
        <span
          aria-hidden="true"
          data-testid="rep-tick"
          data-off={off ? '' : undefined}
          className={cn('absolute -top-[3px] -bottom-[3px] w-[3px] rounded-sm', off ? 'bg-[var(--warn)]' : 'bg-foreground')}
          style={{ left: `calc(${Math.min(Math.max(at, 0), 100)}% - 1.5px)` }}
        />
      )}
    </span>
  )
}

/** "Reps target 4:32–4:40", with a figure on the right. */
export function RepCardHeader({ note, aside }: { note?: string | null; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="min-w-0 text-headline text-foreground">
        {t.activity.reps.title}
        {note && <span className="ml-1.5 text-[13px] font-normal text-muted-foreground">{note}</span>}
      </h3>
      {aside && <span className="shrink-0 whitespace-nowrap text-[12px] text-muted-foreground">{aside}</span>}
    </div>
  )
}

export function RepCaption({ children, testId }: { children: ReactNode; testId: string }) {
  return (
    <p className="text-[13px] leading-[1.4] text-[var(--text-2)] text-pretty" data-testid={testId}>
      {children}
    </p>
  )
}
