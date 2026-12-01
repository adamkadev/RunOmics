import { act, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ComponentProps, ReactNode } from 'react'
import type { ActivityDetailView } from '../activityViews'
import { t } from '@/i18n'
import { formatDistance } from '@/lib/formatters'

vi.mock('../ActivityMapClient', () => ({
  ActivityMapClient: ({ fullscreen, card }: { fullscreen?: boolean; card?: ReactNode }) => (
    <div data-testid="map" data-fullscreen={fullscreen ? '' : undefined}>{fullscreen && card}</div>
  ),
}))
vi.mock('../RunPlace', () => ({ RunPlace: () => null }))
vi.mock('@/lib/firebaseConfig', () => ({ isClientFirebaseConfigured: false }))
vi.mock('@/lib/useOwnerAuth', () => ({ useOwnerAuth: () => ({ isOwner: true }) }))

vi.mock('@/lib/useStuck', () => ({ useStuck: () => false }))

const { ActivityDetailClient } = await import('../ActivityDetailClient')

const ACTIVITY = {
  id: 'a1',
  type: 'Threshold',
  rpe: null,
  distanceKm: 6.11,
  durationSeconds: 1_524,
  paceSecPerKm: 250,
  avgHeartRate: 115,
  hrZones: [],
  splits: [{ type: 'lap', durationSec: 244, distanceM: 1_000, avgSpeedMs: 4.1, avgHr: 116, laps: [] }],
  hrSamples: [110, 115, 120],
} as unknown as ActivityDetailView

type DetailProps = ComponentProps<typeof ActivityDetailClient>

function renderDetail(props: Partial<DetailProps> = {}) {
  return render(
    <ActivityDetailClient
      activity={ACTIVITY}
      name="Threshold run"
      dateLabel="Sun, Oct 18"
      aiVerdict={null}
      verdictTone="positive"
      dynamicsBaseline={null}
      {...props}
    />,
  )
}

