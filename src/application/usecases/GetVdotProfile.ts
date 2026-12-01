import type { RecordEntry } from '@/domain/race/records'
import type { Activity } from '@/domain/activity/types'
import { EFFORTS } from '@/domain/activity/effort'
import { isRunWalk } from '@/domain/activity/runWalk'
import { vdotProfile, type VdotProfile } from '@/domain/training/vdotProfile'
import { getAllActivities } from '@/infrastructure/repositories/JsonActivityRepository'
import { appTodayIso } from '@/lib/calendarDate'
import { SECOND_ATHLETE } from '@/lib/profile'

/** The second athlete trains up to 10 km, so a half or marathon time reads as a target she has not set. */
const SECOND_ATHLETE_MAX_KM = 10

export type { VdotProfile } from '@/domain/training/vdotProfile'

/** A run/walk record says nothing about running speed, so any one of them hides the card. */
export function buildVdotProfile(
  records: readonly RecordEntry[],
  activities: readonly Activity[],
  today: string,
  maxKm: number = Infinity,
): VdotProfile | null {
  const byId = new Map(activities.map((a) => [a.id, a]))
  const km = new Map(EFFORTS.map((e) => [e.key, e.km]))
  const inputs = []
  for (const r of records) {
    const distance = km.get(r.key)
    if (r.seconds === null || distance === undefined) continue
    const activity = r.activityId ? byId.get(r.activityId) : undefined
    if (activity && isRunWalk(activity, null)) return null
    inputs.push({ key: r.key, km: distance, seconds: r.seconds, date: r.date })
  }
  return vdotProfile(inputs, EFFORTS.filter((e) => e.km <= maxKm), today)
}

export function getVdotProfile(records: readonly RecordEntry[], today: string = appTodayIso()): VdotProfile | null {
  return buildVdotProfile(records, getAllActivities(), today, SECOND_ATHLETE ? SECOND_ATHLETE_MAX_KM : Infinity)
}
