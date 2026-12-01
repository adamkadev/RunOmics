import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LatestRunRow, type LatestRun } from '../LatestRunCard'
import { t } from '@/i18n'

const run: LatestRun = {
  day: 'yesterday',
  href: '/activities/1',
  title: '5 × 6′ @ 4:31',
  word: 'Solid threshold',
  verdict: 'Solid threshold',
  tone: 'positive',
  distanceKm: 13,
  durationSeconds: 3987,
  paceSecPerKm: 307,
  avgHeartRate: 166,
  sentence: null,
}

describe('LatestRunRow', () => {
  it('folds the run to the day, its verdict and its km, opening the run', () => {
    render(<LatestRunRow run={run} />)
    const row = screen.getByTestId('latest-run-row')
    expect(row.textContent).toBe(`${t.dashboard.latestRun.day.yesterday} · Solid threshold · 13.0 ${t.units.km}`)
    expect(row).toHaveAttribute('href', '/activities/1')
  })

  it('drops its card inside the coach read, set off by a rule', () => {
    render(<LatestRunRow run={run} inCard />)
    const row = screen.getByTestId('latest-run-row')
    expect(row.className).toContain('border-t')
    expect(row.className).not.toContain('bg-card')
  })
})
