import { Component, lazy, memo, Suspense, useCallback, useEffect, useId, useInsertionEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ErrorInfo, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { MediaItem, MediaType } from '../contract/types'
import { SCROLLED_PX, SEARCH_QUERY_MAX } from '../contract/constants'
import { t } from '../contract/copy'
import muflowLogo from './brand/muflow-mark.png?url'
import type { WindowState } from '../shared/api'
import { extra } from '../copy.extra'
import { dataAttr, EmptyState, ErrorState, Icon, IconButton, Spinner, Tip, TooltipProvider } from './components'
import { errorText, UiProvider, useNotify, useRemote, UserProvider, useUser, useWindowControlsContainer } from './state'
import { back, go, handleBack, onRouteLeave, ROUTE_SETTINGS_PATH, searchPath, searchTerm, submitSearch, useBackHandler, useRoute } from './router'
import { pageMemory, pageMemoryKey } from './page-memory'
import { PageActive, usePageSwipe } from './mobile-swipe'
import { ChannelPage, DetailPage, HomePage, LibraryPage, mediaTypes, PersonPage, MobileWatchPage, RecoveryPage, SearchPage, SettingsPage } from './pages'
import { isMobilePlatform, useDeviceLayout, type FormFactor } from './device'
import { LiquidGlassDefs } from './liquid-glass'
import { RouteSearchPage } from './RouteSearchPage'
import { RouteSettings } from './RouteSettings'
const Player = lazy(() => import('./Player'))

function WindowControls({ state }: { state: WindowState }) {
  const notify = useNotify()
  const container = useWindowControlsContainer()
  const run = (operation: () => Promise<void>) => void operation().catch(error => notify(errorText(error)))
  const controls = <div className="winctl">
    <button className="winctl__btn" aria-label={t.window.minimize} onClick={() => run(window.panda.window.minimize)}><Icon name="win-min" size="sm" /></button>
    <button className="winctl__btn" aria-label={state.maximized ? t.window.restore : t.window.maximize} onClick={() => run(window.panda.window.maximize)}><Icon name={state.maximized ? 'win-restore' : 'win-max'} size="sm" /></button>
    <button className="winctl__btn winctl__btn--close" aria-label={t.window.close} onClick={() => run(window.panda.window.close)}><Icon name="win-close" size="sm" /></button>
  </div>
  return container ? createPortal(controls, container) : controls
}

function Highlight({ title, query }: { title: string; query: string }) {
  const index = title.toLowerCase().indexOf(query.toLowerCase())
  return index < 0 ? title : <>{title.slice(0, index)}<mark>{title.slice(index, index + query.length)}</mark>{title.slice(index + query.length)}</>
}

function chooseSearchLink(event: MouseEvent<HTMLAnchorElement>, word: string, submit: (word: string) => void) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  submit(word)
}

type SearchChart = { hot: string[]; fallback?: 'cached' | 'home' }

async function loadSearchChart(): Promise<SearchChart> {
  const data = window.panda.data
  try { return { hot: await data.hotSearches() } }
  catch (error) {
    const fallback = await data.hotSearchFallback?.()
    if (fallback) return fallback
    throw error
  }
}

