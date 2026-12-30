import { Dialog } from '@base-ui/react/dialog'
import { memo, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { fmt, t } from '../contract/copy'
import { extra } from '../copy.extra'
import type { BuiltInSourceInfo, CustomRoutesSnapshot, RouteLatencyResult } from '../shared/custom-routes'
import type { DrpyGroupSummary, DrpyRoutesSnapshot } from '../shared/drpy-routes'
import { MAX_ROUTE_BYTES, MAX_ROUTE_NAME } from '../shared/custom-route-constants'
import { inspectDrpyScript } from '../shared/drpy-script'
import { ErrorState, Icon, Spinner, Tabs } from './components'
import { isMobilePlatform } from './device'
import { mobileReturn } from './mobile-return'
import { pageMemory } from './page-memory'
import { back as leavePage, dismissBackLayer, onRouteLeave, useBackHandler } from './router'
import { errorText, useConfirm, useRemote } from './state'
import { MobileRouteList, RouteMark, RouteSwitch, routeGroupCount, scriptNote, type RouteEntry } from './MobileRouteList'
import { MobileRouteSites, type SiteSelection } from './MobileRouteSites'
import type { CloudDriveState } from '../shared/cloud-drives'

type RouteView =
  | { kind: 'list' | 'builtIn' | 'add' | 'drpy' | 'removeBuiltIn' | 'removeDrpyBuiltIn' }
  | { kind: 'detail' | 'edit' | 'remove' | 'plugins' | 'cloud' | 'drpyDetail' | 'drpyRemove'; id: string }

const titles: Record<RouteView['kind'], string> = {
  list: extra.routeManageTitle,
  builtIn: extra.customRouteBuiltIn,
  removeBuiltIn: extra.customRouteRemove,
  removeDrpyBuiltIn: extra.drpyRemove,
  detail: extra.customRouteDetail,
  add: extra.customRouteAddTitle,
  edit: extra.customRouteEditTitle,
  remove: extra.customRouteRemove,
  plugins: extra.tvBoxPlugins,
  cloud: extra.cloudDriveLogin,
  drpy: extra.drpyViewTitle,
  drpyDetail: extra.drpyDetailTitle,
  drpyRemove: extra.drpyRemove,
}

export const RouteSettings = memo(function RouteSettings() {
  const routes = window.panda.routes
  const drpy = window.panda.drpy
  const mobile = isMobilePlatform(window.panda.app.platform)
  const confirm = useConfirm()
  const [picked, setPicked] = useState<Set<string>>()
  const [added, setAdded] = useState<string>()
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [knownSources, setKnownSources] = useState<BuiltInSourceInfo[]>()
  const [showProgress, setShowProgress] = useState(false)
  const listPosition = useRef(0)
  const tvBoxEnabled = Boolean(routes.add)
  const [open, setOpen] = useState(mobile)
  const [view, setView] = useState<RouteView>({ kind: 'list' })
  const [updated, setUpdated] = useState<CustomRoutesSnapshot>()
  const [drpyUpdated, setDrpyUpdated] = useState<DrpyRoutesSnapshot>()
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const initial = useRemote(() => routes.get(), [])
  const initialDrpy = useRemote(() => drpy.get(), [])
  const snapshot = updated ?? initial.data
  const drpySnapshot = drpyUpdated ?? initialDrpy.data
  const selected = 'id' in view ? snapshot?.routes.find(route => route.id === view.id) : undefined
  const selectedDrpy = 'id' in view ? drpySnapshot?.groups.find(group => group.id === view.id) : undefined
  const configId = view.kind === 'detail' || view.kind === 'edit' ? view.id : undefined
  const config = useRemote(() => configId && routes.config ? routes.config(configId) : Promise.resolve(''), [configId], false, configId ?? '')
  const drpyConfigId = view.kind === 'drpyDetail' ? view.id : undefined
  const drpyConfig = useRemote(() => drpyConfigId ? drpy.config(drpyConfigId) : Promise.resolve(''), [drpyConfigId], false, drpyConfigId ?? '')
  const viewKey = view.kind + ('id' in view ? ':' + view.id : '')

  const navigate = (next: RouteView) => {
    if (view.kind === 'list') listPosition.current = body.current?.querySelector('.route-imports')?.scrollTop ?? 0
    setError('')
    setNotice('')
    setAdded(undefined)
    setPicked(undefined)
    setView(next)
  }
  const returnToParent = () => {
    if (view.kind === 'cloud') navigate({ kind: 'plugins', id: view.id })
    else if (view.kind === 'edit' || view.kind === 'remove' || view.kind === 'plugins') navigate({ kind: 'detail', id: view.id })
    else if (view.kind === 'drpyRemove') navigate({ kind: 'drpyDetail', id: view.id })
    else if (view.kind === 'removeBuiltIn') navigate({ kind: 'builtIn' })
    else if (view.kind === 'removeDrpyBuiltIn') navigate({ kind: 'drpy' })
    else if (view.kind === 'list') {
      if (mobile) leavePage('/settings')
      else setOpen(false)
    } else navigate({ kind: 'list' })
  }
  const back = () => {
    // Leaving the manager uses the router's own transition.
    if (mobile && view.kind !== 'list') mobileReturn(returnToParent)
    else returnToParent()
  }

  useBackHandler(open, () => { if (!status) back() })

  // Most local switch writes finish in a frame. Keep the controls still during those writes.
  useEffect(() => {
    if (!mobile || !status) { setShowProgress(false); return }
    const timer = setTimeout(() => setShowProgress(true), 250)
    return () => clearTimeout(timer)
  }, [mobile, status])

  useEffect(() => {
    if (!mobile) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented || document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      event.preventDefault()
      dismissBackLayer()
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [mobile])

  useLayoutEffect(() => {
    if (!open) return
    if (body.current) {
      body.current.scrollTop = 0
      const imports = body.current.querySelector('.route-imports')
      if (imports) imports.scrollTop = listPosition.current
      body.current.querySelector('[data-added]')?.scrollIntoView({ block: 'nearest' })
    }
    heading.current?.focus({ preventScroll: true })
  }, [open, viewKey])

  const changeRoutes = async (operation: () => Promise<CustomRoutesSnapshot>, next?: RouteView, message: string = extra.customRouteWorking) => {
    if (status) return
    setError('')
    setNotice('')
    setAdded(undefined)
    setStatus(message)
    try {
      const result = await operation()
      setUpdated(result)
      if (next) {
        if (next.kind === 'detail') config.reload()
        navigate(next)
        if (mobile && view.kind === 'add') {
          setQuery('')
          const entry = result.routes.find(item => !snapshot?.routes.some(route => route.id === item.id))
          if (entry) setAdded(entry.id)
          else setNotice(extra.routeUpdated)
        }
        if (view.kind === 'edit') {
          if (selected?.name !== result.routes.find(item => item.id === view.id)?.name) setQuery('')
          setNotice(extra.customRouteChanged)
        }
      }
      return true
    } catch (problem) {
      setError(errorText(problem))
    } finally {
      setStatus('')
    }
  }

  const changeDrpy = async (operation: () => Promise<DrpyRoutesSnapshot>, next?: RouteView, message: string = extra.customRouteWorking, reloadConfig = false) => {
    if (status) return
    setError('')
    setNotice('')
    setAdded(undefined)
    setStatus(message)
    try {
      const result = await operation()
      setDrpyUpdated(result)
      if (reloadConfig) {
        drpyConfig.reload()
        setNotice(extra.routeUpdated)
      }
      if (next) navigate(next)
      if (mobile && view.kind === 'add') {
        const entry = result.groups.find(item => item.kind !== 'builtin' && !drpySnapshot?.groups.some(group => group.id === item.id))
        setQuery('')
        if (entry) setAdded(entry.id)
        else setNotice(extra.routeUpdated)
      }
    } catch (problem) {
      setError(errorText(problem))
    } finally {
      setStatus('')
    }
  }
  const restoreAllBuiltIn = async () => {
    if (status) return
    setError('')
    setStatus(extra.customRouteWorking)
    try {
      const [nextRoutes, nextDrpy] = await Promise.all([
        snapshot?.builtInRemoved && routes.restoreBuiltIn ? routes.restoreBuiltIn() : Promise.resolve(undefined),
        drpySnapshot?.builtInRemoved && drpy.restoreBuiltIn ? drpy.restoreBuiltIn() : Promise.resolve(undefined),
      ])
      if (nextRoutes) setUpdated(nextRoutes)
      if (nextDrpy) setDrpyUpdated(nextDrpy)
    } catch (problem) {
      setError(errorText(problem))
    } finally {
      setStatus('')
    }
  }
  const hasRemovedBuiltIn = Boolean(snapshot?.builtInRemoved || drpySnapshot?.builtInRemoved)
  const busy = Boolean(status)
  const defaults: RouteEntry[] = []
  const imports: RouteEntry[] = []
  const removed = []
  if (drpySnapshot && !drpySnapshot.builtInRemoved) defaults.push({
    key: 'drpy', script: true, name: extra.drpyLine, enabled: drpySnapshot.enabled,
    note: scriptNote(drpySnapshot.groups.filter(group => group.kind === 'builtin'), drpySnapshot.enabled),
    view: () => navigate({ kind: 'drpy' }),
    toggle: () => void changeDrpy(() => drpy.setEnabled(!drpySnapshot.enabled)),
  })
  if (snapshot && !snapshot.builtInRemoved) {
    const active = knownSources?.filter(source => !snapshot.disabledBuiltInKeys?.includes(source.key)).length
    defaults.push({
      key: 'built-in', name: extra.customRouteBuiltIn, enabled: snapshot.builtInEnabled,
      note: active === 0 ? extra.routeNoSitesOn : knownSources && active !== undefined
        ? fmt(extra.routeSiteCount, { on: active, total: knownSources.length }) : extra.routeBuiltInHint,
      view: () => navigate({ kind: 'builtIn' }),
      toggle: () => void changeRoutes(() => routes.setEnabled(null, !snapshot.builtInEnabled)),
    })
  }
  if (drpySnapshot?.builtInRemoved && drpy.restoreBuiltIn) removed.push({
    name: extra.drpyLine, restore: () => void changeDrpy(() => drpy.restoreBuiltIn!()),
  })
  if (snapshot?.builtInRemoved && routes.restoreBuiltIn) removed.push({
    name: extra.customRouteBuiltIn, restore: () => void changeRoutes(() => routes.restoreBuiltIn!()),
  })
  for (const group of drpySnapshot?.groups ?? []) {
    if (group.kind === 'builtin') continue
    imports.push({
      key: group.id, script: true, name: group.name, enabled: group.enabled, note: scriptNote([group], group.enabled),
      view: () => navigate({ kind: 'drpyDetail', id: group.id }),
      toggle: () => void changeDrpy(() => drpy.setGroupEnabled(group.id, !group.enabled)),
    })
  }
  if (tvBoxEnabled) for (const route of snapshot?.routes ?? []) {
    const child = route.children.find(entry => entry.url === route.childUrl)
    imports.push({
      key: route.id, name: route.name, enabled: route.enabled,
      note: child ? fmt(extra.routeCurrentChild, { name: child.name })
        : route.children.length ? extra.routeChooseChild : extra.customRouteAddRegular,
      view: () => navigate({ kind: 'detail', id: route.id }),
      toggle: () => void changeRoutes(() => routes.setEnabled(route.id, !route.enabled)),
    })
  }
  const ready = !!snapshot && !!drpySnapshot
  const groupCount = mobile && ready ? routeGroupCount(snapshot, drpySnapshot) : undefined
  useLayoutEffect(() => {
    if (!mobile) return
    return onRouteLeave(() => {
      if (location.hash === '#/settings') pageMemory.saveRouteGroupCount(busy ? undefined : groupCount)
    })
  }, [mobile, busy, groupCount])
  const messages = <>
    {status && <p className="route-settings__feedback setrow__value" role="status">{status}</p>}
    {notice && mobile && <p className="route-settings__feedback" role="status">{notice}</p>}
    {error && <p className="route-settings__feedback route-settings__feedback--error" role="alert">{error}</p>}
    {mobile && error === extra.customRouteFormat && <p className="route-note">{extra.routeCheckInput}</p>}
  </>
  const feedback = mobile ? null : messages

  // Keep the current detail mounted while confirming so Cancel preserves the list and probe results.
  let removal: { name: string; builtIn: boolean; run(): Promise<unknown> } | undefined
  if (view.kind === 'builtIn' && routes.removeBuiltIn) {
    removal = { name: extra.customRouteBuiltIn, builtIn: true, run: () => changeRoutes(() => routes.removeBuiltIn!(), { kind: 'list' }) }
  } else if (view.kind === 'drpy' && drpy.removeBuiltIn) {
    removal = { name: extra.drpyLine, builtIn: true, run: () => changeDrpy(() => drpy.removeBuiltIn!(), { kind: 'list' }) }
  } else if (view.kind === 'detail' && selected && routes.remove) {
    removal = { name: selected.name, builtIn: false, run: () => changeRoutes(() => routes.remove!(selected.id), { kind: 'list' }) }
  } else if (view.kind === 'drpyDetail' && selectedDrpy) {
    removal = { name: selectedDrpy.name, builtIn: false, run: () => changeDrpy(() => drpy.remove(selectedDrpy.id), { kind: 'list' }) }
  }
  const requestRemoval = async () => {
    if (!removal || busy) return
    const { name, builtIn, run } = removal
    if (await confirm({
      title: fmt(builtIn ? extra.routeBuiltInRemoval : extra.customRouteRemoveConfirm, { name }),
      description: builtIn ? extra.routeRemovalHelp : extra.routeRemoveHelp,
      confirm: builtIn ? extra.routeRemoveGroup : extra.customRouteRemoveShort,
      danger: true,
    })) await run()
  }
  const Description = Dialog.Description
  const content = <div className="route-settings__body" ref={body} onInput={() => { if (error) setError('') }}>
    {view.kind === 'list' && <>
      {((initialDrpy.loading && !drpySnapshot) || (initial.loading && !snapshot)) && <Spinner />}
      {Boolean(initialDrpy.error) && !drpySnapshot && <ErrorState error={initialDrpy.error} retry={initialDrpy.reload} />}
      {Boolean(initial.error) && !snapshot && <ErrorState error={initial.error} retry={initial.reload} />}
      {mobile ? <MobileRouteList defaults={defaults} imports={imports} restored={removed} ready={ready}
        busy={busy} added={added} query={query} search={setQuery} />
        : [...defaults, ...imports].map(({ key, name, enabled, view, toggle }) => <div className="setrow" key={key}>
          <span className="setrow__label route-settings__name">{name}</span>
          <div className="route-settings__actions">
            <button type="button" className="btn btn--sm btn--ghost" disabled={busy}
              aria-label={fmt(extra.customRouteViewNamed, { name })} onClick={view}>{extra.customRouteView}</button>
            <button type="button" className="btn btn--sm" disabled={busy}
              aria-label={fmt(enabled ? extra.customRouteDisableNamed : extra.customRouteEnableNamed, { name })}
              onClick={toggle}>{enabled ? extra.customRouteDisable : extra.customRouteEnable}</button>
          </div>
        </div>)}
      {!mobile && hasRemovedBuiltIn && <div className="route-settings__restore">
        {snapshot?.builtInRemoved && drpySnapshot?.builtInRemoved && !snapshot.routes.length &&
          !drpySnapshot.groups.some(group => group.kind !== 'builtin') &&
          <p className="setrow__value">{extra.customRouteAllBuiltInRemoved}</p>}
        <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={() => void restoreAllBuiltIn()}>
          {extra.customRouteBuiltInRestore}
        </button>
      </div>}
      {feedback}
    </>}
    {view.kind === 'builtIn' && <BuiltInSources
      snapshot={snapshot} busy={busy} feedback={feedback}
      onLoaded={setKnownSources}
      selection={{ picked, pick: next => { setError(''); setPicked(next) } }}
      onGroupToggle={() => void changeRoutes(() => routes.setEnabled(null, !snapshot?.builtInEnabled))}
      onBatch={async (keys, enabled) => Boolean(await changeRoutes(() => routes.setBuiltInSourcesEnabled!(keys, enabled)))}
      onToggleSource={(key, enabled) => void changeRoutes(() => routes.setBuiltInSourceEnabled!(key, enabled))}
      onDisableMany={keys => void changeRoutes(async () => {
        let latest = snapshot!
        for (const key of keys) latest = await routes.setBuiltInSourceEnabled!(key, false)
        return latest
      })}
      onRemoveBuiltIn={routes.removeBuiltIn ? () => navigate({ kind: 'removeBuiltIn' }) : undefined} />}
    {view.kind === 'removeBuiltIn' && <div className="route-settings__form">
      <Description className="dialog__desc">{fmt(extra.customRouteBuiltInRemoveConfirm, { name: extra.customRouteBuiltIn })}</Description>
      {feedback}
      <div className="dialog__actions">
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={back}>{t.action.cancel}</button>
        <button type="button" className="btn btn--danger" disabled={busy}
          onClick={() => void changeRoutes(() => routes.removeBuiltIn!(), { kind: 'list' })}>{extra.customRouteRemoveShort}</button>
      </div>
    </div>}
    {view.kind === 'drpy' && <DrpyView snapshot={drpySnapshot} loading={initialDrpy.loading} error={initialDrpy.error}
      retry={initialDrpy.reload} busy={busy} feedback={feedback}
      onGroupToggle={() => void changeDrpy(() => drpy.setEnabled(!drpySnapshot?.enabled))}
      onSiteEnabled={(id, enabled) => void changeDrpy(() => drpy.setSiteEnabled(id, enabled))}
      onRemoveBuiltIn={drpy.removeBuiltIn ? () => navigate({ kind: 'removeDrpyBuiltIn' }) : undefined} />}
    {view.kind === 'removeDrpyBuiltIn' && <div className="route-settings__form">
      <Description className="dialog__desc">{fmt(extra.customRouteBuiltInRemoveConfirm, { name: extra.drpyLine })}</Description>
      {feedback}
      <div className="dialog__actions">
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={back}>{t.action.cancel}</button>
        <button type="button" className="btn btn--danger" disabled={busy}
          onClick={() => void changeDrpy(() => drpy.removeBuiltIn!(), { kind: 'list' })}>{extra.drpyRemove}</button>
      </div>
    </div>}
    {view.kind === 'drpyDetail' && selectedDrpy && <DrpyDetail group={selectedDrpy}
      loading={drpyConfig.loading} error={drpyConfig.error} retry={drpyConfig.reload} data={drpyConfig.data}
      busy={busy} feedback={feedback}
      onGroupEnabled={(id, enabled) => void changeDrpy(() => drpy.setGroupEnabled(id, enabled))}
      onSiteEnabled={(id, enabled) => void changeDrpy(() => drpy.setSiteEnabled(id, enabled))}
      onRefresh={id => void changeDrpy(() => drpy.refresh(id), undefined, extra.routeRefreshing, true)}
      onRemove={id => navigate({ kind: 'drpyRemove', id })} />}
    {view.kind === 'add' && <RouteAdd clearError={() => setError('')} regular={tvBoxEnabled} busy={busy} feedback={feedback} cancel={back}
      saveRoutes={(name, input) => void changeRoutes(() => routes.add!(name, input), { kind: 'list' }, extra.customRouteImporting)}
      saveDrpy={(name, input) => void changeDrpy(() => drpy.upload(name, input), { kind: 'list' }, extra.customRouteImporting)} />}
    {view.kind === 'drpyRemove' && selectedDrpy && <div className="route-settings__form">
      <Description className="dialog__desc">{fmt(extra.drpyRemoveConfirm, { name: selectedDrpy.name })}</Description>
      {feedback}
      <div className="dialog__actions">
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={back}>{t.action.cancel}</button>
        <button type="button" className="btn btn--danger" disabled={busy}
          onClick={() => void changeDrpy(() => drpy.remove(selectedDrpy.id), { kind: 'list' })}>{extra.drpyRemove}</button>
      </div>
    </div>}
    {view.kind === 'detail' && selected && mobile && <MobileRouteSites name={selected.name} enabled={selected.enabled}
      sites={selected.sources.map(source => ({ id: source.key, name: source.name, enabled: source.enabled }))}
      busy={busy} toggle={() => void changeRoutes(() => routes.setEnabled(selected.id, !selected.enabled))}
      setSite={() => {}} readOnlySites
      probe={routes.probeRoute ? () => routes.probeRoute!(selected.id) : undefined}>
      {selected.children.length > 0 && <label>{extra.customRouteChildLabel}
        <select className="route-settings__input" value={selected.childUrl ?? ''} disabled={busy}
          onChange={event => {
            const url = event.target.value
            void changeRoutes(() => routes.selectChild!(selected.id, url))
          }}>
          <option value="" disabled>{extra.customRouteChild}</option>
          {selected.children.map(child => <option value={child.url} key={child.url}>{child.name}</option>)}
        </select>
      </label>}
      {selected.children.length > 0 && <p className="route-note">{extra.routeChildHint}</p>}
      {!config.loading && config.data !== undefined && <details className="route-config">
        <summary>{extra.routeConfigDetails}</summary>
        <label>{extra.customRouteConfig}
          <textarea className="route-settings__input" value={config.data} readOnly rows={4} spellCheck={false} />
        </label>
      </details>}
      {config.loading && <Spinner />}
      {Boolean(config.error) && <ErrorState error={config.error} retry={config.reload} />}
      {feedback}
      <div className="route-bottom__actions">
        {routes.plugins && <button type="button" className="btn btn--ghost" disabled={busy}
          onClick={() => navigate({ kind: 'plugins', id: selected.id })}>{extra.tvBoxPlugins}</button>}
        <button type="button" className="btn btn--primary" disabled={busy || config.loading || config.data === undefined}
          onClick={() => navigate({ kind: 'edit', id: selected.id })}>{extra.customRouteEdit}</button>
      </div>
    </MobileRouteSites>}
    {view.kind === 'detail' && selected && !mobile && <div className="route-settings__form">
      <div className="route-sites__head">
        {mobile && <RouteMark />}
        <div>
          <h2 className="route-settings__name">{selected.name}</h2>
          <p className="route-note">{selected.enabled ? extra.routeSwitchOn : extra.routeSwitchOff}</p>
        </div>
        <RouteSwitch name={selected.name} enabled={selected.enabled} disabled={busy}
          toggle={() => void changeRoutes(() => routes.setEnabled(selected.id, !selected.enabled))} />
      </div>
      {config.loading && <Spinner />}
      {Boolean(config.error) && <ErrorState error={config.error} retry={config.reload} />}
      {selected.children.length > 0 && <label>{extra.customRouteChildLabel}
        <select className="route-settings__input" value={selected.childUrl ?? ''} disabled={busy}
          onChange={event => {
            const url = event.target.value
            void changeRoutes(() => routes.selectChild!(selected.id, url))
          }}>
          <option value="" disabled>{extra.customRouteChild}</option>
          {selected.children.map(child => <option value={child.url} key={child.url}>{child.name}</option>)}
        </select>
      </label>}
      {selected.children.length > 0 && <p className="route-note">{extra.routeChildHint}</p>}
      {!config.loading && config.data !== undefined && <details className="route-config">
        <summary>{extra.routeConfigDetails}</summary>
        <label>{extra.customRouteConfig}
          <textarea className="route-settings__input" value={config.data} readOnly rows={4} spellCheck={false} />
        </label>
      </details>}
      {feedback}
      <div className="dialog__actions route-settings__detail-actions">
        {routes.plugins && <button type="button" className="btn btn--ghost" disabled={busy}
          onClick={() => navigate({ kind: 'plugins', id: selected.id })}>{extra.tvBoxPlugins}</button>}
        <button type="button" className="btn btn--primary" disabled={busy || config.loading || config.data === undefined}
          onClick={() => navigate({ kind: 'edit', id: selected.id })}>{extra.customRouteEdit}</button>
      </div>
      {!mobile && <button type="button" className="btn btn--ghost route-settings__delete" disabled={busy}
        aria-label={fmt(extra.drpyRemoveNamed, { name: selected.name })} onClick={() => navigate({ kind: 'remove', id: selected.id })}>
        <Icon name="trash" size="sm" />{extra.customRouteRemove}
      </button>}
    </div>}
    {view.kind === 'plugins' && selected && <PluginApprovals id={selected.id} manageCloud={() => navigate({ kind: 'cloud', id: selected.id })} />}
    {view.kind === 'cloud' && selected && <CloudDrives id={selected.id} />}
    {view.kind === 'edit' && selected && !config.loading && config.data !== undefined &&
      <RouteForm action={extra.customRouteSave} busy={busy} feedback={feedback} cancel={back}
        initialName={selected.name} initialInput={config.data}
        save={(name, input) => void changeRoutes(() => routes.edit!(selected.id, name, input), { kind: 'detail', id: selected.id })} />}
    {view.kind === 'remove' && selected && <div className="route-settings__form">
      <Description className="dialog__desc">{fmt(extra.customRouteRemoveConfirm, { name: selected.name })}</Description>
      {feedback}
      <div className="dialog__actions">
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={back}>{t.action.cancel}</button>
        <button type="button" className="btn btn--danger" disabled={busy}
          onClick={() => void changeRoutes(() => routes.remove!(selected.id), { kind: 'list' })}>{extra.customRouteRemoveShort}</button>
      </div>
    </div>}
  </div>

  if (mobile) return <main className="route-page" data-view={view.kind} aria-labelledby="route-title">
    <header className="route-page__bar">
      <button type="button" className="icon-btn" aria-label={t.action.back} disabled={busy}
        onClick={() => dismissBackLayer()}><Icon name="arrow-left" /></button>
      <h1 id="route-title" ref={heading} tabIndex={-1}>
        {view.kind === 'add' && !tvBoxEnabled ? extra.drpyUploadSubmit : titles[view.kind]}
      </h1>
      {view.kind === 'list' && groupCount && <span className="route-note">{groupCount}</span>}
      {picked ? <button type="button" className="route-page__action" disabled={busy}
        onClick={() => dismissBackLayer()}>{extra.routeBatchExit}</button>
        : removal && <button type="button" className="route-page__action" disabled={busy} aria-haspopup="dialog"
          aria-label={fmt(removal.builtIn ? extra.routeRemoveGroupNamed : extra.drpyRemoveNamed, { name: removal.name })}
          onClick={() => void requestRemoval()}>
          {removal.builtIn ? extra.routeRemoveGroup : extra.customRouteRemove}
        </button>}
    </header>
    {((status && showProgress) || error || notice) && <div className="route-message">{messages}</div>}
    {content}
    {view.kind === 'list' && <footer className="route-page__footer">
      <button type="button" className="btn btn--primary" disabled={busy} onClick={() => navigate({ kind: 'add' })}>
        <Icon name="plus" />{extra.customRouteAddTitle}
      </button>
    </footer>}
  </main>

  return <Dialog.Root open={open} onOpenChange={(next, details) => {
    if (busy) { details.cancel(); return }
    if (!next && details.reason === 'escape-key' && view.kind !== 'list') {
      details.cancel()
      dismissBackLayer()
      return
    }
    if (next) {
      navigate({ kind: 'list' })
      listPosition.current = 0
      setQuery('')
    }
    setOpen(next)
  }} disablePointerDismissal>
    <div className="setrow">
      <span className="setrow__label">{extra.line}</span>
      <Dialog.Trigger className="btn btn--sm">{extra.routeManage}</Dialog.Trigger>
    </div>
    <Dialog.Portal>
      <Dialog.Backdrop className="dialog-backdrop" />
      <Dialog.Viewport className="dialog-viewport route-settings__viewport">
        <Dialog.Popup className="dialog route-settings__dialog" initialFocus={heading}>
          <header className="route-settings__header">
            {view.kind !== 'list' && <button type="button" className="icon-btn icon-btn--sm" aria-label={t.action.back} disabled={busy}
              onClick={() => dismissBackLayer()}><Icon name="arrow-left" /></button>}
            <Dialog.Title className="dialog__title" ref={heading} tabIndex={-1}>
              {titles[view.kind]}
            </Dialog.Title>
            {view.kind === 'list' && <button type="button" className="btn btn--sm btn--primary" disabled={busy}
              onClick={() => navigate({ kind: 'add' })}><Icon name="plus" size="sm" />{extra.customRouteAdd}</button>}
            <Dialog.Close className="icon-btn icon-btn--sm" aria-label={t.action.close} disabled={busy}><Icon name="close" /></Dialog.Close>
          </header>
          {content}
        </Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  </Dialog.Root>
})

function LatencyBadge({ result }: { result?: RouteLatencyResult }) {
  if (!result) return null
  if (!result.ok) {
    return <span className="route-settings__latency" data-tier="fail">
      {result.status === 'timeout' ? extra.customRouteLatencyTimeout : extra.customRouteLatencyUnavailable}
    </span>
  }
  const ms = result.ms ?? 0
  const tier = ms < 800 ? 'fast' : ms < 2500 ? 'slow' : 'fail'
  return <span className="route-settings__latency" data-tier={tier}>{ms} ms</span>
}

function DrpyView({ snapshot, loading, error, retry, busy, feedback, onGroupToggle, onSiteEnabled, onRemoveBuiltIn }: {
  snapshot?: DrpyRoutesSnapshot
  loading: boolean
  error: unknown
  retry(): void
  busy: boolean
  feedback: ReactNode
  onGroupToggle(): void
  onSiteEnabled(id: string, enabled: boolean): void
  onRemoveBuiltIn?(): void
}) {
  const [probing, setProbing] = useState(false)
  const [latencies, setLatencies] = useState<Record<string, RouteLatencyResult>>({})
  const [probeError, setProbeError] = useState('')
  if (loading && !snapshot) return <Spinner />
  if (error && !snapshot) return <ErrorState error={error} retry={retry} />
  if (!snapshot) return null
  const groups = snapshot.groups.filter(group => group.kind === 'builtin')
  if (isMobilePlatform(window.panda.app.platform)) {
    // Show the configured site name while keeping its host out of the mobile UI.
    const sites = groups.flatMap(group => group.sites).map(({ id, name, enabled }) => ({ id, name, enabled }))
    return <MobileRouteSites script enabled={snapshot.enabled} sites={sites} busy={busy}
      toggle={onGroupToggle} setSite={onSiteEnabled} probe={window.panda.drpy.probeBuiltIn} />
  }
  const probe = async () => {
    if (probing || !window.panda.drpy.probeBuiltIn) return
    setProbeError('')
    setProbing(true)
    try {
      const results = await window.panda.drpy.probeBuiltIn()
      setLatencies(Object.fromEntries(results.map(item => [item.id, item])))
    } catch (problem) {
      setProbeError(errorText(problem))
    } finally {
      setProbing(false)
    }
  }
  return <div className="route-settings__form drpy-list">
    <div className="route-settings__toolbar">
      <span className="setrow__value">{snapshot.enabled ? extra.drpyBuiltInEnabled : extra.drpyBuiltInDisabled}</span>
      {window.panda.drpy.probeBuiltIn && groups.length > 0 && <button type="button" className="btn btn--sm"
        disabled={busy || probing} onClick={() => void probe()}>
        {probing ? extra.customRouteTestingLatency : extra.customRouteTestLatency}
      </button>}
    </div>
    {groups.map(group => {
      const single = group.sites.length === 1 ? group.sites[0] : undefined
      if (single) {
        const active = snapshot.enabled && group.enabled && single.enabled
        return <section className="drpy-group" key={group.id}>
          <div className="setrow drpy-site drpy-site--single" data-enabled={active ? '' : undefined}>
            <span className="setrow__label route-settings__name">
              {group.name}
              <LatencyBadge result={latencies[single.id]} />
              {!active && <span className="setrow__value cloud-drives__status">{extra.drpySiteDisabled}</span>}
            </span>
            <button type="button" className="btn btn--sm" disabled={busy}
              aria-label={fmt(single.enabled ? extra.drpyDisableSiteNamed : extra.drpyEnableSiteNamed, { name: group.name })}
              onClick={() => onSiteEnabled(single.id, !single.enabled)}>
              {single.enabled ? extra.customRouteDisable : extra.customRouteEnable}
            </button>
          </div>
        </section>
      }
      return <section className="drpy-group" key={group.id}>
        <div className="drpy-group__head">
          <span className="route-settings__name">{group.name}</span>
        </div>
        {group.sites.map(site => {
          const active = snapshot.enabled && group.enabled && site.enabled
          return <div className="setrow drpy-site" key={site.id} data-enabled={active ? '' : undefined}>
            <span className="setrow__label route-settings__name">
              {site.name}
              <LatencyBadge result={latencies[site.id]} />
              {!active && <span className="setrow__value cloud-drives__status">{extra.drpySiteDisabled}</span>}
            </span>
            <button type="button" className="btn btn--sm" disabled={busy}
              aria-label={fmt(site.enabled ? extra.drpyDisableSiteNamed : extra.drpyEnableSiteNamed, { name: site.name })}
              onClick={() => onSiteEnabled(site.id, !site.enabled)}>
              {site.enabled ? extra.customRouteDisable : extra.customRouteEnable}
            </button>
          </div>
        })}
      </section>
    })}
    {!groups.length && <p className="setrow__value">{extra.drpyNoSites}</p>}
    {probeError && <p className="route-settings__feedback route-settings__feedback--error" role="alert">{probeError}</p>}
    {feedback}
    {onRemoveBuiltIn && <div className="dialog__actions route-settings__detail-actions">
      <button type="button" className="btn btn--ghost route-settings__delete" disabled={busy}
        aria-label={fmt(extra.drpyRemoveNamed, { name: extra.drpyLine })}
        onClick={onRemoveBuiltIn}>{extra.customRouteRemoveShort}</button>
    </div>}
  </div>
}

function DrpyDetail({ group, loading, error, retry, data, busy, feedback, onGroupEnabled, onSiteEnabled, onRefresh, onRemove }: {
  group: DrpyGroupSummary
  loading: boolean
  error: unknown
  retry(): void
  data?: string
  busy: boolean
  feedback: ReactNode
  onGroupEnabled(id: string, enabled: boolean): void
  onSiteEnabled(id: string, enabled: boolean): void
  onRefresh(id: string): void
  onRemove(id: string): void
}) {
  if (isMobilePlatform(window.panda.app.platform)) {
    return <MobileRouteSites script name={group.name} enabled={group.enabled} sites={group.sites} busy={busy}
      toggle={() => onGroupEnabled(group.id, !group.enabled)} setSite={onSiteEnabled}
      probe={window.panda.drpy.probeGroup ? () => window.panda.drpy.probeGroup!(group.id) : undefined}>
      <details className="route-config">
        <summary>{extra.routeConfigDetails}</summary>
        <div className="route-settings__form">
          <DrpyConfigFields loading={loading} error={error} retry={retry} data={data} url={group.url} />
        </div>
      </details>
      {group.kind === 'remote' && <button type="button" className="btn btn--primary" disabled={busy}
        aria-label={fmt(extra.drpyRefreshNamed, { name: group.name })} onClick={() => onRefresh(group.id)}>{extra.drpyRefresh}</button>}
    </MobileRouteSites>
  }
  return <div className="route-settings__form drpy-detail">
    <div className="drpy-detail__head">
      <div className="drpy-detail__identity">
        <h3 className="route-settings__name">{group.name}</h3>
        <span className="setrow__value">{group.enabled ? extra.drpyGroupEnabled : extra.drpyGroupDisabled}</span>
      </div>
      <button type="button" className="btn btn--sm" disabled={busy}
        aria-label={fmt(group.enabled ? extra.customRouteDisableNamed : extra.customRouteEnableNamed, { name: group.name })}
        onClick={() => onGroupEnabled(group.id, !group.enabled)}>{group.enabled ? extra.customRouteDisable : extra.customRouteEnable}</button>
    </div>
    <section className="drpy-detail__section">
      <span className="drpy-detail__label">{extra.drpySites}</span>
      {group.sites.length
        ? group.sites.map(site => <div className="setrow drpy-site" key={site.id} data-enabled={site.enabled ? '' : undefined}>
            <span className="setrow__label route-settings__name">{site.name}
              {site.host && <span className="setrow__value cloud-drives__status">{site.host}</span>}
              {!site.enabled && <span className="setrow__value cloud-drives__status">{extra.drpySiteDisabled}</span>}
            </span>
            <button type="button" className="btn btn--sm" disabled={busy}
              aria-label={fmt(site.enabled ? extra.drpyDisableSiteNamed : extra.drpyEnableSiteNamed, { name: site.name })}
              onClick={() => onSiteEnabled(site.id, !site.enabled)}>{site.enabled ? extra.customRouteDisable : extra.customRouteEnable}</button>
          </div>)
        : <p className="setrow__value">{extra.drpyNoSites}</p>}
    </section>
    <DrpyConfigFields loading={loading} error={error} retry={retry} data={data} url={group.url} />
    {feedback}
    <div className="dialog__actions route-settings__detail-actions">
      <button type="button" className="btn btn--ghost route-settings__delete" disabled={busy}
        aria-label={fmt(extra.drpyRemoveNamed, { name: group.name })}
        onClick={() => onRemove(group.id)}>{extra.drpyRemove}</button>
      {group.kind === 'remote' && <button type="button" className="btn btn--primary" disabled={busy}
        aria-label={fmt(extra.drpyRefreshNamed, { name: group.name })}
        onClick={() => onRefresh(group.id)}>{extra.drpyRefresh}</button>}
    </div>
  </div>
}

function DrpyConfigFields({ loading, error, retry, data, url }: {
  loading: boolean; error: unknown; retry(): void; data?: string; url?: string
}) {
  if (loading && data === undefined) return <Spinner />
  if (error && data === undefined) return <ErrorState error={error} retry={retry} />
  return <>
    {url && <label>{extra.drpyRemoteUrl}
      <input className="route-settings__input" value={url} readOnly spellCheck={false} />
    </label>}
    <label>{extra.drpyConfigText}
      <textarea className="route-settings__input" value={data ?? ''} readOnly rows={10} spellCheck={false} />
    </label>
  </>
}

function RouteAdd({ clearError, regular, busy, feedback, cancel, saveRoutes, saveDrpy }: {
  clearError(): void
  regular: boolean
  busy: boolean
  feedback: ReactNode
  cancel(): void
  saveRoutes(name: string, input: string): void
  saveDrpy(name: string, input: string): void
}) {
  const items = [
    ...(regular ? [{ value: 'regular', label: extra.customRouteAddRegular }] : []),
    { value: 'drpy', label: extra.customRouteAddDrpy },
  ]
  const [mode, setMode] = useState(items[0]!.value)
  const active = items.some(item => item.value === mode) ? mode : items[0]!.value
  return <div className="route-settings__add">
    {items.length > 1 && <div className="route-settings__add-tabs">
      <Tabs variant="plain" items={items} value={active} onChange={value => {
        if (!busy && value !== active) { clearError(); setMode(value) }
      }} />
    </div>}
    {regular && <div hidden={active !== 'regular'}>
      <p className="route-note route-add-hint">{extra.routeAddHint}</p>
      <RouteForm action={extra.customRouteAdd} busy={busy} feedback={feedback} cancel={cancel} save={saveRoutes} />
    </div>}
    <div hidden={active !== 'drpy'}>
      {regular && <p className="route-note route-add-hint">{extra.routeDrpyHint}</p>}
      <DrpyUpload busy={busy} feedback={feedback} cancel={cancel} save={saveDrpy} />
    </div>
  </div>
}

function DrpyUpload({ busy, feedback, cancel, save }: {
  busy: boolean; feedback: ReactNode; cancel(): void; save(name: string, input: string): void
}) {
  const mobile = isMobilePlatform(window.panda.app.platform)
  const [name, setName] = useState('')
  const [input, setInput] = useState('')
  const [fileName, setFileName] = useState('')
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const fileLabel = (file: string) => file.replace(/\.js$/i, '').slice(0, MAX_ROUTE_NAME)
  const changeAddress = (address: string) => {
    setInput(address)
    if (name === fileLabel(fileName)) setName('')
    setFileName('')
    setProblem('')
  }
  const choose = (file: File | undefined) => {
    if (!file) return
    changeAddress('')
    if (!/\.js$/i.test(file.name)) { setProblem(extra.drpyFileType); return }
    if (file.size > MAX_ROUTE_BYTES) { setProblem(extra.drpyStorageLimit); return }
    setReading(true)
    const reader = new FileReader()
    reader.onload = () => {
      const content = String(reader.result ?? '')
      if (!inspectDrpyScript(content)) {
        setProblem(extra.drpyScriptFormat)
        return
      }
      setInput(content)
      setName(current => current || fileLabel(file.name))
      setFileName(file.name)
      setProblem('')
    }
    reader.onerror = reader.onabort = () => setProblem(extra.drpyFileRead)
    reader.onloadend = () => setReading(false)
    reader.readAsText(file)
  }
  const remote = /^https?:\/\/\S+$/i.test(input.trim())
  const canAdd = !busy && !reading && (mobile && !fileName ? remote : Boolean(input.trim()))
  const picker = <>
    <button type="button" className={mobile ? 'btn drpy-upload__action' : 'btn btn--primary drpy-upload__action'}
      disabled={busy || reading} onClick={() => fileInput.current?.click()}>{extra.drpyUploadFile}</button>
    <input ref={fileInput} type="file" accept=".js,text/javascript,application/javascript" hidden disabled={busy || reading}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; choose(file) }} />
  </>
  return <form className="route-settings__form drpy-upload" onSubmit={event => {
    event.preventDefault()
    if (!canAdd) return
    if (!remote && !inspectDrpyScript(input)) { setProblem(extra.drpyScriptFormat); return }
    save(name, input)
  }}>
    {mobile ? <>
      {picker}
      {fileName && <div className="route-file">
        <span role="status">{fileName}</span>
        <button type="button" className="icon-btn" aria-label={extra.routeDiscardFile} disabled={busy || reading}
          onClick={() => changeAddress('')}><Icon name="close" size="sm" /></button>
      </div>}
      <input type="url" inputMode="url" className="route-settings__input" aria-label={extra.drpyRemoteInput}
        placeholder={extra.drpyRemoteHint} value={fileName ? '' : input} onChange={event => changeAddress(event.target.value)}
        autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off" disabled={busy || reading} />
      {input.trim() && !fileName && !remote && <p className="route-note">{extra.routeDrpyUrlHint}</p>}
      <label>{extra.drpyConfigName}
        <input className="route-settings__input" value={name} onChange={event => setName(event.target.value)} maxLength={MAX_ROUTE_NAME}
          autoComplete="off" spellCheck={false} disabled={busy || reading} placeholder={extra.optional} />
      </label>
    </> : <>
      <section className="drpy-upload__primary" aria-labelledby="drpy-upload-title">
        <div className="drpy-upload__copy">
          <span className="drpy-upload__kicker">{extra.customRouteAddDrpy}</span>
          <h3 className="drpy-upload__title" id="drpy-upload-title">{extra.drpyUploadPrimaryTitle}</h3>
          <p className="drpy-upload__hint">{extra.drpyUploadIntro}</p>
        </div>
        {picker}
        <p className="drpy-upload__status" data-selected={fileName ? '' : undefined} aria-live="polite">
          {fileName ? fmt(extra.drpyFileSelected, { name: fileName }) : extra.drpyFileHint}
        </p>
      </section>
      <label>{extra.drpyConfigInput}
        <textarea className="route-settings__input" value={input} onChange={event => {
          const value = event.target.value
          if (!value || /^\s*https?:\/\//i.test(value)) changeAddress(value)
          else { setInput(value); setProblem('') }
        }}
          placeholder={extra.drpyConfigHint} maxLength={MAX_ROUTE_BYTES} autoCapitalize="off" autoCorrect="off" spellCheck={false}
          rows={6} disabled={busy || reading} />
      </label>
      <label>{extra.drpyConfigName}
        <input className="route-settings__input" value={name} onChange={event => setName(event.target.value)} maxLength={MAX_ROUTE_NAME}
          autoComplete="off" spellCheck={false} disabled={busy || reading} />
      </label>
    </>}
    {problem && <p className="route-settings__feedback route-settings__feedback--error" role="alert">{problem}</p>}
    {feedback}
    <div className="dialog__actions">
      <button type="button" className="btn btn--ghost" disabled={busy} onClick={cancel}>{t.action.cancel}</button>
      <button type="submit" className="btn btn--primary" disabled={!canAdd}>{mobile ? extra.customRouteAdd : extra.drpyUploadSubmit}</button>
    </div>
  </form>
}

function BuiltInSources({ snapshot, busy, feedback, onLoaded, onGroupToggle, selection, onBatch, onToggleSource, onDisableMany, onRemoveBuiltIn }: {
  snapshot?: CustomRoutesSnapshot
  busy: boolean
  feedback: ReactNode
  onLoaded(sources: BuiltInSourceInfo[]): void
  selection: SiteSelection
  onGroupToggle(): void
  onBatch(keys: string[], enabled: boolean): Promise<boolean>
  onToggleSource(key: string, enabled: boolean): void
  onDisableMany(keys: string[]): void
  onRemoveBuiltIn?(): void
}) {
  const routes = window.panda.routes
  const sources = useRemote<BuiltInSourceInfo[]>(() => routes.builtInSourceList
    ? routes.builtInSourceList()
    : routes.builtInSources().then(names => names.map((name, index) => ({ key: String(index), name, host: '' }))), [])
  const [probing, setProbing] = useState(false)
  const [latencies, setLatencies] = useState<Record<string, RouteLatencyResult>>({})
  const [probeError, setProbeError] = useState('')
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    if (sources.data && isMobilePlatform(window.panda.app.platform)) onLoaded(sources.data)
  }, [sources.data, onLoaded])
  if (sources.loading) return <Spinner />
  if (sources.error) return <ErrorState error={sources.error} retry={sources.reload} />
  const disabledSet = new Set(snapshot?.disabledBuiltInKeys ?? [])
  const canToggle = Boolean(routes.setBuiltInSourceEnabled && routes.builtInSourceList)
  if (isMobilePlatform(window.panda.app.platform)) {
    const sites = (sources.data ?? []).map(({ key, name }) => ({ id: key, name, enabled: !disabledSet.has(key) }))
    return <MobileRouteSites enabled={Boolean(snapshot?.builtInEnabled)} sites={sites}
      busy={busy} toggle={onGroupToggle} setSite={onToggleSource} probe={routes.probeBuiltInSources}
      selection={selection} setMany={routes.setBuiltInSourcesEnabled ? onBatch : undefined} />
  }
  if (!sources.data?.length) return <p className="setrow__value">{extra.customRouteBuiltInEmpty}</p>
  const toggleSelect = (key: string) => {
    setSelectedKeys(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }
  const allSelected = sources.data.length > 0 && selectedKeys.size === sources.data.length
  const toggleSelectAll = () => {
    if (allSelected) setSelectedKeys(new Set())
    else setSelectedKeys(new Set(sources.data!.map(s => s.key)))
  }
  const probe = async () => {
    if (probing || !routes.probeBuiltInSources) return
    setProbeError('')
    setProbing(true)
    try {
      const results = await routes.probeBuiltInSources()
      setLatencies(Object.fromEntries(results.map(item => [item.id, item])))
    } catch (problem) {
      setProbeError(errorText(problem))
    } finally {
      setProbing(false)
    }
  }
  const failedEnabledKeys = sources.data
    .filter(source => latencies[source.key] && !latencies[source.key]!.ok && !disabledSet.has(source.key))
    .map(source => source.key)
  const items = Object.keys(latencies).length
    ? [...sources.data].sort((a, b) => {
        const ra = latencies[a.key]
        const rb = latencies[b.key]
        if (ra?.ok && !rb?.ok) return -1
        if (!ra?.ok && rb?.ok) return 1
        if (ra?.ok && rb?.ok) return (ra.ms ?? 99999) - (rb.ms ?? 99999)
        return 0
      })
    : sources.data
  const anySelectedEnabled = Array.from(selectedKeys).some(key => !disabledSet.has(key))
  return <div className="route-settings__form route-settings__form--split">
    {(routes.probeBuiltInSources || canToggle) && <div className="route-settings__toolbar">
      {routes.probeBuiltInSources && <button type="button" className="btn btn--sm"
        disabled={busy || probing} onClick={() => void probe()}>
        {probing ? extra.customRouteTestingLatency : extra.customRouteTestLatency}
      </button>}
      {canToggle && <button type="button" className="btn btn--sm"
        disabled={busy || probing || failedEnabledKeys.length === 0} onClick={() => onDisableMany(failedEnabledKeys)}>
        {fmt(extra.customRouteDisableFailed, { count: String(failedEnabledKeys.length) })}
      </button>}
    </div>}
    <ul className="route-settings__sources">
      {items.map(source => {
        const enabled = !disabledSet.has(source.key)
        const checked = selectedKeys.has(source.key)
        return <li className="setrow drpy-site" key={source.key} data-enabled={enabled && snapshot?.builtInEnabled !== false ? '' : undefined}>
          <label className="setrow__label route-settings__name route-settings__check-label" style={{ display: 'inline-flex', alignItems: 'center', width: 'auto', flex: 1 }}>
            <input type="checkbox" className="route-settings__checkbox" checked={checked} onChange={() => toggleSelect(source.key)} />
            <span>{source.name}</span>
            <LatencyBadge result={latencies[source.key]} />
            {!enabled && <span className="setrow__value cloud-drives__status">{extra.drpySiteDisabled}</span>}
          </label>
          {canToggle && <button type="button" className="btn btn--sm" disabled={busy}
            aria-label={fmt(enabled ? extra.customRouteDisableNamed : extra.customRouteEnableNamed, { name: source.name })}
            onClick={() => onToggleSource(source.key, !enabled)}>
            {enabled ? extra.customRouteDisable : extra.customRouteEnable}
          </button>}
        </li>
      })}
    </ul>
    {probeError && <p className="route-settings__feedback route-settings__feedback--error" role="alert">{probeError}</p>}
    {(onRemoveBuiltIn || canToggle) && <div className="route-settings__bottom-bar">
      <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={toggleSelectAll}>
        {allSelected ? extra.customRouteUnselectAll : extra.customRouteSelectAll}
      </button>
      <div className="route-settings__bottom-status">{feedback}</div>
      <button type="button" className="btn btn--sm btn--ghost route-settings__delete"
        disabled={busy || selectedKeys.size === 0}
        onClick={() => {
          const keys = Array.from(selectedKeys)
          if (anySelectedEnabled) onDisableMany(keys)
          else keys.forEach(k => onToggleSource(k, true))
          setSelectedKeys(new Set())
        }}>
        {selectedKeys.size > 0
          ? fmt(anySelectedEnabled ? extra.customRouteDisableSelected : extra.customRouteEnableSelected, { count: String(selectedKeys.size) })
          : extra.customRouteDisable}
      </button>
    </div>}
  </div>
}

