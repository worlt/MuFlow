import type { Playback } from '../contract/types'
import { routeUrl } from '../shared/custom-route-address'
import { deadline } from './cancellation'
import { METADATA_ORIGIN, type MobileDoubanService } from './douban'
import { createMediaProxy, proxyFetch } from './native-bridge'

const INTERVAL = 60_000
const MAX_IDLE = 15 * INTERVAL

// URLSession has separate pools for metadata and public media. Use the
// corresponding native route, with no query, media path, or provider headers.
export function holdIosConnection(douban: MobileDoubanService, media?: Playback): () => void {
  let mediaUrl: string | undefined
  if (media) {
    if (!media.mediaOrigin) return () => {}
    try {
      mediaUrl = createMediaProxy('', {})(routeUrl(media.mediaOrigin).origin + '/')
    } catch { return () => {} }
  }
  let lastUse = media ? Date.now() : douban.lastMetadataRead
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: AbortController | undefined
  const stop = () => {
    clearTimeout(timer)
    pending?.abort()
    pending = undefined
  }
  const schedule = () => {
    stop()
    if (lastUse && Date.now() - lastUse < MAX_IDLE && !document.hidden && navigator.onLine !== false) {
      timer = setTimeout(pulse, INTERVAL)
    }
  }
  const pulse = async () => {
    if (document.hidden || navigator.onLine === false || Date.now() - lastUse >= MAX_IDLE) return
    const controller = pending = new AbortController()
    const limit = deadline(controller.signal, 5000)
    try {
      const response = mediaUrl
        ? await fetch(mediaUrl, { method: 'HEAD', cache: 'no-store', signal: limit.signal })
        : await proxyFetch(METADATA_ORIGIN + '/', { method: 'HEAD', timeoutMs: 4000, signal: limit.signal })
      // A failed keepalive never triggers player recovery or a retry loop.
      if (response.status >= 200 && response.status < 300 && !limit.signal.aborted) schedule()
    } catch { /* Let the next real request reconnect. */ }
    finally {
      limit.dispose()
      if (pending === controller) pending = undefined
    }
  }
  const read = () => { lastUse = douban.lastMetadataRead; schedule() }
  if (!media) douban.onMetadataRead = read
  document.addEventListener('visibilitychange', schedule)
  window.addEventListener('offline', stop)
  window.addEventListener('online', schedule)
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', schedule)
  schedule()
  return () => {
    stop()
    if (douban.onMetadataRead === read) douban.onMetadataRead = undefined
    document.removeEventListener('visibilitychange', schedule)
    window.removeEventListener('offline', stop)
    window.removeEventListener('online', schedule)
    window.removeEventListener('pagehide', stop)
    window.removeEventListener('pageshow', schedule)
  }
}
