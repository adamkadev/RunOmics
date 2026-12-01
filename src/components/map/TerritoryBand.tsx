import { cn } from '@/lib/utils'
import { EYEBROW_CLASS } from '@/components/ui/SectionLabel'
import { Button } from '@/components/ui/Button'

interface TerritoryStat {
  label: string
  value: string
  unit?: string
}

export interface TerritoryCardContent {
  eyebrow: string
  headline: { lead: string; accent: string; tail: string }
  stats: TerritoryStat[]
  action?: { label: string; onClick: () => void }
  /** Holds two lines while the headline loads, so the sheet neither shrinks nor grows back. */
  pending?: boolean
}

/** The area sheet's first height: a share is measured, so the headline stays ink, never the accent. */
export function TerritoryBand({ eyebrow, headline, stats, action, pending, dropped = false }: TerritoryCardContent & { dropped?: boolean }) {
  // Dropped, the sheet shows its eyebrow alone: the rest would sit under the tab bar's glass, and the floating card says it.
  const rest = dropped ? 'invisible' : undefined
  return (
    <div className="flex flex-col gap-2.5" data-testid="territory-card" aria-busy={pending || undefined}>
      <p className={cn(EYEBROW_CLASS, 'text-muted-foreground')}>{eyebrow}</p>
      <p className={cn('text-[20px] font-semibold leading-[25px] text-foreground [text-wrap:pretty]', pending && 'min-h-[2lh]', rest)}>
        {headline.lead}
        {headline.accent}
        {headline.tail}
      </p>
      <dl className={cn('grid gap-2', rest)} style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col-reverse">
            <dt className="whitespace-nowrap text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="text-[20px] font-bold leading-[25px] tabular-nums text-foreground">
              {stat.value}
              {stat.unit && ` ${stat.unit}`}
            </dd>
          </div>
        ))}
      </dl>
      {action && (
        <Button size="lg" className={cn('mt-1 w-full', rest)} onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  )
}
