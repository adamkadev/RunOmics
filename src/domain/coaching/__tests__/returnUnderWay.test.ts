import { describe, expect, it } from 'vitest'
import { returnUnderWay } from '../returnUnderWay'

describe('returnUnderWay', () => {
  it('reads the line in either language', () => {
    expect(returnUnderWay('Reprise en cours.\nPas de signaux d’arrêt.')).toBe(true)
    expect(returnUnderWay('REPRISE EN COURS')).toBe(true)
    expect(returnUnderWay('Return to running under way.')).toBe(true)
    expect(returnUnderWay('Return in progress')).toBe(true)
  })

  it('is off without it', () => {
    expect(returnUnderWay('La reprise est terminée.')).toBe(false)
    expect(returnUnderWay('')).toBe(false)
    expect(returnUnderWay(null)).toBe(false)
    expect(returnUnderWay(undefined)).toBe(false)
  })
})
