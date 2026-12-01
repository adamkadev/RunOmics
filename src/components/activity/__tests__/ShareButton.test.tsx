import { afterEach, describe, expect, it, vi } from 'vitest'
import { canShareImageFiles } from '../ShareButton'

describe('canShareImageFiles', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is true where the browser can share an image file, as iOS can', () => {
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn(), canShare: (data: { files?: File[] }) => !!data.files?.length })
    expect(canShareImageFiles()).toBe(true)
  })

  it('is false where it can share links but not files, so Download stays', () => {
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn(), canShare: (data: { files?: File[] }) => !data.files })
    expect(canShareImageFiles()).toBe(false)
  })

  it('is false without the Web Share API', () => {
    vi.stubGlobal('navigator', { ...navigator, share: undefined, canShare: undefined })
    expect(canShareImageFiles()).toBe(false)
  })
})
