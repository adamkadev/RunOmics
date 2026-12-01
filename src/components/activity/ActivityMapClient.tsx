'use client'

import { memo, type ReactNode } from 'react'
import dynamic from 'next/dynamic'

// Clear while the map's code loads: the page's ground and drawn route show through.
const ActivityMapDynamic = dynamic(() => import('./ActivityMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full" />,
})

interface Props {
  route: [number, number][]
  hoverFraction?: number | null
  className?: string
  fullscreen?: boolean
  onFullscreenChange?: (fullscreen: boolean) => void
  overlay?: ReactNode
  card?: ReactNode
  attributionClassName?: string
}

export const ActivityMapClient = memo(function ActivityMapClient(props: Props) {
  return <ActivityMapDynamic {...props} />
})
