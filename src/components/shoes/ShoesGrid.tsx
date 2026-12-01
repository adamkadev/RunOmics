import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ShoeStats } from '@/application/usecases/GetShoeStats'
import { wearStatus } from '@/domain/shoe/wearStatus'
import { cardClass } from '@/components/ui/Card'
import { formatDate, formatDateRange, formatKm } from '@/lib/formatters'
import { WEAR_COLOR, isPastLimit, shoeRole } from './shoeWear'
import { WearBar } from './WearBar'
import { t } from '@/i18n'

export function pickHeroShoe(shoes: ShoeStats[]): ShoeStats | null {
  return (
    shoes
      .filter((s) => !s.retired && wearStatus(s.wearPercent) !== 'ok')
      .sort((a, b) => b.wearPercent - a.wearPercent)[0] ?? null
  )
}

const SECTION = 'mx-1.5 mt-1.5 text-eyebrow uppercase text-muted-foreground'
const CHEVRON = 'shrink-0 text-muted-foreground'

export function shoeMeta(shoe: ShoeStats): string {
  const s = t.shoes
  if (isPastLimit(shoe)) return `${s.kmOf(formatKm(shoe.totalKm), formatKm(shoe.maxKm))} · ${s.overLimit}`
  return [
    `${formatKm(shoe.totalKm)} ${t.units.km}`,
    s.runs(shoe.sessionCount),
    shoe.lastUsedDate ? s.lastRun(formatDate(shoe.lastUsedDate, { style: 'bare' })) : null,
    shoeRole(shoe.mainType ?? null),
  ]
    .filter(Boolean)
    .join(' · ')
}

function RotationRow({ shoe, context, tickLabel }: { shoe: ShoeStats; context: string | null; tickLabel: boolean }) {
  const left = Math.max(0, Math.round(shoe.maxKm - shoe.totalKm))
  const over = isPastLimit(shoe)
  const status = wearStatus(shoe.wearPercent)
  return (
    // ?from=shoes sends the pair's back button here, not to Progress.
    <Link
      href={`/shoes/${shoe.gearId}?from=shoes`}
      className="grid grid-cols-[minmax(0,1fr)_auto_10px] items-center gap-x-3 gap-y-1.5 border-t border-border py-3 first:border-t-0 first:pt-0.5"
      data-testid="shoe-card"
    >
      <span className="min-w-0">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <b className="truncate text-base font-bold text-foreground">{shoe.name}</b>
          {status !== 'ok' && (
            <span data-testid="shoe-verdict-pill" className="shrink-0 text-[11px] font-bold uppercase" style={{ color: WEAR_COLOR[status] }}>
              {t.shoes.status[status]}
            </span>
          )}
        </span>
        <span className="block text-[12px] tabular-nums text-muted-foreground text-pretty" data-testid="shoe-meta">{shoeMeta(shoe)}</span>
      </span>
      <span className="whitespace-nowrap text-right text-[12px] text-muted-foreground">
        {!over && (
          <>
            <b className="text-base font-bold tabular-nums" style={{ color: status === 'ok' ? 'var(--foreground)' : WEAR_COLOR[status] }}>{formatKm(left)}</b> {t.shoes.kmLeftShort}
          </>
        )}
      </span>
      <ChevronRight size={16} className={CHEVRON} aria-hidden="true" />
      <WearBar
        totalKm={shoe.totalKm}
        maxKm={shoe.maxKm}
        tickKm={shoe.carriedWorkouts ? shoe.alertThresholdKm : null}
        tickLabel={tickLabel && shoe.carriedWorkouts ? t.shoes.detail.retireFromWorkouts(formatKm(shoe.alertThresholdKm)) : undefined}
        limitLabel={t.shoes.detail.limitTick(formatKm(shoe.maxKm))}
        className="col-span-2"
      />
      {context && <span className="col-span-2 text-footnote text-foreground/80">{context}</span>}
    </Link>
  )
}

