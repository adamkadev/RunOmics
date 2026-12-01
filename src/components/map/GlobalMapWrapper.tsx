'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import type { MapShellData } from '@/application/usecases/GetAllRoutes'
import type { ExploreAreaRef } from '@/domain/explore/types'
import type { ExplorePlan } from '@/components/explore/routeGenerator'
import { GlassLayers, glassClass } from '@/components/ui/GlassSurface'
import { t } from '@/i18n'
import { clusterTracks, mapShell } from './mapData'

const SCREEN = 'fixed inset-x-0 bottom-0 top-[var(--safe-top)] z-[35] bg-[var(--surface-2)]'

/** The map's own back button, so the list stays a tap away while the map loads or fails. */
function BackToList({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      aria-label={t.activities.view.listLabel}
      className={glassClass('regular', 'hit-44 absolute left-4 top-3 z-10 flex h-11 items-center gap-0.5 pl-2.5 pr-3.5 text-[15px] text-foreground')}
    >
      <GlassLayers />
      <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
      <span>{t.activities.view.list}</span>
    </button>
  )
}

function MapSkeleton({ onBack }: { onBack?: () => void }) {
  return (
    <div className={SCREEN} data-testid="map-skeleton">
      <div className="absolute inset-0 animate-pulse bg-muted motion-reduce:animate-none" />
      {onBack && <BackToList onBack={onBack} />}
    </div>
  )
}

const GlobalMapClient = dynamic(() => import('./GlobalMapClient').then((m) => m.GlobalMapClient), { ssr: false, loading: () => <MapSkeleton /> })

export function GlobalMapWrapper({
  version,
  clusterId,
  exploreAreas,
  explorePlans,
  completedSince,
  today,
  onBack,
}: {
  /** The map data's version: what its answers are cached under. */
  version: string
  /** The cluster the map opens on, fetched alongside the shell. */
  clusterId: string | null
  exploreAreas?: ExploreAreaRef[]
  explorePlans?: readonly ExplorePlan[]
  completedSince?: Record<string, string>
  /** 'YYYY-MM-DD', on this device's clock. */
  today?: string
  onBack: () => void
}) {
  const [shell, setShell] = useState<{ version: string; data: MapShellData | null } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    if (clusterId !== null) void clusterTracks(version, clusterId)
    void mapShell(version).then((data) => {
      if (live) setShell({ version, data })
    })
    return () => {
      live = false
    }
  }, [version, clusterId, attempt])

  if (shell?.version !== version) return <MapSkeleton onBack={onBack} />
  if (!shell.data) {
    return (
      <div className={SCREEN}>
        <BackToList onBack={onBack} />
        <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground" role="status">
          {t.pages.map.loadFailed}
          <button
            type="button"
            className="hit-44 font-semibold text-accent-text"
            onClick={() => {
              setShell(null)
              setAttempt((n) => n + 1)
            }}
          >
            {t.pages.error.retry}
          </button>
        </div>
      </div>
    )
  }

  return (
    <GlobalMapClient
      data={shell.data}
      version={version}
      onBack={onBack}
      exploreAreas={exploreAreas}
      explorePlans={explorePlans}
      completedSince={completedSince}
      today={today}
    />
  )
}
