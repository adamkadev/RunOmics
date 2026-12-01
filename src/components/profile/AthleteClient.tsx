'use client'

import type { AthletePageView } from './athleteView'
import type { TrainingZonesData } from '@/application/usecases/GetTrainingZones'
import { BackButton } from '@/components/ui/BackButton'
import { PageHeader } from '@/components/layout/PageHeader'
import { AthleteStats } from './ProfileAthleteStats'
import { ProfileHrZones } from './ProfileHrZones'
import { Vo2GradeCard } from './Vo2GradeCard'
import { WellnessHistory } from '@/components/wellness/WellnessHistory'
import { FitnessAgeCard } from './FitnessAgeCard'
import type { Vo2GradeView } from '@/application/usecases/GetVo2Grade'
import type { FitnessAgeView } from '@/application/usecases/GetFitnessAge'
import { t } from '@/i18n'

interface Props {
  athlete: AthletePageView
  vo2Grade: Vo2GradeView | null
  fitnessAge: FitnessAgeView | null
  paceZones: TrainingZonesData | null
  reprise?: boolean
}

export function AthleteClient({ athlete, vo2Grade, fitnessAge, paceZones, reprise = false }: Props) {
  const p = t.pages.athlete
  return (
    <div className="flex flex-col gap-3">
      <PageHeader back={<BackButton variant="round" label={p.back} fallbackHref="/profile" />} title={p.title} />
      {vo2Grade && <Vo2GradeCard view={vo2Grade} reprise={reprise} />}
      {fitnessAge && <FitnessAgeCard view={fitnessAge} reprise={reprise} />}
      <AthleteStats athlete={athlete} />
      <ProfileHrZones athlete={athlete} paceZones={paceZones} />
      <WellnessHistory />
    </div>
  )
}