function PluginApprovals({ id, manageCloud }: { id: string; manageCloud(): void }) {
  const result = useRemote(() => window.panda.routes.plugins!(id), [id])
  const [pending, setPending] = useState('')
  const [problem, setProblem] = useState('')
  if (result.loading) return <Spinner />
  return <div className="route-settings__form route-settings__form--split">
    {Boolean(result.error) && <ErrorState error={result.error} retry={result.reload} />}
    {result.data?.length === 0 && <p className="setrow__value">{extra.tvBoxNoPlugins}</p>}
    {result.data?.map(review => <div className="route-settings__form" key={JSON.stringify([review.scope, review.spec])}>
      <label>{extra.tvBoxPluginSource}
        <textarea className="route-settings__input" rows={2} readOnly spellCheck={false} dir="ltr" value={review.spec.url} />
      </label>
      <label>{extra.tvBoxFingerprint}
        <textarea className="route-settings__input" rows={3} readOnly spellCheck={false} dir="ltr" value={review.sha256} />
      </label>
      <div className="setrow">
        <span className="setrow__label">{extra.tvBoxPluginStatus}{review.approved ? extra.tvBoxApproved : extra.tvBoxPending}</span>
        <button type="button" className="btn btn--sm" disabled={Boolean(pending)} onClick={() => {
          setProblem(''); setPending(review.sha256)
          const shareCloud = review.approved && !review.shareCloud
          void window.panda.routes.approvePlugin!(id, { ...review, shareCloud }).then(result.reload)
            .catch(error => setProblem(errorText(error))).finally(() => setPending(''))
        }}>{pending === review.sha256 ? extra.customRouteWorking : !review.approved ? extra.tvBoxApprove
          : review.shareCloud ? extra.tvBoxRevokeCloud : extra.tvBoxAllowCloud}</button>
      </div>
    </div>)}
    {window.panda.routes.cloudDrives && <div className="setrow">
      <span className="setrow__label">{extra.cloudDriveLogin}</span>
      <button type="button" className="btn btn--sm" onClick={manageCloud} disabled={Boolean(pending)}>{extra.cloudDriveManage}</button>
    </div>}
    {problem && <p className="route-settings__feedback route-settings__feedback--error" role="alert">{problem}</p>}
  </div>
}

