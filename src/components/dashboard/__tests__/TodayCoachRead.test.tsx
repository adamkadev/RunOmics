import { formatPlannedKm } from '@/lib/formatters'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TrainingStatus } from '@/application/usecases/GetTrainingStatus'
import { t } from '@/i18n'
import { TodayCoachRead } from '../TodayCoachRead'

const STATUS = { tsbNow: -10, ctl: 65, atl: 75, ctlDeltaShown: 2, atlDelta: 5, buildingBack: false } as TrainingStatus

describe('TodayCoachRead', () => {
  it('shows the Load read with its status, drivers, then the three numbers that open Load', () => {
    render(
      <TodayCoachRead
        coach={{ read: { tone: 'warn', headline: 'Recovery is dipping. Keep this week easy.', rows: [] }, state: 'dip', chips: [{ label: 'Resting HR 53 ↑', warn: true }, { label: 'HRV 79 ms', warn: false }] }}
        status={STATUS}
      />,
    )
    const card = screen.getByTestId('today-coach-read')
    expect(card).toHaveTextContent(`${t.analytics.cards.coachRead.eyebrow} · ${t.dashboard.coachRead.state.dip}`)
    expect(screen.getByTestId('coach-read-headline')).toHaveTextContent('Recovery is dipping. Keep this week easy.')
    expect(screen.getByText('Resting HR 53 ↑').dataset.warn).toBe('true')
    expect(screen.getByTestId('metric-form')).toHaveAttribute('href', '/analytics?tab=fitness&metric=form')
    expect(screen.getByTestId('metric-fitness')).toHaveTextContent('65')
    expect(screen.getByTestId('metric-fatigue')).toHaveAttribute('href', '/analytics?tab=fitness&metric=fatigue')
  })

  it("shows the second athlete's runs, km and fitness without a verdict colour, and links form and load", () => {
    render(<TodayCoachRead coach={{ read: { tone: 'pos', headline: '4 runs this week', rows: [] }, state: 'week', chips: [] }} status={STATUS} week={{ runs: 4, target: 3, km: 17.1, plannedKm: 12 }} />)
    expect(screen.getByTestId('today-coach-read')).toHaveTextContent(`${t.analytics.cards.coachRead.eyebrow} · ${t.dashboard.coachRead.state.week}`)
    expect(screen.getByTestId('metric-runs')).toHaveTextContent('4 / 3')
    expect(screen.getByTestId('metric-km')).toHaveTextContent('17.1')
    expect(screen.getByTestId('metric-fitness')).toHaveTextContent('65')
    expect(screen.getByTestId('metric-delta').dataset.tone).toBeUndefined()
    expect(screen.queryByTestId('metric-form')).toBeNull()
    expect(screen.queryByTestId('metric-fatigue')).toBeNull()
    expect(screen.getByTestId('form-and-load')).toHaveAttribute('href', '/analytics?tab=fitness&metric=form')
  })

  it("shows the second athlete's planned runs and km before the week's first run, never a 0", () => {
    render(<TodayCoachRead coach={{ read: { tone: 'muted', headline: 'Steady', rows: [] }, state: 'week', chips: [] }} status={STATUS} week={{ runs: 0, target: 3, km: 0, plannedKm: 15.8 }} />)
    expect(screen.getByTestId('metric-runs')).toHaveTextContent(`${t.dashboard.coachRead.runsPlanned}3`)
    expect(screen.getByTestId('metric-km')).toHaveTextContent(`${t.dashboard.coachRead.kmPlanned}${formatPlannedKm(15.8)}`)
  })

  it('gives form no number while building back, and draws nothing without a read or a status', () => {
    const { container, rerender } = render(<TodayCoachRead coach={null} status={{ ...STATUS, buildingBack: true }} />)
    expect(screen.queryByTestId('metric-form')).toBeNull()
    expect(screen.getByTestId('metric-fitness')).toBeInTheDocument()
    rerender(<TodayCoachRead coach={null} status={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})
