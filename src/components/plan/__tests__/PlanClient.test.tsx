import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildCoachingOverview, type CoachingOverview } from '@/application/coaching/GetCoachingView'
import { plan } from '@/domain/coaching/__tests__/fixtures'
import { t } from '@/i18n'
import { formatDate, formatDateRange } from '@/lib/formatters'
import { hydrateAcrossMidnight } from '@/lib/__tests__/hydrateAcrossMidnight'
import { PlanClient, planDateParam } from '../PlanClient'
import { planCoachingView, type PlanCoachingView } from '../planCoachingView'

const NOW = new Date(2026, 8, 9, 12)

function planClient(coaching: CoachingOverview | PlanCoachingView | null = null, today = '2026-09-09') {
  return (
    <PlanClient
      activities={[]}
      plannedWorkouts={[]}
      planPhaseRanges={[]}
      nextRace={null}
      trainingZones={null}
      hrZoneBoundsBpm={null}
      coaching={coaching}
      today={today}
    />
  )
}

function renderPlan(coaching: CoachingOverview | null = null) {
  return render(planClient(coaching))
}

describe('PlanClient week/month switching', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
    window.history.replaceState(null, '', '/')
  })

  const calendar = () => screen.getByTestId('plan-calendar')

  it('opens on the week view, its calendar button offering the month', () => {
    renderPlan()

    expect(calendar().getAttribute('aria-label')).toBe(t.plan.agenda.monthView)
    expect(calendar().getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByTestId('week-agenda')).toBeInTheDocument()
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('switches to the month view and back with the same button, keeping the view in the URL', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderPlan()

    await user.click(calendar())
    expect(calendar().getAttribute('aria-pressed')).toBe('true')
    expect(calendar().getAttribute('aria-label')).toBe(t.plan.agenda.weekView)
    expect(window.location.search).toBe('?view=month')
    expect(screen.queryByTestId('week-agenda')).not.toBeInTheDocument()

    await user.click(calendar())
    expect(screen.getByTestId('week-agenda')).toBeInTheDocument()
    expect(window.location.search).toBe('')
  })

  it('behaves the same way once a coaching block is active', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderPlan(buildCoachingOverview(plan(), [], [], '2026-09-09'))

    await user.click(calendar())
    expect(screen.getByTestId('month-grid')).toBeInTheDocument()

    await user.click(calendar())
    expect(screen.getByTestId('week-agenda')).toBeInTheDocument()
  })

  it('opens a week from its row in the month', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    window.history.replaceState(null, '', '/plan?view=month')
    renderPlan()

    await user.click(screen.getAllByTestId('month-week')[3]!)
    expect(screen.getByTestId('week-agenda')).toBeInTheDocument()
    expect(window.location.search).toBe('?date=2026-09-21')
  })

  it('carries no subtitle under the title', () => {
    render(planClient(planCoachingView(buildCoachingOverview(plan(), [], [], '2026-09-09'))))

    expect(screen.queryByTestId('plan-subtitle')).toBeNull()
    expect(screen.getByTestId('phase-line').textContent).toContain(t.plan.phase.raceInWeeks('10K', 6))
  })

  it('adds no coaching chrome to the header when no plan is active', () => {
    const { container } = renderPlan()

    expect(container.textContent).not.toMatch(/Garmin out of date/i)
    expect(screen.queryByTestId('race-footer')).not.toBeInTheDocument()
  })
})

describe('PlanClient selected day', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
    window.history.replaceState(null, '', '/')
  })

  it('opens on the week of the day the URL names', () => {
    window.history.replaceState(null, '', '/plan?date=2026-09-17')
    renderPlan()

    expect(screen.getByText(formatDateRange('2026-09-14', '2026-09-20'))).toBeInTheDocument()
    expect(screen.getByTestId('day-2026-09-17')).toBeInTheDocument()
  })

  it('opens the month the URL asks for', () => {
    window.history.replaceState(null, '', '/plan?view=month&date=2026-10-21')
    renderPlan()

    expect(screen.getByTestId('plan-calendar').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(formatDate('2026-10-01', { precision: 'month', style: 'full', year: 'always' }))).toBeInTheDocument()
  })

  it('pages a week at a time, landing on today in its own week', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    window.history.replaceState(null, '', '/plan?date=2026-09-01')
    renderPlan()

    await user.click(screen.getByRole('button', { name: t.plan.nextPeriod }))
    expect(window.location.search).toBe('')
    expect(screen.getByTestId('day-2026-09-09').dataset.today).toBe('true')
  })

  it('stops paging forward past the plan, even from a week already ahead', () => {
    window.history.replaceState(null, '', '/plan?date=2026-12-30')
    renderPlan()

    expect(screen.getByRole('button', { name: t.plan.nextPeriod })).toBeDisabled()
  })

  it('names a week across New Year without its years', () => {
    window.history.replaceState(null, '', '/plan?date=2026-12-30')
    renderPlan()

    expect(screen.getByText(formatDateRange('2026-12-28', '2027-01-03', { year: 'never' }))).toBeInTheDocument()
  })

  it('pages forward from a past week with no plan at all', () => {
    window.history.replaceState(null, '', '/plan?date=2026-08-12')
    renderPlan()

    expect(screen.getByRole('button', { name: t.plan.nextPeriod })).not.toBeDisabled()
  })

  it('ignores a date that is no day', () => {
    expect(planDateParam('2026-02-30')).toBeNull()
    expect(planDateParam('tomorrow')).toBeNull()
    expect(planDateParam('2026-10-21')).toBe('2026-10-21')
  })
})

describe('PlanClient across midnight', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  // Built on Tuesday night, hydrated on Wednesday: the selected day and its
  // label must read the same clock.
  it('hydrates the page it was built as', async () => {
    const { recoverableErrors } = await hydrateAcrossMidnight(planClient(null, '2026-09-08'), {
      serverTime: new Date(2026, 8, 8, 23, 50),
      clientTime: new Date(2026, 8, 9, 0, 10),
    })

    expect(recoverableErrors).toEqual([])
  })

  it('moves on to the new week when the page was built on the last day of the old one', async () => {
    const { container, recoverableErrors } = await hydrateAcrossMidnight(planClient(null, '2026-09-13'), {
      serverTime: new Date(2026, 8, 13, 23, 50),
      clientTime: new Date(2026, 8, 14, 0, 10),
    })

    expect(recoverableErrors).toEqual([])
    expect(container.textContent).toContain(formatDateRange('2026-09-14', '2026-09-20'))
    expect(within(container).queryByRole('button', { name: t.plan.today })).not.toBeInTheDocument()
  })
})

describe('PlanClient on a linked day', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
    window.history.replaceState(null, '', '/')
  })

  it('opens the week view on ?date=', () => {
    window.history.replaceState(null, '', '/plan?date=2026-09-17')
    const { container } = renderPlan()

    expect(screen.getByTestId('plan-calendar').getAttribute('aria-pressed')).toBe('false')
    expect(container.textContent).toContain(formatDateRange('2026-09-14', '2026-09-20'))
  })

  it('ignores a date it cannot read', () => {
    window.history.replaceState(null, '', '/plan?date=tomorrow')
    const { container } = renderPlan()

    expect(container.textContent).toContain(formatDateRange('2026-09-07', '2026-09-13'))
  })
})
