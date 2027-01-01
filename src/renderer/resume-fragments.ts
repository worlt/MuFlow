import type { FragmentLoaderConstructor, FragmentLoaderContext, HlsConfig, LoaderCallbacks, LoaderConfiguration } from 'hls.js'

// One mobile VOD attachment only. Keep the nearest fragments in case WebView
// discards its MediaSource. Never persist responses or retain keys or encrypted media.
const MAX_BYTES = 12 * 1024 * 1024
const MAX_ENTRIES = 24

export function resumeFragmentLoader(
  loader: HlsConfig['loader'], position: () => number, replay: () => boolean, isVod: () => boolean,
  onReplayMiss?: () => void,
): FragmentLoaderConstructor {
  // The default loader accepts all contexts. fLoader only receives fragment contexts.
  const Base = loader as FragmentLoaderConstructor
  const entries = new Map<string, { start: number; end: number; bytes: ArrayBuffer }>()
  let size = 0
  return class extends Base {
    private cancelled = false

    abort() { this.cancelled = true; super.abort() }
    destroy() { this.cancelled = true; super.destroy() }

    load(context: FragmentLoaderContext, config: LoaderConfiguration, callbacks: LoaderCallbacks<FragmentLoaderContext>) {
      const { frag, part, url, rangeStart, rangeEnd } = context
      if (!isVod() || part || frag.encrypted || frag.type !== 'main' || context.responseType !== 'arraybuffer') {
        return super.load(context, config, callbacks)
      }
      const key = JSON.stringify([frag.level, frag.cc, frag.sn, url, rangeStart, rangeEnd])
      const restoring = replay()
      const cached = restoring && entries.get(key)
      if (cached) {
        this.context = context
        const stats = this.stats
        stats.loading.start = performance.now()
        void Promise.resolve().then(() => {
          if (this.cancelled) return
          const data = cached.bytes.slice(0)
          stats.loading.first = stats.loading.end = performance.now()
          stats.loaded = stats.total = data.byteLength
          callbacks.onProgress?.(stats, context, data, null)
          if (!this.cancelled) callbacks.onSuccess({ url, data, code: rangeEnd ? 206 : 200 }, stats, context, null)
        })
        return
      }
      if (restoring && onReplayMiss) {
        const target = position()
        if (frag.sn === 'initSegment' || (frag.start <= target && frag.end > target)) onReplayMiss()
      }
      // The default XHR loader delivers one complete buffer to onProgress.
      // The worker can take ownership before onSuccess runs.
      const remember = (data: unknown) => {
        if (!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength > MAX_BYTES || entries.has(key) ||
          (rangeEnd && data.byteLength !== rangeEnd - (rangeStart ?? 0))) return
        const init = frag.sn === 'initSegment'
        const start = init ? -1 : frag.start
        const end = init ? Infinity : frag.end
        const now = position()
        if (end <= now) return
        for (const [id, entry] of entries) {
          if (entry.end > now) continue
          size -= entry.bytes.byteLength
          entries.delete(id)
        }
        while (size + data.byteLength > MAX_BYTES || entries.size >= MAX_ENTRIES) {
          let farthest = start
          let remove: string | undefined
          for (const [id, entry] of entries) {
            if (entry.start > farthest) { farthest = entry.start; remove = id }
          }
          if (!remove) return
          size -= entries.get(remove)!.bytes.byteLength
          entries.delete(remove)
        }
        entries.set(key, { start, end, bytes: data.slice(0) })
        size += data.byteLength
      }
      super.load(context, config, {
        ...callbacks,
        onProgress: callbacks.onProgress && ((stats, ctx, data, network) => {
          if (stats.loaded === stats.total) remember(data)
          callbacks.onProgress!(stats, ctx, data, network)
        }),
        onSuccess: (response, ...args) => {
          remember(response.data)
          callbacks.onSuccess(response, ...args)
        },
      })
    }
  }
}
