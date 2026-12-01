import { SettingsClient } from '@/components/settings/SettingsClient'
import { getGarminSeriesStatus, getLastSyncedAt } from '@/application/usecases/GetSyncStatus'
import { getActivities } from '@/application/usecases/GetActivities'
import { getShoeStats } from '@/application/usecases/GetShoeStats'
import { getAthleteProfile } from '@/application/usecases/GetAthleteProfile'
import { t } from '@/i18n'
import { loadData } from '@/application/usecases/LoadData'
import { isSitePrivate } from '@/lib/siteAccess'
import { getGoalsRacesSources } from '@/application/usecases/GetGoalsRacesSources'
import { appTodayIso } from '@/lib/calendarDate'

export const revalidate = 86400

export const metadata = {
  title: t.pages.settings.title,
}

export default async function SettingsPage() {
  await loadData()
  const lastSyncedAt = getLastSyncedAt()
  const activities = getActivities()
  // Rounded as Shoes and All time show them, so the gap is All time's total minus the shoes'.
  const shoeKm = Math.round(getShoeStats().reduce((sum, shoe) => sum + shoe.totalKm, 0))
  const withoutKm = Math.round(activities.reduce((sum, a) => sum + a.distanceKm, 0)) - shoeKm
  const { deviceName, lthrBpm, maxHrBpm } = getAthleteProfile()

  return (
    <SettingsClient
      goalsRaces={{ ...getGoalsRacesSources(), today: appTodayIso() }}
      lastSyncedAt={lastSyncedAt}
      activityCount={activities.length}
      device={deviceName ? { name: deviceName } : undefined}
      zones={{ lthrBpm, maxHrBpm }}
      privateSite={isSitePrivate(process.env)}
      garminSeries={getGarminSeriesStatus()}
      shoeGap={shoeKm > 0 ? { shoeKm, withoutKm } : undefined}
    />
  )
}
