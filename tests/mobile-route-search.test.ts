import { afterEach, expect, test, vi } from 'vitest'
import { extra } from '../src/copy.extra'
import { normalize } from '../src/main/data/normalize'
import { MobileDoubanService } from '../src/mobile/douban'
import { matchRouteSubject, RouteLibrary, recordId, routeItem, routeMetadataQuery, routeRecord } from '../src/mobile/route-library'
import { MobileRouteSearch } from '../src/mobile/route-search'
import { mobileUserStore } from '../src/mobile/user-store'
import type { RouteSearchGroup } from '../src/shared/api'
import { CustomRoutes, type CustomSource, type RoutePool } from '../src/shared/custom-routes'
import { DrpyRoutes } from '../src/shared/drpy-routes'
import type { LocalSpiders } from '../src/shared/local-spiders'
import { CombinedPlaybackRoutes } from '../src/shared/playback-routes'
import { EMPTY_SOURCE_RULES } from '../src/shared/source-rules'
import { validId } from '../src/shared/user-state'

const io = vi.hoisted(() => ({ read: vi.fn(), files: new Map<string, string>() }))
vi.mock('../src/mobile/native-bridge', () => ({
  storageRead: async (key: string) => io.files.get(key) ?? null,
  storageWrite: async (key: string, data: string) => { io.files.set(key, data) },
  createMediaProxy: () => (address: string) => 'proxy/' + address,
  proxyImageUrl: (address: string | null) => address && 'portrait/' + address,
  proxyFetch: io.read,
}))
afterEach(() => { io.read.mockReset(); io.files.clear() })

const station = (key: string, type: 0 | 1 | 3 = 1): CustomSource => ({
  key, api: 'https://' + key + '.example.org/vod', name: key, enabled: true,
  priority: 1, adPaths: [], fingerprints: [], custom: { type, headers: {} },
})
function pool(...sources: CustomSource[]): RoutePool {
  return { builtInEnabled: false, sources, signal: new AbortController().signal }
}
const signal = new AbortController().signal
const row = { vod_id: 'vod-1', vod_name: '同名剧集', vod_year: 2025, vod_play_url: '正片$https://media.example.org/one.mp4' }
const response = (url: string, list: unknown[]) => ({ url, status: 200, text: JSON.stringify({ list }) })

test('metadata queries strip known station suffixes without forwarding addresses or changing the displayed title', () => {
  const item = routeItem(routeRecord('a', '线路', { ...row, vod_name: '同名剧集（2025）[国语版]' })!)
  expect(routeMetadataQuery(item)).toBe('同名剧集')
  expect(item.title).toBe('同名剧集（2025）[国语版]')
  expect(routeMetadataQuery({ ...item, title: 'The Movie 2024' })).toBe('The Movie 2024')
  expect(routeMetadataQuery({ ...item, title: 'https://media.example.org/1' })).toBeUndefined()
  expect(routeMetadataQuery({ ...item, title: '片名?key=example' })).toBeUndefined()
})

test('route metadata checks season, format, year and region and refuses ambiguous remakes', () => {
  const item = routeItem(routeRecord('a', '线路', { ...row, type_name: '国产剧', vod_area: '大陆', vod_name: '同名剧集第二季（国语）' })!)
  const tv = { id: '10', type: 'tv', title: '同名剧集 第2季', year: 2025, countries: ['中国大陆'] }
  const right = normalize(tv)!
  const remake = normalize({ ...tv, id: '11', year: 2024 })!
  const wrong = [
    normalize({ ...tv, id: '12', type: 'movie' })!,
    normalize({ ...tv, id: '13', title: '同名剧集' })!,
    normalize({ ...tv, id: '14', countries: ['日本'] })!,
    normalize({ ...tv, id: '15', title: '同名剧集 第二季 特别篇' })!,
  ]
  expect(matchRouteSubject(item, [...wrong, remake])).toBeUndefined()
  expect(matchRouteSubject(item, [...wrong, remake, right])).toBe(right)
  expect(matchRouteSubject({ ...item, year: undefined }, [remake, right])).toBeUndefined()
  expect(matchRouteSubject(item, [right, normalize({ ...tv, id: '16' })!])).toBeUndefined()
})

