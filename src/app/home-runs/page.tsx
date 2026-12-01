import { getHomeRuns } from '@/application/usecases/GetHomeRuns'
import { loadData } from '@/application/usecases/LoadData'
import { HomeRunsPlayer } from '@/components/homeRuns/HomeRunsPlayer'
import { BackButton } from '@/components/ui/BackButton'
import { appTodayIso } from '@/lib/calendarDate'
import { PageHeader } from '@/components/layout/PageHeader'
import { t } from '@/i18n'

export const revalidate = 86400

export const metadata = {
  title: t.homeRuns.title,
}

export default async function HomeRunsPage() {
  await loadData()
  const spots = getHomeRuns()
  const back = <BackButton label={t.homeRuns.back} fallbackHref="/profile" variant="round" />
  if (spots.length > 0) return <HomeRunsPlayer spots={spots} today={appTodayIso()} back={back} />
  return (
    <div className="space-y-3">
      <PageHeader back={back} title={t.homeRuns.pageTitle} />
      <p className="text-sm text-muted-foreground" data-testid="home-runs-empty">{t.homeRuns.empty}</p>
    </div>
  )
}
