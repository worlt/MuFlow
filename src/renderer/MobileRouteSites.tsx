import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { fmt } from '../contract/copy'
import { extra } from '../copy.extra'
import type { RouteLatencyResult } from '../shared/custom-routes'
import { dataAttr, Icon } from './components'
import { RouteFilter, RouteMark, RouteSwitch } from './MobileRouteList'
import { useBackHandler } from './router'
import { errorText } from './state'

interface Site {
  id: string
  name: string
  enabled: boolean
}

export interface SiteSelection {
  picked?: Set<string>
  pick(next?: Set<string>): void
}

interface SiteProps {
  name?: string
  script?: boolean
  selection?: SiteSelection
  enabled: boolean
  sites: Site[]
  busy: boolean
  toggle(): void
  setSite(id: string, enabled: boolean): void
  setMany?(ids: string[], enabled: boolean): Promise<boolean>
  probe?(): Promise<RouteLatencyResult[]>
  readOnlySites?: boolean
  children?: ReactNode
}

function Measurement({ result }: { result?: RouteLatencyResult }) {
  if (!result) return null
  const tier = !result.ok ? 'fail' : (result.ms ?? 0) < 800 ? 'fast' : 'slow'
  return <span className="route-settings__latency" data-tier={tier}>
    {result.ok ? result.ms + ' ms' : result.status === 'timeout' ? extra.customRouteLatencyTimeout : extra.routeFilterFailed}
  </span>
}

