import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AccentPicker } from '@/components/settings/AccentPicker'
import { ACCENT_IDS } from '@/lib/accent'

function swatchRow(): HTMLElement {
  const swatches = screen.getAllByRole('button')
  const row = swatches[0]?.parentElement
  if (!row) throw new Error('no swatch row')
  return row
}

describe('AccentPicker swatch row', () => {
  it('renders one named swatch per accent and no custom wheel', () => {
    render(<AccentPicker />)
    expect(screen.getAllByRole('button')).toHaveLength(ACCENT_IDS.length)
    expect(screen.getAllByTestId('accent-name').map((name) => name.textContent)).toEqual(['Teal', 'Cyan', 'Heather'])
  })

  it('never wraps, so no swatch is orphaned onto a second row', () => {
    render(<AccentPicker />)
    expect(swatchRow().classList.contains('flex-wrap')).toBe(false)
  })

  it('gives every swatch its own 44 pt target, touching the next and never overlapping it', () => {
    render(<AccentPicker />)
    expect(swatchRow().className).not.toMatch(/\bgap-/)
    for (const button of screen.getAllByRole('button')) {
      expect(button.classList.contains('size-11')).toBe(true)
      expect(button.classList.contains('hit-44')).toBe(true)
    }
  })
})
