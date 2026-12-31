import { SEARCH_QUERY_MAX } from '../contract/constants'
import { extra } from '../copy.extra'
import type { RouteSearch, RouteSearchGroup } from '../shared/api'
import { catalogueRequest, parseCustomCatalogue, readCustomCatalogue } from '../shared/custom-catalogue'
import { checkRoutePool, enabledSources, isCustomSource, type RoutePool } from '../shared/custom-routes'
import { sha256Hex } from '../shared/hash'
import { JS_PLUGIN_CATALOGUE_TIMEOUT_MS, type LocalSpiders } from '../shared/local-spiders'
import type { PlaySource, RawVod, SourceRules } from '../shared/playback-rules'
import { checkAbort, consume, deadline } from './cancellation'
import { readRoute } from './custom-routes'
import { jsonBytes, MemoryCache } from './memory-cache'
import { routeItem, routeRecord, type RouteLibrary } from './route-library'

type Row = RawVod & { playbackBase?: string }
type Station = { source: PlaySource; group: RouteSearchGroup; page: number }
type Session = {
  query: string
  pool: AbortSignal
  rules: SourceRules
  stations: Station[]
  inlinePages: Map<string, number>
  // Keep first-result order across pagination and navigation back from playback.
  visible: Station[]
  expires: number
}
const CACHE_MS = 5 * 60_000
const MAX_RESULTS = 4096
const siteKey = (source: PlaySource) => sha256Hex(JSON.stringify([source.key, source.api]))
const stationName = (source: PlaySource, pool: RoutePool) => pool.searchName?.(source.key) ?? source.name

function stations(pool: RoutePool, rules: SourceRules) {
  const disabled = new Set(pool.disabledBuiltInKeys)
  return enabledSources(rules.sources, pool).filter(source => isCustomSource(source)
    ? source.enabled && source.custom.searchable !== false : !disabled.has(source.key))
}

async function readPage(source: PlaySource, params: { wd: string; pg: string } | { ids: string },
  signal: AbortSignal, spiders?: LocalSpiders) {
  if (isCustomSource(source)) return readCustomCatalogue(source, readRoute, params, signal, spiders)
  const response = await readRoute(catalogueRequest(source.api, 1, params), { signal })
  return parseCustomCatalogue(response.text)
}

function budget(source: PlaySource, signal: AbortSignal) {
  return deadline(signal, isCustomSource(source) && source.custom.plugin?.kind === 'js' ? JS_PLUGIN_CATALOGUE_TIMEOUT_MS : 9000)
}

export class MobileRouteSearch {
  private session?: Session
  // Some catalogues return playable lines only on the search page. Keep those
  // payloads separate from the small display records and never persist them.
  private readonly inline = new MemoryCache<Row>(MAX_RESULTS, 12 * 1024 * 1024)

  constructor(private readonly library: RouteLibrary, private readonly spiders?: LocalSpiders) {}