export function MobileRouteSites({ name, script, selection, enabled, sites, busy, toggle, setSite, setMany, probe, readOnlySites, children }: SiteProps) {
  const [results, setResults] = useState<Map<string, RouteLatencyResult>>()
  const [testing, setTesting] = useState(false)
  const [problem, setProblem] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const picked = selection?.picked
  const [saved, setSaved] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const selectButton = useRef<HTMLButtonElement>(null)
  const allButton = useRef<HTMLButtonElement>(null)
  const selecting = !!picked
  const restoreFocus = useRef(false)
  useBackHandler(selecting, () => { if (!busy) selection?.pick() })
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [filter, query, results])
  useLayoutEffect(() => {
    if (selecting) allButton.current?.focus({ preventScroll: true })
    else if (restoreFocus.current) selectButton.current?.focus({ preventScroll: true })
    restoreFocus.current = selecting
  }, [selecting])

  const test = async () => {
    if (!probe || testing) return
    setTesting(true)
    setProblem('')
    setSaved('')
    try {
      const measured = await probe()
      setResults(new Map(measured.map(result => [result.id, result])))
    } catch (error) {
      setProblem(errorText(error))
    } finally {
      setTesting(false)
    }
  }
  const on = sites.filter(site => site.enabled).length
  const failed = sites.filter(site => results?.get(site.id)?.ok === false).length
  const ok = sites.filter(site => results?.get(site.id)?.ok).length
  const filters = [
    ['all', extra.routeFilterAll], ['on', extra.routeSwitchOn], ['off', extra.routeSwitchOff],
    ...(results ? [['failed', extra.routeFilterFailed]] : []),
  ]
  const search = query.trim().toLowerCase()
  const visible = sites.filter(site => site.name.toLowerCase().includes(search) &&
    (filter === 'all' || (filter === 'failed' ? results?.get(site.id)?.ok === false : site.enabled === (filter === 'on'))))
  if (results) {
    const latency = (id: string) => {
      const result = results.get(id)
      return result?.ok ? result.ms ?? Infinity : Infinity
    }
    visible.sort((a, b) => latency(a.id) - latency(b.id))
  }

  // Searching, filtering and re-testing resume on exit. A selection can never include hidden rows.
  const selected = visible.filter(site => picked?.has(site.id))
  const all = visible.length > 0 && selected.length === visible.length
  const scope = [filters.find(([key]) => key === filter)?.[1], query.trim()].filter(Boolean).join(' · ')
  const batchAction = (value: boolean) => {
    const ids = selected.filter(site => site.enabled !== value).map(site => site.id)
    const apply = async () => {
      if (!ids.length || !setMany || busy) return
      if (await setMany(ids, value)) {
        selection?.pick()
        setSaved(fmt(value ? extra.routeBatchEnabled : extra.routeBatchDisabled, { count: ids.length }))
      }
    }
    return <button type="button" className="btn" disabled={busy || !ids.length} onClick={() => void apply()}>
      {fmt(value ? extra.routeBatchOn : extra.routeBatchOff, { count: ids.length })}
    </button>
  }
  const reset = () => {
    setFilter('all')
    setQuery('')
    setSaved('')
  }
  const groupNote = !enabled ? extra.routeGroupOff : sites.length && !on ? extra.routeChooseSite
    : fmt(extra.routeSiteCount, { on, total: sites.length })
  return <div className="route-sites" data-long={dataAttr(sites.length > 5)}>
    <div className="route-controls">
      {picked ? <div className="route-selection">
        <div>
          <h2 aria-live="polite">{fmt(extra.routePicked, { count: selected.length, total: visible.length })}</h2>
          <p className="route-note">{scope}</p>
        </div>
        <button type="button" ref={allButton} disabled={busy || !visible.length}
          onClick={() => selection?.pick(new Set(all ? [] : visible.map(site => site.id)))}>
          {all ? extra.routeUnpickAll : fmt(extra.routePickAll, { count: visible.length })}
        </button>
      </div> : <div className="route-sites__head">
        <RouteMark script={script} />
        <div>
          <h2 className="route-settings__name">{name ?? extra.routeSwitchGroup}</h2>
          <p className="route-note" role="status">{groupNote}</p>
        </div>
        <RouteSwitch name={extra.routeSwitchGroup} enabled={enabled} disabled={busy}
          toggle={() => { setSaved(''); toggle() }} />
      </div>}
      {!picked && <>
        {sites.length > 5 && <RouteFilter label={extra.routeSiteSearch} value={query}
          change={value => { setSaved(''); setQuery(value) }} />}
        {problem ? <p className="route-settings__feedback route-settings__feedback--error" role="alert">{problem}</p>
          : (saved || results) && <p className="route-note route-test" role="status">
            {saved || fmt(extra.routeTestSummary, { ok, failed })}
          </p>}
        {sites.length > 1 && <div className="route-filters">
          {filters.map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} disabled={busy}
            onClick={() => { setSaved(''); setFilter(value) }}>{label}</button>)}
        </div>}
      </>}
    </div>
    <div className="route-site-frame" ref={list}>
      {visible.length ? <ul className="route-group--sites">
        {visible.map(site => {
          const checked = picked?.has(site.id)
          const label = <span className="route-entry__copy">
            <span className="route-settings__name">{site.name}</span>
            <Measurement result={results?.get(site.id)} />
          </span>
          return <li className="route-site" key={site.id} data-picked={dataAttr(checked)}>
            {picked ? <label>
              <input type="checkbox" className="route-settings__checkbox" aria-label={site.name} disabled={busy} checked={checked}
                onChange={() => {
                  const next = new Set(picked)
                  if (checked) next.delete(site.id)
                  else next.add(site.id)
                  selection?.pick(next)
                }} />
              <span className="route-tick"><Icon name="check" size="sm" /></span>
              {label}
              <span className="route-note">{site.enabled ? extra.routeSwitchOn : extra.routeSwitchOff}</span>
            </label> : <>
              {label}
              {readOnlySites
                ? <span className="route-note">{site.enabled ? extra.routeSwitchOn : extra.routeSwitchOff}</span>
                : <RouteSwitch name={site.name} enabled={site.enabled} disabled={!enabled || busy}
                    toggle={() => { setSaved(''); setSite(site.id, !site.enabled) }} />}
            </>}
          </li>
        })}
      </ul> : <div className="route-empty">
        <p className="route-note" role="status">{sites.length ? extra.routeNoMatchFilter : extra.customRouteBuiltInEmpty}</p>
        {sites.length > 0 && <button type="button" className="btn btn--ghost" onClick={reset}>{extra.routeClearFilter}</button>}
      </div>}
    </div>
    <div className="route-bottom">
      {picked ? <>
        <p className="route-note">{extra.routeBatchHint}</p>
        <div className="route-batch">{batchAction(true)}{batchAction(false)}</div>
      </> : <>
        {enabled && sites.length > 0 && (probe || setMany) && <div className="route-tools">
          {probe && <button type="button" disabled={busy || testing} onClick={() => void test()} aria-busy={testing}>
            <Icon name="speed" />{testing ? extra.customRouteTestingLatency : results ? extra.routeRetest : extra.routeTestHint}
          </button>}
          {setMany && <button type="button" ref={selectButton} disabled={busy || testing || !visible.length}
            onClick={() => { setSaved(''); selection?.pick(new Set()) }}>
            <span className="route-tick"><Icon name="check" size="sm" /></span>{extra.routeBatch}
          </button>}
        </div>}
        {children}
      </>}
    </div>
  </div>
}
