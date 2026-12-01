import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { RacePageData } from '@/application/usecases/GetRacePage'
import type { FormForecast } from '@/domain/training/formForecast'
import { t } from '@/i18n'
import { NoRace, RaceView, scalePositions } from '../RaceView'

const data = (form: FormForecast): RacePageData => ({
  race: { date: '2026-11-15', name: 'Winter 10K', distance: '10K' },
  distance: '10k',
  distanceKm: 10,
  daysUntil: 19,
  predictedSeconds: null,
  targetSeconds: null,
  pb: null,
  trend: [],
  estimate: null,
  form,
})

describe('RaceView race-day form', () => {
  it('prints the forecast form with its band, fitness and fatigue', () => {
    render(<RaceView data={data({
      kind: 'forecast',
      raceDay: { ctl: 52.4, atl: 40.1, tsb: 12.3 },
      tsbToday: -8,
      points: [{ date: '2026-10-27', tsb: -8, planned: false }, { date: '2026-11-15', tsb: 12.3, planned: true }],
    })} />)

    expect(screen.getByTestId('race-form-tsb')).toHaveTextContent('+12')
    expect(screen.getByTestId('race-form')).toHaveTextContent(t.formBand.fresh)
    expect(screen.getByTestId('race-form')).toHaveTextContent(`${t.dashboard.readiness.ctl}52`)
    expect(screen.getByTestId('race-form-line')).toBeInTheDocument()
  })

  it('leaves out race-day form until it can be forecast, with no note in its place', () => {
    render(<RaceView data={data({ kind: 'shortHistory', runningDays: 20, neededDays: 42 })} />)

    expect(screen.queryByTestId('race-form')).toBeNull()
    expect(screen.queryByTestId('race-form-tsb')).toBeNull()
  })
})

describe('RaceView race card', () => {
  it('leads with the status eyebrow and the predicted time, then places predicted, target and best on one scale', () => {
    const base = data({ kind: 'planShort', plannedThrough: null })
    render(<RaceView data={{
      ...base,
      predictedSeconds: 2400,
      targetSeconds: 2430,
      pb: { seconds: 2500, date: '2026-02-05' },
      trend: [{ date: '2026-08-01', seconds: 2490 }, { date: '2026-10-24', seconds: 2400 }],
    }} />)

    expect(screen.getByTestId('race-gap')).toHaveTextContent(t.race.inHand('0:30'))
    expect(screen.getByTestId('race-gap').style.color).toBe('var(--pos)')
    expect(screen.getByTestId('race-predicted')).toHaveTextContent(`40:00${t.race.predictedCaption}`)
    expect(screen.getAllByTestId('race-scale-point').map((p) => p.dataset.point)).toEqual(['predicted', 'target', 'best'])
    expect(screen.getByTestId('race-trend-change')).toHaveTextContent(`−1:30 ${t.race.trendIn(12)}`)
  })

  it('shows no card when there is nothing to set against the race', () => {
    render(<RaceView data={data({ kind: 'planShort', plannedThrough: null })} />)

    expect(screen.queryByTestId('race-stand')).toBeNull()
  })
})

describe('scalePositions', () => {
  it('places faster to the left, between 8 and 92 %', () => {
    expect(scalePositions([5441, 5700, 5968])).toEqual([8, 49, 92])
  })

  it('pushes close times apart so their labels never overlap', () => {
    expect(scalePositions([2386, 2430, 2386])).toEqual([8, 92, 38])
  })
})

describe('RaceView header', () => {
  it('puts the date, place and countdown under the title, with no eyebrow', () => {
    const base = data({ kind: 'planShort', plannedThrough: null })
    render(<RaceView data={{ ...base, race: { ...base.race, location: 'Testville' } }} />)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Winter 10K')
    expect(screen.getByTestId('race-facts')).toHaveTextContent(/^Sun,? Nov 15 · Testville · 19 days$/)
    expect(screen.queryByTestId('race-eyebrow')).toBeNull()
  })
})

describe('NoRace', () => {
  it('titles the page and says what is missing and how to add it', () => {
    render(<NoRace />)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(t.race.title)
    expect(screen.getByTestId('race-none')).toHaveTextContent(t.race.noneTitle + t.race.none + t.goals.emptyAction)
    expect(screen.getByTestId('race-none-action').getAttribute('href')).toBe('/settings#goals-races')
  })
})
