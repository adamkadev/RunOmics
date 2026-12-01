import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WeeklyTrendPoint } from '@/application/usecases/GetAnalyticsData'
import { addDays, isoDate } from '@/lib/calendarDate'
import { t } from '@/i18n'
import type { AnalyticsBoardData } from '../AnalyticsClient'
import { dayWindow, weekRows, weekWindow } from '../analyticsView'
import { IntensityTab } from '../IntensityTab'
import { LoadTab } from '../LoadTab'
import { PerformanceTab } from '../PerformanceTab'
import { VolumeTab } from '../VolumeTab'

const TODAY = '2026-11-29'
const day = (i: number) => isoDate(addDays(new Date(`${TODAY}T00:00:00`), -i))

function week(date: string, runs: number): WeeklyTrendPoint {
  return {
    date, distanceKm: 9, easyPace: 520, hardPace: null, ef: null, efAdjusted: null, apparentTempC: null, easyAvgHr: 170, hardAvgHr: null,
    cadenceSpm: null, groundContactMs: null, verticalOscillationMm: null, verticalRatioPct: null, strideLengthM: null, avgRpe: null,
    zoneSeconds: { 2: 1200, 3: 2400, 4: 1800 }, longestKm: 5, longestDate: date, runs, thresholdSessions: 0, intervalSessions: 0,
  }
}

const weeks = Array.from({ length: 12 }, (_, i) => week(isoDate(addDays(new Date('2026-11-23T00:00:00'), -(11 - i) * 7)), 2))

const board = {
  load: Array.from({ length: 60 }, (_, i) => ({ date: day(59 - i), ctl: 10 + i * 0.25, atl: 45 })),
  status: Array.from({ length: 28 }, (_, i) => ({ date: day(27 - i), status: 'productive' as const })),
  loads: Array.from({ length: 60 }, (_, i) => ({ date: day(59 - i), acute: 313, chronic: 210 })),
  estimated: { loads: true, status: true },
  recovery: [],
  nights: [],
  balance: null,
} as unknown as AnalyticsBoardData

describe("the second athlete's Analytics tabs", () => {
  it('keeps Load and Form numbers neutral, names the deltas window and hides an estimated status', () => {
    render(<LoadTab window={dayWindow(TODAY, '4w')} period="4w" onShift={() => {}} today={TODAY} data={board} neutral />)
    expect(screen.getByTestId('load-trend-value').getAttribute('style')).toBeNull()
    expect(screen.getByTestId('load-ratio').getAttribute('style')).toBeNull()
    expect(screen.getByTestId('form-value').getAttribute('style') ?? '').not.toContain('warn')
    expect(screen.getByTestId('fitness-delta').firstElementChild!.getAttribute('style')).toContain('var(--muted-foreground)')
    expect(screen.getByTestId('fatigue-delta')).toHaveTextContent(t.analytics.cards.form.deltaIn(t.analytics.cards.form.spanShort['4w']))
    expect(screen.queryByTestId('status-card')).toBeNull()
  })

  it("keeps the owner's estimated status card and warn colours", () => {
    render(<LoadTab window={dayWindow(TODAY, '4w')} period="4w" onShift={() => {}} today={TODAY} data={board} />)
    expect(screen.getByTestId('load-trend-value').getAttribute('style')).toContain('var(--warn)')
    expect(screen.getByTestId('status-card')).toBeInTheDocument()
  })

  it('grades nothing on Intensity', () => {
    const rows = weekRows(weeks, [], weekWindow(TODAY, '12w'), TODAY)
    render(<IntensityTab rows={rows} live onShift={() => {}} plan={[]} neutral />)
    const card = screen.getByTestId('easy-hard-card')
    expect(card).toHaveTextContent(t.analytics.cards.easyHard.captionNeutral)
    expect(card).not.toHaveTextContent(t.analytics.cards.easyHard.tooModerate)
    expect(screen.queryByTestId('easy-target')).toBeNull()
    expect(screen.getByTestId('heart-rate-sentence')).toHaveTextContent(t.analytics.charts.hrTrend.described.flat)
  })

  it('draws no 35% guide when no week has the runs for the rule', () => {
    const rows = weekRows(weeks, [], weekWindow(TODAY, '12w'), TODAY)
    render(<VolumeTab rows={rows} live onShift={() => {}} ytd={null} />)
    expect(screen.getByTestId('long-run-over')).toHaveTextContent(t.analytics.cards.longRun.noRule(4))
    expect(screen.queryByTestId('long-run-guide')).toBeNull()
  })

  it('shows her 5 km and 10 km predictions only', () => {
    const predictions = Array.from({ length: 60 }, (_, i) => ({ date: day(59 - i), seconds: { '5k': 1850, '10k': 4140, half: 9600, marathon: 21000 } }))
    render(
      <PerformanceTab
        window={dayWindow(TODAY, '12w')}
        period="12w"
        onShift={() => {}}
        today={TODAY}
        weeks={weeks}
        vo2max={{ value: null, samples: [] }}
        threshold={[]}
        predictions={predictions}
        race={null}
        heat={null}
        paceBests={[]}
        shortRaces
      />,
    )
    expect(screen.getByTestId('prediction-5k')).toBeInTheDocument()
    expect(screen.getByTestId('prediction-10k')).toBeInTheDocument()
    expect(screen.queryByTestId('prediction-half')).toBeNull()
    expect(screen.queryByTestId('prediction-marathon')).toBeNull()
  })
})