function SearchDiscovery({ hot, fallback, waiting, error, retry, submit, active, routes }: SearchChart & {
  waiting: boolean; error: unknown; retry: () => void; submit: (word: string) => void; active?: number; routes: boolean
}) {
  const { state, dispatch } = useUser()
  const notify = useNotify()
  const inSuggestions = active !== undefined
  const mobile = isMobilePlatform(window.panda.app.platform)
  const recover = mobile && !waiting && Boolean(error || fallback)
  useEffect(() => {
    if (!recover) return
    const refresh = () => { if (document.visibilityState === 'visible' && navigator.onLine) retry() }
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [recover, retry])
  const label = fallback === 'cached' ? extra.hotSearchCached : fallback === 'home' ? extra.hotSearchHome : t.search.hot
  return <>
    {state.searches.length > 0 && <div className="search__group">
      <div className="search__head"><span className="search__label">{t.search.recent}</span><button className="text-btn" onClick={() => { void dispatch({ type: 'search:clear' }).catch(error => notify(errorText(error))) }}>{t.action.clear}</button></div>
      <div className="search__chips">{state.searches.map(word => <a className="chip chip--solid" key={word} href={`#${searchPath(word, routes)}`} title={word} onClick={event => chooseSearchLink(event, word, submit)}><span>{word}</span></a>)}</div>
    </div>}
    <div className="search__group">
      <div className="search__head"><span className="search__label">{label}</span>
        {fallback && <button type="button" className="text-btn" disabled={waiting} onClick={retry}>{t.action.retry}</button>}
      </div>
      {waiting ? <Spinner /> : error ? <ErrorState error={error} retry={retry} context={mobile ? extra.hotSearchUnavailable : undefined} />
        : <div className="hotlist" role={inSuggestions ? 'listbox' : 'group'} aria-label={fallback ? label : extra.hotSearchSource}>
        {hot.map((word, index) => <a className="hotlist__item" role={inSuggestions ? 'option' : undefined} aria-selected={inSuggestions ? index === active : undefined} id={inSuggestions ? `search-item-${index}` : undefined} href={`#${searchPath(word, routes)}`} key={word} data-highlighted={dataAttr(index === active)} onClick={event => chooseSearchLink(event, word, submit)}>
          <span className="hotlist__rank">{index + 1}</span><span className="hotlist__title">{word}</span>
        </a>)}
      </div>}
    </div>
  </>
}

function SearchHome({ routes }: { routes: boolean }) {
  const hot = useRemote(loadSearchChart, [])
  return <main className="page search-home">
    <h1 className="sr-only">{t.search.label}</h1>
    <SearchDiscovery routes={routes} hot={hot.data?.hot ?? []} fallback={hot.data?.fallback} waiting={hot.loading} error={hot.error} retry={hot.reload} submit={word => submitSearch(word, routes)} />
  </main>
}

function SearchBox({ currentQuery, routeKey, searchHome, routes, onOpenChange, formFactor, isRootTab }: {
  currentQuery: string; routeKey: string; searchHome: boolean; routes: boolean
  onOpenChange?(open: boolean): void; formFactor: FormFactor; isRootTab: boolean
}) {
  const mobile = formFactor !== 'desktop'
  const phone = formFactor === 'phone'
  const [draftRoutes, setDraftRoutes] = useState<boolean>()
  const byRoute = draftRoutes ?? routes
  const searchIcon = byRoute ? 'tv' : 'search'
  const Field = mobile ? 'div' : 'label'
  const [value, setValue] = useState(currentQuery)
  const [open, setOpen] = useState(false)
  const [debounced, setDebounced] = useState('')
  const [active, setActive] = useState(-1)
  const [online, setOnline] = useState(navigator.onLine)
  const input = useRef<HTMLInputElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const { dispatch } = useUser()
  const notify = useNotify()
  const query = value.trim()
  const showPanel = open && (!searchHome || Boolean(query))
  const routeSuggestion = byRoute && Boolean(query)
  const lookup = showPanel && !routeSuggestion
  const cancel = useCallback(() => {
    setValue(currentQuery)
    setActive(-1)
    setOpen(false)
  }, [currentQuery])
  const dismiss = useCallback(() => { cancel(); input.current?.blur() }, [cancel])
  const submit = (word: string) => { dismiss(); submitSearch(word, byRoute) }
  const toggleMode = () => {
    setActive(-1)
    const next = !byRoute
    void dispatch({ type: 'settings', patch: { routeSearch: next } }).catch(error => notify(errorText(error)))
    if (query) {
      dismiss()
      submitSearch(query, next)
    } else if (searchHome || currentQuery) {
      go(searchPath('', next), { replace: true })
      requestAnimationFrame(() => input.current?.focus())
    } else {
      setDraftRoutes(next)
      input.current?.focus()
    }
  }
  useLayoutEffect(() => {
    onOpenChange?.(open)
    return () => onOpenChange?.(false)
  }, [open, onOpenChange])
  useEffect(() => { const timer = setTimeout(() => setDebounced(query), query ? 220 : 0); return () => clearTimeout(timer) }, [query])
  const results = useRemote(async (): Promise<{ suggestions?: MediaItem[]; titles?: string[] } & Partial<SearchChart>> => {
    if (!lookup) return {}
    if (byRoute) return loadSearchChart()
    if (/^[a-z0-9ü'’\s]+$/i.test(debounced.normalize('NFKC'))) return { titles: await window.panda.data.titleHints(debounced) }
    return debounced ? { suggestions: await window.panda.data.suggest(debounced) } : loadSearchChart()
  }, [lookup, debounced, online, byRoute], false, JSON.stringify([lookup, debounced, online, byRoute]))
  useLayoutEffect(() => { setDraftRoutes(undefined); dismiss() }, [routeKey, dismiss])
  useBackHandler(open, dismiss)
  useEffect(() => {
    const pointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) cancel() }
    const keyboard = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('[role="dialog"],[role="menu"]')) return
      const typing = (event.target as HTMLElement)?.matches('input,textarea,[contenteditable=true]')
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing)) {
        event.preventDefault(); setOpen(true); input.current?.focus(); input.current?.select()
      }
    }
    const network = () => { setActive(-1); setOnline(navigator.onLine) }
    document.addEventListener('pointerdown', pointer)
    document.addEventListener('keydown', keyboard)
    addEventListener('online', network); addEventListener('offline', network)
    return () => { document.removeEventListener('pointerdown', pointer); document.removeEventListener('keydown', keyboard); removeEventListener('online', network); removeEventListener('offline', network) }
  }, [cancel])
  const waiting = !routeSuggestion && (results.loading || debounced !== query)
  const suggestions = byRoute ? [] : results.data?.suggestions ?? []
  const titles = routeSuggestion ? [query] : results.data?.titles ?? []
  const hot = results.data?.hot ?? []
  const empty = Boolean(query) && !waiting && !results.error && suggestions.length === 0 && titles.length === 0
  const hasPanel = !query || waiting || Boolean(results.error) || suggestions.length > 0 || titles.length > 0 || empty
  const words = query ? titles : hot
  const optionCount = !showPanel || waiting || results.error ? 0 : words.length || suggestions.length
  const choose = (index: number) => {
    const word = words[index]
    if (word) return submit(word)
    const item = suggestions[index]
    if (!item) return
    dismiss()
    void dispatch({ type: 'search:add', query: searchTerm(item.title) }).catch(error => notify(errorText(error)))
    go(`/detail/${item.id}`)
  }
  const showLogo = phone && isRootTab && !open
  const showBack = mobile && !showLogo && (phone || searchHome || currentQuery || (isRootTab && open))
  return <div className="search" role="search" ref={root} data-open={dataAttr(open)} data-back={dataAttr(showBack)} onBlur={event => { if (!root.current?.contains(event.relatedTarget as Node)) cancel() }}>
    {showLogo && <a className="topbar__logo" href="#/" aria-label={t.nav.home}><img src={muflowLogo} alt="" /></a>}
    {showBack && <button type="button" className="icon-btn topbar__back" aria-label={t.action.back}
      onMouseDown={event => event.preventDefault()} onClick={open ? dismiss : () => back()}><Icon name="arrow-left" /></button>}
    <Field className="field" data-filled={dataAttr(value)} onClick={event => { if (event.target === event.currentTarget) input.current?.focus() }}>
      {mobile && window.panda.data.searchRoutes ? <button type="button" className="search__mode" aria-pressed={byRoute}
        aria-label={byRoute ? extra.routeSearchOff : extra.routeSearchOn} onMouseDown={event => event.preventDefault()} onClick={toggleMode}>
        <Icon name={searchIcon} size="sm" className="field__icon" />
      </button> : <Icon name="search" size="sm" className="field__icon" />}
      <input className="field__input" type={phone ? 'text' : 'search'} enterKeyHint="search" ref={input} value={value} maxLength={SEARCH_QUERY_MAX} placeholder={byRoute ? extra.routeSearchPlaceholder : mobile ? extra.mobileSearchPlaceholder : extra.searchInitialsPlaceholder} aria-label={t.search.label} autoComplete="off" spellCheck={false}
        role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded={showPanel && hasPanel} aria-controls="search-suggestions" aria-activedescendant={active >= 0 && active < optionCount ? `search-item-${active}` : undefined}
        onChange={event => { setActive(-1); setValue(event.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
          if (step) {
            if (!open) { event.preventDefault(); setOpen(true); return }
            if (!optionCount) return
            event.preventDefault()
            const next = active < 0 ? step > 0 ? 0 : optionCount - 1 : (active + step + optionCount) % optionCount
            setActive(next)
            panel.current?.querySelectorAll<HTMLElement>('.suggest__item,.hotlist__item')[next]?.scrollIntoView({ block: 'nearest' })
          } else if (event.key === 'Enter') {
            event.preventDefault()
            if (active >= 0 && active < optionCount) choose(active)
            else if (query) submit(query)
          } else if (event.key === 'Escape' && open) {
            event.preventDefault()
            if (mobile) dismiss()
            else cancel()
          }
        }} />
      {!mobile && <kbd className="kbd field__hint">{window.panda?.app.platform === 'darwin' ? '⌘ K' : 'Ctrl K'}</kbd>}<button className="field__clear" type="button" aria-label={t.action.clearInput} tabIndex={-1} onClick={() => { setActive(-1); setValue(''); input.current?.focus(); setOpen(true) }}><Icon name="close" size="sm" /></button>
    </Field>
    <div id="search-suggestions" className="search__panel" ref={panel} role={query && optionCount ? 'listbox' : undefined} aria-label={query ? t.search.label : undefined} inert={!showPanel || !hasPanel} data-open={dataAttr(showPanel && hasPanel)} onMouseDown={event => event.preventDefault()} onPointerMove={event => { if (event.movementX || event.movementY) setActive(-1) }}>
      {query ? waiting ? <Spinner /> : results.error ? <ErrorState error={results.error} retry={results.reload} /> : titles.length > 0 ? titles.map((title, index) => <a className="suggest__item" role="option" aria-selected={active === index} id={`search-item-${index}`} key={title} href={`#${searchPath(title, byRoute)}`} data-highlighted={dataAttr(active === index)} onClick={event => chooseSearchLink(event, title, submit)}><Icon name={searchIcon} size="sm" /><span className="suggest__text">{title}</span></a>) : suggestions.length > 0 ? suggestions.map((item, index) => <a className="suggest__item" role="option" aria-selected={active === index} id={`search-item-${index}`} key={item.id} href={`#/detail/${item.id}`} data-highlighted={dataAttr(active === index)} onClick={() => {
        dismiss()
        void dispatch({ type: 'search:add', query: searchTerm(item.title) }).catch(error => notify(errorText(error)))
      }}><Icon name="search" size="sm" /><span className="suggest__text"><Highlight title={item.title} query={query} /></span><span className="suggest__type">{t.nav[item.type]}{item.year ? ` · ${item.year}` : ''}</span></a>) : open ? <EmptyState icon="search-x" text={t.search.empty} /> : null
        : showPanel && <SearchDiscovery routes={byRoute} hot={hot} fallback={results.data?.fallback} waiting={waiting} error={results.error} retry={results.reload} submit={submit} active={active} />}
    </div>
  </div>
}

