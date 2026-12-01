import { CONTROLLED_THRESHOLD } from '@/application/coaching/controlledThreshold'
import type { ControlledRunView } from '@/application/coaching/controlledRunView'
import { cardClass } from '@/components/ui/Card'
import { formatClock } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import { REP_ROW, RepCaption, RepCardHeader, TargetTrack } from './RepRows'

const TOLERANCE = CONTROLLED_THRESHOLD.autoregulation.guideToleranceSecPerKm

export function ControlledThresholdCard({ view: { reading, windowStartSeconds } }: { view: ControlledRunView }) {
  const { targetHr: target, ceilingHr: ceiling, reps, guide } = reading
  const slow = Math.max(guide.max + 10, ...reps.map((rep) => rep.paceSecPerKm + 3))
  const fast = Math.min(guide.min - 10, ...reps.map((rep) => rep.paceSecPerKm - 3))
  const at = (sec: number) => ((slow - Math.min(Math.max(sec, fast), slow)) / (slow - fast)) * 100

  return (
    <section className={cardClass({ className: 'flex flex-col gap-2' })} data-testid="controlled-threshold">
      <RepCardHeader note={t.activity.splits.targetLabel(`${formatClock(guide.min)}–${formatClock(guide.max)}`)} aside={t.activity.reps.hrCap(ceiling)} />

      {reps.length > 0 && (
        <div className="flex flex-col gap-2">
          {reps.map((rep, index) => {
            const off = rep.paceSecPerKm < guide.min - TOLERANCE || rep.paceSecPerKm > guide.max + TOLERANCE
            const hot = rep.windowHr > target || rep.windowMaxHr >= ceiling
            return (
              <div key={index} className={cn(REP_ROW, 'min-h-6')} data-testid="controlled-rep">
                <span className="tabular-nums text-muted-foreground">{index + 1}</span>
                <TargetTrack at={at(rep.paceSecPerKm)} band={{ start: at(guide.max), end: at(guide.min) }} off={off} />
                <span className="font-bold tabular-nums text-foreground">{formatClock(rep.paceSecPerKm)}</span>
                <span className={cn('tabular-nums', hot ? 'text-[var(--warn)]' : 'text-[var(--text-2)]')}>{rep.windowHr}</span>
              </div>
            )
          })}
        </div>
      )}

      <RepCaption testId="controlled-footnote">{t.coaching.controlledRun.footnote(Math.round(windowStartSeconds / 60), target, ceiling)}</RepCaption>
    </section>
  )
}
