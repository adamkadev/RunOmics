import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { HeroWorkoutView } from '@/components/plan/planWorkoutView'
import { t } from '@/i18n'
import { ReturnCard, SessionFirstCard } from '../SessionFirstToday'
import { LatestRunCard } from '../LatestRunCard'

const EASY: HeroWorkoutView = {
  key: 'p1',
  title: 'Easy run',
  type: 'Base',
  duration: { seconds: 2_400, estimated: false },
  distanceM: 4_300,
  activityId: null,
  target: null,
  hr: null,
  structure: [{ kind: 'warmup', minutes: 5 }, { kind: 'effort', minutes: 30 }, { kind: 'cooldown', minutes: 5 }],
}

describe('SessionFirstCard', () => {
  it('leads with the minutes and effort words, its steps drawn to length, and opens the session', () => {
    render(<SessionFirstCard card={{ date: '2026-11-29', eyebrow: null, title: 'Easy run', km: '4.3', detail: null, workout: EASY, phase: null, href: '/plan?date=2026-11-29' }} />)
    const s = t.dashboard.sessionFirst
    expect(screen.getByTestId('session-first-title')).toHaveTextContent(s.title(40, s.names.easy))
    expect(screen.getByTestId('session-first-card')).toHaveTextContent(s.talkPace)
    expect(screen.getByTestId('session-steps').children).toHaveLength(3)
    expect(screen.getByTestId('session-step-labels').children).toHaveLength(3)
    expect(screen.getByTestId('session-first-open')).toHaveAttribute('href', '/plan?date=2026-11-29')
  })
})

describe('ReturnCard', () => {
  it('counts the block\'s sessions and draws one cell each', () => {
    render(<ReturnCard block={{ done: 11, of: 15 }} highlight="Saturday: first 5 km non-stop." />)
    expect(screen.getByTestId('return-done')).toHaveTextContent('11')
    expect(screen.getByTestId('return-sessions').children).toHaveLength(15)
    expect(screen.getByTestId('return-highlight')).toHaveTextContent('Saturday: first 5 km non-stop.')
  })
})

describe('LatestRunCard', () => {
  it('opens the run with its verdict, figures and sentence', () => {
    render(
      <LatestRunCard
        run={{ day: 'today', href: '/activities/a1', title: '5 × 6′ @ 4:31', word: 'Solid threshold', verdict: 'Solid threshold', tone: 'positive', distanceKm: 13, durationSeconds: 3_987, paceSecPerKm: 307, avgHeartRate: 166, sentence: 'You locked onto the pace.' }}
      />,
    )
    const card = screen.getByTestId('latest-run-card')
    expect(card).toHaveAttribute('href', '/activities/a1')
    expect(card).toHaveTextContent(t.dashboard.latestRun.done.today)
    expect(screen.getByTestId('latest-run-word')).toHaveTextContent('Solid threshold')
    expect(card).toHaveTextContent(`13.0 ${t.units.km} · 1:06:27 · 5:07 /km · 166 ${t.units.bpm}`)
    expect(screen.getByTestId('latest-run-sentence')).toHaveTextContent('You locked onto the pace.')
  })
})
