import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HomeRunSpot } from '@/application/usecases/GetHomeRuns'
import { encodeIntegers, encodePolyline } from '@/lib/polyline'
import { t } from '@/i18n'
import { HomeRunsPlayer, homeRunPeriods, homeRunsMenuLabel } from '../HomeRunsPlayer'

const { encode, share } = vi.hoisted(() => ({ encode: vi.fn(), share: vi.fn() }))
vi.mock('@/lib/canvasVideo', () => ({
  canvasVideoEncoder: () => Promise.resolve('webcodecs'),
  encodeCanvasClip: encode,
  videoExtension: () => 'mp4',
}))
vi.mock('@/lib/shareCardExport', () => ({ shareOrSaveFile: share }))

const spot: HomeRunSpot = {
  runs: [{
    id: 'a',
    date: '2026-01-01',
    durationSeconds: 600,
    distanceKm: 2,
    track: encodePolyline([[6.1, 49.6], [6.12, 49.61]]),
    times: encodeIntegers([0, 600]),
  }],
  firstDate: '2026-01-01',
  lastDate: '2026-01-01',
  totalKm: 2,
  place: null,
}

describe('HomeRunsPlayer stage', () => {
  it('pins the page under it, keeps the compact bar away and lets go on leaving', () => {
    const { unmount } = render(<HomeRunsPlayer spots={[spot]} today="2026-11-13" back={null} />)
    expect(document.body.style.position).toBe('fixed')
    expect(screen.getByTestId('home-runs').hasAttribute('data-full-map')).toBe(true)
    expect(document.documentElement.hasAttribute('data-sheet-open')).toBe(false)
    unmount()
    expect(document.body.style.position).toBe('')
  })
})

describe('HomeRunsPlayer video', () => {
  beforeEach(() => {
    encode.mockReset()
    share.mockReset()
  })

  it('makes the video on one tap and opens the share sheet only on the next', async () => {
    encode.mockResolvedValue(new Blob(['x'], { type: 'video/mp4' }))
    render(<HomeRunsPlayer spots={[spot]} today="2026-11-13" back={null} />)

    await userEvent.click(await screen.findByRole('button', { name: t.homeRuns.makeVideo }))

    expect(share).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole('button', { name: t.homeRuns.saveVideo }))
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ name: 'runomics-home-runs.mp4' }), t.homeRuns.title)
  })

  it('says so when the browser cannot make the video', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    encode.mockRejectedValue(new Error('no encoder'))
    render(<HomeRunsPlayer spots={[spot]} today="2026-11-13" back={null} />)

    await userEvent.click(await screen.findByRole('button', { name: t.homeRuns.makeVideo }))

    expect(await screen.findByTestId('home-runs-failed')).toHaveTextContent(t.homeRuns.videoFailed)
    expect(share).not.toHaveBeenCalled()
  })
})

describe('homeRunPeriods', () => {
  const run = (id: string, date: string) => ({ ...spot.runs[0]!, id, date })
  const days = (year: string, n: number) => Array.from({ length: n }, (_, i) => run(`${year}-${i}`, `${year}-0${1 + (i % 9)}-1${i % 10}`))
  const runs = [...days('2024', 30), ...days('2025', 40), ...days('2026', 25)]

  it('names all and this year once it holds more than 20 runs', () => {
    expect(homeRunPeriods(runs, '2026-11-13').map((tab) => [tab.id, tab.runs.length])).toEqual([['all', 95], ['2026', 25]])
  })

  it('keeps last year beside this one until this one has its 21 runs, as in January', () => {
    const january = [...days('2024', 30), ...days('2025', 40), ...days('2026', 3)]
    expect(homeRunPeriods(january, '2026-01-20').map((tab) => [tab.id, tab.runs.length])).toEqual([['all', 73], ['2025', 40], ['2026', 3]])
  })

  it('leaves the row out when the year would hold every run', () => {
    expect(homeRunPeriods(days('2026', 25), '2026-11-13')).toEqual([])
  })

  it('replays the year picked from the one menu, and names it there', async () => {
    render(<HomeRunsPlayer spots={[{ ...spot, runs }]} today="2026-11-13" back={null} />)

    const menu = screen.getByTestId('home-runs-menu')
    expect(menu).toHaveTextContent(t.homeRuns.periodAll)
    await userEvent.click(menu)
    await userEvent.click(screen.getByRole('button', { name: t.homeRuns.period('2026', 25) }))
    expect(menu).toHaveTextContent('2026')
    expect(screen.getByTestId('home-runs-canvas')).toHaveAttribute('aria-label', t.homeRuns.canvasLabel(25))
  })

  it('merges the start point and the year into one menu label, and opens a start from the link', async () => {
    window.history.replaceState(null, '', '/home-runs')
    const other = { ...spot, runs: runs.slice(0, 2), place: 'Bravo' }
    render(<HomeRunsPlayer spots={[{ ...spot, runs, place: 'Alpha' }, other]} today="2026-11-13" back={null} />)

    const menu = screen.getByTestId('home-runs-menu')
    expect(menu).toHaveTextContent(`Alpha · ${t.homeRuns.periodAll}`)
    await userEvent.click(menu)
    expect(screen.getByRole('button', { name: t.homeRuns.spotNamed('Alpha', 95) })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: t.homeRuns.spotNamed('Bravo', 2) }))
    expect(window.location.search).toBe('?start=2')
    expect(menu).toHaveTextContent('Bravo')
    expect(screen.getByTestId('home-runs-canvas')).toHaveAttribute('aria-label', t.homeRuns.canvasLabel(2))
  })

  it('shows no menu with one start and no year to pick', () => {
    render(<HomeRunsPlayer spots={[{ ...spot, runs: days('2026', 25) }]} today="2026-11-13" back={null} />)
    expect(screen.queryByTestId('home-runs-menu')).toBeNull()
  })
})

describe('homeRunsMenuLabel', () => {
  it('leaves a single unnamed start out of the label', () => {
    const periods = homeRunPeriods([...Array.from({ length: 30 }, (_, i) => ({ ...spot.runs[0]!, id: `a${i}`, date: '2025-03-01' })), ...Array.from({ length: 25 }, (_, i) => ({ ...spot.runs[0]!, id: `b${i}`, date: '2026-03-01' }))], '2026-11-13')
    expect(homeRunsMenuLabel([spot], spot, periods, '2026')).toBe('2026')
    expect(homeRunsMenuLabel([spot], spot, [], 'all')).toBeNull()
  })
})