function retiredSubline(shoe: ShoeStats): string {
  const era = shoe.firstUsedDate && shoe.lastUsedDate
    ? formatDateRange(shoe.firstUsedDate, shoe.lastUsedDate, { precision: 'month' })
    : shoe.lastUsedDate
      ? formatDate(shoe.lastUsedDate, { precision: 'month', style: 'bare' })
      : '-'
  return `${era} · ${t.shoes.runs(shoe.sessionCount)}`
}

const LIST_ROW = 'grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto_10px] items-center gap-3 border-t border-border px-4 py-2 text-[15px] text-foreground first:border-t-0'

interface Props {
  shoes: ShoeStats[]
  insights?: Record<string, string>
  compare?: ReactNode
}

export function ShoesGrid({ shoes, insights = {}, compare }: Props) {
  if (shoes.length === 0) {
    return (
      <section className={cardClass({ dashed: true, className: 'py-10 text-center' })}>
        <p className="text-sm text-subtle">{t.shoes.neverUsed}</p>
      </section>
    )
  }

  const active = shoes.filter((shoe) => !shoe.retired).sort((a, b) => b.wearPercent - a.wearPercent)
  const ticked = active.filter((shoe) => shoe.carriedWorkouts)
  const shared = ticked.length > 0 && ticked.every((shoe) => shoe.alertThresholdKm === ticked[0]!.alertThresholdKm && shoe.maxKm === ticked[0]!.maxKm) ? ticked[0]! : null
  const retired = shoes
    .filter((shoe) => shoe.retired)
    .sort((a, b) => (b.lastUsedDate ?? '').localeCompare(a.lastUsedDate ?? ''))

  return (
    <div className="flex flex-col gap-3">
      {active.length > 0 && (
        <section className="flex flex-col gap-3" data-testid="shoes-rotation">
          <h2 data-bar-fade className={SECTION}>{t.shoes.inRotation}</h2>
          <div className={cardClass({ className: 'flex flex-col pb-1 pt-3' })}>
            {active.map((shoe) => (
              <RotationRow key={shoe.gearId} shoe={shoe} context={insights[shoe.gearId] ?? null} tickLabel={shared === null} />
            ))}
            {shared && (
              <p className="border-t border-border pb-2.5 pt-2 text-[12px] text-muted-foreground" data-testid="shoes-tick-key">
                {t.shoes.tickFootnote(formatKm(shared.maxKm), formatKm(shared.alertThresholdKm))}
              </p>
            )}
          </div>
        </section>
      )}

      {(retired.length > 0 || compare) && (
        <section className="flex flex-col gap-3" data-testid="shoes-retired">
          {retired.length > 0 && <h2 data-bar-fade className={SECTION}>{t.shoes.retiredSection}</h2>}
          <div className={cardClass({ padding: 'none', overflow: true })}>
            {retired.map((shoe) => (
              <Link key={shoe.gearId} href={`/shoes/${shoe.gearId}?from=shoes`} className={LIST_ROW} data-testid="retired-row">
                <span className="min-w-0">
                  <span className="block truncate">{shoe.name}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">{retiredSubline(shoe)}</span>
                </span>
                <b className="whitespace-nowrap font-bold tabular-nums">{formatKm(shoe.totalKm)} {t.units.km}</b>
                <ChevronRight size={16} className={CHEVRON} aria-hidden="true" />
              </Link>
            ))}
            {compare && (
              <details className="group border-t border-border first:border-t-0" data-testid="shoes-compare">
                <summary className={cn(LIST_ROW, 'cursor-pointer list-none [&::-webkit-details-marker]:hidden')}>
                  <span className="min-w-0">
                    <span className="block truncate">{t.shoes.comparison.title}</span>
                    <span className="block truncate text-[12px] text-muted-foreground">{t.shoes.comparison.subtitle}</span>
                  </span>
                  <span />
                  <ChevronRight size={16} className={cn(CHEVRON, 'transition-transform group-open:rotate-90')} aria-hidden="true" />
                </summary>
                <div className="px-3 pb-3">{compare}</div>
              </details>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