test('a route and normal search share actor portraits and recommendations without sharing playback identity', async () => {
  const catalog = new MobileDoubanService()
  const record = routeRecord('a', '我的线路', { ...row, type_name: '电视剧', vod_name: '同名剧集（国语）' })!
  const item = routeItem(record, { vod_actor: '演员甲', vod_content: '线路简介' })
  const photo = 'https://img1.doubanio.com/view/celebrity/public/p1.jpg'
  const show = { id: '23', title: '同名剧集', type: 'tv', year: 2025 }
  const queries: string[] = []
  io.read.mockImplementation(async (url: string) => {
    const { pathname, searchParams } = new URL(url)
    const json = (data: unknown) => ({ url, status: 200, text: JSON.stringify(data) })
    if (pathname.endsWith('/search/movie')) {
      queries.push(searchParams.get('q')!)
      return json({ items: [{ ...show, id: '22', year: 2024 }, show, show] })
    }
    if (pathname.endsWith('/tv/23')) return json({ ...show, actors: [{ id: '55', name: '演员甲', avatar: { normal: photo } }] })
    if (pathname.endsWith('/tv/23/recommendations')) return json([show, { ...show, id: '24', title: '另一部剧' }])
    return { url, status: 404, text: '' }
  })
  const [detail, related] = await Promise.all([catalog.enrichRoute(item), catalog.routeRelated(item)])
  expect(detail).toMatchObject({ id: item.id, title: item.title, routeName: '我的线路', synopsis: '线路简介',
    people: [{ id: '55', name: '演员甲', photo: 'portrait/' + photo }] })
  expect(related.map(entry => entry.id)).toEqual(['db-24'])
  expect(detail.people).toEqual((await catalog.detail('db-23')).people)
  expect(related).toEqual(await catalog.related('db-23'))
  expect(queries).toEqual(['同名剧集'])
  expect(catalog.getMetadata(item.id)).toBeUndefined()
})

test('an unavailable metadata search leaves station credits intact and can recover', async () => {
  const catalog = new MobileDoubanService()
  const item = routeItem(routeRecord('a', '线路', row)!, { vod_actor: '演员甲' })
  io.read.mockImplementation(async (url: string) => ({ url, status: 404, text: '' }))
  await expect(Promise.all([catalog.enrichRoute(item), catalog.routeRelated(item)])).resolves.toEqual([item, []])
  expect(item.cast).toBeUndefined()
  expect(io.read).toHaveBeenCalledTimes(1)
  io.read.mockImplementation(async (url: string) => ({ url, status: 200, text: '{"items":[]}' }))
  await expect(catalog.enrichRoute(item)).resolves.toEqual(item)
  expect(io.read).toHaveBeenCalledTimes(2)
})

test('a saved name replaces the site label even on a cached search without altering playback identity', async () => {
  const disk = { read: () => null, write: () => {} }
  const read = async (url: URL) => ({ url, text: JSON.stringify({ list: [row] }) })
  const custom = new CustomRoutes(disk, read)
  const drpy = new DrpyRoutes(disk, read)
  await drpy.setEnabled(false)
  const config = JSON.stringify({ sites: [{ type: 1, name: 'json', api: 'https://a.example.org/vod' }] })
  const { routes: [route] } = await custom.add('第一条线路', config)
  await custom.setEnabled(route!.id, true)
  const combined = new CombinedPlaybackRoutes(custom, drpy)
  const library = new RouteLibrary()
  const search = new MobileRouteSearch(library)
  io.read.mockImplementation(async (url: string) => response(url, [row]))
  let result: RouteSearchGroup[] = []
  const run = async () => search.search(await combined.pool(), EMPTY_SOURCE_RULES, row.vod_name, signal, groups => { result = groups })
  await run()
  expect(result).toMatchObject([{ name: '第一条线路', items: [{ routeName: '第一条线路' }] }])
  const id = result[0]!.items[0]!.id
  const before = await combined.pool()
  await custom.edit(route!.id, '新的名称', config)
  await run()
  const after = await combined.pool()
  expect(after.signal).toBe(before.signal)
  expect(after.sources[0]!.name).toBe('json')
  expect(result).toMatchObject([{ name: '新的名称', items: [{ id, routeName: '新的名称' }] }])
  expect(library.get(id).name).toBe('新的名称')
  expect((await search.resolve(id, after, EMPTY_SOURCE_RULES, false)).item.routeName).toBe('新的名称')
  expect(io.read).toHaveBeenCalledTimes(1)
})

test('a selected child uses the saved parent label and unnamed imports fall back to safe text', async () => {
  const custom = new CustomRoutes({ read: () => null, write: () => {} }, async url => ({
    url, text: JSON.stringify(url.pathname === '/child' ? { sites: [{ type: 1, api: '/vod' }] } : { list: [row] }),
  }))
  const config = JSON.stringify({ urls: [{ name: '子仓', url: 'https://a.example.org/child' }] })
  await custom.add('[收藏] 线路2.0', config)
  const saved = await custom.add('', 'https://b.example.org/vod')
  for (const route of saved.routes) await custom.setEnabled(route.id, true)
  const active = await custom.pool()
  expect(active.sources.map(source => active.searchName?.(source.key))).toEqual(['[收藏] 线路2.0', extra.customRouteImported])
})