  async search(pool: RoutePool, rules: SourceRules, ...[input, signal, update, action]: Parameters<RouteSearch>) {
    const query = input.trim()
    if (!query || query.length > SEARCH_QUERY_MAX) throw new Error('INVALID_INPUT')
    checkAbort(signal)
    checkRoutePool(pool)
    let session = this.session
    if (!session || session.query !== query || session.pool !== pool.signal || session.rules !== rules ||
        !action && session.expires < Date.now()) {
      const sites = stations(pool, rules)
      if (!sites.length) throw new Error(extra.customRouteNoneEnabled)
      this.library.results.clear()
      this.inline.clear()
      this.session = session = {
        query, pool: pool.signal, rules, inlinePages: new Map(), visible: [], expires: Date.now() + CACHE_MS,
        stations: sites.map(source => ({ source, page: 0, group: {
          key: siteKey(source), name: stationName(source, pool), items: [], status: 'loading', more: false,
        } })),
      }
      action = undefined
    } else {
      // Renaming an import keeps its playback identity and cached result order.
      for (const station of session.stations) {
        const name = stationName(station.source, pool)
        const { group } = station
        if (group.name === name) continue
        const items = group.items.map(item => {
          const record = this.library.results.get(item.id)
          if (record) this.library.results.set(item.id, { ...record, name })
          return { ...item, routeName: name }
        })
        station.group = { ...group, name, items }
      }
    }
    const current = session
    const emit = (changed?: Station) => {
      if (this.session !== current || signal.aborted || pool.signal.aborted) return
      const pending = current.stations.some(site => site.group.status === 'loading')
      if (changed && !changed.group.items.length && pending) return
      update(current.visible.map(site => site.group), pending)
    }
    const queue = current.stations.filter(({ group }) => !action ? group.status === 'loading'
      : 'more' in action ? group.key === action.more && group.more && group.status === 'ready'
      : group.status === 'failed' && group.key === action.retry)
    for (const station of queue) station.group = { ...station.group, status: 'loading' }
    emit()
    const controller = new AbortController()
    const abort = () => controller.abort()
    signal.addEventListener('abort', abort, { once: true })
    pool.signal.addEventListener('abort', abort, { once: true })
    let next = 0
    const worker = async () => {
      while (next < queue.length && !controller.signal.aborted && this.session === current) {
        const station = queue[next++]!
        const { source, group } = station
        const page = station.page + 1
        const limit = budget(source, controller.signal)
        try {
          const result = await consume(readPage(source, { wd: query, pg: String(page) }, limit.signal, this.spiders), limit.signal)
          if (controller.signal.aborted || this.session !== current) return
          const items = [...group.items]
          const excluded = new Set(source.excludedRecordIds)
          for (const row of result.list) {
            if (this.library.results.size >= MAX_RESULTS) break
            if (excluded.has(String(row.vod_id))) continue
            const record = routeRecord(group.key, group.name, row, source.api)
            if (!record) continue
            const item = routeItem(record)
            if (this.library.results.has(item.id)) continue
            this.library.results.set(item.id, record)
            if (row.vod_play_url?.trim()) {
              current.inlinePages.set(item.id, page)
              this.inline.set(item.id, row, jsonBytes(row), CACHE_MS)
            }
            items.push(item)
          }
          station.page = page
          station.group = { ...group, items, status: 'ready', more: page < result.pagecount &&
            this.library.results.size < MAX_RESULTS && (page === 1 || items.length > group.items.length) }
          if (!group.items.length && items.length) current.visible.push(station)
        } catch {
          if (controller.signal.aborted || this.session !== current) return
          station.group = { ...group, status: 'failed' }
        } finally { limit.dispose() }
        emit(station)
      }
    }
    try {
      await Promise.all(Array.from({ length: Math.min(queue.length, 6) }, worker))
      checkRoutePool(pool)
      // With no usable results or retry button, a new search must be able to recover immediately.
      if (!signal.aborted && !current.visible.length && current.stations.some(site => site.group.status === 'failed')) {
        current.expires = 0
      }
    } finally {
      signal.removeEventListener('abort', abort)
      pool.signal.removeEventListener('abort', abort)
    }
  }

  async resolve(id: string, pool: RoutePool, rules: SourceRules, refresh: boolean) {
    const record = this.library.get(id)
    const source = stations(pool, rules).find(site => siteKey(site) === record.site)
    const vodId = record.row.vod_id
    if (!source || source.excludedRecordIds?.includes(vodId)) throw new Error(extra.routeNotAvailable)
    const session = this.session?.pool === pool.signal && this.session.rules === rules ? this.session : undefined
    const page = session?.inlinePages.get(id)
    if (refresh) this.inline.delete(id)
    const limit = budget(source, pool.signal)
    try {
      let detail = session && this.inline.get(id)
      // Some stations only publish media URLs in their search results. Renew
      // from that same page without accepting a different record or station.
      if (!detail && session && page) {
        const result = await consume(readPage(source, { wd: session.query, pg: String(page) }, limit.signal, this.spiders),
          limit.signal).catch(() => { checkAbort(limit.signal) })
        detail = result?.list.find(row => String(row.vod_id) === vodId && row.vod_play_url?.trim())
      }
      if (!detail) {
        let detailError: unknown
        const result = await consume(readPage(source, { ids: vodId }, limit.signal, this.spiders), limit.signal)
          .catch(error => { checkAbort(limit.signal); detailError = error })
        detail = result?.list.find(row => String(row.vod_id) === vodId && row.vod_play_url?.trim())
        // History and favorites can outlive the original search session. Only
        // the saved station's exact record can supply a replacement address.
        const title = record.row.vod_name.slice(0, SEARCH_QUERY_MAX)
        if (!detail && title && (!page || session?.query !== title || page !== 1)) {
          const matches = await consume(readPage(source, { wd: title, pg: '1' }, limit.signal, this.spiders), limit.signal)
            .catch(error => { checkAbort(limit.signal); detailError ??= error })
          detail = matches?.list.find(row => String(row.vod_id) === vodId && row.vod_play_url?.trim())
        }
        if (!detail && detailError) throw detailError
      }
      checkRoutePool(pool)
      if (!detail) throw new Error(extra.sourceUnavailable)
      const row = { ...record.row, ...detail, vod_name: detail.vod_name?.trim() || record.row.vod_name,
        type_name: detail.type_name?.trim() || record.row.type_name }
      const updated = routeRecord(record.site, stationName(source, pool), row, source.api)
      if (!updated || !row.vod_play_url) throw new Error(extra.sourceUnavailable)
      if (page && session === this.session) this.inline.set(id, detail, jsonBytes(detail), CACHE_MS)
      this.library.results.set(id, updated)
      return { source, row, vodId, item: routeItem(updated, row) }
    } finally { limit.dispose() }
  }
}