function isBrowseTab(path: string) {
  return path === '/' || path.startsWith('/channel/')
}

function isPersonalTab(path: string) {
  return ['/me', '/me/favorites', '/me/history', '/settings'].includes(path)
}

const categories = [{ path: '/', label: extra.navRecommend }, ...mediaTypes.map(type => ({ path: `/channel/${type}`, label: t.nav[type] }))]
const browsePaths = categories.map(entry => entry.path)
const libraryPaths = ['/me', '/me/history']

function tabFor(path: string) {
  return path === '/' ? 'home' : path.startsWith('/channel/') ? 'channel' : path.startsWith('/me') ? 'library' : 'settings'
}

function swipePage(path: string, params = new URLSearchParams(), cacheKey = path) {
  if (path === '/') return <HomePage />
  if (path.startsWith('/channel/')) return <ChannelPage key={path} type={path.slice(9) as MediaType} params={params} />
  return <LibraryPage historyTab={path === '/me/history'} cacheKey={cacheKey} />
}

function Topbar({ path, query, routes, routeKey, scrolled, hidden, formFactor, onSearchOpenChange }: { path: string; query: string; routes: boolean; routeKey: string; scrolled: boolean; hidden: boolean; formFactor: FormFactor; onSearchOpenChange(open: boolean): void }) {
  const isPhone = formFactor === 'phone'
  const showCategories = formFactor !== 'desktop' && isBrowseTab(path)
  const isRootTab = isBrowseTab(path) || (formFactor !== 'desktop' && isPersonalTab(path))
  const searchProps = { currentQuery: query, routeKey, routes, searchHome: path === '/search' && !query, formFactor, isRootTab }
  const nav = useRef<HTMLElement>(null)
  const indicator = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const sync = () => {
      const current = nav.current?.querySelector<HTMLElement>('[aria-current=page]')
      if (!current || !indicator.current) return
      // Measure before changing the indicator. Interleaving these reads and
      // writes forces WebView to recalculate styles several times per switch.
      const left = current.offsetLeft
      const width = current.offsetWidth
      const scrollLeft = nav.current!.scrollLeft
      const viewportWidth = nav.current!.clientWidth
      indicator.current.style.setProperty('--x', `${left}px`)
      indicator.current.style.setProperty('--w', `${width}px`)
      if (formFactor !== 'desktop' && (left < scrollLeft || left + width > scrollLeft + viewportWidth)) {
        nav.current!.scrollLeft = left + (width - viewportWidth) / 2
      }
    }
    const observer = new ResizeObserver(sync)
    if (nav.current) {
      // ResizeObserver delivers its initial measurement after layout and before
      // paint. Reading here during the route commit would synchronously lay out
      // the entire newly visible cached page. Watch the links too so loaded
      // fonts update the indicator even when the navigation width stays fixed.
      observer.observe(nav.current)
      nav.current.querySelectorAll('a').forEach(link => observer.observe(link))
    }
    return () => observer.disconnect()
  }, [path, formFactor])
  const categoryNav = showCategories &&
    <nav ref={nav} className={isPhone ? 'topbar__tabs' : 'tablet-categories'} aria-label={extra.channelSwitcher}>
      {categories.map(entry =>
        <a className={isPhone ? 'topbar__tab' : undefined} key={entry.path} href={`#${entry.path}`} aria-current={entry.path === path ? 'page' : undefined}>{entry.label}</a>)}
      <span aria-hidden="true" className="nav__indicator" ref={indicator} />
    </nav>
  if (isPhone) {
    return <header className="topbar" inert={hidden} data-scrolled={dataAttr(scrolled)} data-has-tabs={dataAttr(showCategories)} data-topbar-hidden={dataAttr(hidden)}>
      <div className="topbar__row">
        <SearchBox {...searchProps} onOpenChange={onSearchOpenChange} />
      </div>
      {categoryNav}
    </header>
  }
  if (formFactor === 'tablet') {
    const fullSearch = path === '/search'
    const heading = path.startsWith('/me') ? t.nav.me : path === '/settings' ? t.nav.settings : path.startsWith('/person/') ? extra.personWorks : t.search.label
    return <header className="topbar tablet-topbar" inert={hidden} data-scrolled={dataAttr(scrolled)} data-topbar-hidden={dataAttr(hidden)}>
      <div className="tablet-topbar__row" data-search={dataAttr(fullSearch)}>
        {!fullSearch && !isRootTab && <IconButton name="arrow-left" label={t.action.back} onClick={() => back()} />}
        {!fullSearch && (categoryNav || (path === '/settings'
          ? <h1 className="tablet-topbar__title page__title">{heading}</h1>
          : <span className="tablet-topbar__title">{heading}</span>))}
        <SearchBox {...searchProps} onOpenChange={onSearchOpenChange} />
      </div>
    </header>
  }
  return <header className="topbar" inert={hidden} data-scrolled={dataAttr(scrolled)} data-topbar-hidden={dataAttr(hidden)}>
    {isRootTab ? <a className="topbar__logo" href="#/" aria-label={t.nav.home}><img src={muflowLogo} alt="" /></a> : <IconButton name="arrow-left" label={t.action.back} className="topbar__back" onClick={() => back()} />}
    <nav className="nav" ref={nav}>{[{ path: '/', label: t.nav.home }, ...mediaTypes.map(type => ({ path: `/channel/${type}`, label: t.nav[type] }))].map(entry => <a className="nav__item" key={entry.path} href={`#${entry.path}`} aria-current={entry.path === path ? 'page' : undefined}>{entry.label}</a>)}<span className="nav__indicator" ref={indicator} /></nav>
    <div className="topbar__spacer" /><SearchBox {...searchProps} />
    <div className="topbar__actions"><Tip label={t.nav.me}><a className="icon-btn" href="#/me" aria-label={t.nav.me} aria-current={path.startsWith('/me') ? 'page' : undefined}><Icon name="user" /></a></Tip><Tip label={t.nav.settings}><a className="icon-btn" href="#/settings" aria-label={t.nav.settings} aria-current={path === '/settings' ? 'page' : undefined}><Icon name="settings" /></a></Tip></div>
  </header>
}

