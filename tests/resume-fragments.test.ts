import type { FragmentLoaderContext, HlsConfig, LoaderCallbacks, LoaderConfiguration } from 'hls.js'
import { expect, it, vi } from 'vitest'
import { resumeFragmentLoader } from '../src/renderer/resume-fragments'

function fixture(isVod = () => true) {
  let now = 0, replay = false, bytes = 16
  const network = vi.fn()
  class Base {
    stats = { loading: {}, loaded: 0, total: 0 }
    abort() {}
    destroy() {}
    load(context: FragmentLoaderContext, _: LoaderConfiguration, callbacks: LoaderCallbacks<FragmentLoaderContext>) {
      network()
      const data = new ArrayBuffer(bytes)
      this.stats.loaded = this.stats.total = bytes
      const stats = this.stats as Parameters<typeof callbacks.onSuccess>[1]
      callbacks.onProgress?.(stats, context, data, null)
      callbacks.onSuccess({ url: context.url, data }, stats, context, null)
    }
  }
  const miss = vi.fn()
  const Loader = resumeFragmentLoader(Base as unknown as HlsConfig['loader'], () => now, () => replay, isVod, miss)
  const load = (sn: number, options: { url?: string; encrypted?: boolean; rangeStart?: number; rangeEnd?: number } = {}) => {
    const loader = new Loader({} as HlsConfig)
    const context = {
      frag: { type: 'main', level: 0, cc: 0, sn, start: sn * 6, end: sn * 6 + 6, encrypted: options.encrypted },
      url: options.url ?? '/segment', rangeStart: options.rangeStart, rangeEnd: options.rangeEnd, responseType: 'arraybuffer',
    } as FragmentLoaderContext
    const onSuccess = vi.fn(), onProgress = vi.fn()
    loader.load(context, {} as LoaderConfiguration, { onSuccess, onProgress, onError: vi.fn(), onTimeout: vi.fn() })
    return { loader, onProgress, onSuccess }
  }
  return { load, network, miss, resume: () => { replay = true }, advance: (seconds: number) => { now = seconds }, size: (n: number) => { bytes = n } }
}

it('reports a network wait for the missing paused fragment but not for prefetch or a replay hit', () => {
  const f = fixture()
  f.load(0)
  f.advance(7)
  f.resume()
  f.load(3)
  expect(f.miss).not.toHaveBeenCalled()
  f.load(1)
  expect(f.miss).toHaveBeenCalledOnce()
  f.load(1)
  expect(f.miss).toHaveBeenCalledOnce()
  expect(f.network).toHaveBeenCalledTimes(3)
})

it('replays a private copy only during restoration, with an asynchronous, cancellable response', async () => {
  const f = fixture()
  const first = f.load(0)
  const original = first.onProgress.mock.calls[0]![2] as ArrayBuffer
  structuredClone(original, { transfer: [original] })
  f.load(0)
  f.resume()
  const hit = f.load(0), aborted = f.load(0), destroyed = f.load(0)
  aborted.loader.abort()
  destroyed.loader.destroy()
  expect(hit.onSuccess).not.toHaveBeenCalled()
  await Promise.resolve()
  expect(hit.onProgress).toHaveBeenCalledTimes(1)
  expect(hit.onSuccess.mock.calls[0]![0].data.byteLength).toBe(16)
  expect(aborted.onSuccess).not.toHaveBeenCalled()
  expect(destroyed.onProgress).not.toHaveBeenCalled()
  expect(f.network).toHaveBeenCalledTimes(2)
})

it('isolates attachments, URLs, ranges and sequence numbers and skips encrypted media', () => {
  const f = fixture()
  const range = { rangeStart: 0, rangeEnd: 16 }
  f.load(0, range)
  f.load(2, { encrypted: true })
  f.resume()
  f.load(0, range)
  f.load(0, { ...range, url: '/other' })
  f.load(0, { rangeStart: 16, rangeEnd: 32 })
  f.load(1, range)
  f.load(2)
  f.load(0, { ...range, encrypted: true })
  expect(f.network).toHaveBeenCalledTimes(7)
  const separate = fixture()
  separate.resume()
  separate.load(0, range)
  expect(separate.network).toHaveBeenCalledOnce()
})

it('never stores or serves segments for a live playlist', () => {
  let live = true
  const f = fixture(() => !live)
  f.load(0)
  f.resume()
  live = false
  f.load(0)
  live = true
  f.load(0)
  expect(f.network).toHaveBeenCalledTimes(3)
})

it('limits retained bytes and prioritizes the paused fragment over distant media', () => {
  const f = fixture()
  f.size(7 * 1024 * 1024)
  f.load(0)
  f.load(1)
  f.resume()
  f.load(0)
  expect(f.network).toHaveBeenCalledTimes(2)
  f.advance(7)
  f.load(1)
  f.load(1)
  f.load(0)
  expect(f.network).toHaveBeenCalledTimes(4)
})

it('limits the number of tiny fragments and drops incomplete ranges', () => {
  const f = fixture()
  for (let sn = 0; sn < 25; sn++) f.load(sn)
  f.resume()
  f.load(0)
  f.load(24)
  expect(f.network).toHaveBeenCalledTimes(26)
  const partial = fixture()
  partial.load(0, { rangeEnd: 64 })
  partial.resume()
  partial.load(0, { rangeEnd: 64 })
  expect(partial.network).toHaveBeenCalledTimes(2)
})
