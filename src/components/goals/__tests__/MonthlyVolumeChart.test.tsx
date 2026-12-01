import { isoDate } from '@/lib/calendarDate'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import {
  MonthlyVolumeChart,
  volumePlotMaxKm,
  inProgressMonth,
  monthsOnPlan,
} from '@/components/goals/MonthlyVolumeChart'
import type { MonthGoal } from '@/application/usecases/GetGoalsData'
import { monthInitials } from '@/components/goals/monthInitials'
import { t } from '@/i18n'

const s = t.goals.monthlyVolume

const NOW = new Date()
const TODAY = isoDate(NOW)
const THIS_YEAR = NOW.getFullYear()
const THIS_MONTH = NOW.getMonth() + 1

const DAYS_ELAPSED = NOW.getDate()
const PRO_RATA_KM = 87

function goalsForThisYear(): MonthGoal[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    if (month > THIS_MONTH) return { month, targetKm: 165, actualKm: 0, status: 'pending' as const, progress: null }
    if (month === THIS_MONTH) {
      return {
        month,
        targetKm: 165,
        actualKm: 40,
        status: 'behind' as const,
        progress: { daysElapsed: DAYS_ELAPSED, daysInMonth: 30, proRataTargetKm: PRO_RATA_KM },
      }
    }
    return { month, targetKm: 165, actualKm: 220, status: 'ahead' as const, progress: null }
  })
}

describe('volumePlotMaxKm', () => {
  it('spans the tallest thing drawn, so a month over target is not clipped to its target', () => {
    const months: MonthGoal[] = [
      { month: 1, targetKm: 100, actualKm: 160, status: 'ahead', progress: null },
      { month: 2, targetKm: 100, actualKm: 100, status: 'ahead', progress: null },
    ]
    const max = volumePlotMaxKm(months)
    expect(max).toBeGreaterThanOrEqual(160)
    expect(160 / max).toBeGreaterThan(100 / max)
  })

  it('never divides by zero when no target and no volume exist', () => {
    expect(volumePlotMaxKm([{ month: 1, targetKm: 0, actualKm: 0, status: 'behind', progress: null }])).toBe(1)
    expect(volumePlotMaxKm([])).toBe(1)
  })
})

describe('inProgressMonth', () => {
  const months = goalsForThisYear()

  it('finds the running month in the current year', () => {
    expect(inProgressMonth(months, THIS_YEAR)?.month).toBe(THIS_MONTH)
  })

  it('returns null for a year that is over, so no bar is drawn as unfinished', () => {
    expect(inProgressMonth(months, THIS_YEAR - 1)).toBeNull()
  })
})

describe('MonthlyVolumeChart (3.1)', () => {
  it('draws twelve columns, the months to come a stub, and leads with the months on plan', () => {
    const { container } = render(<MonthlyVolumeChart monthlyGoals={goalsForThisYear()} year={THIS_YEAR} today={TODAY} />)
    expect(screen.getByText(s.vsPlan)).toBeInTheDocument()
    if (THIS_MONTH > 1) expect(screen.getByTestId('months-on-plan').textContent).toBe(`${THIS_MONTH - 1}/${THIS_MONTH - 1} ${s.onPlan}`)
    // Every elapsed month has its bar, the running one included; none after it.
    expect(container.querySelectorAll('[title]')).toHaveLength(THIS_MONTH)
    expect(container.querySelector('[data-testid="monthly-volume"]')!.textContent).toContain(monthInitials().join(''))
  })

  it('draws only the running month in the accent, dashed and tinted', () => {
    render(<MonthlyVolumeChart monthlyGoals={goalsForThisYear()} year={THIS_YEAR} today={TODAY} />)
    const running = screen.getByTestId('running-month')
    expect(running.className).toContain('border-dashed')
    expect(running.className).toContain('border-accent')
    expect(running.style.background).toContain('var(--accent)')
    expect(screen.getByTestId('running-legend').textContent).toBe(s.running)
  })

  it('counts the finished months on plan, never the month under way', () => {
    const months: MonthGoal[] = [
      { month: 1, targetKm: 100, actualKm: 120, status: 'ahead', progress: null },
      { month: 2, targetKm: 100, actualKm: 80, status: 'behind', progress: null },
      { month: 3, targetKm: 100, actualKm: 10, status: 'behind', progress: null },
      { month: 4, targetKm: 100, actualKm: 0, status: 'pending', progress: null },
    ]
    expect(monthsOnPlan(months, months[2]!)).toEqual({ hit: 1, done: 2 })
    expect(monthsOnPlan(months, null)).toEqual({ hit: 1, done: 3 })
  })

  it('draws a short month as an outline in the done ink, never the accent or a status colour', () => {
    const { container } = render(
      <MonthlyVolumeChart
        monthlyGoals={[{ month: 1, targetKm: 165, actualKm: 40, status: 'behind', progress: null }]}
        year={THIS_YEAR - 1}
        today={TODAY}
      />,
    )
    const bar = container.querySelector<HTMLElement>('[title]')!
    expect(bar.style.background).toBe('')
    expect(bar.style.border).toBe('1.5px solid var(--data-done)')
    expect(bar.dataset.status).toBe('short')
    expect(screen.queryByTestId('running-month')).toBeNull()
  })

  it('draws a hit month in the done ink', () => {
    const { container } = render(
      <MonthlyVolumeChart
        monthlyGoals={[{ month: 1, targetKm: 165, actualKm: 220, status: 'ahead', progress: null }]}
        year={THIS_YEAR - 1}
        today={TODAY}
      />,
    )
    const bar = container.querySelector<HTMLElement>('[title]')!
    expect(bar.style.background).toBe('var(--data-done)')
  })
})