function TabletRail({ path }: { path: string }) {
  const tabs = [
    { href: '#/', label: t.nav.home, icon: 'home' as const, active: path === '/' },
    { href: '#/channel/tv', label: extra.navChannels, icon: 'tv' as const, active: path.startsWith('/channel/') },
    { href: '#/me', label: t.nav.me, icon: 'user' as const, active: path.startsWith('/me') },
    { href: '#/settings', label: t.nav.settings, icon: 'settings' as const, active: path === '/settings' },
  ]
  return <nav className="tablet-rail" aria-label={extra.bottomNav}>
    <a className="tablet-rail__brand" href="#/" aria-label={t.nav.home}><img src={muflowLogo} alt="" /></a>
    {tabs.map(tab => <a className="tablet-rail__item" key={tab.href} href={tab.href} aria-current={tab.active ? 'page' : undefined}><Icon name={tab.icon} /><span>{tab.label}</span></a>)}
  </nav>
}

function BottomNav({ path }: { path: string }) {
  // Android WebView can keep :active long after a tap. Start the return with
  // the click and ignore that lingering press until the next pointer down.
  const touchTarget = useRef<HTMLAnchorElement | null>(null)
  const releaseTap = (event: MouseEvent<HTMLAnchorElement>) => {
    const tapped = touchTarget.current === event.currentTarget
    touchTarget.current = null
    if (!tapped || !event.detail || document.documentElement.dataset.glass !== 'blur') return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    event.currentTarget.dataset.tapReleased = ''
  }
  const tabs: Array<{ href: string; label: string; icon: 'home' | 'tv' | 'user' | 'settings'; active: boolean }> = [
    { href: '#/', label: t.nav.home, icon: 'home', active: path === '/' },
    { href: '#/channel/tv', label: extra.navChannels, icon: 'tv', active: path.startsWith('/channel/') },
    { href: '#/me', label: t.nav.me, icon: 'user', active: path.startsWith('/me') },
    { href: '#/settings', label: t.nav.settings, icon: 'settings', active: path === '/settings' },
  ]
  const activeIndex = tabs.findIndex(tab => tab.active)
  return <nav
    className="bottom-nav"
    aria-label={extra.bottomNav}
    data-has-active={activeIndex >= 0 ? 'true' : 'false'}
    style={{ '--active-index': Math.max(0, activeIndex) } as CSSProperties}
  >
    <span className="bottom-nav__lens" aria-hidden="true" />
    {tabs.map(tab => <a className="bottom-nav__item" key={tab.href} href={tab.href} aria-current={tab.active ? 'page' : undefined}
      onPointerDown={event => {
        if (window.panda.app.platform !== 'android') return
        delete event.currentTarget.dataset.tapReleased
        touchTarget.current = event.pointerType === 'touch' ? event.currentTarget : null
      }}
      onPointerCancel={() => { touchTarget.current = null }} onClick={releaseTap}>
      <Icon name={tab.icon} />
      <span className="bottom-nav__label">{tab.label}</span>
    </a>)}
  </nav>
}

