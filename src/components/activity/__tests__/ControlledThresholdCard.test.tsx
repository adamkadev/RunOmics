import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ControlledRunView } from '@/application/coaching/controlledRunView'
import { t } from '@/i18n'
import { ControlledThresholdCard } from '../ControlledThresholdCard'

const view: ControlledRunView = {
  windowStartSeconds: 180,
  reading: {
    date: '2026-10-21',
    activityId: 'run',
    prescriptionId: 'session',
    repClass: 'long',
    guide: { min: 272, max: 280 },
    targetHr: 169,
    ceilingHr: 173,
    tempC: 12,
    reps: [
      { seconds: 480, paceSecPerKm: 276, windowHr: 166, windowMaxHr: 170 },
      { seconds: 480, paceSecPerKm: 275, windowHr: 171, windowMaxHr: 174 },
    ],
    verdict: 'over',
  },
}

describe('ControlledThresholdCard', () => {
  it("sets each rep's pace against the plan's target, with its heart rate and the cap", () => {
    render(<ControlledThresholdCard view={view} />)

    expect(screen.getByRole('heading').textContent).toBe(`${t.activity.reps.title}${t.activity.splits.targetLabel('4:32–4:40')}`)
    expect(screen.getByText(t.activity.reps.hrCap(173))).toBeInTheDocument()
    expect(screen.getAllByTestId('controlled-rep').map((row) => row.textContent)).toEqual(['14:36166', '24:35171'])
    expect(screen.getAllByTestId('rep-tick').every((tick) => !tick.hasAttribute('data-off'))).toBe(true)
    expect(screen.getByTestId('controlled-footnote').textContent).toBe(t.coaching.controlledRun.footnote(3, 169, 173))
  })

  it('turns a rep off the target amber', () => {
    const fast = { ...view, reading: { ...view.reading, verdict: 'off_guide' as const, reps: [{ ...view.reading.reps[0]!, paceSecPerKm: 262 }] } }
    render(<ControlledThresholdCard view={fast} />)

    expect(screen.getByTestId('rep-tick')).toHaveAttribute('data-off')
  })
})
