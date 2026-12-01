import type { TrainingStatus } from './GetTrainingStatus'
import { getActivitySummaries } from './GetActivities'
import { getTodayPlannedWorkout } from './GetPlannedWorkouts'
import { getTodayPrescription } from '@/application/coaching/GetCoachingView'
import type { PlannedWorkout } from '@/domain/activity/types'
import { prescriptionAsPlannedWorkout } from '@/domain/coaching/plannedWorkout'
import { readinessEyebrow, verdictTone, type LoadState } from '@/domain/training/readiness'
import { recentTraining } from '@/domain/training/recentTraining'
import { TODAY_SURFACE, todayInsightGuard, todayInsightHash, type TodayContext } from '@/domain/ai/todayInsight'
import { readStoredInsight } from '@/infrastructure/repositories/FirestoreInsightsRepository'
import { addDays, appTodayIso, isoDate } from '@/lib/calendarDate'
import type { Insight } from '@/lib/gemini'
import { JsonCoachingRepository } from '@/infrastructure/repositories/JsonCoachingRepository'
import { returnUnderWay } from '@/domain/coaching/returnUnderWay'
import { getReturnProgress } from './GetReturnProgress'
import { t } from '@/i18n'

/**
 * A return to running under way: the guidance's own line while whoever plans the training keeps it, else the app's
 * read of a break (a status building back, a return block still on).
 */
export function inComeback(status: Pick<TrainingStatus, 'buildingBack'> | null, today: string = appTodayIso()): boolean {
  return returnUnderWay(new JsonCoachingRepository().getGuidance()) || !!status?.buildingBack || !!getReturnProgress(today)?.ongoing
}

/** A verdict written outside a return follows the readiness tone, so on a caution or hold day it warns. */
export function writtenVerdictWarns(status: TrainingStatus, today: string = appTodayIso()): boolean {
  if (inComeback(status, today)) return false
  const tone = verdictTone(status)
  return tone === 'caution' || tone === 'hold'
}

export function buildTodayContext(
  status: TrainingStatus,
  plannedWorkout: PlannedWorkout | null,
  today: string = appTodayIso(),
  loadState: LoadState | null = null
): TodayContext {
  // Decided here for the page and the generator alike, so both hash the same card.
  const comeback = inComeback(status, today)
  return {
    status,
    tone: verdictTone(status),
    plannedWorkout,
    recent: recentTraining(getActivitySummaries(), today),
    eyebrow: comeback ? `${t.analytics.cards.coachRead.eyebrow} · ${t.dashboard.coachRead.state.comeback}` : readinessEyebrow(status, loadState),
    ...(comeback ? { comeback } : {}),
  }
}

/**
 * The generator and the page must both resolve today's session here, from
 * appTodayIso(): two resolutions are two cache hashes, and the page would never
 * find the card.
 */
export async function todayInsightSession(today: string = appTodayIso()): Promise<PlannedWorkout | null> {
  const prescription = getTodayPrescription(today)
  return prescription ? prescriptionAsPlannedWorkout(prescription) : await getTodayPlannedWorkout(today)
}

export interface TodayVerdict extends Insight {
  yesterday?: boolean
}

/**
 * Between midnight and the night's sync no card matches the new day:
 * yesterday's card stands in, an older one never does.
 */
export async function getTodayInsight(
  status: TrainingStatus | null,
  plannedWorkout: PlannedWorkout | null,
  today: string = appTodayIso()
): Promise<TodayVerdict | null> {
  if (!status) return null

  const context = buildTodayContext(status, plannedWorkout, today)
  const stored = await readStoredInsight(TODAY_SURFACE, {
    hash: todayInsightHash(context),
    guard: todayInsightGuard(context),
  })
  if (!stored) return null
  if (stored.verified) return stored.insight

  const yesterday = isoDate(addDays(new Date(`${today}T00:00:00`), -1))
  return appTodayIso(new Date(stored.generatedAt)) === yesterday ? { ...stored.insight, yesterday: true } : null
}
