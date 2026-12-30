import { useLayoutEffect, useRef, useState } from 'react'
import { fmt } from '../contract/copy'
import { extra } from '../copy.extra'
import type { CustomRoutesSnapshot } from '../shared/custom-routes'
import type { DrpyGroupSummary, DrpyRoutesSnapshot } from '../shared/drpy-routes'
import { dataAttr, Icon } from './components'
import { pageMemory } from './page-memory'
import { ROUTE_SETTINGS_PATH } from './router'
import { useRemote } from './state'

export function routeGroupCount(routes: CustomRoutesSnapshot, drpy: DrpyRoutesSnapshot) {
  const groups = [...routes.routes, ...drpy.groups.filter(group => group.kind !== 'builtin')]
  const states = groups.map(group => group.enabled)
  if (!routes.builtInRemoved) states.push(routes.builtInEnabled)
  if (!drpy.builtInRemoved) states.push(drpy.enabled)
  return fmt(extra.routeGroupCount, { on: states.filter(Boolean).length, total: states.length })
}

export function MobileRouteLink() {
  // Focus returns before the async snapshot resolves. Keep the description
  // from the manager for this mount only and always refresh both sources.
  const [returnCount] = useState(() => pageMemory.get('/settings')?.routeGroupCount)
  useLayoutEffect(() => {
    if (returnCount) pageMemory.saveRouteGroupCount(undefined)
  }, [returnCount])
  const { data, loading } = useRemote(async () => {
    const [routes, drpy] = await Promise.all([window.panda.routes.get(), window.panda.drpy.get()])
    return routeGroupCount(routes, drpy)
  }, [])
  return <a className="setrow route-settings__trigger" href={'#' + ROUTE_SETTINGS_PATH}
    aria-label={extra.routeManageTitle} aria-describedby="route-group-count"
    onClick={event => event.currentTarget.focus({ preventScroll: true })}>
    <span className="setrow__info">
      <span className="setrow__label">{extra.routeManageTitle}</span>
      <span className="setrow__hint" id="route-group-count">{data ?? (loading && returnCount ? returnCount : extra.routePurpose)}</span>
    </span>
    <Icon name="chevron-right" size="sm" />
  </a>
}

export function RouteSwitch({ name, enabled, disabled, toggle }: {
  name: string; enabled: boolean; disabled: boolean; toggle(): void
}) {
  return <button type="button" className="route-switch" role="switch" aria-checked={enabled}
    aria-label={name} disabled={disabled} onClick={toggle}>
    <span className="switch" data-checked={dataAttr(enabled)}><span className="switch__thumb" /></span>
  </button>
}

export function RouteFilter({ label, value, change }: {
  label: string; value: string; change(value: string): void
}) {
  const input = useRef<HTMLInputElement>(null)
  return <div className="route-filter">
    <Icon name="search" size="sm" />
    <input ref={input} type="search" className="route-settings__input" value={value} placeholder={label} aria-label={label}
      enterKeyHint="search" onKeyDown={event => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur()
      }} autoComplete="off" spellCheck={false} onChange={event => change(event.target.value)} />
    {value && <button type="button" className="icon-btn" aria-label={extra.routeClearFilter}
      onClick={() => { change(''); input.current?.focus() }}>
      <Icon name="close" size="sm" />
    </button>}
  </div>
}

export interface RouteEntry {
  key: string
  name: string
  script?: boolean
  enabled: boolean
  note: string
  view(): void
  toggle(): void
}

export function RouteMark({ script = false }: { script?: boolean }) {
  return <span className="route-mark" data-script={dataAttr(script)} aria-hidden="true">
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {script ? <path d="m6.5 7-5 5 5 5M17.5 7l5 5-5 5M14 4 10 20" />
        : <>
            <rect x="2.25" y="3.5" width="19.5" height="14" rx="4" />
            <path d="M7 21h10" />
            <path d="M10 7.3v6.4l5.3-3.2z" fill="currentColor" strokeWidth="1.25" />
          </>}
    </svg>
  </span>
}

