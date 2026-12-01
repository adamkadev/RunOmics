import type { PlanCoachingView } from './planCoachingView'

/** The last date anything is planned for, from the coach's block or the watch's calendar. */
export function lastPlannedDate(coaching: PlanCoachingView | null, plannedDates: readonly string[]): string | null {
  const dates = [...plannedDates, ...(coaching ? [coaching.plan.block.endDate] : [])]
  return dates.length ? dates.reduce((latest, date) => (date > latest ? date : latest)) : null
}