describe('ActivityDetailClient', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps the run in reading order: map, title, stats, verdict, section links', () => {
    const { container } = renderDetail({ activity: { ...ACTIVITY, route: [[6.17, 49.12], [6.18, 49.13]] } as ActivityDetailView, name: '3 × 8′ @ 4:25' })
    const order = ['run-hero', 'activity-subtitle', 'run-stats', 'run-verdict', 'sticky-bar'].map((id) => screen.getByTestId(id))
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    expect(container.querySelector('h1')!.textContent).toBe('3 × 8′ @ 4:25')
    expect(screen.getByTestId('activity-subtitle').textContent).toContain(`${t.activityTypes.Threshold}·Sun, Oct 18`)
  })

  it('leaves the type to its dot when the title is the type alone', () => {
    renderDetail({ activity: { ...ACTIVITY, type: 'Tempo' } as ActivityDetailView, name: t.activityTypes.Base, shownType: 'Base' })
    const line = screen.getByTestId('activity-subtitle').textContent ?? ''
    expect(line.startsWith('Sun, Oct 18')).toBe(true)
    expect(line).not.toContain(t.activityTypes.Tempo)
  })

  it('leaves the type out where the title starts with it', () => {
    renderDetail()
    expect(screen.getByTestId('activity-subtitle').textContent).not.toContain(`${t.activityTypes.Threshold}·`)
  })

  it("names the session's type over the title where it is not the watch's", () => {
    renderDetail({ activity: { ...ACTIVITY, type: 'Tempo' } as ActivityDetailView, name: '3 × 8′ @ 4:25', shownType: 'Threshold' })
    expect(screen.getByTestId('activity-subtitle').textContent).toContain(`${t.activityTypes.Threshold}·Sun, Oct 18`)
    expect(screen.getByTestId('activity-subtitle').textContent).not.toContain(t.activityTypes.Tempo)
  })

  it('shows the four numbers once on one line, each with its unit beside it', () => {
    renderDetail()
    const stats = screen.getByTestId('run-stats')
    expect(stats.textContent).toBe(`${formatDistance(6.11)}${t.units.km}25:24${t.activity.stats.time}4:10${t.units.perKm}115${t.units.bpm}`)
    expect(stats.className).toContain('items-baseline')
    expect(stats.querySelectorAll('[data-stat-label]')).toHaveLength(3)
  })

  it('reads a run of an hour or more to the minute, as the share card does', () => {
    renderDetail({ activity: { ...ACTIVITY, durationSeconds: 5_270 } })
    const time = screen.getByTestId('run-stats').querySelectorAll<HTMLElement>('[data-stat-value]')[1]!

    expect(time.textContent).toBe('1:28')
  })

  it('reads Effort, shoe and note as chips in the verdict card, and the weather as one chip on the map', () => {
    const weather = { tempC: 18, apparentTempC: 18, humidityPct: 60, windKph: 2, windDirDeg: 0, precipitationMm: 0, code: 0 }
    renderDetail({ activity: { ...ACTIVITY, rpe: 1, weather } as ActivityDetailView, shoe: { gearId: 'v1', name: 'Vomero Plus', dotColor: '#fff' } })
    const chips = within(screen.getByTestId('run-chips'))
    expect(chips.getByTestId('run-effort').textContent).toBe(t.activities.row.rpeValue(1))
    expect(chips.getByTestId('run-shoe').textContent).toBe('Vomero Plus')
    expect(chips.getByTestId('note-row')).toBeInTheDocument()
    expect(chips.queryByTestId('run-conditions')).toBeNull()
    const conditions = within(screen.getByTestId('run-hero')).getByTestId('run-conditions')
    expect(conditions.textContent).toBe(`18°2 ${t.units.kmh} N`)
    expect(conditions).toHaveAccessibleName('Clear sky · 18°C · Wind 2 km/h N')
  })

  it('hides conditions without weather', () => {
    renderDetail()
    expect(screen.queryByTestId('run-conditions')).toBeNull()
  })

  it('asks to add a shoe on a run the watch has a page for', () => {
    renderDetail({ activity: { ...ACTIVITY, id: '90000276' } as ActivityDetailView })
    const chip = screen.getByTestId('run-shoe')
    expect(chip.textContent).toBe(t.activity.shoe.add)
    expect(chip.getAttribute('href')).toBe('https://connect.garmin.com/modern/activity/90000276')
    expect(chip.getAttribute('aria-label')).toBe(t.activity.shoe.addInGarmin)
  })

  it('asks for no shoe while the sync has yet to read it from Garmin', () => {
    renderDetail({ activity: { ...ACTIVITY, id: '90000276', gearPending: true } as ActivityDetailView })
    expect(screen.queryByTestId('run-shoe')).toBeNull()
  })

  it('reads the pair without a link on a run the watch never gave an id', () => {
    renderDetail({ shoe: { gearId: 'v1', name: 'Vomero Plus', dotColor: '#fff' } })
    const chip = screen.getByTestId('run-shoe')
    expect(chip.textContent).toBe('Vomero Plus')
    expect(chip.getAttribute('href')).toBeNull()
  })

  it('draws no shoe chip at all without a pair and without a page to open', () => {
    renderDetail()
    expect(screen.queryByTestId('run-shoe')).toBeNull()
  })

  it('says RPE was not logged rather than inventing one', () => {
    renderDetail()
    expect(screen.getByTestId('run-effort').textContent).toBe(`${t.activity.effort.label} ${t.activity.effort.notLogged}`)
  })

  it('links the sections it has from a sticky row, in reading order, all mounted at once', () => {
    const activity = { ...ACTIVITY, bestEfforts: { '5k': 1_200 }, hrZones: [{ zone: 2, percent: 60 }, { zone: 3, percent: 40 }] } as unknown as ActivityDetailView
    renderDetail({ activity, footer: <nav data-testid="footer" /> })

    const nav = within(screen.getByTestId('section-nav'))
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
      t.activity.tabs.intervals,
      t.activity.tabs.zones,
      t.activity.tabs.efforts,
      t.activity.tabs.charts,
    ])
    for (const name of [t.activity.tabs.intervals, t.activity.tabs.zones, t.activity.tabs.efforts, t.activity.tabs.charts]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument()
    }
    expect(screen.getByTestId('best-efforts')).toBeInTheDocument()
  })

  it('scrolls to a section from its link and marks it current', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    renderDetail()

    act(() => screen.getByRole('link', { name: t.activity.tabs.charts }).click())
    expect(scrollIntoView).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: t.activity.tabs.charts })).toHaveAttribute('aria-current', 'true')
  })

  it('puts the efforts and the extras in the Efforts section', () => {
    const activity = { ...ACTIVITY, bestEfforts: { '5k': 1_200 } } as ActivityDetailView
    renderDetail({ activity, extras: <div data-testid="extras" /> })

    const efforts = within(screen.getByRole('region', { name: t.activity.tabs.efforts }))
    expect(efforts.getByTestId('best-efforts')).toBeInTheDocument()
    expect(efforts.getByTestId('extras')).toBeInTheDocument()
  })

  it('leads with the reps against their target, the verdict explanation under its headline', () => {
    const rep = (n: number) => [
      { type: 'interval_active', durationSec: 480, distanceM: 1_900, avgSpeedMs: 1_900 / 480, avgHr: 160 + n, laps: [] },
      { type: 'interval_recovery', durationSec: 120, distanceM: 300, avgSpeedMs: 2.5, avgHr: 130, laps: [] },
    ]
    const activity = { ...ACTIVITY, splits: [...rep(1), ...rep(2), ...rep(3)] } as unknown as ActivityDetailView
    renderDetail({ activity, plannedRepPace: { min: 245, max: 255 }, aiVerdict: { headline: 'Even reps', body: 'They held.' } })

    const links = within(screen.getByTestId('section-nav')).getAllByRole('link')
    expect(links[0]!.textContent).toBe(t.activity.tabs.reps)
    const reps = within(screen.getByRole('region', { name: t.activity.tabs.reps }))
    expect(reps.getAllByTestId('rep-row')).toHaveLength(3)
    expect(reps.queryByTestId('run-verdict-body')).toBeNull()
    expect(within(screen.getByTestId('run-verdict')).getByTestId('run-verdict-body').textContent).toBe('They held.')
  })

  it("keeps a Base run's intervals in its splits", () => {
    const rep = { type: 'interval_active', durationSec: 360, distanceM: 700, avgSpeedMs: 700 / 360, avgHr: 150, laps: [] }
    const walk = { type: 'interval_recovery', durationSec: 60, distanceM: 80, avgSpeedMs: 1.3, avgHr: 140, laps: [] }
    const activity = { ...ACTIVITY, type: 'Base', splits: [rep, walk, rep, walk, rep], paceSamples: [500, 510, 490] } as unknown as ActivityDetailView
    renderDetail({ activity, name: 'Footing', plannedRepPace: { min: 470, max: 525 }, aiVerdict: { headline: 'Good run', body: 'The pace held.' } })

    expect(screen.queryByRole('region', { name: t.activity.tabs.reps })).toBeNull()
    expect(within(screen.getByTestId('run-verdict')).getByTestId('run-verdict-body').textContent).toBe('The pace held.')
  })

  it('keeps the map, title, numbers and verdict above the sections', () => {
    renderDetail({ activity: { ...ACTIVITY, route: [[6.17, 49.12], [6.18, 49.13]] } as ActivityDetailView })

    expect(screen.getByRole('heading', { name: 'Threshold run' })).toBeInTheDocument()
    expect(within(screen.getByTestId('run-hero')).getByTestId('map')).toBeInTheDocument()
    expect(screen.getByTestId('run-stats')).toBeInTheDocument()
    expect(screen.getByTestId('run-verdict')).toBeInTheDocument()
  })

  it('floats back, expand and share on the map, and expand opens it full screen', () => {
    renderDetail({
      activity: { ...ACTIVITY, route: [[6.17, 49.12], [6.18, 49.13]], elevationGain: 64.4 } as ActivityDetailView,
      back: <button type="button">back</button>,
      share: <button type="button">share</button>,
    })
    const hero = within(screen.getByTestId('run-hero'))
    expect(hero.getAllByRole('button').map((b) => b.textContent || b.getAttribute('aria-label'))).toEqual(['back', t.activity.map.fullscreen, 'share'])

    act(() => hero.getByRole('button', { name: t.activity.map.fullscreen }).click())
    expect(hero.getByTestId('map').hasAttribute('data-fullscreen')).toBe(true)
    expect(hero.getByTestId('map').textContent).toContain('Threshold runSun, Oct 18')
    expect(hero.getByTestId('map-card-stats').textContent).toBe(
      `${formatDistance(6.11)}${t.units.km}${t.activity.map.stats.distance}25:24${t.activity.map.stats.time}4:10${t.units.perKm}${t.activity.map.stats.pace}+64${t.units.m}${t.activity.map.stats.elevation}`,
    )
  })

  it('offers no expand button without a route', () => {
    renderDetail()
    expect(screen.queryByRole('button', { name: t.activity.map.fullscreen })).toBeNull()
    expect(screen.getByText(t.activity.map.noTrace)).toBeInTheDocument()
  })

  it('heads the verdict with one status label: how it went and what it was', () => {
    renderDetail({ activity: { ...ACTIVITY, rpe: 7 } as ActivityDetailView })

    const session = t.activity.verdict.headline.positive(t.activityTypes[ACTIVITY.type])
    const eyebrow = screen.getByText(session)
    expect(eyebrow.getAttribute('style')).toContain('var(--pos)')
  })
})
