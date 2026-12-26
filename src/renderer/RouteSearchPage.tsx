import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fmt, t } from '../contract/copy'
import type { MediaItem } from '../contract/types'
import { extra } from '../copy.extra'
import type { RouteSearch, RouteSearchGroup } from '../shared/api'
import { EmptyState, ErrorState, Icon, MediaImage } from './components'
import { pageMemory } from './page-memory'
import { errorText, useNotify, useUser } from './state'

const BATCH = 36
const searchable = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s·・《》：:，,。！!？?\-—_]/g, '')
const countText = (n: number) => fmt(extra.routeCount, { n })

const RouteCard = memo(function RouteCard({ item }: { item: MediaItem }) {
  return <a className="route-card" href={'#/detail/' + item.id}>
    <div className="route-card__poster">
      <MediaImage src={item.poster} fallback={<Icon name="film" size="xl" />} />
      <span className="route-card__source">{item.routeName}</span>
    </div>
    <div className="route-card__body">
      <div className="route-card__title">{item.title}</div>
      <div className="route-card__meta">
        {item.year && <span>{item.year}</span>}
        {(item.status || item.genres[0]) && <span>{item.status || item.genres[0]}</span>}
      </div>
    </div>
  </a>
})

export function RouteSearchPage({ query, pageKey }: { query: string; pageKey: string }) {
  const { dispatch } = useUser()
  const notify = useNotify()
  const [memory] = useState(() => pageMemory.get(pageKey)?.routeSearch)
  const [selected, setSelected] = useState(memory?.selected ?? '')
  const [visible, setVisible] = useState(memory?.visible ?? BATCH)
  const [groups, setGroups] = useState<RouteSearchGroup[]>([])
  const [searching, setSearching] = useState(true)
  const [error, setError] = useState<unknown>()
  const request = useRef<AbortController | null>(null)
  const rail = useRef<HTMLDivElement>(null)
  const run = useCallback((action?: Parameters<RouteSearch>[3]) => {
    const signal = request.current?.signal
    if (!signal) return
    setError(undefined)
    void window.panda.data.searchRoutes!(query, signal, (next, pending) => {
      if (signal.aborted) return
      setGroups(next)
      setSearching(pending)
    }, action).catch(problem => { if (!signal.aborted) setError(problem) })
  }, [query])
  useEffect(() => {
    request.current = new AbortController()
    run()
    return () => request.current?.abort()
  }, [run])
  useEffect(() => { void dispatch({ type: 'search:add', query }).catch(problem => notify(errorText(problem))) }, [query, dispatch])
  const ready = groups.length > 0
  useLayoutEffect(() => {
    if (ready && rail.current && memory) rail.current.scrollTop = memory.railTop
  }, [ready, memory])
  const active = groups.find(group => group.key === selected)
  const choose = (key: string) => {
    setSelected(key)
    setVisible(BATCH)
    const viewport = rail.current?.closest('.scroll__viewport')
    if (viewport) viewport.scrollTop = 0
  }
  useLayoutEffect(() => {
    if (ready) pageMemory.saveRouteSearch(pageKey, { selected, visible, railTop: rail.current?.scrollTop ?? 0 })
  }, [pageKey, ready, selected, visible])

  const matches = useMemo(() => {
    const term = searchable(query) || query
    return groups.flatMap(group => group.items.filter(item => searchable(item.title).includes(term)))
  }, [groups, query])
  const items = active?.items ?? matches
  const pending = active ? active.status === 'loading' : searching
  const failed = active?.status === 'failed'
  const title = active?.name ?? extra.routeFilter
  const more = items.length > visible || (active?.more && !failed)
  const loadMore = () => {
    if (active && items.length <= visible) run({ more: active.key })
    setVisible(value => value + BATCH)
  }
  return <main className="page route-search">
    <h1 className="sr-only">{extra.routeSearch} · {query}</h1>
    {error ? <ErrorState error={error} retry={() => run()} /> : <div className="route-search__layout">
      <div className="route-search__rail" ref={rail} role="group" aria-label={extra.line}
        onScroll={event => pageMemory.saveRouteSearch(pageKey, { selected, visible, railTop: event.currentTarget.scrollTop })}>
        <button type="button" aria-pressed={!active} onClick={() => choose('')}>
          <span>{extra.routeFilter}</span><small>{countText(matches.length)}</small>
        </button>
        {groups.map(group => <button type="button" key={group.key} aria-pressed={active === group} onClick={() => choose(group.key)}>
          <span>{group.name}</span><small>{countText(group.items.length)}</small>
        </button>)}
      </div>
      <section className="route-search__results" aria-label={title}>
        <header className="route-search__head">
          <h2>{title}</h2>
          <span role="status">{pending && <span className="spinner spinner--sm" aria-label={extra.checkingSources} />}{fmt(extra.routeResultCount, { n: items.length })}</span>
        </header>
        {items.length || pending ? <div className="route-search__grid">
          {items.slice(0, visible).map(item => <RouteCard key={item.id} item={item} />)}
          {!items.length && Array.from({ length: 6 }, (_, i) => <div key={i} className="route-card__poster skel" />)}
        </div> : <EmptyState icon="search-x" text={ready ? extra.routeNoMatch : t.search.empty} />}
        {failed && <div className="route-search__retry" role="status">
          {extra.routeSearchFailed}
          <button type="button" className="text-btn" onClick={() => run({ retry: active.key })}>{t.action.retry}</button>
        </div>}
        {more && <button type="button" className="btn route-search__more" disabled={Boolean(active && pending)} onClick={loadMore}>{extra.routeSearchMore}</button>}
      </section>
    </div>}
  </main>
}
