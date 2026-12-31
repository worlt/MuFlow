import { afterEach, expect, it, vi } from 'vitest'
import { MobileDoubanService } from '../src/mobile/douban'

const io = vi.hoisted(() => ({ read: vi.fn(), files: new Map<string, string>() }))
vi.mock('../src/mobile/native-bridge', () => ({
  storageRead: async (key: string) => io.files.get(key) ?? null,
  storageWrite: async (key: string, value: string) => { io.files.set(key, value) },
  proxyImageUrl: (value: string | null) => value,
  proxyFetch: io.read,
}))

const chart = (url: string) => {
  const board = new URL(url).searchParams.get('tab')
  const entry = { title: board, Sa: 'fyb_' + board, hotScore: { value: board === 'movie' ? 100 : 200, desc: '热搜指数' } }
  return { status: 200, text: JSON.stringify({ success: true, data: {
    cards: [{ component: 'tabImgInfoList', content: [{ content: [entry] }] }],
  } }) }
}

afterEach(() => {
  vi.useRealTimers()
  io.read.mockReset()
  io.files.clear()
})

it('keeps a verified board when its peer hangs and releases the request for retry', async () => {
  vi.useFakeTimers()
  const service = new MobileDoubanService()
  io.read.mockImplementation(async (url: string) => url.endsWith('movie') ? chart(url) : new Promise(() => {}))
  const result = service.hotSearches()
  await vi.advanceTimersByTimeAsync(1_500)
  expect(await result).toEqual(['movie'])
  expect(JSON.stringify(io.read.mock.calls[0]![1].headers)).not.toContain('douban.com')
  io.read.mockImplementation(async (url: string) => chart(url))
  expect(await service.hotSearches()).toEqual(['teleplay', 'movie'])
})

it('bounds a stuck bridge, ignores a late answer and starts a new request', async () => {
  vi.useFakeTimers()
  const service = new MobileDoubanService()
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  io.read.mockImplementation(async (url: string) => { await gate; return chart(url) })
  const check = expect(service.hotSearches()).rejects.toMatchObject({ code: 'TIMEOUT' })
  await vi.advanceTimersByTimeAsync(8_000)
  await check
  release()
  await vi.advanceTimersByTimeAsync(0)
  expect(await service.hotSearches()).toEqual(['teleplay', 'movie'])
  expect(io.read).toHaveBeenCalledTimes(4)
})

it('uses only a recent validated chart as a labelled fallback without caching a failure', async () => {
  vi.useFakeTimers()
  io.read.mockImplementation(async (url: string) => chart(url))
  expect(await new MobileDoubanService().hotSearches()).toEqual(['teleplay', 'movie'])
  io.read.mockResolvedValue({ status: 200, text: '{"success":true,"data":{"cards":[]}}' })
  const reopened = new MobileDoubanService()
  const check = expect(reopened.hotSearches()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  await vi.advanceTimersByTimeAsync(1_000)
  await check
  expect(await reopened.hotSearchFallback()).toEqual({ hot: ['teleplay', 'movie'], fallback: 'cached' })
  vi.setSystemTime(Date.now() + 25 * 60 * 60_000)
  expect(await reopened.hotSearchFallback()).toBeUndefined()
  io.read.mockImplementation(async (url: string) => chart(url))
  expect(await reopened.hotSearches()).toEqual(['teleplay', 'movie'])
})

it('rejects damaged chart data and uses recent home titles without another network request', async () => {
  vi.useFakeTimers()
  const at = Date.now()
  const item = { id: 'db-1100', title: '首页影片', type: 'movie', year: 2025, genres: ['剧情'] }
  io.files.set('hot-search-v1', JSON.stringify({ at, hot: [{ title: 'invalid' }] }))
  io.files.set('meta-store', JSON.stringify([{ item, kind: 'movie', updatedAt: at }]))
  io.files.set('home-v1', JSON.stringify({ version: 1, at, lists: {
    movies: [item.id], movieRank: [item.id], tvRank: [], animeRank: [], tv: [], variety: [], anime: [], doc: [],
  } }))
  const service = new MobileDoubanService()
  await service.home()
  expect(await service.hotSearchFallback()).toEqual({ hot: [item.title], fallback: 'home' })
  vi.setSystemTime(at + 25 * 60 * 60_000)
  expect(await service.hotSearchFallback()).toBeUndefined()
  expect(io.read).not.toHaveBeenCalled()
})
