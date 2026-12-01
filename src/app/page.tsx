import type { Metadata } from 'next'
import { getAthleteProfile } from '@/application/usecases/GetAthleteProfile'
import { getDashboardData } from '@/application/usecases/GetDashboardData'
import { getLastSyncedAt } from '@/application/usecases/GetSyncStatus'
import { getTrainingStatus } from '@/application/usecases/GetTrainingStatus'
import { getRecords, getMostRecentRecord } from '@/application/usecases/GetRecords'
import { getPlannedWorkouts, getTodayPlannedWorkout } from '@/application/usecases/GetPlannedWorkouts'
import { getPbCelebrationInsight } from '@/application/usecases/GetPbCelebrationInsight'
import { getCoachingOverview, getRunSessions } from '@/application/coaching/GetCoachingView'
import { getRunVerdict, latestJudgedRun } from '@/application/usecases/GetRunVerdictInsight'
import { getActivities } from '@/application/usecases/GetActivities'
import { plannedSessionForRun } from '@/domain/coaching/sessionForRun'
import { runLabel, shownType } from '@/components/activity/activityViews'
import { verdictType } from '@/lib/activityTitle'
import { getTrainingZones } from '@/application/usecases/GetTrainingZones'
import { getVo2Grade } from '@/application/usecases/GetVo2Grade'
import { coachWorkoutView, heroWorkoutView, plannedWorkoutView } from '@/components/plan/planWorkoutView'
import { planPhaseLine } from '@/components/plan/planPhase'
import { getTrainingPlan } from '@/application/usecases/GetTrainingPlan'
import { addDays, appTodayIso, isoDate } from '@/lib/calendarDate'
import { t } from '@/i18n'
import { loadWeekTarget } from '@/app/_data/loadWeekTarget'
import { DashboardGreeting } from '@/components/dashboard/DashboardGreeting'
import { StaleSyncBanner } from '@/components/dashboard/StaleSyncBanner'
import { Vo2GradeTodayRow } from '@/components/dashboard/Vo2GradeTodayRow'
import { ThisWeekCard } from '@/components/dashboard/ThisWeekCard'
import { CelebrationOverlay } from '@/components/dashboard/CelebrationOverlay'
import { getReturnProgress } from '@/application/usecases/GetReturnProgress'
import { findNextSession, sessionCard } from '@/components/dashboard/nextSession'
import { plannedSessionKinds } from '@/components/dashboard/weekStrip'
import { sessionHrCapBpm } from '@/domain/training/hrTarget'
import { weeklyTargetKm } from '@/domain/training/weekTarget'
import { loadData } from '@/application/usecases/LoadData'
import { getHeatAhead } from '@/application/usecases/GetHeatAhead'
import { CheckInCard } from '@/components/wellness/CheckInCard'
import { getTrainingLoad } from '@/application/usecases/GetTrainingLoad'
import { getHealthHistory, getLoadSeries, getRecoveryHistory } from '@/application/usecases/GetLoadRecovery'
import { LatestRunCard, LatestRunRow, type LatestRun } from '@/components/dashboard/LatestRunCard'
import { TodayCoachRead } from '@/components/dashboard/TodayCoachRead'
import { NextSessionRow, TodaySessionCard } from '@/components/dashboard/TodaySessionCard'
import { ReturnCard, SessionFirstCard } from '@/components/dashboard/SessionFirstToday'
import { comebackRead, returnBlock, returnHighlight, todayCoachRead, withWrittenVerdict } from '@/components/dashboard/todayView'
import { getTodayInsight, inComeback, todayInsightSession, writtenVerdictWarns } from '@/application/usecases/GetTodayInsight'
import { carriesStopSignal } from '@/domain/coaching/stopSignals'
import { SECOND_ATHLETE, weeklyRunTarget } from '@/lib/profile'

export const metadata: Metadata = { title: t.pages.dashboard.title }

export const revalidate = 86400

const capitalized = (text: string) => text.charAt(0).toLocaleUpperCase(t.locale) + text.slice(1)

