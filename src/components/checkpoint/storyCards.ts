import type { DeltaTone } from '@/lib/deltaTone'
import { formatClock } from '@/lib/formatters'
import { t } from '@/i18n'
import type { CheckpointPageView, CompareRow } from './checkpointView'

export type StoryKey = 'where' | 'speed' | 'volume' | 'threshold' | 'next'

interface StoryRow {
  key: string
  label: string
  before: string | null
  after: string
  unit: string | null
}

export interface StoryCard {
  key: StoryKey
  eyebrow: string
  headline: string
  /** The figure struck through, then the one that replaced it. */
  figure: { before: string; after: string } | null
  /** Both readings drawn to one scale, the longer full width. */
  bars: { before: number; after: number } | null
  segments: { count: number; done: number } | null
  summary: Record<DeltaTone, number> | null
  rows: StoryRow[]
  note: string | null
}

const s = () => t.checkpoint.story

function storyRow(row: CompareRow): StoryRow | null {
  return row.current === null ? null : { key: row.key, label: row.label, before: row.previous, after: row.current, unit: row.unit }
}

function bars(row: CompareRow): StoryCard['bars'] {
  const { previousValue: before, currentValue: after } = row
  if (before === null || after === null) return null
  const top = Math.max(before, after)
  return top > 0 ? { before: before / top, after: after / top } : null
}

/** Only beside a reading to strike: alone, the figure would repeat the headline. */
function figure(row: CompareRow): StoryCard['figure'] {
  return row.current === null || row.previous === null ? null : { before: row.previous, after: row.current }
}

const gap = (seconds: number) => (seconds < 60 ? `${seconds} s` : formatClock(seconds))

function fiveKHeadline(row: CompareRow): string {
  const { previousValue: before, currentValue: after } = row
  if (before === null || after === null) return s().fiveKOnly(row.current ?? '')
  const change = Math.round(Math.abs(after - before))
  return change === 0 ? s().fiveKLevel : s().fiveK(gap(change), after < before)
}

const rowsOf = (view: CheckpointPageView, key: string) => view.sections.find((section) => section.key === key)?.rows ?? []

function highlightCard(highlight: CheckpointPageView['highlight']): Pick<StoryCard, 'key' | 'eyebrow' | 'headline'> {
  const best = highlight.fiveK
  const headline = !best ? s().markers : best.since ? s().bestFiveKSince(best.since) : s().bestFiveK
  return { key: 'speed', eyebrow: s().speed, headline }
}

function highlightRows(highlight: CheckpointPageView['highlight']): StoryRow[] {
  const rows: StoryRow[] = []
  if (highlight.fiveK) rows.push({ key: 'bestFiveK', label: s().bestFiveKRow(highlight.fiveK.date), before: null, after: highlight.fiveK.time, unit: null })
  if (highlight.easyPace) rows.push({ key: 'easyPace', label: s().easyPace, before: highlight.easyPace.from, after: highlight.easyPace.to, unit: t.units.perKm })
  return rows
}

const base = { figure: null, bars: null, segments: null, summary: null, rows: [], note: null }

/** A card only for what the cycle measured: a deployment without threshold sessions or a 5K check skips those. */
export function checkpointStory(view: CheckpointPageView): StoryCard[] {
  const cards: StoryCard[] = []
  const week = view.status.week

  cards.push({
    ...base,
    key: 'where',
    eyebrow: s().where,
    headline: view.rolling ? s().lastWeeks : s().weekOf(week),
    segments: view.status.segments === null ? null : { count: view.status.segments, done: week },
    summary: view.summary,
    note: view.status.note,
  })

  const markers = rowsOf(view, 'markers').filter((row) => row.current !== null)
  const measured = markers.some((row) => row.key === 'fiveK' || row.key === 'thresholdPace')
  if (!measured && (view.highlight.fiveK || view.highlight.easyPace)) {
    cards.push({ ...base, ...highlightCard(view.highlight), rows: [...highlightRows(view.highlight), ...markers.flatMap((row) => storyRow(row) ?? [])] })
  } else if (markers.length > 0) {
    const fiveK = markers.find((row) => row.key === 'fiveK') ?? null
    cards.push({
      ...base,
      key: 'speed',
      eyebrow: s().speed,
      headline: fiveK ? fiveKHeadline(fiveK) : s().markers,
      figure: fiveK ? figure(fiveK) : null,
      bars: fiveK ? bars(fiveK) : null,
      rows: markers.filter((row) => row !== fiveK).flatMap((row) => storyRow(row) ?? []),
    })
  }

  const volume = rowsOf(view, 'volume')
  const distance = volume.find((row) => row.key === 'distance')
  if (distance?.current) {
    cards.push({
      ...base,
      key: 'volume',
      eyebrow: s().volume,
      headline: distance.previous ? s().kmWeekAgainst(distance.current, distance.previous) : s().kmWeek(distance.current),
      figure: figure(distance),
      bars: bars(distance),
      rows: volume.filter((row) => row !== distance).flatMap((row) => storyRow(row) ?? []),
    })
  }

  const threshold = rowsOf(view, 'threshold')
  const minutes = threshold.find((row) => row.key === 'thresholdTime')
  if (minutes?.current && minutes.currentValue) {
    cards.push({
      ...base,
      key: 'threshold',
      eyebrow: s().threshold,
      headline: s().thresholdWeek(minutes.current),
      figure: figure(minutes),
      bars: bars(minutes),
      rows: threshold.filter((row) => row !== minutes).flatMap((row) => storyRow(row) ?? []),
    })
  }

  cards.push({
    ...base,
    key: 'next',
    eyebrow: s().next,
    headline: view.weeksLeft !== null ? s().weeksLeft(view.weeksLeft) : view.complete ? s().complete : s().lastWeeks,
    note: view.status.detail,
  })
  return cards
}
