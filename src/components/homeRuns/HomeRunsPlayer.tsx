'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Clapperboard, Download, Pause, Play, RotateCcw } from 'lucide-react'
import type { HomeRun, HomeRunSpot } from '@/application/usecases/GetHomeRuns'
import { Button } from '@/components/ui/Button'
import { Glass, GlassLayers, GLASS_CIRCLE, glassClass } from '@/components/ui/GlassSurface'
import { PageHeader } from '@/components/layout/PageHeader'
import { useSetFullscreenChromeHidden } from '@/components/layout/FullscreenChromeContext'
import { ChipMenuPanel, useChipMenu } from '@/components/map/chipMenu'
import { canvasVideoEncoder, encodeCanvasClip, videoExtension, type VideoEncoderKind } from '@/lib/canvasVideo'
import { heatAccent } from '@/lib/heatRamp'
import {
  buildReplayScene,
  drawReplay,
  durationMark,
  REPLAY_CUES,
  REPLAY_FPS,
  REPLAY_FRAMES,
  REPLAY_HEIGHT,
  REPLAY_WIDTH,
  replayClock,
  replaySeconds,
  replayStatus,
  type ReplayScene,
} from '@/lib/homeRunsDraw'
import { pageFonts } from '@/lib/shareCard'
import { shareOrSaveFile } from '@/lib/shareCardExport'
import { formatDate, formatPercent } from '@/lib/formatters'
import { useAccent } from '@/lib/useAccent'
import { useScrollLock } from '@/lib/useScrollLock'
import { useUrlParam } from '@/lib/useUrlParam'
import { t } from '@/i18n'

/** Holds a long replay's detail at 1080 × 1920. */
const BITRATE = 8_000_000

/** 'all', or the year shown: "2026". */
type Period = string

interface PeriodTab {
  id: Period
  label: string
  runs: HomeRun[]
}

/** The runs a start point needs to be replayed at all (GetHomeRuns): a year takes over from the last one at the same count. */
export const YEAR_MIN_RUNS = 21

/** Last year beside this one until it holds 20 runs, so January never replays three runs alone. */
export function homeRunPeriods(runs: HomeRun[], today: string): PeriodTab[] {
  const inYear = (year: number) => runs.filter((run) => run.date.startsWith(String(year)))
  const current = Number(today.slice(0, 4))
  const thisYear = inYear(current)
  const years = thisYear.length >= YEAR_MIN_RUNS ? [current] : [current - 1, current]
  const tabs = years
    .map((year): PeriodTab => ({ id: String(year), label: String(year), runs: year === current ? thisYear : inYear(year) }))
    .filter((tab) => tab.runs.length > 0)
  if (tabs.length === 0 || tabs.some((tab) => tab.runs.length === runs.length)) return []
  return [{ id: 'all', label: t.homeRuns.periodAll, runs }, ...tabs]
}

/** The start point a link or the switcher picked (`?start=2`), the busiest one by default. */
export function useHomeRunSpot(spots: readonly HomeRunSpot[]): [number, (index: number) => void] {
  const [param, setParam] = useUrlParam('start')
  const picked = Number(param) - 1
  const index = Number.isInteger(picked) && picked > 0 && picked < spots.length ? picked : 0
  return [index, (next) => setParam(next === 0 ? null : String(next + 1))]
}

/** The start's name only where there is a choice of starts: one home needs no name. */
function spotPlace(spots: readonly HomeRunSpot[], spot: HomeRunSpot): string | null {
  return spots.length > 1 ? spot.place : null
}

const spotLabel = (spot: HomeRunSpot) => (spot.place ? t.homeRuns.spotNamed(spot.place, spot.runs.length) : t.homeRuns.spot(spot.runs.length))

/** The one menu's label, city then year ("Town · All"); null when there is nothing to choose. */
export function homeRunsMenuLabel(spots: readonly HomeRunSpot[], spot: HomeRunSpot, periods: readonly PeriodTab[], period: Period): string | null {
  if (spots.length < 2 && periods.length === 0) return null
  const where = spot.place ?? (spots.length > 1 ? t.homeRuns.spot(spot.runs.length) : null)
  const when = periods.length > 0 ? (periods.find((tab) => tab.id === period)?.label ?? t.homeRuns.periodAll) : null
  return [where, when].filter(Boolean).join(' · ')
}

function MenuOption({ label, selected, onPick }: { label: string; selected: boolean; onPick: () => void }) {
  return (
    <li className="border-t border-border">
      <button
        type="button"
        aria-pressed={selected}
        onClick={onPick}
        className="grid min-h-11 w-full items-center gap-2.5 px-1 text-left text-[15px] tabular-nums text-foreground"
        style={{ gridTemplateColumns: 'minmax(0,1fr) 20px' }}
      >
        <span className={selected ? 'font-semibold' : undefined}>{label}</span>
        <span className="flex justify-end text-accent-text">{selected && <Check size={16} strokeWidth={2.5} aria-hidden="true" />}</span>
      </button>
    </li>
  )
}