/** Today's run once there is one, else yesterday's, named and judged as its page does; none when neither day had a run. */
async function latestRun(today: string): Promise<LatestRun | null> {
  const yesterday = isoDate(addDays(new Date(`${today}T00:00:00`), -1))
  const judged = latestJudgedRun(today)
  const ranOn = judged?.activity.date.slice(0, 10)
  if (!judged || (ranOn !== today && ranOn !== yesterday)) return null
  const { activity } = judged
  const days = new Set(getActivities().map((a) => a.date.slice(0, 10)))
  const session = plannedSessionForRun(activity, getRunSessions(), (day) => days.has(day))
  const title = runLabel(activity, session)
  const type = verdictType(shownType(activity, session))
  const word = t.activity.verdict.headline[judged.tone](type)
  // The title already names the type: "Footing · Exigeant", not "Footing · footing exigeant"; "Solid base" stays whole.
  const said = title.toLocaleLowerCase(t.locale).includes(type.toLocaleLowerCase(t.locale))
  const bare = said ? word.replace(new RegExp(`\\s*${type}\\s*`, 'i'), ' ').trim() : word
  const { insight } = await getRunVerdict(activity)
  return {
    day: ranOn === today ? 'today' : 'yesterday',
    href: `/activities/${activity.id}`,
    title,
    word: capitalized(bare || word),
    verdict: capitalized(word.toLocaleLowerCase(t.locale)),
    tone: judged.tone,
    distanceKm: activity.distanceKm,
    durationSeconds: activity.durationSeconds,
    paceSecPerKm: activity.paceSecPerKm,
    avgHeartRate: activity.avgHeartRate,
    sentence: insight?.headline ?? null,
  }
}

/** The inputs of Analytics' Load coach read, built as its page builds them. */
async function loadInputs() {
  const trainingLoad = await getTrainingLoad()
  return {
    load: trainingLoad?.points.map(({ date, ctl, atl }) => ({ date, ctl, atl })) ?? [],
    loads: getLoadSeries().pairs,
    recovery: getRecoveryHistory(),
    nights: getHealthHistory().map(({ date, hrvMs, sleep }) => ({
      date,
      ...(hrvMs !== undefined ? { hrvMs } : {}),
      ...(sleep ? { asleepMinutes: sleep.asleepMinutes } : {}),
    })),
  }
}

