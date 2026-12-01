import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PlannedWorkout } from '@/domain/activity/types'
import type { PlanRun } from '../planRun'
import { sessionZone, zoneColor } from '@/lib/colors'
import { t } from '@/i18n'
import { sessionTitle } from '../sessionTitle'
import { WeekView } from '../WeekView'

const TODAY = '2026-09-09'

function activity(overrides: Partial<PlanRun> & Pick<PlanRun, 'id' | 'date' | 'type'>): PlanRun {
  return { description: '', distanceKm: 8, durationSeconds: 2_400, paceSecPerKm: 300, avgHeartRate: 160, shownType: overrides.type, ...overrides }
}

// A Garmin workout named after one type and typed as another.
const PLANNED: PlannedWorkout[] = [
  { date: '2026-09-10', name: 'Threshold', type: 'VO2Max', distanceM: 10_000, durationSecs: 3_000 },
  { date: '2026-09-11', name: '3 × 8 min threshold', type: 'Threshold', distanceM: 9_000, durationSecs: 3_000 },
  { date: '2026-09-12', name: 'Tempo', type: 'Tempo', distanceM: 8_000, durationSecs: 2_700 },
]
const RUNS = [activity({ id: 'a1', date: '2026-09-07', type: 'Tempo' }), activity({ id: 'a2', date: '2026-09-08', type: 'Threshold' })]

function Week({ byDate }: { byDate: Map<string, PlanRun[]> }) {
  return (
    <WeekView
      weekStart={new Date(2026, 8, 7)}
      byDate={byDate}
      byDatePlanned={new Map(PLANNED.map((p) => [p.date, p]))}
      coaching={null}
      today={TODAY}
      atPresent
      onToday={() => {}}
      planPhaseRanges={[]}
      nextRace={null}
      trainingZones={null}
    />
  )
}

function renderWeek() {
  const byDate = new Map<string, PlanRun[]>()
  for (const a of RUNS) byDate.set(a.date, [a])
  return render(<Week byDate={byDate} />)
}

describe('sessionZone', () => {
  it('is the zone of the session type', () => {
    expect(sessionZone({ type: 'Threshold' })).toBe(4)
    expect(sessionZone({ type: 'Tempo' })).toBe(3)
    expect(sessionZone({ type: 'VO2Max' })).toBe(5)
    expect(sessionZone({ type: null })).toBe(2)
  })
})

describe('sessionTitle', () => {
  it('names the type when a bare type word contradicts it', () => {
    expect(sessionTitle('Threshold', 'VO2Max')).toBe(t.activityTypes.VO2Max)
    expect(sessionTitle('Tempo', 'Tempo')).toBe('Tempo')
  })

  it('keeps a real title and fills an empty one', () => {
    expect(sessionTitle('3 × 8 min threshold', 'Threshold')).toBe('3 × 8 min threshold')
    expect(sessionTitle('', 'Base')).toBe(t.activityTypes.Base)
    expect(sessionTitle(null, null)).toBeNull()
  })
})

describe('one session colour across the week', () => {
  it('colours every bar with zoneColor(sessionZone(session))', () => {
    const { container } = renderWeek()

    const bars = [...container.querySelectorAll<HTMLElement>('[data-bar-state="planned"], [data-bar-state="done"]')]
    const types = [...RUNS.map((r) => r.type), ...PLANNED.map((p) => p.type)]
    expect(bars.map((bar) => (bar.dataset.barState === 'planned' ? bar.style.borderColor : bar.style.background))).toEqual(types.map((type) => zoneColor(sessionZone({ type }))))
  })

  it('names the contradicting session after its type, not its label', () => {
    renderWeek()

    const row = screen.getByTestId('day-2026-09-10')
    expect(within(row).getByTestId('agenda-title').textContent).toBe(t.activityTypes.VO2Max)
    expect(within(row).queryByText(/Threshold/)).not.toBeInTheDocument()
  })
})
