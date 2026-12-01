'use client'

import { GOALS_RACES_HREF } from './goalsHref'
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import type { GoalsPageData } from '@/application/usecases/GetGoalsData'
import { cardClass } from '@/components/ui/Card'
import { CardTitle } from '@/components/ui/SectionLabel'
import { useToday } from '@/lib/useToday'
import { YearView } from './YearView'
import type { SeasonBlock } from './SeasonTimeline'
import { GoalsHistory } from './GoalsHistory'
import { t } from '@/i18n'
import { PeriodRow } from '@/components/ui/PeriodRow'
import { PageHeader } from '@/components/layout/PageHeader'

export function defaultGoalsYear(years: readonly number[], today: string): number | undefined {
  const current = Number(today.slice(0, 4))
  return years.includes(current) ? current : years[0]
}


/** `years` runs newest first: the left arrow steps to the older year. */
function GoalsYearRow({ years, value, onChange }: { years: readonly number[]; value: number; onChange: (year: number) => void }) {
  const i = years.indexOf(value)
  const older = years[i + 1]
  const newer = i > 0 ? years[i - 1] : undefined
  return (
    <PeriodRow
      label={<span aria-live="polite" className="tabular-nums" data-testid="goals-year">{value}</span>}
      prevLabel={t.goals.prevYear}
      nextLabel={t.goals.nextYear}
      prevDisabled={older === undefined}
      nextDisabled={newer === undefined}
      onPrev={() => older !== undefined && onChange(older)}
      onNext={() => newer !== undefined && onChange(newer)}
      className="-my-1"
    />
  )
}

interface Props {
  data: GoalsPageData
  /** The date the page was prerendered on. */
  today: string
  block?: SeasonBlock | null
  back?: ReactNode
}

export function GoalsClient({ data, today: serverToday, block = null, back }: Props) {
  const today = useToday(serverToday)
  const { years, byYear, history } = data
  const [selectedYear, setSelectedYear] = useState(() => defaultGoalsYear(years, serverToday))
  const hasYearStepper = years.length > 1 && selectedYear !== undefined
  const yearData = selectedYear !== undefined ? byYear[selectedYear] : undefined

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        back={back}
        title={t.goals.pageTitle}
        titleProps={{ 'data-bar-title': t.goals.barTitle }}
      />
      {hasYearStepper && <GoalsYearRow years={years} value={selectedYear} onChange={setSelectedYear} />}

      {data.missingGoalYear !== null && yearData && (
        <section className={cardClass({ className: 'flex flex-col gap-1' })} data-testid="goals-missing-year">
          <p className="text-sm font-semibold text-foreground">{t.goals.noGoalYear(data.missingGoalYear)}</p>
          <p className="text-sm text-subtle text-pretty">{t.goals.emptyHow}</p>
          <Link href={GOALS_RACES_HREF} className="hit-44 self-start text-sm font-medium text-accent-text">
            {t.goals.emptyAction}
          </Link>
        </section>
      )}

      <div>
        {yearData ? (
          <YearView key={yearData.year} yearData={yearData} today={today} block={block} />
        ) : (
          <section className={cardClass({ className: 'flex flex-col gap-1.5' })} data-testid="goals-empty">
            <CardTitle as="h2">{t.goals.empty}</CardTitle>
            <p className="text-sm text-muted-foreground text-pretty">{t.goals.emptyHow}</p>
            <Link href={GOALS_RACES_HREF} className="hit-44 self-start text-sm font-medium text-accent-text" data-testid="goals-empty-action">
              {t.goals.emptyAction}
            </Link>
          </section>
        )}
      </div>

      <GoalsHistory history={history} />
    </div>
  )
}
