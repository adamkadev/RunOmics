'use client'

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { MoveDiagonal } from 'lucide-react'
import { ActivityMapClient } from './ActivityMapClient'
import { NoRouteMap } from './ActivityMap'
import { routeSketch } from './routeSketch'
import { Glass, GLASS_GROUP_BUTTON } from '@/components/ui/GlassSurface'
import { MAP_PADDING } from '@/lib/routeFrame'
import { t } from '@/i18n'

/**
 * Fades in from the solid page ground over 96 pt, so full-strength tiles never
 * meet the edge sampler in a hard line under the status bar.
 */
const TOP_FADE = {
  background:
    'linear-gradient(var(--background), color-mix(in srgb, var(--background) 84%, transparent) 25%, color-mix(in srgb, var(--background) 50%, transparent) 50%, color-mix(in srgb, var(--background) 16%, transparent) 75%, transparent)',
}

export function HeroFades() {
  return (
    <>
      <div aria-hidden data-testid="hero-top-fade" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24" style={TOP_FADE} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[70px] bg-gradient-to-t from-background to-transparent" />
    </>
  )
}

const FADES = <HeroFades />

/** The route on the plain ground while the tiles load, framed as the map will frame it. */
function RouteSketch({ route }: { route: [number, number][] }) {
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const sketch = size ? routeSketch(route, size.w, size.h, MAP_PADDING.hero) : null
  return (
    <svg ref={ref} aria-hidden className="absolute inset-0 h-full w-full" data-testid="route-sketch">
      {sketch && (
        <>
          <path d={sketch.d} fill="none" stroke="var(--background)" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
          <path d={sketch.d} fill="none" stroke="var(--accent)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={sketch.start[0]} cy={sketch.start[1]} r={6} fill="var(--accent)" stroke="var(--foreground)" strokeWidth={2} />
        </>
      )}
    </svg>
  )
}

export function RunMapHero({
  route,
  back,
  share,
  card,
  conditions,
}: {
  route: [number, number][] | null
  back?: ReactNode
  share?: ReactNode
  card?: ReactNode
  /** The weather chip, floated over the map's foot. */
  conditions?: ReactNode
}) {
  const [fullscreen, setFullscreen] = useState(false)

  return (
    <section
      data-testid="run-hero"
      // Marks the canvas and its glass controls while the map moves.
      data-map-root
      // Isolated, so the fades stay under the title that overlaps the map's foot.
      className="relative isolate -mx-4 -mt-[var(--top-scrim)] h-[300px] overflow-hidden bg-card sm:-mx-6 lg:mx-0 lg:mt-0 lg:rounded-[24px]"
    >
      {route ? (
        <>
          <RouteSketch route={route} />
          <ActivityMapClient
            route={route}
            className="h-full min-h-0 w-full rounded-none"
            fullscreen={fullscreen}
            onFullscreenChange={setFullscreen}
            overlay={FADES}
            card={card}
            attributionClassName="bottom-[74px] right-4"
          />
        </>
      ) : (
        <>
          <NoRouteMap className="h-full min-h-0 w-full rounded-none border-0" />
          {FADES}
        </>
      )}
      <div className="absolute inset-x-0 top-[var(--top-scrim)] z-20 flex items-start justify-between px-4 lg:top-3">
        {/* Keyed: back and share are elements the server page made, and React
            asks a key of one set beside other children of a client element. */}
        <div key="back" data-map-obstacle>{back}</div>
        <Glass material="clear" data-map-obstacle="" className="flex h-11">
          {route && (
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              aria-label={t.activity.map.fullscreen}
              className={GLASS_GROUP_BUTTON}
            >
              <MoveDiagonal size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          <Fragment key="share">{share}</Fragment>
        </Glass>
      </div>
      {conditions && (
        <div key="conditions" data-map-obstacle className="absolute bottom-[34px] right-4 z-20">
          {conditions}
        </div>
      )}
    </section>
  )
}
