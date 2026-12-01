'use client'

import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const STEP =
  'flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground active:scale-95 disabled:cursor-not-allowed disabled:opacity-40'

/** Plan's week and month and Goals' year step the same way: arrows at both edges, the label centred, the total and the way back to today under it. */
export function PeriodRow({
  label,
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
  prevDisabled = false,
  nextDisabled = false,
  total,
  today,
  className,
}: {
  label: ReactNode
  prevLabel: string
  nextLabel: string
  onPrev: () => void
  onNext: () => void
  prevDisabled?: boolean
  nextDisabled?: boolean
  total?: ReactNode
  today?: { label: string; onClick: () => void } | null
  className?: string
}) {
  const sub = total != null || today
  return (
    // Arrows sit at the edges so they stay under the thumb whatever the label's length.
    <div className={cn('flex items-center gap-1', className)}>
      <button type="button" aria-label={prevLabel} onClick={onPrev} disabled={prevDisabled} className={STEP}>
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center text-center">
        <span className="max-w-full truncate text-[17px] font-bold leading-6 text-foreground">{label}</span>
        {sub && (
          <span className="flex max-w-full items-baseline gap-1.5 whitespace-nowrap text-[13px] leading-5 tabular-nums text-muted-foreground">
            {total}
            {today && (
              <>
                {total != null && <span aria-hidden="true">·</span>}
                <button type="button" onClick={today.onClick} className="hit-44 font-semibold text-accent-text">
                  {today.label}
                </button>
              </>
            )}
          </span>
        )}
      </div>
      <button type="button" aria-label={nextLabel} onClick={onNext} disabled={nextDisabled} className={STEP}>
        <ChevronRight size={22} aria-hidden="true" />
      </button>
    </div>
  )
}

/** "48.1 / 62 km": what is done in ink, the plan muted. */
export function PeriodTotal({ done, of, unit }: { done: string; of?: string | null; unit: string }) {
  return (
    <>
      <b className="font-semibold text-foreground">{done}</b> {of ? `/ ${of} ${unit}` : unit}
    </>
  )
}
