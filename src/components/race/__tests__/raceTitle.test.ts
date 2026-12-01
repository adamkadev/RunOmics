import { describe, expect, it } from 'vitest'
import { raceShortName } from '@/components/goals/raceName'

describe('the race title', () => {
  it('names the race by its own distance, without the year or the city', () => {
    expect(raceShortName('Spring Marathon', 'Half-Marathon')).toBe('Spring Half')
    expect(raceShortName('Semi-Marathon de la Ville 2027', 'Half-Marathon')).toBe('Half de la Ville')
    expect(raceShortName('Winter 10K', '10K')).toBe('Winter 10K')
    expect(raceShortName('Spring Marathon Lakeside', 'Half-Marathon', 'Lakeside')).toBe('Spring Half')
  })
})