test('multi-site imports keep meaningful site names and number duplicate, URL or JSON labels', async () => {
  const custom = new CustomRoutes({ read: () => null, write: () => {} }, async url => ({
    url, text: JSON.stringify({ list: [row] }),
  }))
  const names = ['精选', 'https://example.org/list', 'json', '{"sites":[]}', '重复', '重复']
  const { routes: [route] } = await custom.add('我的片库', JSON.stringify({
    sites: names.map((name, i) => ({ name, type: 1, api: 'https://site' + i + '.example.org/vod' })),
  }))
  await custom.setEnabled(route!.id, true)
  const active = await custom.pool()
  expect(active.sources.map(source => active.searchName?.(source.key))).toEqual([
    '我的片库 · 精选', '我的片库 · 2', '我的片库 · 3', '我的片库 · 4', '我的片库 · 5', '我的片库 · 6',
  ])
})

test('uploaded DRPY search uses the import name and leaves bundled site names alone', async () => {
  const drpy = new DrpyRoutes({ read: () => null, write: () => {} }, async () => { throw new Error('offline') })
  await drpy.upload('我的规则', JSON.stringify({ type: 3, name: '脚本标题', api: 'https://site.example.org/source.js' }))
  const active = await drpy.pool()
  expect(active.sources.map(source => active.searchName?.(source.key) ?? source.name)).toEqual(['爱看（官方）', '我的规则'])
})

test('station search admits only enabled searchable sites and display-safe records, including XML', async () => {
  const off = station('off')
  off.custom.searchable = false
  const excluded = station('excluded')
  excluded.excludedRecordIds = ['vod-1']
  const routes = pool(off, excluded, station('xml', 0))
  const library = new RouteLibrary()
  const search = new MobileRouteSearch(library)
  io.read.mockImplementation(async (url: string, options: { publicOnly: boolean }) => {
    expect(options.publicOnly).toBe(true)
    if (url.includes('xml.example.org')) return { status: 200, url, text: '<rss><list pagecount="1"><video>' +
      '<id>1</id><name>同名剧集</name><pic>/posters/a.jpg</pic><note>第8集</note><dd flag="one">第1集$https://media.example.org/x.mp4</dd></video></list></rss>' }
    return response(url, [row, { ...row, vod_id: 2, type_name: '伦理片' }, { ...row, vod_id: 3, vod_name: '同名剧集 预告' },
      { ...row, vod_id: 4, vod_name: '<b>同名剧集</b>', vod_pic: 'http://127.0.0.1/admin' }])
  })
  let result: RouteSearchGroup[] = []
  await search.search(routes, EMPTY_SOURCE_RULES, '同名剧集', signal, value => { result = value })
  expect(result.map(group => group.name).sort()).toEqual(['excluded', 'xml'])
  expect(result.find(group => group.name === 'excluded')!.items).toMatchObject([{ title: '同名剧集', poster: null }])
  const xml = result.find(group => group.name === 'xml')!
  expect(xml.items).toMatchObject([{ poster: 'proxy/https://xml.example.org/posters/a.jpg', status: '第8集' }])
  const id = xml.items[0]!.id
  expect((await search.resolve(id, routes, EMPTY_SOURCE_RULES, false)).row.vod_play_url).toContain('x.mp4')
  expect(io.read).toHaveBeenCalledTimes(2)
  await expect(search.resolve(id, pool(station('excluded')), EMPTY_SOURCE_RULES, false)).rejects.toThrow(extra.routeNotAvailable)
  await expect(search.search(pool(), EMPTY_SOURCE_RULES, '同名剧集', signal, vi.fn())).rejects.toThrow(extra.customRouteNoneEnabled)
})

test('an interrupted search publishes fast sites and never mixes old replies into a new keyword', async () => {
  const search = new MobileRouteSearch(new RouteLibrary())
  const sites = pool(station('slow'), station('fast'))
  const stop = new AbortController()
  let release!: () => void
  const wait = new Promise<void>(resolve => { release = resolve })
  io.read.mockImplementation(async (url: string) => {
    const term = new URL(url).searchParams.get('wd')
    if (term === 'old' && url.includes('slow.')) await wait
    return response(url, [{ ...row, vod_name: term }])
  })
  const events: string[][] = []
  await search.search(sites, EMPTY_SOURCE_RULES, 'old', stop.signal, groups => {
    events.push(groups.map(group => group.name))
    if (groups.length) stop.abort()
  })
  let results: RouteSearchGroup[] = []
  await search.search(sites, EMPTY_SOURCE_RULES, 'new', signal, groups => { results = groups })
  release()
  expect(events).toEqual([[], ['fast']])
  expect(results.flatMap(group => group.items.map(item => item.title))).toEqual(['new', 'new'])
})

