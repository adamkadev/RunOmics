import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TerritoryBand } from '../TerritoryBand'

const CONTENT = {
  eyebrow: 'Town · All years',
  headline: { lead: 'North is next, ', accent: '', tail: '79% done.' },
  stats: [{ label: 'Complete', value: '1 of 21' }],
  action: { label: 'Plan a run here', onClick: () => {} },
}

describe('TerritoryBand', () => {
  it('shows everything when the sheet is up', () => {
    render(<TerritoryBand {...CONTENT} />)
    expect(screen.getByText('North is next, 79% done.').className).not.toContain('invisible')
    expect(screen.getByRole('button', { name: 'Plan a run here' }).className).not.toContain('invisible')
  })

  it('keeps the eyebrow alone when the sheet is dropped', () => {
    render(<TerritoryBand {...CONTENT} dropped />)
    expect(screen.getByText('Town · All years').className).not.toContain('invisible')
    expect(screen.getByText('North is next, 79% done.').className).toContain('invisible')
    expect(screen.getByText('1 of 21').closest('dl')!.className).toContain('invisible')
    expect(screen.getByRole('button', { name: 'Plan a run here', hidden: true }).className).toContain('invisible')
  })
})
