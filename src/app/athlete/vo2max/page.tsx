import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getVo2Grade } from '@/application/usecases/GetVo2Grade'
import { Vo2GradeDetail } from '@/components/profile/Vo2GradeDetail'
import { t } from '@/i18n'
import { loadData } from '@/application/usecases/LoadData'
import { getReprise } from '@/application/usecases/GetReprise'
import { appTodayIso } from '@/lib/calendarDate'

export const metadata: Metadata = { title: t.vo2Grade.title }

export const revalidate = 86400

export default async function Vo2GradePage() {
  await loadData()
  const view = getVo2Grade()
  if (!view) notFound()
  // Held back during a return, as on the Athlete page.
  if (getReprise(appTodayIso()) !== null) redirect('/athlete')
  return <Vo2GradeDetail view={view} />
}