/** Over a moving dark replay: the page's chrome takes the dark tokens in either theme. */
const STAGE = 'dark fixed inset-x-0 bottom-0 top-[var(--safe-top)] z-[35] text-foreground'

export function HomeRunsPlayer({ spots, today, back }: { spots: HomeRunSpot[]; today: string; back: ReactNode }) {
  const accentId = useAccent()
  const [spotIdx, setSpotIdx] = useHomeRunSpot(spots)
  const spot = spots[spotIdx]!
  const periods = useMemo(() => homeRunPeriods(spot.runs, today), [spot, today])
  const [period, setPeriod] = useState<Period>('all')
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [encoder, setEncoder] = useState<VideoEncoderKind | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [video, setVideo] = useState<{ scene: ReplayScene; file: File } | null>(null)
  const [failed, setFailed] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const menu = useChipMenu('end')
  const runs = periods.find((tab) => tab.id === period)?.runs ?? spot.runs

  useSetFullscreenChromeHidden(playing)
  // The stage is fixed: a page that scrolls behind it would only bring the compact title bar over its own header.
  useScrollLock({ dim: false })

  const scene = useMemo<ReplayScene>(() => buildReplayScene(runs, {
    accent: heatAccent(accentId),
    font: pageFonts().display,
    labels: {
      title: t.homeRuns.title,
      subtitle: t.homeRuns.subtitle(runs.length, formatDate(runs[0]!.date, { precision: 'month', year: 'always' }), spotPlace(spots, spot)),
      running: t.homeRuns.running,
      finished: t.homeRuns.finished,
      histogram: t.homeRuns.histogram,
      elapsed: t.homeRuns.elapsed,
      minutes: t.homeRuns.minutes,
    },
  }), [runs, accentId, spots, spot])

  useEffect(() => {
    void canvasVideoEncoder(REPLAY_WIDTH, REPLAY_HEIGHT, BITRATE).then(setEncoder)
    return () => abortRef.current?.abort()
  }, [])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      setTime((prev) => {
        const next = prev + dt
        if (next >= REPLAY_CUES.end) {
          setPlaying(false)
          return REPLAY_CUES.end
        }
        return next
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const seconds = replaySeconds(time, scene.maxSeconds)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const w = Math.max(1, Math.round(rect.width * dpr))
    const h = Math.max(1, Math.round(rect.height * dpr))
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    const ctx = canvas.getContext('2d')
    if (ctx) drawReplay(ctx, scene, seconds, w, h, 'page')
  }, [scene, seconds])

  const restart = () => {
    setTime(0)
    setPlaying(true)
  }

  const videoFile = video?.scene === scene ? video.file : null

  // Encoding outlasts the few seconds a tap lets a page open the share sheet: the file is shared on a second tap.
  const makeVideo = async () => {
    if (!encoder || progress !== null) return
    const controller = new AbortController()
    abortRef.current = controller
    setFailed(false)
    setProgress(0)
    try {
      const blob = await encodeCanvasClip({
        width: REPLAY_WIDTH,
        height: REPLAY_HEIGHT,
        frames: REPLAY_FRAMES,
        fps: REPLAY_FPS,
        bitrate: BITRATE,
        draw: (canvas, f) => {
          const ctx = canvas.getContext('2d')
          if (ctx) drawReplay(ctx, scene, replaySeconds(f / REPLAY_FPS, scene.maxSeconds), canvas.width, canvas.height)
        },
      }, encoder, setProgress, controller.signal)
      setVideo({ scene, file: new File([blob], `runomics-home-runs.${videoExtension(blob.type)}`, { type: blob.type }) })
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error(err)
        setFailed(true)
      }
    } finally {
      setProgress(null)
    }
  }

  const status = replayStatus(scene, seconds)
  const peak = Math.max(1, ...status.all)
  const menuLabel = homeRunsMenuLabel(spots, spot, periods, period)
  const circle = glassClass('regular', GLASS_CIRCLE)

  return (
    // A nested `.dark` resets the accent tokens to the base ones unless it carries the accent too.
    <div className={STAGE} data-accent={accentId} data-testid="home-runs" data-full-map>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t.homeRuns.canvasLabel(runs.length)}
        data-testid="home-runs-canvas"
        className="absolute inset-0 block size-full"
      />
      <div className="relative flex flex-col items-start gap-3 px-4 pt-3">
        <PageHeader
          className="w-full"
          back={back}
          title={t.homeRuns.pageTitle}
          action={menuLabel && (
            <button
              {...menu.chipProps}
              type="button"
              aria-haspopup="true"
              aria-label={`${t.homeRuns.menu}: ${menuLabel}`}
              data-testid="home-runs-menu"
              className={glassClass('regular', 'hit-44 flex h-11 items-center gap-1 pl-3.5 pr-3 text-sm text-foreground')}
            >
              <GlassLayers />
              <span className="relative whitespace-nowrap">{menuLabel}</span>
              <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" className={menu.open ? 'rotate-180' : undefined} />
            </button>
          )}
        />
        <Glass className="rounded-2xl px-3.5 py-2" data-testid="home-runs-clock">
          <span className="relative block text-[11px] text-[var(--text-2)]">{t.homeRuns.elapsed}</span>
          <span className="relative">
            <b className="text-[26px] font-bold leading-8 tabular-nums">{replayClock(Math.min(seconds, scene.maxSeconds))}</b>{' '}
            <span className="text-xs text-[var(--text-2)]">
              · {status.running > 0 ? t.homeRuns.running(status.running, runs.length) : t.homeRuns.finished(status.finished)}
            </span>
          </span>
        </Glass>
      </div>

      <div
        className="absolute inset-x-4 flex flex-col gap-2.5 transition-[bottom] duration-200 ease-out motion-reduce:transition-none"
        // The tab bar comes back once the replay stops: the controls rise above it.
        style={{ bottom: playing ? 'max(24px, var(--safe-bottom))' : 'calc(var(--tab-bar-float) + var(--tab-bar-h) + var(--safe-bottom) + 16px)' }}
      >
        <Glass className="rounded-[20px] px-3.5 py-3" data-testid="home-runs-histogram">
          <div aria-hidden="true" className="relative flex h-11 items-end gap-[3px]">
            {status.all.map((count, i) => (
              <i key={i} className="relative flex-1 rounded-[3px] bg-foreground/25" style={{ height: `${(count / peak) * 100}%` }}>
                <i className="absolute inset-x-0 bottom-0 rounded-[3px] bg-accent" style={{ height: count > 0 ? `${(status.done[i]! / count) * 100}%` : 0 }} />
              </i>
            ))}
          </div>
          <div className="relative mt-1 flex justify-between gap-2 text-[11px] text-[var(--text-2)]">
            <span>{durationMark(status.binStart, t.homeRuns.minutes)}</span>
            <span className="truncate">{t.homeRuns.histogram}</span>
            <span>{durationMark(status.binEnd, t.homeRuns.minutes)}</span>
          </div>
        </Glass>
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => (time >= REPLAY_CUES.end ? restart() : setPlaying((p) => !p))}
            aria-label={playing ? t.homeRuns.pause : t.homeRuns.play}
            className={circle}
            data-testid="home-runs-play"
          >
            <GlassLayers />
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </button>
          <button type="button" onClick={restart} aria-label={t.homeRuns.restart} className={circle} data-testid="home-runs-restart">
            <GlassLayers />
            <RotateCcw size={18} aria-hidden="true" />
          </button>
          {encoder && (videoFile ? (
            <Button className="rounded-full px-[18px]" onClick={() => void shareOrSaveFile(videoFile, t.homeRuns.title)} data-testid="home-runs-save">
              <Download size={16} aria-hidden="true" />
              {t.homeRuns.saveVideo}
            </Button>
          ) : (
            <Button className="rounded-full px-[18px]" onClick={() => void makeVideo()} disabled={progress !== null} data-testid="home-runs-export">
              <Clapperboard size={16} aria-hidden="true" />
              {progress === null ? t.homeRuns.makeVideo : t.homeRuns.making(formatPercent(progress * 100))}
            </Button>
          ))}
        </div>
        {failed && <Glass className="self-center rounded-2xl px-3.5 py-2 text-footnote text-[var(--text-2)]" role="status" data-testid="home-runs-failed"><span className="relative">{t.homeRuns.videoFailed}</span></Glass>}
      </div>

      <ChipMenuPanel menu={menu} className="glass-map-chip dark flex w-[260px] flex-col overflow-y-auto rounded-[14px] px-3 pb-2 text-foreground">
        {spots.length > 1 && (
          <section aria-label={t.homeRuns.spots}>
            <p className="pb-1.5 pt-3 text-eyebrow uppercase text-muted-foreground">{t.homeRuns.spots}</p>
            <ul>
              {spots.map((s, i) => (
                <MenuOption
                  key={i}
                  label={spotLabel(s)}
                  selected={i === spotIdx}
                  onPick={() => {
                    setSpotIdx(i)
                    setPeriod('all')
                    restart()
                    menu.close()
                  }}
                />
              ))}
            </ul>
          </section>
        )}
        {periods.length > 0 && (
          <section aria-label={t.homeRuns.periods}>
            <p className="pb-1.5 pt-3 text-eyebrow uppercase text-muted-foreground">{t.homeRuns.periods}</p>
            <ul>
              {periods.map((tab) => (
                <MenuOption
                  key={tab.id}
                  label={t.homeRuns.period(tab.label, tab.runs.length)}
                  selected={tab.id === period}
                  onPick={() => {
                    setPeriod(tab.id)
                    restart()
                    menu.close()
                  }}
                />
              ))}
            </ul>
          </section>
        )}
      </ChipMenuPanel>
    </div>
  )
}
