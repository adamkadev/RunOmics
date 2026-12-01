import type { Metadata } from 'next'
import { getAthleteProfile } from '@/application/usecases/GetAthleteProfile'
import { getVo2Grade } from '@/application/usecases/GetVo2Grade'
import { getFitnessAge } from '@/application/usecases/GetFitnessAge'
import { getTrainingZones } from '@/application/usecases/GetTrainingZones'
import { appTodayIso } from '@/lib/calendarDate'
import { AthleteClient } from '@/components/profile/AthleteClient'
import { athletePageView } from '@/components/profile/athleteView'
import { loadData } from '@/application/usecases/LoadData'
import { getRecoveryHistory } from '@/application/usecases/GetLoadRecovery'
import { getReprise } from '@/application/usecases/GetReprise'
import { t } from '@/i18n'

export const metadata: Metadata = { title: t.pages.athlete.title }

export const revalidate = 86400

export default async function AthletePage() {
  await loadData()
  const athlete = getAthleteProfile()

  const today = appTodayIso()

  return (
    <AthleteClient
      athlete={athletePageView(athlete, getRecoveryHistory().at(-1)?.restingHr)}
      vo2Grade={getVo2Grade()}
      fitnessAge={getFitnessAge(today)}
      paceZones={await getTrainingZones()}
      reprise={getReprise(today) !== null}
    />
  )
}
