import type { Metadata } from 'next'
import { getConsistencyData } from '@/application/usecases/GetConsistencyData'
import { getCoachingOverview } from '@/application/coaching/GetCoachingView'
import { appTodayIso } from '@/lib/calendarDate'
import { Consistency } from '@/components/consistency/Consistency'
import { DEFAULT_RANGE, consistencyView, mondayOf, plusDays, rangesFor } from '@/components/consistency/consistencyView'
import { getReprise } from '@/application/usecases/GetReprise'
import { BackButton } from '@/components/ui/BackButton'
import { loadPlannedDates } from '../_data/loadWeekTarget'
import { t } from '@/i18n'
import { loadData } from '@/application/usecases/LoadData'

export const metadata: Metadata = { title: t.pages.consistency.title }

export const revalidate = 86400

/** How far ahead the plan is read: to the end of the last week a month's calendar can show. */
const PLAN_DAYS_AHEAD = 42

// Each ?range= window is worked out here; the switch only picks one.
export default async function ConsistencyPage() {
  await loadData()
  const today = appTodayIso()
  const data = getConsistencyData(today)
  const plannedDates = await loadPlannedDates(today, plusDays(mondayOf(today), PLAN_DAYS_AHEAD), getCoachingOverview(today))
  const reprise = getReprise(today)
  const since = reprise?.since ?? consistencyView(DEFAULT_RANGE, { ...data, today }).resumed
  const input = { ...data, today, plannedDates, since }
  const views = Object.fromEntries(rangesFor(since !== null).ranges.map((range) => [range, consistencyView(range, input)]))
  return (
    <div className="flex flex-col gap-3.5">
      <Consistency views={views} today={today} sinceReturn={since !== null} back={<BackButton variant="round" label={t.pages.consistency.back} fallbackHref="/profile" />} />
    </div>
  )
}
