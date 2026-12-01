import { describe, expect, it } from 'vitest'
import { currentSection } from '../SectionNav'

const tops = [
  { id: 'reps', top: 400 },
  { id: 'splits', top: 900 },
  { id: 'zones', top: 1400 },
]

describe('currentSection', () => {
  it('is the first section until one passes under the row', () => {
    expect(currentSection(tops, 132, false)).toBe('reps')
  })

  it('is the last section whose top has passed under the row', () => {
    expect(currentSection(tops.map((s) => ({ ...s, top: s.top - 800 })), 132, false)).toBe('splits')
  })

  it('is the last section once the page can scroll no further', () => {
    expect(currentSection(tops, 132, true)).toBe('zones')
  })

  it('is none without sections', () => {
    expect(currentSection([], 132, false)).toBeNull()
  })
})
