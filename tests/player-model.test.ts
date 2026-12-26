import { describe, expect, it } from 'vitest'
import { availableQualityChoices, formatResolution, qualityOptionLabel } from '../src/renderer/player-model'

describe('player resolution labels', () => {
  it('formats concrete dimensions and rejects unavailable dimensions', () => {
    expect(formatResolution(3960, 1080)).toBe('3960x1080')
    expect(formatResolution(0, 1080)).toBeUndefined()
    expect(formatResolution(Number.NaN, 1080)).toBeUndefined()
  })

  it('adds each available HLS resolution to its quality option', () => {
    const levels = [
      { quality: '1080P' as const, width: 1920, height: 1080 },
      { quality: '1080P' as const, width: 2560, height: 1440 },
      { quality: '720P' as const, width: 1280, height: 720 },
    ]
    expect(qualityOptionLabel('1080P', levels)).toBe('1080P · 1920x1080 / 2560x1440')
    expect(qualityOptionLabel('720P', levels)).toBe('720P · 1280x720')
    expect(qualityOptionLabel('4K', levels)).toBe('4K')
    expect(qualityOptionLabel('1080P', [], '3960x1080')).toBe('1080P · 3960x1080')
  })

  it('keeps a menu choice for a single HLS or direct-media quality', () => {
    expect(availableQualityChoices([{ quality: '4K' }], undefined, '4K')).toEqual(['4K'])
    expect(availableQualityChoices([], undefined, '1080P')).toEqual(['1080P'])
    expect(availableQualityChoices([], ['720P'], '1080P')).toEqual(['720P'])
  })
})