function PageScroll({ children, pageKey, onScroll, active = true, preview = false }: { children: ReactNode; pageKey: string; onScroll: (top: number) => void; active?: boolean; preview?: boolean }) {
  const viewport = useRef<HTMLDivElement>(null)
  const resize = useRef<ResizeObserver | null>(null)
  const viewportId = useId()
  const content = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dragging = useRef<{ y: number; top: number; ratio: number } | null>(null)
  const [overflow, setOverflow] = useState(false)
  const [scrolling, setScrolling] = useState(false)
  useLayoutEffect(() => {
    const el = viewport.current
    const track = bar.current
    const handle = thumb.current
    if (!el || !track || !handle) return
    const tab = el.closest<HTMLElement>('.mobile-tab-page')
    const memory = pageMemory.get(pageKey)
    const mobile = isMobilePlatform(window.panda?.app.platform)
    const desired = memory?.top ?? 0
    const href = memory?.href
    let restored = desired === 0
    let focusRestored = !href
    const sync = () => {
      // Cached tabs still receive resize notifications when hidden. They must
      // not measure layout or replace the visible page's scroll/header state.
      if (tab?.hidden) return
      const delta = el.scrollHeight - el.clientHeight
      if (!restored && delta >= desired) { el.scrollTop = desired; restored = true }
      // A swipe preview can restore its own offset, never focus or the header.
      if (tab?.hasAttribute('data-preview')) return
      if (restored && !focusRestored && href) {
        const target = el.querySelector<HTMLElement>(`a[href="${CSS.escape(href)}"]`)
        if (target) { target.focus({ preventScroll: true }); focusRestored = true }
      }
      onScroll(el.scrollTop)
      if (mobile) return
      setOverflow(delta > 0)
      const height = Math.max(40, track.clientHeight * el.clientHeight / Math.max(1, el.scrollHeight))
      handle.style.setProperty('--scroll-area-thumb-height', `${height}px`)
      handle.style.translate = `0 ${delta > 0 ? (track.clientHeight - height) * el.scrollTop / delta : 0}px`
      track.setAttribute('aria-valuemax', String(Math.max(0, delta)))
      track.setAttribute('aria-valuenow', String(el.scrollTop))
    }
    const observedScroll = () => {
      if (tab && !tab.hasAttribute('data-active')) return
      if (restored) pageMemory.saveScroll(pageKey, el.scrollTop)
      if (mobile && restored && focusRestored) return onScroll(el.scrollTop)
      sync()
      if (mobile) return
      setScrolling(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setScrolling(false), 500)
    }
    const touched = () => { restored = true; focusRestored = true }
    const leave = onRouteLeave(() => {
      if (tab && !tab.hasAttribute('data-active')) return
      const focused = el.contains(document.activeElement) ? document.activeElement?.closest('a[href]') : null
      if (restored) pageMemory.savePosition(pageKey, el.scrollTop, focused?.getAttribute('href') ?? undefined)
    })
    resize.current = new ResizeObserver(sync)
    el.scrollTop = desired
    sync()
    el.addEventListener('scroll', observedScroll, { passive: true }); el.addEventListener('wheel', touched, { passive: true })
    el.addEventListener('pointerdown', touched, { passive: true }); el.addEventListener('keydown', touched)
    return () => { leave(); resize.current = null; el.removeEventListener('scroll', observedScroll); el.removeEventListener('wheel', touched); el.removeEventListener('pointerdown', touched); el.removeEventListener('keydown', touched); if (timer.current) clearTimeout(timer.current) }
  }, [pageKey])
  useLayoutEffect(() => {
    // Re-observing on activation restores the header from the real scroll
    // position after the cached page becomes visible again.
    const observer = resize.current
    if ((!active && !preview) || !observer || !viewport.current) return
    observer.observe(viewport.current)
    if (content.current) observer.observe(content.current)
    return () => observer.disconnect()
  }, [pageKey, active, preview])
  return <div className="scroll scroll--page"><div className="scroll__viewport" ref={viewport} id={viewportId} tabIndex={0} role="region" aria-label={extra.pageScroll}><div ref={content}>{children}</div></div>
    <div className="scroll__bar" ref={bar} hidden={!overflow} role="scrollbar" aria-orientation="vertical" aria-label={extra.pageScroll} aria-controls={viewportId} aria-valuemin={0} aria-valuemax={0} aria-valuenow={0} tabIndex={0} data-scrolling={dataAttr(scrolling)} onKeyDown={event => {
      const el = viewport.current
      if (!el) return
      const page = el.clientHeight * 0.9
      const step = event.key === 'ArrowDown' ? 40 : event.key === 'ArrowUp' ? -40 : event.key === 'PageDown' ? page : event.key === 'PageUp' ? -page : event.key === 'Home' ? -el.scrollTop : event.key === 'End' ? el.scrollHeight : undefined
      if (step === undefined) return
      event.preventDefault()
      el.scrollBy({ top: step, behavior: 'auto' })
    }} onPointerDown={event => {
      if (event.target !== event.currentTarget || !thumb.current || !viewport.current) return
      const direction = event.clientY < thumb.current.getBoundingClientRect().top ? -1 : 1
      viewport.current.scrollBy({ top: direction * viewport.current.clientHeight * 0.9,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }}><div className="scroll__thumb" ref={thumb} onPointerDown={event => {
      const el = viewport.current
      if (!el || !bar.current || !thumb.current) return
      event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId)
      dragging.current = { y: event.clientY, top: el.scrollTop, ratio: (el.scrollHeight - el.clientHeight) / Math.max(1, bar.current.clientHeight - thumb.current.clientHeight) }
    }} onPointerMove={event => { if (dragging.current && viewport.current) viewport.current.scrollTop = dragging.current.top + (event.clientY - dragging.current.y) * dragging.current.ratio }} onPointerUp={() => { dragging.current = null }} onPointerCancel={() => { dragging.current = null }} /></div>
  </div>
}

const MemoPageScroll = memo(PageScroll)

function AppContent() {
  const route = useRoute()
  const scrollKey = pageMemoryKey(route.path, route.query)
  const mobileTabs = useRef(new Map<string, { path: string; page: ReactNode; scrollKey: string }>())
  const user = useUser()
  const notify = useNotify()
  const automaticChecks = useRef({ app: false, upstream: false })
  const [windowState, setWindowState] = useState<WindowState>({ maximized: false, fullscreen: false })
  const [scrolled, setScrolled] = useState(false)
  const [topbarHidden, setTopbarHidden] = useState(false)
  const lastScrollTop = useRef<number | null>(null)
  useEffect(() => {
    if (!window.panda) return
    const unsubscribe = window.panda.window.subscribe(setWindowState)
    const notices = window.panda.app.subscribe(value => notify(value.message))
    const offline = () => notify(t.state.offline)
    addEventListener('offline', offline)
    void window.panda.window.getState().then(setWindowState).catch(error => notify(errorText(error)))
    return () => { unsubscribe(); notices(); removeEventListener('offline', offline) }
  }, [])
  useEffect(() => {
    if (!user.ready || user.error) return
    const settings = user.state.settings
    if (!settings.appUpdateAutoCheck) automaticChecks.current.app = false
    else if (!automaticChecks.current.app) {
      automaticChecks.current.app = true
      void window.panda.app.checkUpdate().then(result => {
        if (result.status === 'available') notify(extra.updateAvailable.replace('{v}', result.version))
      }).catch(() => {})
    }
    if (!settings.upstreamUpdateAutoCheck) automaticChecks.current.upstream = false
    else if (!automaticChecks.current.upstream) {
      automaticChecks.current.upstream = true
      void window.panda.app.checkUpstreamUpdate?.().then(result => {
        if (result?.status === 'available') notify(extra.upstreamAvailable.replace('{count}', String(result.aheadBy)))
        else if (result?.status === 'history-changed') notify(extra.upstreamHistoryChanged)
      }).catch(() => {})
    }
  }, [user.ready, user.error, user.state.settings.appUpdateAutoCheck, user.state.settings.upstreamUpdateAutoCheck, notify])
  const platform = window.panda?.app.platform ?? 'win32'
  const mobile = isMobilePlatform(platform)
  const formFactor = useDeviceLayout(platform)
  const isPhone = formFactor === 'phone'
  const playing = route.path.match(/^\/play\/([^/]+)(?:\/(\d+))?$/)
  const detailing = route.path.match(/^\/detail\/([^/]+)$/)
  const mobileWatch = mobile && Boolean(playing || detailing)
  const managingRoutes = mobile && route.path === ROUTE_SETTINGS_PATH
  const previousPath = useRef(route.path)
  useLayoutEffect(() => {
    // Reloading the manager discards PageScroll's in-memory return anchor.
    if (mobile && previousPath.current === ROUTE_SETTINGS_PATH && route.path === '/settings') {
      document.querySelector<HTMLElement>('.route-settings__trigger')?.focus()
    }
    previousPath.current = route.path
  }, [mobile, route.path])
  const searchQuery = route.path === '/search' ? searchTerm(route.query.get('q') ?? '') : ''
  // An existing results page owns its mode. Fresh searches use the last local choice.
  const searchRoutes = mobile && Boolean(window.panda.data.searchRoutes) &&
    (route.path === '/search' && (searchQuery || route.query.has('mode'))
      ? route.query.get('mode') === 'routes' : user.state.settings.routeSearch === true)
  const [searchOpen, setSearchOpen] = useState(false)
  const showTabs = mobile && isBrowseTab(route.path)
  const hidePhoneTopbar = isPhone && isPersonalTab(route.path)
  const showBottomNav = isPhone && (showTabs || hidePhoneTopbar) && !searchOpen
  useEffect(() => {
    setTopbarHidden(false)
    lastScrollTop.current = null
  }, [route.key, formFactor])
  const handlePageScroll = useCallback((top: number) => {
    setScrolled(top > SCROLLED_PX)
    if (!mobile) {
      setTopbarHidden(false)
      lastScrollTop.current = top
      return
    }
    if (top <= 32) {
      setTopbarHidden(false)
      lastScrollTop.current = top
      return
    }
    const previous = lastScrollTop.current
    if (previous === null) {
      lastScrollTop.current = top
      return
    }
    const delta = top - previous
    if (Math.abs(delta) < 8) return
    setTopbarHidden(delta > 0)
    lastScrollTop.current = top
  }, [mobile])
  useEffect(() => {
    window.__pandaHandleBack = handleBack
    return () => {
      if (window.__pandaHandleBack === handleBack) delete window.__pandaHandleBack
    }
  }, [])
  // PageScroll measures and restores focus before this parent layout effect.
  // Keep the mobile styles in place when only the dock changes visibility.
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!mobile) {
      delete root.dataset.mobile
      delete root.dataset.formFactor
      return
    }
    root.dataset.mobile = ''
    root.dataset.formFactor = formFactor
    return () => {
      delete root.dataset.mobile
      delete root.dataset.formFactor
    }
  }, [mobile, formFactor])
  // The dock changes page padding. Apply its styles before PageScroll reads
  // the viewport and restores focus, including inside a View Transition.
  useInsertionEffect(() => {
    const root = document.documentElement
    if (showBottomNav) root.dataset.bottomNav = ''
    else delete root.dataset.bottomNav
    return () => { delete root.dataset.bottomNav }
  }, [showBottomNav])
  useEffect(() => {
    if (platform !== 'ipados' || !window.visualViewport) return
    // WKWebView can pan the visual viewport while the layout height stays fixed.
    // Pinch zoom is independent of keyboard clearance.
    const viewport = window.visualViewport
    const style = document.documentElement.style
    const sync = () => {
      const inset = viewport.scale === 1 ? Math.max(0, innerHeight - viewport.height - viewport.offsetTop) : 0
      if (inset > 0) style.setProperty('--ipad-ime', Math.ceil(inset) + 'px')
      else style.removeProperty('--ipad-ime')
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    window.addEventListener('resize', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      style.removeProperty('--ipad-ime')
    }
  }, [platform])
  useEffect(() => {
    if ((platform !== 'android' && platform !== 'ipados') || (formFactor !== 'tablet' && !managingRoutes)) return
    // Edge-to-edge WebViews can keep the same viewport when the keyboard opens.
    // Observe only the panel being edited, including dialogs rendered in a portal.
    const observer = new ResizeObserver(([{ target }]) => {
      const input = document.activeElement
      if (!input || !target.contains(input)) return
      const bounds = target.getBoundingClientRect()
      const field = input.closest('label') ?? input
      const rect = field.getBoundingClientRect()
      if (rect.top < bounds.top || rect.bottom > bounds.bottom) field.scrollIntoView({ block: 'start' })
    })
    const track = () => {
      const input = document.activeElement
      if (!input?.matches('.route-settings__input, .danmu-pop__input')) return
      const panel = input.closest('.route-settings__body, .cloud-drives__credential-dialog, .danmu-pop')
      if (panel) observer.observe(panel)
    }
    const stop = () => observer.disconnect()
    document.addEventListener('focusin', track)
    document.addEventListener('focusout', stop)
    return () => {
      stop()
      document.removeEventListener('focusin', track)
      document.removeEventListener('focusout', stop)
    }
  }, [platform, formFactor, managingRoutes])
  let page: ReactNode
  if (user.error) page = <RecoveryPage error={user.error} />
  else if (!user.ready) page = <main className="page"><Spinner /></main>
  else if (managingRoutes) page = <RouteSettings />
  else if (mobileWatch) {
    const watchId = playing ? playing[1] : detailing![1]
    const watchEpisode = playing ? (Number(playing[2]) || 0) : 0
    const watchKey = playing ? (route.query.get('issue') ?? undefined) : undefined
    page = <MobileWatchPage key={`${playing ? 'play' : 'detail'}:${watchId}`} id={watchId} initialEpisode={watchEpisode} initialKey={watchKey} startFullscreen={Boolean(playing)} />
  }
  else if (playing) page = <Suspense fallback={<main className="player" aria-busy="true" data-waiting="">
    <header className="player__top"><IconButton name="arrow-left" className="icon-btn--lg" label={t.action.back} onClick={() => back('/detail/' + playing[1])} /></header>
    <div className="player__center"><span className="spinner" role="status" aria-label={extra.loading} /></div>
  </main>}><Player key={route.key} id={playing[1]} episode={Number(playing[2]) || 0} requestedKey={route.query.get('issue') ?? undefined} /></Suspense>
  else if (browsePaths.includes(route.path) || libraryPaths.includes(route.path) || route.path === '/me/favorites') page = swipePage(route.path, route.query, scrollKey)
  else if (detailing) page = <DetailPage id={detailing[1]} key={route.path} />
  else if (/^\/person\/\d+$/.test(route.path)) page = <PersonPage id={route.path.slice(8)} key={route.path} />
  else if (route.path === '/search') page = !searchQuery ? <SearchHome routes={searchRoutes} />
    : searchRoutes ? <RouteSearchPage key={searchQuery} query={searchQuery} pageKey={scrollKey} /> : <SearchPage key={searchQuery} query={searchQuery} />
  else if (route.path === '/settings') page = <SettingsPage tablet={formFactor === 'tablet'} />
  else page = <main className="page"><EmptyState text={extra.pageNotFound}><a className="btn" href="#/">{t.nav.home}</a></EmptyState></main>
  const fullStage = (Boolean(playing) || mobileWatch || managingRoutes) && user.ready && !user.error
  const tabPage = mobile && user.ready && !user.error && !fullStage && (isBrowseTab(route.path) || isPersonalTab(route.path))
  const tabKey = tabFor(route.path)
  const paths = tabKey === 'library' ? libraryPaths : browsePaths
  const index = paths.indexOf(route.path === '/me/favorites' ? '/me' : route.path)
  const { handlers, preview } = usePageSwipe(route.key, paths, tabPage && !searchOpen ? index : -1, tabKey === 'library')
  if (tabPage) {
    const cached = mobileTabs.current.get(tabKey)
    // Keep the React element identity for a revisited route. The tab DOM is
    // already retained, and replacing its child on every route render made
    // MemoPageScroll and the active page tree do work even on a warm revisit.
    if (!cached || cached.scrollKey !== scrollKey) mobileTabs.current.set(tabKey, { path: route.path, page, scrollKey })
  } else mobileTabs.current.clear()
  // Keep one cached page per dock tab. A neighbor is transient and uses the
  // same React key after release, so its content and scroll layer stay put.
  const slots = new Map(Array.from(mobileTabs.current.values(), slot => [slot.path, slot]))
  if (tabPage && preview && preview !== route.path && slots.get(preview)?.scrollKey !== preview) {
    slots.set(preview, { path: preview, page: swipePage(preview), scrollKey: preview })
  }
  const liquidGlassEnabled = mobile && user.state.settings.liquidGlass !== false
  return <div className="app" {...handlers} data-platform={platform} data-mobile={dataAttr(mobile)} data-form-factor={formFactor} data-active-tab={tabPage ? tabKey : undefined}
    data-settings-active={tabPage && tabKey === 'settings' ? '' : undefined}
    data-fullscreen={dataAttr(windowState.fullscreen)} data-topbar={hidePhoneTopbar ? 'none' : showTabs ? 'tabs' : undefined}>
    <LiquidGlassDefs active={liquidGlassEnabled} platform={platform} />
    {formFactor === 'tablet' && !mobileWatch && !managingRoutes && <TabletRail path={route.path} />}
    {!playing && !mobileWatch && !managingRoutes && !hidePhoneTopbar && <Topbar path={route.path} query={searchQuery} routes={searchRoutes} routeKey={route.key} scrolled={scrolled} hidden={showTabs && !searchOpen && topbarHidden} formFactor={formFactor} onSearchOpenChange={setSearchOpen} />}
    {fullStage ? page : tabPage
      ? [...slots.values()].map(cached => {
        const key = tabFor(cached.path)
        const active = cached.path === route.path
        const neighbor = !active && cached.path === preview
        // Only Home can stay laid out. Channel and Library use intersection
        // observers for paging, and older WebViews need display:none for focus.
        const keepLayout = key === 'home' && isPhone && platform === 'android' && 'inert' in HTMLElement.prototype
        return <div key={cached.path} className="mobile-tab-page" data-tab={key} data-active={active ? '' : undefined}
          data-preview={dataAttr(neighbor)}
          data-keep-layout={dataAttr(keepLayout)}
          hidden={!active && !neighbor} aria-hidden={!active} inert={!active}>
          <PageActive.Provider value={active}>
            <MemoPageScroll pageKey={cached.scrollKey} onScroll={handlePageScroll} active={active} preview={neighbor}>{cached.page}</MemoPageScroll>
          </PageActive.Provider>
        </div>
      })
      : <MemoPageScroll pageKey={scrollKey} onScroll={handlePageScroll}>{page}</MemoPageScroll>}
    {showBottomNav && <BottomNav path={route.path} />}
    {!mobile && platform !== 'darwin' && <WindowControls state={windowState} />}
  </div>
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown }
  static getDerivedStateFromError(error: unknown) { return { error } }
  componentDidCatch(_error: unknown, _info: ErrorInfo) { /* The user gets a recoverable error surface, not diagnostic internals. */ }
  render() {
    if (this.state.error) return <main className="page"><ErrorState error={this.state.error} retry={() => location.reload()} /></main>
    return this.props.children
  }
}

export function App() {
  return <AppErrorBoundary><UiProvider><TooltipProvider><UserProvider><AppContent /></UserProvider></TooltipProvider></UiProvider></AppErrorBoundary>
}