export function scriptNote(groups: DrpyGroupSummary[], enabled: boolean) {
  const sites = groups.flatMap(group => group.sites)
  const on = sites.filter(site => site.enabled).length
  if (enabled && !on) return extra.routeNoSitesOn
  const group = groups[0]
  if (group?.kind === 'local') return extra.routeLocalScript
  if (group?.kind === 'remote') return extra.routeRemoteScript
  return enabled ? fmt(extra.routeSiteCount, { on, total: sites.length }) : extra.routeSwitchOff
}

function NoImports() {
  return <div className="route-placeholder">
    <p>{extra.routeMineEmpty}</p>
    <p className="route-note">{extra.routeMineHint}</p>
  </div>
}

export function MobileRouteList({ defaults, imports, restored, ready, busy, added, query, search }: {
  defaults: RouteEntry[]
  imports: RouteEntry[]
  restored: { name: string; restore(): void }[]
  ready: boolean
  busy: boolean
  added?: string
  query: string
  search(query: string): void
}) {
  const canSearch = imports.length > 5 || Boolean(query)
  const visible = canSearch ? imports.filter(entry => entry.name.toLowerCase().includes(query.trim().toLowerCase())) : imports
  const list = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [query])
  const entries = [...defaults, ...imports]
  const row = (entry: RouteEntry) => {
    const fresh = entry.key === added
    const title = entry.key === 'drpy' ? extra.customRouteAddDrpy : entry.key === 'built-in' ? extra.routeCatalog : entry.name
    return <li className="route-entry" data-added={dataAttr(fresh)} key={entry.key}>
      <button type="button" className="route-entry__open" disabled={busy}
        aria-label={fmt(extra.customRouteViewNamed, { name: entry.name })} onClick={entry.view}>
        <RouteMark script={entry.script} />
        <span className="route-entry__copy">
          <span className="route-settings__name">{title}</span>
          {fresh
            ? <span className="route-note" role="status">{entry.enabled ? extra.routeAddedOn : extra.routeAddedOff}</span>
            : <span className="route-note">{entry.enabled ? entry.note : extra.routeSwitchOff}</span>}
        </span>
        <Icon name="chevron-right" size="sm" />
      </button>
      <RouteSwitch name={entry.name} enabled={entry.enabled} disabled={busy} toggle={entry.toggle} />
    </li>
  }
  return <div className="route-overview">
    {ready && entries.length > 0 && !entries.some(entry => entry.enabled) &&
      <p className="route-advice" role="status">{extra.routeOffHelp}</p>}
    <div className="route-columns">
      {(defaults.length > 0 || restored.length > 0) && <section className="route-defaults">
        <div className="route-section-head">
          <h2 className="route-section-title">{extra.routeBuiltIns}</h2>
        </div>
        {defaults.length > 0 && <ul className="route-group">{defaults.map(row)}</ul>}
        {restored.length > 0 && <div className="route-restore">
          {restored.map(item => <button type="button" className="btn btn--ghost" key={item.name}
            disabled={busy} onClick={item.restore}><Icon name="refresh" size="sm" />{fmt(extra.routeRestore, { name: item.name })}</button>)}
          <p className="route-note">{extra.routeRestoreHelp}</p>
        </div>}
      </section>}
      <section className="route-personal">
        <div className="route-section-head">
          <h2 className="route-section-title">{extra.routeMine}</h2>
          {imports.length > 0 && <span className="route-note" role="status">{fmt(extra.routeCount, { n: visible.length })}</span>}
        </div>
        {canSearch && <RouteFilter label={extra.routeImportSearch} value={query} change={search} />}
        {visible.length > 0 ? <ul className="route-group route-imports" ref={list} aria-label={extra.routeMine}>{visible.map(row)}</ul>
          : ready && (imports.length ? <p className="route-note">{extra.routeNoMatchFilter}</p> : <NoImports />)}
      </section>
    </div>
  </div>
}
