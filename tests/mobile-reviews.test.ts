import { afterEach, describe, expect, it, vi } from 'vitest'
import { mobileReviews } from '../src/mobile/reviews'

describe('mobile review boundary', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reports the documented no-provider state without making a network request', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    await expect(mobileReviews.fetch('db-123')).resolves.toEqual({
      status: 'unavailable',
      reason: 'no-no-setup-provider',
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects an invalid subject id before reaching the provider boundary', async () => {
    await expect(mobileReviews.fetch('')).rejects.toThrow('Invalid review subject')
    await expect(mobileReviews.fetch('231')).rejects.toThrow('Invalid review subject')
    await expect(mobileReviews.fetch(`db-${'x'.repeat(65)}`)).rejects.toThrow('Invalid review subject')
  })
})