export default async function DashboardPage() {
  await loadData()
  // One date for the whole render, in the athlete's zone when one is set: the server's UTC date is off around midnight.
  const today = appTodayIso()
  const data = getDashboardData()
  const athlete = getAthleteProfile()
  const lastSyncedAt = getLastSyncedAt()
  const trainingStatus = await getTrainingStatus()
  const records = await getRecords()
  const mostRecentRecord = getMostRecentRecord(records)
  const todayPlannedWorkout = await getTodayPlannedWorkout(today)
  const coaching = getCoachingOverview(today)
  const weekTarget = await loadWeekTarget(today, coaching)

  const todayActivity = data.recentActivities.find((a) => a.date === today) ?? null
  const todayCoachWorkout = coaching?.workouts.find((workout) => workout.prescription.date === today && workout.prescription.status !== 'cancelled') ?? null
  const trainingZones = await getTrainingZones()
  const todayWorkout = todayCoachWorkout
    ? coachWorkoutView(todayCoachWorkout, trainingZones, todayPlannedWorkout)
    : todayPlannedWorkout
      ? plannedWorkoutView(todayPlannedWorkout, trainingZones)
      : null
  const celebrationTake = await getPbCelebrationInsight(mostRecentRecord)
  const plannedWorkouts = await getPlannedWorkouts()
  const coachWorkouts = coaching?.workouts ?? []
  const nextSession = findNextSession(today, coachWorkouts, plannedWorkouts, trainingZones)
  const sessionKinds = plannedSessionKinds(weekTarget.days.map((day) => day.date), coachWorkouts, plannedWorkouts)
  const heroWorkout = todayWorkout && heroWorkoutView(todayWorkout)

  const phaseRanges = getTrainingPlan()?.ranges ?? []
  const card = sessionCard(today, heroWorkout, todayActivity, nextSession, {
    phaseOn: (date) => planPhaseLine(coaching?.plan ?? null, phaseRanges, date)?.phase ?? null,
    hrCapOf: (workout) => sessionHrCapBpm(workout?.hr, athlete.hrZoneBoundsBpm),
  })
  const heat = card?.date === today && card.workout ? await getHeatAhead(today, card.workout.scheduledTime) : null

  const session = card && { ...card, heat }
  const todaySession = session && session.date === today && !session.rest ? session : null
  const returnProgress = getReturnProgress(today)
  const weekRuns = weekTarget.days.reduce((sum, day) => sum + day.runs, 0)
  // Coming back from a break the load jumps against a small base: the comeback read replaces the Load read's warnings.
  const coachReadFor = async (status: typeof trainingStatus) =>
    inComeback(status, today) ? comebackRead(status?.ctlDeltaShown ?? null, weekRuns, weeklyRunTarget) : todayCoachRead(await loadInputs(), today)
  const week = <ThisWeekCard target={weekTarget} today={today} sessionKinds={sessionKinds} summary={SECOND_ATHLETE ? 'runs' : 'km'} />

  if (SECOND_ATHLETE) {
    const block = returnProgress?.ongoing ? returnBlock(coachWorkouts.map((workout) => workout.state)) : null
    const herRun = todaySession ? null : await latestRun(today)
    const written = trainingStatus && !writtenVerdictWarns(trainingStatus, today) ? await getTodayInsight(trainingStatus, await todayInsightSession(today), today) : null
    // Checked again here though the generator refuses one: her card must never carry a stop signal.
    const safe = written && !carriesStopSignal(`${written.headline} ${written.body}`) ? written : null
    // A few short runs against a small base trip the load ratio most weeks, so her read stays the regularity read.
    const read = trainingStatus ? comebackRead(trainingStatus.ctlDeltaShown, weekRuns, weeklyRunTarget, inComeback(trainingStatus, today) ? 'comeback' : 'week') : null
    const herRead = withWrittenVerdict(read, safe)
    const herWeek = { runs: weekRuns, target: weekTarget.planSessions || weeklyRunTarget, km: weekTarget.ranKm, plannedKm: weeklyTargetKm(weekTarget) }
    return (
      <div className="flex flex-col gap-3.5">
        <CelebrationOverlay record={mostRecentRecord} milestone={returnProgress?.milestones.at(-1) ?? null} aiTake={celebrationTake} />
        <DashboardGreeting name={athlete.displayName} lastSyncedAt={lastSyncedAt} today={today} />
        <StaleSyncBanner lastSyncedAt={lastSyncedAt} />
        {todaySession ? (
          <SessionFirstCard card={todaySession} />
        ) : (
          <>
            {/* Once the day's session is run, its result leads, as on the owner's Today. */}
            {herRun && <LatestRunCard run={herRun} />}
            {session && !(herRun && session.date === today) && <TodaySessionCard card={session} today={today} />}
          </>
        )}
        {/* Under her session, so the session still leads. */}
        {trainingStatus && <TodayCoachRead coach={herRead} status={trainingStatus} week={herWeek} />}
        {block && <ReturnCard block={block} highlight={returnHighlight(returnProgress?.milestones.at(-1), today)} />}
        <CheckInCard today={today}>{week}</CheckInCard>
      </div>
    )
  }

  const run = await latestRun(today)
  const yesterdayRow = todaySession && run?.day === 'yesterday' ? run : null
  const coachRead = withWrittenVerdict(await coachReadFor(trainingStatus), await getTodayInsight(trainingStatus, await todayInsightSession(today), today))
  const nextHrCap = nextSession ? sessionHrCapBpm(nextSession.workout?.hr, athlete.hrZoneBoundsBpm) : null

  return (
    <div className="flex flex-col gap-3">
      <CelebrationOverlay record={mostRecentRecord} milestone={returnProgress?.milestones.at(-1) ?? null} aiTake={celebrationTake} />

      <DashboardGreeting name={athlete.displayName} lastSyncedAt={lastSyncedAt} today={today} />
      <StaleSyncBanner lastSyncedAt={lastSyncedAt} />

      {/* Yesterday's run is the latest evidence for the read, so it closes the card while today's session leads below. */}
      {coachRead || trainingStatus ? (
        <TodayCoachRead coach={coachRead} status={trainingStatus} footer={yesterdayRow && <LatestRunRow run={yesterdayRow} inCard />} />
      ) : (
        yesterdayRow && <LatestRunRow run={yesterdayRow} />
      )}
      {todaySession ? (
        <TodaySessionCard card={todaySession} today={today} />
      ) : (
        <>
          {run ? <LatestRunCard run={run} /> : session?.rest && <TodaySessionCard card={session} today={today} />}
          {nextSession && (run || !session?.rest) && <NextSessionRow next={nextSession} hrCap={nextHrCap} />}
        </>
      )}
      <CheckInCard today={today}>
        <Vo2GradeTodayRow view={getVo2Grade(today)} />

        {week}
      </CheckInCard>
    </div>
  )
}
