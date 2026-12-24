import { createUpstreamChecker, UPSTREAM_RESPONSE_LIMIT } from '../shared/upstream-updates'
import { getText } from './playback/network'

export const checkUpstreamUpdate = createUpstreamChecker((url, options) =>
  getText(url, { ...options, followRedirects: false, signal: AbortSignal.timeout(options.timeoutMs) }, UPSTREAM_RESPONSE_LIMIT))
