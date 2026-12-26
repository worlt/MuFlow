import type { ReviewApi } from '../shared/api'
import { isRouteId } from './route-library'

/**
 * Keep the review boundary explicit until a documented no-setup provider is
 * available. This deliberately performs no network request and never affects
 * playback or danmu.
 */
export const mobileReviews: ReviewApi = {
  async fetch(id) {
    if (!isRouteId(id) && !/^db-[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error('Invalid review subject')
    return { status: 'unavailable', reason: 'no-no-setup-provider' }
  },
}