test('a search without usable results finishes and can recover on the next search after a failure', async () => {
  const search = new MobileRouteSearch(new RouteLibrary())
  const sites = pool(station('offline'), station('empty'))
  io.read.mockImplementation(async (url: string) => {
    if (url.includes('offline.')) throw new Error('offline')
    return response(url, [])
  })
  const events: { names: string[]; pending: boolean }[] = []
  const run = () => search.search(sites, EMPTY_SOURCE_RULES, row.vod_name, signal, (groups, pending) => {
    events.push({ names: groups.map(group => group.name), pending })
  })
  await run()
  expect(events).toEqual([{ names: [], pending: true }, { names: [], pending: false }])
  io.read.mockImplementation(async (url: string) => response(url, url.includes('offline.') ? [row] : []))
  await run()
  expect(events.at(-1)).toEqual({ names: ['offline'], pending: false })
})

test('a spider must resolve the requested VOD id and cannot substitute a different record', async () => {
  const run: LocalSpiders['run'] = vi.fn(async (source, call) => ({ url: new URL(source.api),
    text: JSON.stringify({ list: call.action === 'search' ? [{ ...row, vod_play_url: undefined }] : [{ ...row, vod_id: 'wrong' }] }) }))
  const search = new MobileRouteSearch(new RouteLibrary(), { run })
  const routes = pool(station('plugin', 3))
  let id = ''
  await search.search(routes, EMPTY_SOURCE_RULES, '同名剧集', signal, groups => { id = groups[0]?.items[0]?.id ?? '' })
  await expect(search.resolve(id, routes, EMPTY_SOURCE_RULES, false)).rejects.toThrow(extra.sourceUnavailable)
  expect(run).toHaveBeenCalledWith(routes.sources[0], { action: 'detail', id: 'vod-1' }, expect.any(AbortSignal))
  expect(run).toHaveBeenLastCalledWith(routes.sources[0], { action: 'search', keyword: '同名剧集', page: '1' }, expect.any(AbortSignal))
})

test('retry renews a search-only address from the original page and exact station record', async () => {
  const routes = pool(station('inline'))
  const search = new MobileRouteSearch(new RouteLibrary())
  let renewed = false
  io.read.mockImplementation(async (url: string) => {
    const params = new URL(url).searchParams
    if (!params.has('wd') || params.get('pg') !== '1') return response(url, [])
    return response(url, renewed ? [{ ...row, vod_id: 'different' }, {
      ...row, vod_play_url: '正片$https://media.example.org/new.mp4',
    }] : [row])
  })
  let groups: RouteSearchGroup[] = []
  await search.search(routes, EMPTY_SOURCE_RULES, row.vod_name, signal, value => { groups = value })
  const id = groups[0]!.items[0]!.id
  expect((await search.resolve(id, routes, EMPTY_SOURCE_RULES, false)).row.vod_play_url).toContain('one.mp4')
  renewed = true
  expect((await search.resolve(id, routes, EMPTY_SOURCE_RULES, true)).row.vod_play_url).toContain('new.mp4')
  expect((await search.resolve(id, routes, EMPTY_SOURCE_RULES, false)).row.vod_play_url).toContain('new.mp4')
})

test('history survives reload and undo without storing inline media or altering desktop id validation', async () => {
  const record = routeRecord('a'.repeat(64), '线路甲', row)!
  const id = recordId(record)
  const library = new RouteLibrary()
  library.results.set(id, record)
  const store = mobileUserStore(library)
  expect(() => validId(id)).toThrow('INVALID_INPUT')
  await store.dispatch({ type: 'search:add', query: row.vod_name })
  expect(io.files.get('user-state')).not.toContain('vod_id')
  const entry = { id, episode: 2, position: 18, duration: 98, at: Date.now() }
  await store.dispatch({ type: 'history:record', entry })
  expect(io.files.get('user-state')).not.toContain('media.example.org')
  const restored = new RouteLibrary()
  const next = mobileUserStore(restored)
  expect((await next.get()).history).toEqual([entry])
  expect(restored.get(id).row.vod_id).toBe('vod-1')
  await next.dispatch({ type: 'history:remove', id })
  expect(io.files.get('user-state')).not.toContain('vod_id')
  await next.dispatch({ type: 'history:restore', entry })
  expect(JSON.parse(io.files.get('user-state')!).routeRecords).toHaveLength(1)
  await next.dispatch({ type: 'favorite', id })
  await next.dispatch({ type: 'history:remove-many', ids: [id] })
  expect(JSON.parse(io.files.get('user-state')!).routeRecords).toHaveLength(1)
  await next.dispatch({ type: 'favorite:remove-many', ids: [id] })
  expect(io.files.get('user-state')).not.toContain('vod_id')
  await next.dispatch({ type: 'favorite:restore', id, index: 0 })
  expect(JSON.parse(io.files.get('user-state')!).routeRecords).toHaveLength(1)
})
