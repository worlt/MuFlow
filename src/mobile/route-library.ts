import { SEARCH_QUERY_MAX } from '../contract/constants'
import type { MediaItem, UserState } from '../contract/types'
import { extra } from '../copy.extra'
import { adultShelf } from '../main/adult'
import type { Normalized } from '../main/data/normalize'
import { configRow, routeUrl } from '../shared/custom-route-address'
import { sha256Hex } from '../shared/hash'
import { classifySourceType, isFeatureRecord, matchRecord, normalizedTitle, titleKey, type RawVod } from '../shared/playback-rules'
import { validId } from '../shared/user-state'
import { createMediaProxy } from './native-bridge'
import { jsonBytes, MemoryCache } from './memory-cache'

export const isRouteId = (id: unknown): id is string => typeof id === 'string' && /^route-[a-f0-9]{64}$/.test(id)
export function validMobileId(id: unknown): asserts id is string {
  if (isRouteId(id)) return
  validId(id)
}

// Only the station fingerprint and its own record id can address an item. Never
// put provider URLs, playlist entries or native proxy tokens in navigation.
export interface RouteRecord {
  site: string
  name: string
  row: RawVod & { vod_id: string; vod_name: string }
}
export const recordId = ({ site, row }: RouteRecord) => 'route-' + sha256Hex(JSON.stringify([site, row.vod_id]))

function clean(value: unknown, limit: number) {
  return typeof value === 'string' ? value.slice(0, limit * 4).replace(/<[^>]*>|&nbsp;|[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/gi, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, limit) : ''
}

export function routeRecord(site: string, name: string, raw: RawVod, base?: string): RouteRecord | undefined {
  const id = raw.vod_id
  if (typeof id !== 'number' && typeof id !== 'string' || !String(id).trim() || String(id).length > 4096) return
  const title = clean(raw.vod_name, 160)
  const category = clean(raw.type_name, 60)
  if (!isFeatureRecord({ vod_name: title, type_name: category }) || adultShelf(title)) return
  let poster: string | undefined
  if (typeof raw.vod_pic === 'string' && raw.vod_pic.length <= 2048) {
    try { poster = routeUrl(raw.vod_pic, base?.startsWith('http') ? base : undefined).href } catch { /* Missing or non-public artwork. */ }
  }
  const year = /^(?:18|19|20)\d{2}/.exec(String(raw.vod_year ?? ''))
  return { site, name: clean(name, 80) || extra.line, row: {
    vod_id: String(id), vod_name: title, type_name: category, vod_year: year ? Number(year[0]) : undefined,
    vod_pic: poster, vod_area: clean(raw.vod_area, 50), vod_remarks: clean(raw.vod_remarks, 48),
  } }
}

export function routeItem(record: RouteRecord, detail?: RawVod): MediaItem {
  const { row, name } = record
  return {
    id: recordId(record), title: row.vod_name, type: classifySourceType(row.type_name ?? '') ?? 'tv',
    routeName: name, genres: row.type_name ? [row.type_name] : [],
    // Use the public-only streaming proxy, including its DNS and redirect checks.
    poster: row.vod_pic ? createMediaProxy('', { accept: 'image/*' })(row.vod_pic) : null,
    backdrop: null, year: Number(row.vod_year) || undefined, region: row.vod_area || undefined, status: row.vod_remarks || undefined,
    ...(detail?.vod_content ? { synopsis: clean(detail.vod_content, 2400) } : {}),
  }
}

export function routeMetadataQuery({ title, year }: MediaItem): string | undefined {
  if (/\/\/|[?&]\w+=/.test(title)) return
  // Keep ordinary titles intact so a recent regular search is reused. Only
  // strip recognised language/edition suffixes and a known release year.
  let query = titleKey(title).dubbed ? normalizedTitle(title) : title
  if (year && query !== String(year)) {
    query = query.replace(/[\s（(【\[]*(\d{4})[）)】\]]*$/, (suffix, digits) => Number(digits) === year ? '' : suffix).trim()
  }
  return query && query.length <= SEARCH_QUERY_MAX ? query : undefined
}

// Reverse the existing title/season and region checks. A station often files
// animation or documentaries under the broader movie or TV category.
export function matchRouteSubject(route: MediaItem, values: Normalized[]): Normalized | undefined {
  const raw = { vod_name: route.title, vod_year: route.year, type_name: route.genres[0], vod_area: route.region }
  const type = classifySourceType(raw.type_name ?? '')
  const matches = values.filter(({ item, kind, aliases }) => {
    if (type && type !== item.type && type !== kind) return false
    if (route.year && item.year && route.year !== item.year) return false
    const titles = [item.title]
    if (route.year && route.year === item.year) {
      if (item.originalTitle) titles.push(item.originalTitle)
      if (aliases) titles.push(...aliases)
    }
    return titles.some(title => {
      const match = matchRecord({ ...item, title, type: type ?? item.type }, raw)
      return match && !match.weak
    })
  })
  const dated = route.year ? matches.filter(({ item }) => item.year === route.year) : []
  const candidates = dated.length ? dated : matches
  return candidates.length === 1 ? candidates[0] : undefined
}

/** A search stays in memory. Only records referenced by history or favorites
 * travel with the corresponding user-state snapshot and its recovery backup. */
export class RouteLibrary {
  readonly results = new Map<string, RouteRecord>()
  private saved = new Map<string, RouteRecord>()
  private readonly removed = new MemoryCache<RouteRecord>(12, 96 * 1024)

  get(id: string) {
    const record = this.results.get(id) ?? this.saved.get(id) ?? this.removed.get(id)
    if (!record) throw new Error(extra.routeRecordMissing)
    return record
  }

  restore(encoded: string, state: UserState) {
    const records: unknown = JSON.parse(encoded).routeRecords
    if (!Array.isArray(records)) return
    const ids = new Set([...state.favorites, ...state.history.map(entry => entry.id)])
    for (const value of records.slice(0, ids.size)) {
      const { site, name, row } = configRow(value)
      if (typeof site !== 'string' || !/^[a-f0-9]{64}$/.test(site) || typeof name !== 'string') continue
      const record = routeRecord(site, name, configRow(row))
      if (record && ids.has(recordId(record))) this.saved.set(recordId(record), record)
    }
  }

  snapshot(state: UserState) {
    const keep = new Map<string, RouteRecord>()
    for (const id of [...state.favorites, ...state.history.map(entry => entry.id)]) {
      if (!isRouteId(id)) continue
      const record = this.results.get(id) ?? this.saved.get(id) ?? this.removed.get(id)
      if (record) keep.set(id, record)
    }
    return keep
  }

  commit(records: Map<string, RouteRecord>) {
    // Undo can restore a history entry or favorite after it leaves persistent storage.
    for (const [id, record] of this.saved) {
      if (!records.has(id)) this.removed.set(id, record, jsonBytes(record), 30_000)
    }
    this.saved = records
  }
}