function CloudDrives({ id }: { id: string }) {
  const routes = window.panda.routes
  const result = useRemote(() => routes.cloudDrives!(id), [id], true)
  const [pending, setPending] = useState('')
  const [problem, setProblem] = useState('')
  const [credential, setCredential] = useState('')
  const [selected, setSelected] = useState<CloudDriveState>()
  const credentialInput = useRef<HTMLTextAreaElement>(null)
  const credentialTrigger = useRef<HTMLButtonElement>(null)
  const closeCredential = () => { setSelected(undefined); setCredential(''); setProblem('') }
  const openCredential = (provider: CloudDriveState, trigger: HTMLButtonElement) => {
    credentialTrigger.current = trigger
    setSelected(provider); setCredential(''); setProblem('')
  }
  useBackHandler(Boolean(selected), () => { if (!pending) closeCredential() })
  useEffect(() => {
    if (result.loading || pending) return
    const timer = setTimeout(result.reload, 2_000)
    const refresh = () => { if (document.visibilityState === 'visible') result.reload() }
    document.addEventListener('visibilitychange', refresh)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [id, result.reload, result.loading, result.data, pending])
  const change = async (provider: CloudDriveState, operation: () => Promise<void>) => {
    if (pending) return
    setPending(provider.provider); setProblem('')
    try { await operation(); setCredential(''); setSelected(undefined); result.reload() }
    catch (error) { setProblem(errorText(error)) }
    finally { setPending('') }
  }
  if (result.loading && !result.data) return <Spinner />
  if (result.error && !result.data) return <ErrorState error={result.error} retry={result.reload} />
  return <div className="route-settings__form cloud-drives">
    <p className="setrow__value">{extra.cloudDriveHint}</p>
    {result.data?.map(provider => <div className="setrow cloud-drives__row" key={provider.provider}>
      <span className="setrow__label">{provider.name}<span className="setrow__value cloud-drives__status">{provider.supported === false ? extra.cloudDriveUnsupported : provider.loggedIn ? extra.cloudDriveLoggedIn : extra.cloudDriveLoggedOut}</span></span>
      <div className="route-settings__actions">
        {provider.loggedIn && <button type="button" className="btn btn--sm btn--ghost" disabled={Boolean(pending)}
          onClick={() => void change(provider, () => routes.logoutCloudDrive!(id, provider.provider))}>{extra.cloudDriveLogOut}</button>}
        <button type="button" className="btn btn--sm" disabled={Boolean(pending) || provider.supported === false}
          aria-label={`${provider.name}${extra.cloudDriveLogIn}`}
          onClick={event => provider.browserLogin ? void change(provider, () => routes.loginCloudDrive!(id, provider.provider))
            : openCredential(provider, event.currentTarget)}>{pending === provider.provider ? extra.customRouteWorking : extra.cloudDriveLogIn}</button>
        {provider.browserLogin && provider.supported !== false && <button type="button" className="btn btn--sm btn--ghost" disabled={Boolean(pending)}
          aria-label={`${provider.name}${extra.cloudDriveCredential}`}
          onClick={event => openCredential(provider, event.currentTarget)}>{extra.cloudDriveCredential}</button>}
      </div>
    </div>)}
    <Dialog.Root open={Boolean(selected)} onOpenChange={(_, details) => {
      if (pending) { details.cancel(); return }
      closeCredential()
    }} disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Viewport className="dialog-viewport cloud-drives__credential-viewport">
          <Dialog.Popup className="dialog cloud-drives__credential-dialog" initialFocus={credentialInput} finalFocus={credentialTrigger}>
            <div className="cloud-drives__credential-header">
              <Dialog.Title className="dialog__title">{selected?.name}{extra.cloudDriveCredential}</Dialog.Title>
              <Dialog.Close className="icon-btn icon-btn--sm" aria-label={t.action.close} disabled={Boolean(pending)}><Icon name="close" /></Dialog.Close>
            </div>
            <Dialog.Description className="dialog__desc">{extra.cloudDrivePaste}</Dialog.Description>
            <form className="route-settings__form" onSubmit={event => {
              event.preventDefault()
              if (selected) void change(selected, () => routes.saveCloudDrive!(id, selected.provider, credential))
            }}>
              <label>{selected?.name} {selected?.credentialKind ?? 'Cookie'}
                <textarea ref={credentialInput} className="route-settings__input" value={credential} onChange={event => setCredential(event.target.value)} rows={4}
                  autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={16_384} disabled={Boolean(pending)} required />
              </label>
              {problem && <p className="route-settings__feedback route-settings__feedback--error" role="alert">{problem}</p>}
              <div className="dialog__actions">
                <Dialog.Close className="btn btn--ghost" disabled={Boolean(pending)}>{t.action.cancel}</Dialog.Close>
                <button type="submit" className="btn btn--primary" disabled={!credential.trim() || Boolean(pending)}>{pending ? extra.customRouteWorking : extra.cloudDriveSave}</button>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
    {problem && !selected && <p className="route-settings__feedback route-settings__feedback--error" role="alert">{problem}</p>}
  </div>
}

function RouteForm({ action, initialName = '', initialInput = '', busy, feedback, cancel, save }: {
  action: string
  initialName?: string
  initialInput?: string
  busy: boolean
  feedback: ReactNode
  cancel: () => void
  save: (name: string, input: string) => void
}) {
  const [name, setName] = useState(initialName)
  const [input, setInput] = useState(initialInput)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (input.trim() && !busy) save(name, input)
  }
  return <form className="route-settings__form" onSubmit={submit}>
    <label>{extra.customRouteName}
      <input className="route-settings__input" placeholder={extra.optional} value={name} onChange={event => setName(event.target.value)} maxLength={MAX_ROUTE_NAME} disabled={busy} />
    </label>
    <label>{extra.customRouteConfig}
      <textarea className="route-settings__input" value={input} onChange={event => setInput(event.target.value)}
        placeholder={extra.customRouteConfigHint} maxLength={MAX_ROUTE_BYTES} autoCapitalize="off" autoCorrect="off" spellCheck={false}
        rows={5} disabled={busy} required />
    </label>
    {feedback}
    <div className="dialog__actions">
      <button type="button" className="btn btn--ghost" disabled={busy} onClick={cancel}>{t.action.cancel}</button>
      <button type="submit" className="btn btn--primary" disabled={!input.trim() || busy}>{action}</button>
    </div>
  </form>
}
