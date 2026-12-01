import { exploreRouteHref, planRouteKm } from '@/components/explore/exploreHref'
import { t } from '@/i18n'
import { planPaceSecPerKm } from './planPace'
import type { PlanWorkoutView } from './planWorkoutView'

// The watch types a hill sprint as a stride; only the coach's name says it is on a hill.
export const HILLS = /\bhills?\b|\bc[oô]tes?\b/i

// An effort line reads "Z2 easy · 5:10-6:27 /km".
const EFFORT_PACE = /(\d{1,2}:\d{2})[-–](\d{1,2}:\d{2})\s*\/km$/

export function effortPace(effort: string | null): string | null {
  const match = effort?.match(EFFORT_PACE)
  return match ? t.plan.row.pace(`${match[1]}–${match[2]}`) : null
}

/** With its day, so the generator names this session, not today's. */
export function findRouteHref(workout: PlanWorkoutView): string | null {
  const km = planRouteKm(workout.distanceM)
  if (km === null) return null
  return exploreRouteHref({ km, paceSecPerKm: planPaceSecPerKm(workout), date: workout.date, from: 'plan' })
}
