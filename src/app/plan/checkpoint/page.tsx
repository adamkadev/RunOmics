import type { Metadata } from 'next'
import { getCycleCheckpoint } from '@/application/usecases/GetCycleCheckpoint'
import { loadData } from '@/application/usecases/LoadData'
import { Checkpoint } from '@/components/checkpoint/Checkpoint'
import { CheckpointStory } from '@/components/checkpoint/CheckpointStory'
import { checkpointStory } from '@/components/checkpoint/storyCards'
import { checkpointView } from '@/components/checkpoint/checkpointView'
import { BackButton } from '@/components/ui/BackButton'
import { appTodayIso } from '@/lib/calendarDate'
import { t } from '@/i18n'

export const metadata: Metadata = { title: t.checkpoint.title }

export const revalidate = 86400

const ALSO_FROM = [{ href: '/profile', label: t.nav.items.profile }]

export default async function CheckpointPage() {
  await loadData()
  const today = appTodayIso()
  const view = checkpointView(getCycleCheckpoint(today), today)

  return (
    <CheckpointStory
      cards={checkpointStory(view)}
      top={view.rolling ? t.checkpoint.story.topRolling : t.checkpoint.story.top(view.status.week)}
      close={<BackButton label={t.common.close} fallbackHref="/plan" alsoFrom={ALSO_FROM} variant="round" icon="close" />}
      details={<Checkpoint view={view} back={<BackButton label={t.nav.items.plan} fallbackHref="/plan" alsoFrom={ALSO_FROM} variant="round" />} />}
    />
  )
}
