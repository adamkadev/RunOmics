import type { Metadata } from 'next'
import { getShoeStats } from '@/application/usecases/GetShoeStats'
import { getShoeComparison } from '@/application/usecases/GetShoeComparison'
import { getActivitiesWithEffectiveTypes } from '@/application/coaching/GetCoachingView'
import { ShoesGrid, pickHeroShoe } from '@/components/shoes/ShoesGrid'
import { ShoeComparison } from '@/components/shoes/ShoeComparison'
import { BackButton } from '@/components/ui/BackButton'
import { PageHeader } from '@/components/layout/PageHeader'
import { formatDate } from '@/lib/formatters'
import { t } from '@/i18n'
import { loadData } from '@/application/usecases/LoadData'
import { getOldShoeListDate } from '@/application/usecases/GetSyncStatus'

export const metadata: Metadata = { title: t.pages.shoes.title }

const QUALITY_RUNS_WINDOW = 6

export const revalidate = 86400

export default async function ShoesPage() {
  await loadData()
  const shoes = getShoeStats()

  const hero = pickHeroShoe(shoes)
  const insights: Record<string, string> = {}
  if (hero) {
    const qualityRuns = getActivitiesWithEffectiveTypes()
      .filter((a) => a.type === 'Tempo' || a.type === 'Threshold')
      .slice(0, QUALITY_RUNS_WINDOW)
    const usedCount = qualityRuns.filter((a) => a.gearId === hero.gearId).length
    if (usedCount > 0) insights[hero.gearId] = t.shoes.hero.usage(usedCount, qualityRuns.length)
  }

  const comparison = getShoeComparison()
  const listCheckedOn = shoes.length > 0 ? getOldShoeListDate() : null

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        back={<BackButton label={t.pages.shoes.back} fallbackHref="/profile" />}
        title={t.pages.shoes.title}
      >
        {listCheckedOn && (
          <p className="text-footnote text-muted-foreground" data-testid="shoe-list-old">
            {t.shoes.listCheckedAt(formatDate(listCheckedOn))}
          </p>
        )}
      </PageHeader>

      <ShoesGrid
        shoes={shoes}
        insights={insights}
        compare={comparison.length >= 2 ? <ShoeComparison rows={comparison} /> : undefined}
      />
    </div>
  )
}
