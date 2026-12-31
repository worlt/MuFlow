import { lazy, memo, startTransition, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useOptimistic, useRef, useState, type ReactNode } from 'react'
import { Switch } from '@base-ui/react/switch'
import type { ChannelFilters, ChannelQuery, ChannelSort, HistoryEntry, HomeFeed, MediaItem, MediaType, Page, RankBoard, Settings } from '../contract/types'
import { DEFAULT_DANMU, QUALITIES, SPEEDS } from '../contract/constants'
import { avatarText, continuing, episodeCountText, episodeRanges, episodeToPlay, groupHistory, playLabel, rangeOf, rankSub, speedLabel, statusText } from '../contract/rules'
import { fmt, t } from '../contract/copy'
import muflowLogo from './brand/muflow-mark.png?url'
import type { Detail, SearchResults, UpstreamUpdateResult } from '../shared/api'
import { extra } from '../copy.extra'
import { useFullscreenLayout } from './fullscreen-layout'
import { Cast, ContinueCard, dataAttr, EmptyState, EpisodeCells, EpisodeRangeBar, ErrorState, FavoriteButton, HistoryRemoveButton, Icon, IconButton, MediaCard, MediaImage, MetaRow, PosterBox, SelectMenu, Shelf, SkeletonCard, SkeletonGrid, Spinner, Tabs } from './components'
import { EpisodePicker, EpisodePreview } from './MobileEpisodes'
import { MobilePlayerPicker } from './MobilePlayerPicker'
import { errorText, useCatalogueRevision, useConfirm, useNotify, useRemote, useUser } from './state'
import { back, dismissBackLayer, go, onRouteLeave, useBackHandler } from './router'
import { playbackPreferences } from './playback-preferences'
import { pageMemory, pageMemoryKey } from './page-memory'
import { PageActive } from './mobile-swipe'
import { usePagedLibrary } from './library'
import { isMobilePlatform, useDeviceLayout, type FormFactor } from './device'
import { RouteSettings } from './RouteSettings'
import { MobileRouteLink } from './MobileRouteList'
import { AboutNotices } from './AboutNotices'
import { ReviewsPanel } from './ReviewsPanel'

const WatchPlayer = memo(lazy(() => import('./Player')))

/** How long a detail page is looked at before its episode is prepared. */
const DWELL_MS = 1200

export const mediaTypes: MediaType[] = ['tv', 'movie', 'variety', 'anime', 'doc']

function MobileHero({ items, sideBoard }: { items: MediaItem[]; sideBoard?: RankBoard }) {
  const count = items.length
  const loop = count > 1
  const [slot, setSlot] = useState(loop ? 1 : 0)
  const [animate, setAnimate] = useState(false)
  const [direction, setDirection] = useState<-1 | 0 | 1>(0)
  const heroRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const captionRef = useRef<HTMLDivElement>(null)
  const slotRef = useRef(slot)
  slotRef.current = slot
  const suppressClickRef = useRef(false)
  const dragRef = useRef<{
    startX: number
    startY: number
    startTime: number
    dx: number
    width: number
    lock: 'x' | 'y' | null
  } | null>(null)

  const activeIndex = count > 0 ? (loop ? ((slot - 1) % count + count) % count : 0) : 0
  const item = items[activeIndex]

  useEffect(() => {
    setAnimate(false)
    setDirection(0)
    setSlot(count > 1 ? 1 : 0)
  }, [count])

  useEffect(() => {
    if (!loop) return
    if (slot !== 0 && slot !== count + 1) return
    const target = slot === 0 ? count : 1
    const timer = window.setTimeout(() => {
      setAnimate(false)
      setSlot(target)
    }, 430)
    return () => window.clearTimeout(timer)
  }, [loop, slot, count])

  useEffect(() => {
    const hero = heroRef.current
    if (!hero || !loop) return
    const onTouchMove = (event: TouchEvent) => {
      const drag = dragRef.current
      const touch = event.touches[0]
      if (!drag || !touch) return
      const dx = touch.clientX - drag.startX
      const dy = touch.clientY - drag.startY
      if (!drag.lock) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        drag.lock = Math.abs(dx) > Math.abs(dy) * 1.05 ? 'x' : 'y'
      }
      if (drag.lock !== 'x') return
      if (event.cancelable) event.preventDefault()
      const maxPull = Math.max(120, drag.width * 0.96)
      const clamped = Math.max(-maxPull, Math.min(maxPull, dx))
      drag.dx = clamped
      const track = trackRef.current
      if (track) {
        track.style.transition = 'none'
        track.style.transform = `translate3d(calc(${-slotRef.current * 100}% + ${clamped}px), 0, 0)`
      }
      const caption = captionRef.current
      if (caption) {
        const progress = Math.min(1, Math.abs(clamped) / Math.max(160, drag.width * 0.65))
        caption.style.transition = 'none'
        caption.style.opacity = String(1 - progress * 0.72)
        caption.style.transform = `translate3d(${clamped * 0.18}px, 0, 0)`
      }
    }
    hero.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => hero.removeEventListener('touchmove', onTouchMove)
  }, [loop])

  if (!item) return null

  const slides = loop
    ? [
      { key: `clone-prev-${items[count - 1].id}`, entry: items[count - 1] },
      ...items.map(entry => ({ key: entry.id, entry })),
      { key: `clone-next-${items[0].id}`, entry: items[0] },
    ]
    : [{ key: item.id, entry: item }]

  const snapIfClone = () => {
    if (!loop) return slotRef.current
    if (slotRef.current === 0) {
      slotRef.current = count
      setAnimate(false)
      setSlot(count)
      return count
    }
    if (slotRef.current === count + 1) {
      slotRef.current = 1
      setAnimate(false)
      setSlot(1)
      return 1
    }
    return slotRef.current
  }

  const clearDragStyles = (restoreSlot?: number) => {
    const hero = heroRef.current
    if (hero) delete hero.dataset.paused
    const caption = captionRef.current
    if (caption) {
      caption.style.removeProperty('transition')
      caption.style.removeProperty('opacity')
      caption.style.removeProperty('transform')
    }
    const track = trackRef.current
    if (track) {
      track.style.removeProperty('transition')
      if (restoreSlot !== undefined) track.style.transform = `translate3d(${-restoreSlot * 100}%, 0, 0)`
    }
  }

  const step = (delta: 1 | -1) => {
    if (!loop) return
    const current = snapIfClone()
    const next = Math.max(0, Math.min(count + 1, current + delta))
    setDirection(delta)
    setAnimate(true)
    setSlot(next)
  }

  const jumpTo = (targetIndex: number) => {
    if (!loop || targetIndex === activeIndex) return
    setDirection(targetIndex > activeIndex ? 1 : -1)
    setAnimate(true)
    setSlot(targetIndex + 1)
  }

  const finishDrag = (endTouch?: { clientX: number; clientY: number }) => {
    const drag = dragRef.current
    dragRef.current = null
    if (!drag || !loop) {
      clearDragStyles()
      return
    }
    const dx = drag.lock === 'x'
      ? drag.dx
      : endTouch && Math.abs(endTouch.clientX - drag.startX) > Math.abs(endTouch.clientY - drag.startY)
        ? endTouch.clientX - drag.startX
        : 0
    const elapsed = Math.max(1, performance.now() - drag.startTime)
    const velocity = Math.abs(dx) / elapsed
    const distanceThreshold = Math.min(84, Math.max(40, drag.width * 0.22))
    const shouldStep = Math.abs(dx) > distanceThreshold || (velocity > 0.32 && Math.abs(dx) > 20)
    if (drag.lock === 'x' || shouldStep) {
      suppressClickRef.current = true
      window.setTimeout(() => { suppressClickRef.current = false }, 320)
    }
    if (shouldStep) {
      clearDragStyles()
      step(dx < 0 ? 1 : -1)
    } else {
      setAnimate(true)
      clearDragStyles(slotRef.current)
    }
  }

  const carousel = <section ref={heroRef} className="m-hero" data-paged={dataAttr(loop)}
    onTouchStart={event => {
      if (!loop) return
      const touch = event.touches[0]
      if (event.touches.length !== 1 || !touch) {
        dragRef.current = null
        return
      }
      const current = snapIfClone()
      event.currentTarget.dataset.paused = ''
      const width = event.currentTarget.getBoundingClientRect().width || 360
      dragRef.current = { startX: touch.clientX, startY: touch.clientY, startTime: performance.now(), dx: 0, width, lock: null }
      const track = trackRef.current
      if (track) track.style.transform = `translate3d(${-current * 100}%, 0, 0)`
    }}
    onTouchCancel={() => finishDrag()}
    onTouchEnd={event => finishDrag(event.changedTouches[0])}>
    <a className="m-hero__card" href={`#/detail/${item.id}`} aria-label={item.title}
      onClick={event => {
        if (suppressClickRef.current) {
          event.preventDefault()
          suppressClickRef.current = false
        }
      }}>
      <div
        ref={trackRef}
        className="m-hero__track"
        data-animate={dataAttr(animate)}
        style={{ transform: `translate3d(${-slot * 100}%, 0, 0)` }}
        onTransitionEnd={event => {
          if (event.target !== event.currentTarget || event.propertyName !== 'transform' || !loop) return
          if (slot === 0) {
            setAnimate(false)
            setSlot(count)
          } else if (slot === count + 1) {
            setAnimate(false)
            setSlot(1)
          }
        }}>
        {slides.map(({ key, entry }) => (
          <div className="m-hero__slide" key={key}>
            <MediaImage src={entry.backdrop ?? entry.poster} className="hero__img" eager ambient={!entry.backdrop} />
          </div>
        ))}
      </div>
      <div className="m-hero__shade" />
      <div ref={captionRef} className="m-hero__caption" data-dir={direction !== 0 ? direction : undefined} key={item.id}>
        <div className="m-hero__title">{item.title}</div>
        <div className="m-hero__sub">
          <MetaRow item={item} className="m-hero__meta" max={2} />
          {item.tagline && <span className="m-hero__tag">{item.tagline}</span>}
        </div>
      </div>
      <span className="m-hero__play" aria-hidden="true"><Icon name="play" /></span>
    </a>
    {loop && <div className="m-hero__dots" role="group" aria-label={t.nav.home}>
      {items.map((entry, i) => <button key={entry.id} type="button" className="m-hero__dot" aria-label={entry.title} aria-current={activeIndex === i || undefined} data-active={dataAttr(activeIndex === i)} onClick={() => jumpTo(i)}>
        <i className="hero__timer" onAnimationEnd={event => { if (activeIndex === i && !dragRef.current && event.animationName === 'mobile-hero-timer') step(1) }} />
      </button>)}
    </div>}
  </section>
  if (!sideBoard) return carousel
  return <div className="m-hero-layout">
    {carousel}
    <aside className="m-hero-side">
      <header className="m-hero-side__head">
        <span>{sideBoard.title}</span>
        {sideBoard.more && <a className="text-btn" href={`#${sideBoard.more}`}>{t.action.more}<Icon name="chevron-right" size="sm" /></a>}
      </header>
      <ol className="m-hero-side__list">
        {sideBoard.items.slice(0, 5).map((entry, i) => <li key={entry.id}>
          <a className="m-hero-side__item" href={`#/detail/${entry.id}`}>
            <span className="m-hero-side__num" data-top={i < 3 ? i + 1 : undefined}>{i + 1}</span>
            <PosterBox item={entry} className="m-hero-side__poster" fallback={false} />
            <span className="m-hero-side__text">
              <span className="m-hero-side__title" title={entry.title}>{entry.title}</span>
              {rankSub(entry) && <span className="m-hero-side__sub" title={rankSub(entry) ?? undefined}>{rankSub(entry)}</span>}
            </span>
            {Boolean(entry.score) && <span className="m-hero-side__score">{entry.score!.toFixed(1)}</span>}
          </a>
        </li>)}
      </ol>
    </aside>
  </div>
}

function Hero({ items, phone = false, sideBoard }: { items: MediaItem[]; phone?: boolean; sideBoard?: RankBoard }) {
  const [selectedId, setSelectedId] = useState<string>()
  const [paused, setPaused] = useState(false)
  if (phone) return <MobileHero items={items} sideBoard={sideBoard} />
  const index = Math.max(0, items.findIndex(entry => entry.id === selectedId))
  const item = items[index]
  if (!item) return null
  return <section className="hero" data-paused={dataAttr(paused)}>
    {items.map((entry, i) => <div className="hero__slide" key={entry.id} data-active={dataAttr(index === i)}><MediaImage src={entry.backdrop ?? entry.poster} className="hero__img" eager ambient={!entry.backdrop} /></div>)}
    <div className="hero__shade" />
    <div className="hero__body" key={item.id}>
      {item.kicker && <div className="hero__kicker">{item.kicker}</div>}<h1 className="hero__title" title={item.title}>{item.title}</h1><MetaRow item={item} className="hero__meta" />
      {(item.tagline || item.synopsis) && <p className="hero__tagline">{item.tagline || item.synopsis}</p>}
      <div className="hero__actions"><a className="btn btn--primary btn--lg" href={`#/play/${item.id}`}><Icon name="play" />{t.action.play}</a><a className="btn btn--glass btn--lg" href={`#/detail/${item.id}`}>{t.action.detail}</a></div>
    </div>
    {items.length > 1 && <div className="hero__pager"><button type="button" className="icon-btn hero__autoplay" aria-label={paused ? extra.carouselPlay : extra.carouselPause} onClick={() => setPaused(value => !value)}><Icon name={paused ? 'play' : 'pause'} /></button>{items.map((entry, i) => <button className="hero__thumb" key={entry.id} aria-label={entry.title} aria-current={index === i || undefined} data-active={dataAttr(index === i)} onClick={() => setSelectedId(entry.id)}>
      <MediaImage src={entry.backdrop ?? entry.poster} eager /><i className="hero__timer" onAnimationEnd={event => { if (index === i && !paused && event.animationName === 'hero-timer') setSelectedId(items[(i + 1) % items.length].id) }} />
    </button>)}</div>}
  </section>
}

function PhoneRankBoards({ boards }: { boards: Array<{ title: string; more?: string; items: MediaItem[] }> }) {
  const [selected, setSelected] = useState(boards[0]?.title ?? '')
  const active = boards.find(b => b.title === selected) ?? boards[0]
  if (!active) return null
  return <section className="section m-rank">
    <div className="m-rank__card">
      <header className="m-rank__head">
        <div className="m-rank__tabs" role="tablist">
          {boards.map(board => <button key={board.title} type="button" role="tab" className="m-rank__tab" aria-selected={board.title === active.title} data-active={dataAttr(board.title === active.title)} onClick={() => setSelected(board.title)}>{board.title}</button>)}
        </div>
        {active.more && <a className="text-btn m-rank__more" href={`#${active.more}`}>{t.action.more}<Icon name="chevron-right" size="sm" /></a>}
      </header>
      <ol className="rank__list fade-in" key={active.title}>
        {active.items.map((item, i) => <li key={item.id}>
          <a className="rank__item" href={`#/detail/${item.id}`}>
            <span className="rank__num" data-top={i < 3 ? i + 1 : undefined}>{i + 1}</span>
            <PosterBox item={item} className="rank__thumb" fallback={false} />
            <span className="rank__text">
              <span className="rank__name" title={item.title}>{item.title}</span>
              {rankSub(item) && <span className="rank__sub" title={rankSub(item) ?? undefined}>{rankSub(item)}</span>}
            </span>
            {Boolean(item.score) && <span className="rank__score">{item.score!.toFixed(1)}</span>}
          </a>
        </li>)}
      </ol>
    </div>
  </section>
}

function ContinueShelf({ history }: { history: HistoryEntry[] }) {
  const entries = continuing(history).slice(0, 14)
  const ids = entries.map(entry => entry.id).join(',')
  const result = useRemote(() => entries.length ? window.panda.data.byIds(entries.map(entry => entry.id)) : Promise.resolve([] as MediaItem[]), [ids])
  if (!history.length) return null
  if (result.error) return <section className="section"><ErrorState error={result.error} retry={result.reload} /></section>
  if (result.loading) return <Shelf title={t.home.continue} wide more="/me/history">{Array.from({ length: 5 }, (_, i) => <SkeletonCard key={i} wide />)}</Shelf>
  const byId = new Map(result.data?.map(item => [item.id, item]))
  const visible = entries.filter(entry => byId.has(entry.id))
  if (!visible.length) return null
  const mobile = isMobilePlatform(window.panda?.app.platform)
  return <Shelf title={t.home.continue} wide more="/me/history">{visible.map(entry => <ContinueCard item={byId.get(entry.id)!} history={entry} key={entry.id} showOverlay={!mobile} />)}</Shelf>
}

export const HomePage = memo(function HomePage() {
  const result = useRemote(() => window.panda.data.home(), [])
  const formFactor = useDeviceLayout(window.panda?.app.platform ?? 'win32')
  const isPhone = formFactor === 'phone'
  const mobile = formFactor !== 'desktop'
  // Only reserve a board for the carousel while the sidebar is visible.
  const [showSidebar, setShowSidebar] = useState(false)
  useLayoutEffect(() => {
    // Legacy WebViews use a single-column hero in the mobile fallback stylesheet.
    if (formFactor !== 'tablet' || !CSS.supports('padding', 'max(1px, 2px)')) return
    const wide = window.matchMedia('(min-width: 901px) and (orientation: landscape)')
    const update = () => setShowSidebar(wide.matches)
    update()
    wide.addEventListener('change', update)
    return () => wide.removeEventListener('change', update)
  }, [formFactor])
  // `home()` answers with what it has: the feed of the last read, or the top of a first read.
  // The feed read behind it, and the shelves that follow, arrive here.
  const [newer, setNewer] = useState<HomeFeed>()
  useEffect(() => window.panda.data.onHome(setNewer), [])
  const { state } = useUser()
  // The featured titles keep their place (and the slide being shown) while shelves arrive below.
  const feed = newer ?? result.data
  const hero = feed?.hero ?? []
  if (result.error) return <main className="page"><ErrorState error={result.error} retry={result.reload} /></main>
  if (!result.data) return <main className={`page${mobile ? '' : ' page--bleed'}`} aria-busy="true"><div className={mobile ? 'm-hero skel' : 'hero skel'} /><section className="section"><SkeletonGrid count={isPhone ? 6 : 7} /></section></main>
  const data = newer ?? result.data
  const hasShelf = data.shelves.some(shelf => shelf.kind !== 'continue' || continuing(state.history).length > 0)
  if (!data.hero.length && !hasShelf) return <main className="page"><EmptyState text={t.channel.empty} /></main>
  const heroIds = new Set(hero.map(entry => entry.id))
  const sideBoard: RankBoard | undefined = formFactor === 'tablet' && showSidebar && hero.length > 0
    ? (() => {
      const rank = data.shelves.find(shelf => shelf.kind === 'rank')
      if (rank?.kind === 'rank') {
        const board = rank.boards.find(entry => entry.items.every(item => !heroIds.has(item.id))) ?? rank.boards[0]
        if (board) return board
      }
      const card = data.shelves.find(shelf => shelf.kind === 'poster' || shelf.kind === 'wide')
      if (card && 'items' in card) return { title: card.title, more: card.more, items: card.items.slice(0, 5) }
      return undefined
    })()
    : undefined
  return <main className={`page${!mobile && data.hero.length ? ' page--bleed' : ''}`}>
    <Hero items={hero} phone={mobile} sideBoard={sideBoard} />
    {data.shelves.map(shelf => {
      if (shelf.kind === 'continue') return <ContinueShelf key={shelf.id} history={continuing(state.history)} />
      if (shelf.kind === 'rank') {
        if (isPhone) return <PhoneRankBoards key={shelf.id} boards={shelf.boards} />
        const boards = shelf.boards.filter(board => board !== sideBoard)
        return boards.length > 0 ? <section className="section rank" key={shelf.id}>{boards.map(board => <div className="rank__col" key={board.title}><h2 className="rank__title">{board.title}</h2><ol className="rank__list">{board.items.map((item, i) => <li key={item.id}><a className="rank__item" href={`#/detail/${item.id}`}><span className="rank__num">{i + 1}</span><PosterBox item={item} className="rank__thumb" fallback={false} /><span className="rank__text"><span className="rank__name" title={item.title}>{item.title}</span>{rankSub(item) && <span className="rank__sub" title={rankSub(item) ?? undefined}>{rankSub(item)}</span>}</span>{Boolean(item.score) && <span className="rank__score">{item.score!.toFixed(1)}</span>}</a></li>)}</ol></div>)}</section> : null
      }
      if (mobile && shelf.items.length > 0) {
        const wide = shelf.kind === 'wide'
        const items = shelf.items.slice(0, isPhone ? (wide ? 4 : 6) : (wide ? 6 : 12))
        return <section className="section" key={shelf.id}>
          <header className="section__head"><h2 className="section__title">{shelf.title}</h2>{shelf.more && <a className="text-btn" href={`#${shelf.more}`}>{t.action.more}<Icon name="chevron-right" /></a>}</header>
          <div className={`grid grid--${wide ? 'wide' : 'poster'}`}>{items.map(item => <MediaCard item={item} wide={wide} key={item.id} />)}</div>
        </section>
      }
      return shelf.items.length > 0 && <Shelf key={shelf.id} title={shelf.title} more={shelf.more} wide={shelf.kind === 'wide'}>{shelf.items.map(item => <MediaCard item={item} wide={shelf.kind === 'wide'} key={item.id} />)}</Shelf>
    })}
  </main>
})

function FilterRow({ name, values, selected, onChange, formFactor }: {
  name: 'genre' | 'region' | 'year'; values: string[]; selected?: string; onChange: (value: string) => void; formFactor: FormFactor
}) {
  const [expanded, setExpanded] = useState(false)
  const chips = useRef<HTMLDivElement>(null)
  const tablet = formFactor === 'tablet'
  const limit = name === 'region' ? 9 : 12
  const shown = formFactor === 'desktop' && !expanded ? values.slice(0, limit) : values
  const visible = selected && !shown.includes(selected) ? [...shown, selected] : shown
  useLayoutEffect(() => {
    const row = chips.current
    if (!tablet || !row) return
    const reveal = () => {
      // Use whole columns in both layouts, including after a split-view resize.
      if (!row.clientWidth) return
      const columns = Math.max(1, Math.floor(row.clientWidth / 78))
      row.style.setProperty('--filter-columns', String(columns))
      const active = row.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (!active) return
      if (expanded) {
        row.scrollTop = active.offsetTop - (row.clientHeight - active.offsetHeight) / 2
      } else if (active.offsetLeft < row.scrollLeft || active.offsetLeft + active.offsetWidth > row.scrollLeft + row.clientWidth) {
        row.scrollLeft = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2
      }
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(row)
    return () => observer.disconnect()
  }, [tablet, selected, expanded])
  const expandLabel = expanded ? t.action.collapse : t.action.expand
  const expand = (tablet || (formFactor === 'desktop' && values.length > limit)) && <button type="button" className="text-btn filters__expand"
    aria-expanded={expanded} aria-label={`${t.channel[name]} ${expandLabel}`} onClick={() => setExpanded(value => !value)}>
    {expandLabel}<Icon name={expanded && !tablet ? 'chevron-up' : 'chevron-down'} size="sm" />
  </button>
  return <div className="filters__row" role="group" aria-label={t.channel[name]} data-expanded={dataAttr(expanded)}>
    <span className="filters__label">{t.channel[name]}</span>
    <div className="filters__chips" ref={chips}>
      {['', ...visible].map(value => <button className="chip" key={value} data-wide={dataAttr(tablet && value.length > 5)} aria-pressed={(selected || '') === value} onClick={() => {
        if (tablet) setExpanded(false)
        onChange(value)
      }}>{value || t.channel.all}</button>)}
      {!tablet && expand}
    </div>
    {tablet && expand}
  </div>
}

const channelSorts = [
  { value: 'hot', label: t.channel.sortHot }, { value: 'new', label: t.channel.sortNew }, { value: 'score', label: t.channel.sortScore },
] as const

function FilterRows({ filters, query, onChange, formFactor }: {
  filters: ChannelFilters; query: ChannelQuery; onChange: (patch: Partial<ChannelQuery>) => void; formFactor: FormFactor
}) {
  const [collapsed, setCollapsed] = useState(false)
  const tablet = formFactor === 'tablet'
  const hasFilters = Boolean(query.genre || query.region || query.year)
  const rows = <div className="filters">
    {formFactor === 'phone' && <div className="filters__row filters__row--sort" role="group" aria-label={extra.channelSort}>
      <div className="filters__chips">
        {channelSorts.map(({ value, label }) => (
          <button key={value} className="chip" aria-pressed={query.sort === value} onClick={() => onChange({ sort: value })}>{label}</button>
        ))}
      </div>
    </div>}
    <FilterRow name="genre" values={filters.genres} selected={query.genre} onChange={genre => onChange({ genre })} formFactor={formFactor} />
    {filters.regions.length > 1 && <FilterRow name="region" values={filters.regions} selected={query.region} onChange={region => onChange({ region })} formFactor={formFactor} />}
    <FilterRow name="year" values={filters.years} selected={query.year} onChange={year => onChange({ year })} formFactor={formFactor} />
  </div>
  if (!tablet) return rows
  return <>
    <div className="filters__panel" data-collapsed={dataAttr(collapsed)} inert={collapsed} aria-hidden={collapsed}>
      <div>{rows}</div>
    </div>
    <div className="filters__toolbar">
      <Tabs variant="plain" value={query.sort} items={channelSorts} onChange={value => onChange({ sort: value as ChannelSort })} />
      {hasFilters && <button type="button" className="text-btn" onClick={() => onChange({ genre: undefined, region: undefined, year: undefined })}>{t.action.clearFilters}</button>}
      <button type="button" className="text-btn filters__toggle" aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>
        <Icon name="filter" size="sm" />{collapsed ? extra.showFilters : extra.hideFilters}
      </button>
    </div>
  </>
}

/** A poster grid that asks for its next page as the end of the list comes into view. */
function PagedGrid({ load, cacheKey, empty }: { load: (cursor?: string) => Promise<Page<MediaItem>>; cacheKey: string; empty?: ReactNode }) {
  const active = useContext(PageActive)
  const [pages, setPages] = useState<Page<MediaItem>[]>(() => pageMemory.get(cacheKey)?.pages ?? [])
  const [loading, setLoading] = useState(() => !pageMemory.get(cacheKey)?.pages)
  const [error, setError] = useState<unknown>(null)
  const [revision, setRevision] = useState(0)
  const [moreLoading, setMoreLoading] = useState(false)
  const [moreError, setMoreError] = useState<unknown>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const epoch = useRef(0)
  const busy = useRef(false)
  useEffect(() => {
    const at = ++epoch.current
    busy.current = false
    if (revision === 0 && pageMemory.get(cacheKey)?.pages) return () => { epoch.current++ }
    setLoading(true); setError(null)
    void load().then(first => {
      if (at !== epoch.current) return
      const nextPages = [first]
      pageMemory.savePages(cacheKey, nextPages); setPages(nextPages)
    }, problem => { if (at === epoch.current) setError(problem) }).finally(() => { if (at === epoch.current) setLoading(false) })
    return () => { epoch.current++ }
  }, [load, cacheKey, revision])
  const next = pages[pages.length - 1]?.next
  const loadMore = useCallback(async () => {
    if (!next || busy.current || loading) return
    const at = epoch.current
    busy.current = true; setMoreLoading(true); setMoreError(null)
    try {
      const page = await load(next)
      if (at === epoch.current) setPages(previous => {
        const nextPages = [...previous, page]
        pageMemory.savePages(cacheKey, nextPages)
        return nextPages
      })
    } catch (error) { if (at === epoch.current) setMoreError(error) }
    finally { if (at === epoch.current) { busy.current = false; setMoreLoading(false) } }
  }, [next, load, loading, cacheKey])
  useEffect(() => {
    if (!active || !next || moreError || moreLoading || !sentinel.current) return
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting ?? entry.intersectionRatio > 0)) void loadMore() }, { rootMargin: '300px' })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [active, next, moreError, moreLoading, loadMore])
  if (loading) return <SkeletonGrid />
  if (error) return <ErrorState error={error} retry={() => { pageMemory.reset(cacheKey); setRevision(value => value + 1) }} />
  const seen = new Set<string>()
  const items = pages.flatMap(page => page.items).filter(item => { if (seen.has(item.id)) return false; seen.add(item.id); return true })
  if (!items.length && !next) return <EmptyState text={t.channel.empty}>{empty}</EmptyState>
  return <div className="fade-in"><div className="grid grid--poster">{items.map(item => <MediaCard item={item} key={item.id} />)}</div>
    {moreError ? <ErrorState error={moreError} retry={() => void loadMore()} /> : next
      ? <div ref={sentinel} aria-hidden={!moreLoading}><Spinner /></div>
      : <p className="list-end">{t.channel.end}</p>}
  </div>
}

function ChannelResults({ type, query, cacheKey }: { type: MediaType; query: ChannelQuery; cacheKey: string }) {
  const queryKey = JSON.stringify(query)
  const load = useCallback((cursor?: string) => window.panda.data.channel(type, query, cursor), [type, queryKey])
  return <PagedGrid key={cacheKey} cacheKey={cacheKey} load={load} empty={<button className="btn" onClick={() => go(`/channel/${type}`, { replace: true })}>{t.action.clearFilters}</button>} />
}

function readChannelQuery(params: URLSearchParams): ChannelQuery {
  const sort = params.get('sort')
  return {
    sort: sort === 'new' || sort === 'score' ? sort : 'hot',
    genre: params.get('genre') || undefined,
    region: params.get('region') || undefined,
    year: params.get('year') || undefined,
  }
}

function channelQuerySearch(query: ChannelQuery) {
  return new URLSearchParams(Object.entries(query).filter(([key, value]) => Boolean(value) && !(key === 'sort' && value === 'hot')) as [string, string][]).toString()
}

export const ChannelPage = memo(function ChannelPage({ type, params }: { type: MediaType; params: URLSearchParams }) {
  const result = useRemote(() => window.panda.data.filters(type), [type])
  const formFactor = useDeviceLayout(window.panda?.app.platform ?? 'win32')
  const paramsKey = params.toString()
  const [query, setQuery] = useState<ChannelQuery>(() => readChannelQuery(params))
  useEffect(() => {
    setQuery(readChannelQuery(new URLSearchParams(paramsKey)))
  }, [paramsKey, type])
  const change = (patch: Partial<ChannelQuery>) => {
    const next = { ...query, ...patch }
    setQuery(next)
    const search = channelQuerySearch(next)
    go(`/channel/${type}${search ? `?${search}` : ''}`, { replace: true })
  }
  const cacheKey = pageMemoryKey(`/channel/${type}`, new URLSearchParams(channelQuerySearch(query)))
  return <main className="page">
    {formFactor !== 'desktop' ? <h1 className="sr-only">{t.nav[type]}</h1> : <header className="page__head">
      <h1 className="page__title">{t.nav[type]}</h1>
      <div className="page__tools"><Tabs variant="plain" value={query.sort} items={channelSorts} onChange={value => change({ sort: value as ChannelSort })} /></div>
    </header>}
    {result.error ? <ErrorState error={result.error} retry={result.reload} /> : result.data ? <><FilterRows filters={result.data} query={query} onChange={change} formFactor={formFactor} /><ChannelResults type={type} query={query} cacheKey={cacheKey} /></> : <SkeletonGrid />}
  </main>
})

function Synopsis({ text, mobileItem }: { text: string; mobileItem?: Detail }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const summary = useRef<HTMLDivElement>(null)
  const previousHeight = useRef<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflow, setOverflow] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => { if (!expanded) setOverflow(el.scrollHeight > el.clientHeight + 2) }
    const observer = new ResizeObserver(check)
    observer.observe(el)
    void document.fonts.ready.then(check)
    check()
    return () => observer.disconnect()
  }, [text, expanded])
  const paragraph = <p className="detail__synopsis" ref={ref} data-clamped={dataAttr(!expanded)}>{text}</p>
  useLayoutEffect(() => {
    const element = summary.current
    const from = previousHeight.current
    previousHeight.current = null
    if (!element || from === null || !element.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = element.getBoundingClientRect().height
    if (Math.abs(to - from) < 1) return
    const style = getComputedStyle(element)
    const animation = element.animate([{ height: from + 'px' }, { height: to + 'px' }], {
      duration: parseFloat(style.getPropertyValue('--dur-3')),
      easing: style.getPropertyValue('--ease-out').trim(),
    })
    return () => animation.cancel()
  }, [expanded, text])
  const toggle = () => {
    previousHeight.current = summary.current?.getBoundingClientRect().height ?? null
    setExpanded(value => !value)
  }
  if (!mobileItem) return <>{paragraph}{overflow && <button className="text-btn detail__more" onClick={toggle}>{expanded ? t.action.collapse : t.action.expand}</button>}</>
  const { directors, cast } = mobileItem
  const hasCredits = Boolean(directors?.length || cast?.length)
  if (!hasCredits && !text) return null
  return <div className="watch-summary" ref={summary}>
    <div className="watch-summary__intro">
      {text ? paragraph : <span>{t.detail.cast}</span>}
      {(overflow || hasCredits) && <button type="button" className="watch-summary__toggle" aria-expanded={expanded} onClick={toggle}
        aria-label={`${expanded ? t.action.collapse : t.action.expand}${text ? extra.synopsis : t.detail.cast}`}><Icon name="chevron-down" size="sm" /></button>}
    </div>
    {expanded && hasCredits && <dl className="credits fade-in">
      {directors?.length ? <div><dt>{t.detail.director}</dt><dd>{directors.join('、')}</dd></div> : null}
      {cast?.length ? <div><dt>{t.detail.starring}</dt><dd>{cast.map(person => person.name).join('、')}</dd></div> : null}
    </dl>}
  </div>
}

function EpisodeSection({ item, current }: { item: MediaItem; current?: number }) {
  const ranges = episodeRanges(item.episodes ?? 0, item.episodeNumbers)
  const initial = rangeOf(ranges, current)
  const [selected, setSelected] = useState<number>()
  useEffect(() => { setSelected(undefined) }, [item.id, current])
  const range = ranges.find(value => value.from === selected) ?? initial
  if (!range) return null
  return <section className="section">
    <header className="section__head">
      <div className="section__title-row">
        <h2 className="section__title">{t.detail.episodes}</h2>
        <span className="watch-eps__count">{episodeCountText(item)}</span>
      </div>
      <EpisodeRangeBar ranges={ranges} activeFrom={range.from} onSelect={setSelected} />
    </header>
    <div className="section__body">
      <div className={`${item.episodeTitles?.length ? 'eplist eplist--cols' : 'eps'} fade-in`} key={range.from}>
        <EpisodeCells item={item} current={current} from={range.from} to={range.to} />
      </div>
    </div>
  </section>
}

export function MobileWatchPage({ id, initialEpisode, initialKey, startFullscreen }: { id: string; initialEpisode: number; initialKey?: string; startFullscreen: boolean }) {
  const [fullscreen, setFullscreen] = useState(startFullscreen)
  const fullscreenLayout = useFullscreenLayout(fullscreen)
  const fullscreenView = fullscreenLayout.view
  const [episodesOpen, setEpisodesOpen] = useState(false)
  const episodesButton = useRef<HTMLButtonElement>(null)
  const episodeSheet = useRef<HTMLElement>(null)
  const formFactor = useDeviceLayout(window.panda.app.platform)
  const [selected, setSelected] = useState<{ episode: number; key?: string; manual?: boolean }>(() => ({ episode: initialEpisode, key: initialKey }))
  const [currentEpisode, setCurrentEpisode] = useState<number | undefined>(initialEpisode || undefined)
  const result = useRemote(() => window.panda.data.subject(id), [id])
  const enriched = useRemote(() => window.panda.data.detail(id), [id])
  const related = useRemote(() => window.panda.data.related(id), [id])
  const catalogueRevision = useCatalogueRevision(id)
  const availability = useRemote(() => window.panda.data.availability(id), [id, catalogueRevision], true)
  const { state } = useUser()
  const notify = useNotify()
  const history = state.history.find(entry => entry.id === id)
  const exitFullscreen = useCallback(() => {
    void window.panda.window.fullscreen(false).catch(error => notify(errorText(error)))
  }, [notify])

  useEffect(() => {
    const unsubscribe = window.panda.window.subscribe(value => setFullscreen(value.fullscreen))
    if (startFullscreen) {
      void window.panda.window.fullscreen(true).catch(error => notify(errorText(error)))
    } else {
      void window.panda.window.getState().then(value => setFullscreen(value.fullscreen), () => {})
    }
    return () => {
      unsubscribe()
      void window.panda.window.fullscreen(false).catch(() => {})
    }
  }, [startFullscreen, notify])

  useBackHandler(fullscreen, exitFullscreen)
  useLayoutEffect(() => { if (fullscreen) setEpisodesOpen(false) }, [fullscreen])

  const closeEpisodes = useCallback(() => {
    const sheet = episodeSheet.current
    const finish = () => {
      if (sheet !== episodeSheet.current) return
      setEpisodesOpen(false)
    }
    // Slide only the picker away. The inline video keeps playing above it.
    if (!sheet?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
    if (sheet.inert) return
    sheet.inert = true
    const exit = sheet.animate([
      { transform: 'translateY(0)' }, { transform: 'translateY(100%)' },
    ], { duration: 210, easing: 'cubic-bezier(.32,0,.3,1)', fill: 'forwards' })
    exit.onfinish = exit.oncancel = finish
  }, [])
  useBackHandler(episodesOpen && !fullscreen, closeEpisodes)

  useEffect(() => {
    if (initialEpisode > 0) {
      setSelected({ episode: initialEpisode, key: initialKey })
      setCurrentEpisode(initialEpisode)
    }
  }, [initialEpisode, initialKey])

  const selectEpisode = useCallback((episode: number, key?: string, manual = true) => {
    setEpisodesOpen(false)
    setSelected({ episode, key, manual })
    setCurrentEpisode(episode || undefined)
  }, [])

  const item: Detail | undefined = result.data ? { ...(enriched.data ?? result.data), ...availability.data,
    ...(result.data.type === 'variety' ? { unit: '期' as const } : {}) } : undefined
  const showEpisodes = Boolean(episodesOpen && !fullscreen && item?.episodes)
  const wasShowingEpisodes = useRef(false)
  useLayoutEffect(() => {
    // Head back to the trigger only after React removes inert from its parent.
    if (wasShowingEpisodes.current && !showEpisodes && !fullscreen) {
      episodesButton.current?.focus({ preventScroll: true })
    }
    wasShowingEpisodes.current = showEpisodes
  }, [showEpisodes, fullscreen])
  const historyEpisode = history && (availability.data ? episodeToPlay(availability.data, history.episode, history.episodeKey) : history.episode)
  const activeEpisode = currentEpisode ?? historyEpisode ?? 1
  const leaveLoading = () => {
    if (dismissBackLayer()) return
    if (fullscreen) exitFullscreen()
    else back('/')
  }

  return <main className="mobile-watch" data-fullscreen={dataAttr(fullscreen)} data-fullscreen-view={dataAttr(fullscreenView)} data-fullscreen-transition={dataAttr(fullscreenLayout.transitioning)}>
    <div className="mobile-watch__stage">
      <MediaImage src={item?.backdrop ?? item?.poster} className="mobile-watch__ambient" />
      <div className="mobile-watch__player">
        <Suspense fallback={<div className="player" data-embedded="" data-mini={dataAttr(!fullscreenView)} aria-busy="true" data-waiting="">
          <header className="player__top"><IconButton name="arrow-left" className="icon-btn--lg" label={fullscreen ? t.player.exitFullscreen : t.action.back} onClick={leaveLoading} /></header>
          <div className="player__center"><span className="spinner" role="status" aria-label={extra.loading} /></div>
        </div>}>
          <WatchPlayer
            id={id}
            episode={selected.episode}
            requestedKey={selected.key}
            embedded
            fullscreenLayout={fullscreenView}
            manualSelection={selected.manual}
            onEpisodeChange={setCurrentEpisode}
            onSelectEpisode={selectEpisode}
          />
        </Suspense>
      </div>
    </div>
    <div className="mobile-watch__info" inert={fullscreenView}>
    <div className="mobile-watch__body" inert={showEpisodes} aria-hidden={showEpisodes}>
      {result.error ? <ErrorState error={result.error} retry={result.reload} /> : !item ? <div className="watch-head watch-head--loading" aria-busy="true">
        <span className="skel skel--text" />
        <span className="skel skel--text skel--short" />
      </div> : <>
        <section className="watch-head">
          <div className="watch-head__row">
            <h1 className="watch-head__title">{item.title}</h1>
            <FavoriteButton id={id} compact />
          </div>
          <MetaRow item={item} className="watch-head__meta" region max={4} completion />
          <Synopsis text={item.synopsis ?? ''} mobileItem={item} />
        </section>
        {availability.loading && !availability.data && item.type !== 'movie'
          ? <section className="section"><Spinner /></section>
          : availability.error && item.type !== 'movie'
            ? <section className="section"><ErrorState error={availability.error} retry={availability.reload} /></section>
            : <EpisodePreview item={item} current={activeEpisode} onSelect={selectEpisode} tablet={formFactor === 'tablet'}
              trigger={episodesButton} onOpen={() => setEpisodesOpen(true)} />}
        <Cast people={item.people?.length ? item.people : item.cast} />
        <ReviewsPanel id={id} />
        {Boolean(enriched.error) && <section className="section"><ErrorState error={enriched.error} retry={enriched.reload} /></section>}
        {related.error
          ? <section className="section"><ErrorState context={extra.relatedFailed} error={related.error} retry={related.reload} /></section>
          : related.data?.length
            ? <section className="section"><header className="section__head"><h2 className="section__title">{t.detail.related}</h2></header><div className="grid grid--poster">{related.data.slice(0, 9).map(entry => <MediaCard key={entry.id} item={entry} />)}</div></section>
            : null}
      </>}
    </div>
    {showEpisodes && item && <section ref={episodeSheet} className="episode-sheet" aria-label={extra.allEpisodes} onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); closeEpisodes() }
    }}>
      <EpisodePicker item={item} current={activeEpisode} onSelect={selectEpisode}
        title={<h2 className="section__title">{t.detail.episodes}</h2>}
        close={<button type="button" className="icon-btn" aria-label={t.action.close} onClick={closeEpisodes} autoFocus><Icon name="close" /></button>} />
    </section>}
    </div>
  </main>
}

export function DetailPage({ id }: { id: string }) {
  const [prepareAt] = useState(() => performance.now() + DWELL_MS)
  const result = useRemote(() => window.panda.data.subject(id), [id])
  const enriched = useRemote(() => window.panda.data.detail(id), [id])
  const related = useRemote(() => window.panda.data.related(id), [id])
  const catalogueRevision = useCatalogueRevision(id)
  const availability = useRemote(() => window.panda.data.availability(id), [id, catalogueRevision], true)
  const { state } = useUser()
  const history = state.history.find(entry => entry.id === id)
  const preferredEpisode = history?.episode ?? 1
  const historyEpisode = availability.data ? episodeToPlay(availability.data, preferredEpisode, history?.episodeKey) : preferredEpisode
  const historyKey = availability.data?.episodeKeys?.[historyEpisode - 1]
  const historyQuality = state.settings.quality
  const hasAvailability = Boolean(availability.data)
  // Someone who stays on the page is likely to press play: the source for the episode they
  // would get is chosen meanwhile, so the picture comes at once. A failure here is not theirs to see.
  useEffect(() => {
    if (!hasAvailability) return
    const timer = setTimeout(() => void window.panda.data.playback(id, historyEpisode,
      playbackPreferences.wantedQuality({ quality: historyQuality }), historyKey).catch(() => {}), Math.max(0, prepareAt - performance.now()))
    return () => clearTimeout(timer)
  }, [id, prepareAt, hasAvailability, historyEpisode, historyKey, historyQuality])
  if (result.error) return <main className="page"><ErrorState error={result.error} retry={result.reload} /></main>
  if (!result.data) return <main className="page"><SkeletonGrid count={7} /></main>
  const item: Detail = { ...(enriched.data ?? result.data), ...availability.data }
  return <main className="page page--bleed">
    <div className="detail__backdrop"><MediaImage src={item.backdrop ?? item.poster} className="detail__bg" eager ambient={!item.backdrop} /><div className="detail__shade" /></div>
    <div className="detail__head"><PosterBox item={item} className="detail__poster" /><div className="detail__info"><div className="detail__identity"><h1 className="detail__title">{item.title}</h1>
      {item.originalTitle && item.originalTitle !== item.title && <div className="detail__orig">{item.originalTitle}</div>}<MetaRow item={item} className="detail__meta" region max={3} completion /></div>
      <div className="detail__body"><div className="detail__actions"><a className="btn btn--primary btn--lg" href={`#/play/${id}`}><Icon name="play" />{playLabel(item, history)}</a><FavoriteButton id={id} /></div>
      {item.synopsis && <Synopsis text={item.synopsis} />}
      {(item.directors?.length || item.cast?.length) ? <dl className="credits">{item.directors?.length ? <div><dt>{t.detail.director}</dt><dd>{item.directors.join(' / ')}</dd></div> : null}{item.cast?.length ? <div><dt>{t.detail.starring}</dt><dd>{item.cast.map(person => person.name).join(' / ')}</dd></div> : null}</dl> : null}</div>
    </div></div>
    {availability.loading && !availability.data && item.type !== 'movie' ? <section className="section"><Spinner /></section> : availability.error && item.type !== 'movie' ? <section className="section"><ErrorState error={availability.error} retry={availability.reload} /></section> : <EpisodeSection item={item} current={history && historyEpisode} />}
    <Cast people={item.people?.length ? item.people : item.cast} />
    {Boolean(enriched.error) && <section className="section"><ErrorState error={enriched.error} retry={enriched.reload} /></section>}
    {related.error ? <section className="section"><ErrorState error={related.error} retry={related.reload} /></section> : related.data?.length ? <Shelf title={t.detail.related}>{related.data.map(entry => <MediaCard key={entry.id} item={entry} />)}</Shelf> : null}
  </main>
}

export function RecoveryPage({ error }: { error: unknown }) {
  const user = useUser()
  const recovery = useRemote(() => window.panda.user.recovery(), [])
  const confirm = useConfirm()
  const notify = useNotify()
  const [busy, setBusy] = useState(false)
  const restore = async (backup: boolean) => {
    if (!await confirm({ title: backup ? extra.restoreConfirm : extra.resetConfirm, confirm: backup ? extra.restoreBackup : extra.resetData, danger: !backup })) return
    setBusy(true)
    try { await window.panda.user.recover(backup); user.reload() }
    catch (problem) { notify(errorText(problem)); recovery.reload() }
    finally { setBusy(false) }
  }
  const exportFile = async () => {
    setBusy(true)
    try { if ((await window.panda.user.exportRecovery()).status === 'saved') notify(extra.recoveryExported) }
    catch (problem) { notify(errorText(problem)) }
    finally { setBusy(false) }
  }
  if (!recovery.data?.needed) return <main className="page"><ErrorState error={recovery.error ?? error} retry={user.reload} /></main>
  return <main className="page"><header className="page__head"><h1 className="page__title">{extra.stateCorrupt}</h1></header><div className="settings__body">
    <p>{recovery.data.canExport === false ? extra.mobileRecoveryDescription : extra.recoveryDescription}</p><div className="detail__actions">
      {recovery.data.canExport !== false && <button className="btn" disabled={busy} onClick={() => void exportFile()}>{extra.exportRecovery}</button>}
      {recovery.data.canRestore && <button className="btn btn--primary" disabled={busy} onClick={() => void restore(true)}>{extra.restoreBackup}</button>}
      <button className="btn btn--danger" disabled={busy} onClick={() => void restore(false)}>{extra.resetData}</button>
      <button className="btn btn--ghost" disabled={busy} onClick={user.reload}>{t.action.retry}</button>
    </div></div></main>
}

/** Everything one person worked on. Their name and the list are asked for together; the name arrives first. */
export function PersonPage({ id }: { id: string }) {
  const person = useRemote(() => window.panda.data.person(id), [id])
  const load = useCallback((cursor?: string) => window.panda.data.personWorks(id, cursor), [id])
  if (person.error) return <main className="page"><ErrorState error={person.error} retry={person.reload} /></main>
  return <main className="page"><header className="page__head page__head--person">
    <span className="cast__avatar">{person.data && <MediaImage src={person.data.photo} eager fallback={avatarText(person.data.name)} />}</span>
    <div className="page__heading"><div className="page__kicker">{extra.personWorks}</div><h1 className="page__title">{person.data?.name ?? extra.loading}</h1></div>
  </header><PagedGrid load={load} cacheKey={`/person/${id}`} /></main>
}

export function SearchPage({ query }: { query: string }) {
  const result = useRemote<SearchResults>(async () => {
    if (!query) return { items: [] }
    const { data } = window.panda
    return data.searchResults ? data.searchResults(query) : { items: await data.search(query) }
  }, [query], true, query)
  const formFactor = useDeviceLayout(window.panda?.app.platform ?? 'win32')
  const isPhone = formFactor === 'phone'
  const [selectedType, setType] = useState('')
  const { dispatch } = useUser()
  const notify = useNotify()
  useEffect(() => { void dispatch({ type: 'search:add', query }).catch(error => notify(errorText(error))) }, [query, dispatch])
  const present = mediaTypes.filter(value => result.data?.items.some(item => item.type === value))
  const type = present.find(value => value === selectedType) ?? ''
  const rows = (result.data?.items ?? []).filter(item => !type || item.type === type)
  const best = rows[0]
  const warning = result.error && best ? errorText(result.error) : result.data?.warning?.message
  const warningText = formFactor === 'desktop' ? `${extra.partialSearch} · ${warning}` : extra.partialSearch
  const exact = best && best.title.toLowerCase().includes(query.trim().toLowerCase())
  const cards = exact ? rows.slice(1) : rows
  return <main className="page">
    {isPhone ? <>
      <h1 className="sr-only">{query || t.search.label}</h1>
      {present.length > 1 && <div className="m-search-tabs"><Tabs variant="plain" value={type} items={[{ value: '', label: t.search.all }, ...present.map(value => ({ value, label: t.nav[value] }))]} onChange={setType} /></div>}
    </> : <header className="page__head"><div className="page__heading"><div className="page__kicker">{t.search.results}</div><h1 className="page__title">{query || t.search.label}</h1></div>{present.length > 1 && <div className="page__tools"><Tabs variant="plain" value={type} items={[{ value: '', label: t.search.all }, ...present.map(value => ({ value, label: t.nav[value] }))]} onChange={setType} /></div>}</header>}
    {warning && <div className="setrow search-warning" role="status" aria-busy={result.loading}>
      <span className="setrow__label">{result.loading ? extra.loading : warningText}</span>
      <button className="btn btn--sm" onClick={result.reload} disabled={result.loading}>{t.action.retry}</button>
    </div>}
    {!best ? result.loading ? <SkeletonGrid /> : result.error ? <ErrorState error={result.error} retry={result.reload} context={extra.searchIncomplete} /> : <EmptyState icon="search-x" text={t.search.empty} /> : <div className="fade-in" key={`${query}:${type}`}>
      {exact && <div className="feature"><a className="poster feature__poster" href={`#/detail/${best.id}`} tabIndex={-1}><MediaImage src={best.poster} fallback={<span className="card__fallback">{best.title}</span>} /></a><div><h2 className="feature__title"><a href={`#/detail/${best.id}`} title={best.title}>{best.title}</a></h2><MetaRow item={best} className="feature__meta" region />{(best.synopsis || best.tagline) && <p className="feature__tagline">{best.synopsis || best.tagline}</p>}<div className="feature__actions"><a className="btn btn--primary" href={`#/play/${best.id}`}><Icon name="play" />{t.action.play}</a><a className="btn" href={`#/detail/${best.id}`}>{t.action.detail}</a></div></div></div>}
      {cards.length > 0 && <div className="grid grid--poster">{cards.map(item => <MediaCard key={item.id} item={item} />)}</div>}
    </div>}
  </main>
}

const libraryTabs = [{ value: 'favorites', label: t.me.favorites }, { value: 'history', label: t.me.history }]
type LibrarySelection = { selected: Set<string>; toggle: (id: string) => void }

export function LibraryPage({ historyTab, cacheKey }: { historyTab: boolean; cacheKey: string }) {
  const mobile = isMobilePlatform(window.panda?.app.platform)
  const { state, dispatch } = useUser()
  const confirm = useConfirm()
  const notify = useNotify()
  const ids = historyTab ? state.history.map(entry => entry.id) : state.favorites
  const [selected, setSelected] = useState<Set<string> | null>(null)
  const [saving, setSaving] = useState(false)
  const selecting = selected !== null
  const picked = selected ? ids.filter(id => selected.has(id)) : []
  const all = picked.length === ids.length
  const cancel = () => setSelected(null)
  useBackHandler(selecting, cancel)
  // A cached Library can stay mounted behind another tab. Never keep its Back handler or selection.
  useLayoutEffect(() => {
    if (selecting) return onRouteLeave(() => setSelected(null))
  }, [selecting])
  const toggle = (id: string) => {
    if (saving) return
    setSelected(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const removeSelected = async () => {
    if (!picked.length || saving) return
    const count = picked.length
    if (!await confirm({
      title: fmt(historyTab ? extra.libraryDeleteHistory : extra.libraryDeleteFavorites, { count }),
      confirm: historyTab ? extra.libraryDelete : extra.removeFavorite, danger: true,
    })) return
    setSaving(true)
    try {
      await dispatch({ type: historyTab ? 'history:remove-many' : 'favorite:remove-many', ids: picked })
      cancel()
      notify(fmt(extra.libraryDeleted, { count }))
    } catch (error) { notify(errorText(error)) }
    finally { setSaving(false) }
  }
  const clear = async () => {
    if (!await confirm({ title: t.me.clearHistoryTitle, confirm: t.action.clear, danger: true })) return
    try { await dispatch({ type: 'history:clear' }); notify(t.toast.cleared) } catch (error) { notify(errorText(error)) }
  }
  return <main className="page library" onKeyDown={event => { if (selecting && event.key === 'Escape') cancel() }}>
    <h1 className="sr-only">{historyTab ? t.me.history : t.me.favorites}</h1>
    <header className="page__head">
      <Tabs variant="title" value={historyTab ? 'history' : 'favorites'} items={libraryTabs}
        onChange={value => go(value === 'history' ? '/me/history' : '/me', { replace: true })} />
      <div className="page__tools">
        {historyTab && ids.length > 0 && !selecting && <button className="text-btn" onClick={() => void clear()}>{t.action.clear}</button>}
        {mobile && ids.length > 0 && <button className="text-btn library__select" disabled={saving}
          onClick={() => selecting ? cancel() : setSelected(new Set())}>{selecting ? t.action.cancel : extra.librarySelect}</button>}
      </div>
      {selecting && <div className="library__actions">
        <button className="text-btn" disabled={saving} onClick={() => setSelected(new Set(all ? [] : ids))}>
          {all ? extra.libraryDeselectAll : extra.librarySelectAll}
        </button>
        <button className="btn btn--danger btn--sm" disabled={saving || !picked.length} onClick={() => void removeSelected()} aria-live="polite">
          {fmt(extra.libraryDeleteCount, { count: picked.length })}
        </button>
      </div>}
    </header>
    <LibraryResults key={cacheKey} cacheKey={cacheKey} ids={ids} historyTab={historyTab} history={state.history}
      selection={selected ? { selected, toggle } : undefined} />
  </main>
}

function LibraryResults({ ids, historyTab, history, cacheKey, selection }: {
  ids: string[]; historyTab: boolean; history: HistoryEntry[]; cacheKey: string; selection?: LibrarySelection
}) {
  const mobile = isMobilePlatform(window.panda?.app.platform)
  const { dispatch } = useUser()
  const notify = useNotify()
  const removeFavorite = useCallback(async (id: string) => {
    const index = ids.indexOf(id)
    if (index < 0) return
    try {
      await dispatch({ type: 'favorite:remove', id })
      notify(t.toast.unfavorited, mobile ? { label: t.action.undo, onClick: () => {
        void dispatch({ type: 'favorite:restore', id, index }).catch(error => notify(errorText(error)))
      } } : undefined)
    } catch (error) { notify(errorText(error)) }
  }, [dispatch, ids, mobile, notify])
  const cardSelection = (id: string) => selection && ({ checked: selection.selected.has(id), toggle: () => selection.toggle(id) })
  const result = usePagedLibrary(ids, cacheKey)
  const retryTarget = useRef<string | undefined>(undefined)
  const sentinel = useRef<HTMLDivElement>(null)
  const active = useContext(PageActive)
  const more = useRef(result.more)
  more.current = result.more
  useEffect(() => {
    const id = retryTarget.current
    if (!id || !result.items.some(item => item.id === id)) return
    const target = document.querySelector<HTMLElement>(`.card[data-id="${CSS.escape(id)}"] .card__link`)
    if (target) { target.focus({ preventScroll: true }); retryTarget.current = undefined }
  }, [result.items])
  useEffect(() => {
    if (!active || !result.hasMore || result.loading || result.error || !sentinel.current) return
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting ?? entry.intersectionRatio > 0)) more.current() }, { rootMargin: '300px' })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [active, result.hasMore, result.loading, result.error])
  const byId = new Map(result.items.map(item => [item.id, item]))
  const positions = new Map(ids.map((id, index) => [id, index]))
  const failureText = (code: string) => code === 'NOT_FOUND' ? extra.notFound : code === 'TIMEOUT' ? extra.timeout : code === 'NETWORK' ? t.state.offline : code === 'RATE_LIMITED' ? extra.rateLimited : extra.unavailable
  return <>
    {!result.loaded && result.loading ? <SkeletonGrid wide={historyTab} /> : result.items.length ? historyTab
      ? groupHistory(history.filter(entry => byId.has(entry.id))).map(group => <section className="group" key={group.label}>
        <h2 className="group__label">{group.label}</h2>
        <div className="grid grid--wide">{group.items.map(entry =>
          <ContinueCard history={entry} item={byId.get(entry.id)!} key={entry.id} selection={cardSelection(entry.id)} />)}</div>
      </section>)
      : <div className="grid grid--poster">{result.items.map(item =>
        <MediaCard item={item} key={item.id} selection={cardSelection(item.id)} onRemove={mobile ? removeFavorite : undefined} />)}</div>
      : !ids.length ? <EmptyState icon={historyTab ? 'history' : 'bookmark'} text={historyTab ? t.me.emptyHistory : t.me.emptyFavorites} /> : null}
    {result.failures.length > 0 && <section className="setgroup library-failures"><h2 className="setgroup__label">{extra.partialMetadata}</h2>{result.failures.map(failure => {
      const position = positions.get(failure.id)
      if (position === undefined) return null
      const index = position + 1
      return <div className="setrow" key={failure.id}>
        <span className="setrow__label">{fmt(extra.libraryItem, { index })}
          {mobile ? <span className="setrow__value">{failureText(failure.code)}</span> : ` · ${failureText(failure.code)}`}
        </span>
        {selection ? <div className="setrow__side">
          <button className="btn btn--sm" aria-label={fmt(extra.libraryItem, { index })} aria-pressed={selection.selected.has(failure.id)} onClick={() => selection.toggle(failure.id)}>
            {selection.selected.has(failure.id) ? <><Icon name="check" size="sm" />{extra.librarySelected}</> : extra.libraryPick}
          </button>
        </div> : <div className="setrow__side">
          <button className="btn btn--sm" disabled={result.loading} aria-label={fmt(extra.retryLibraryItem, { index })} onClick={() => { retryTarget.current = failure.id; result.retry(failure.id) }}>{t.action.retry}</button>
          {historyTab ? <HistoryRemoveButton history={history[position]} label={fmt(extra.removeLibraryItem, { index })} />
            : <button className="btn btn--sm" onClick={() => void removeFavorite(failure.id)}>{extra.removeFavorite}</button>}
        </div>}
      </div>
    })}</section>}
    {Boolean(result.error) && <ErrorState error={result.error} retry={result.more} />}
    {result.loaded && result.loading ? <Spinner /> : result.hasMore && !result.error ? <div className="library-more" ref={sentinel}><button className="btn" onClick={result.more}>{extra.loadMore}</button></div> : ids.length > 0 && result.loaded && !result.error && result.failures.length === 0 ? <p className="list-end">{t.channel.end}</p> : null}
  </>
}

// Version and download progress updates shouldn't rebuild the playback menus.
const PlaybackSettings = memo(function PlaybackSettings({ mobile }: { mobile: boolean }) {
  const { state, dispatch } = useUser()
  const notify = useNotify()
  const change = (patch: Partial<Settings>) => void dispatch({ type: 'settings', patch }).catch(error => notify(errorText(error)))
  const { quality, speed } = state.settings
  const Choice = mobile && typeof PointerEvent !== 'undefined' ? MobilePlayerPicker : SelectMenu
  return <section className="setgroup">
    <h2 className="setgroup__label">{mobile && <Icon name="sliders" size="sm" />}{t.settings.playback}</h2>
    {(['autoNext', 'skipIntro', 'danmuEnabled'] as const).map(key => {
      const label = key === 'danmuEnabled' ? extra.danmuDefaultEnabled : t.settings[key]
      const checked = key === 'danmuEnabled' ? (state.settings[key] ?? DEFAULT_DANMU.enabled) : state.settings[key]
      return <div className="setrow" key={key}>
        <span className="setrow__label">{label}</span>
        {mobile
          ? <button type="button" role="switch" className="switch" aria-label={label} aria-checked={checked}
            data-checked={dataAttr(checked)} onClick={() => change({ [key]: !checked })}><span className="switch__thumb" /></button>
          : <Switch.Root className="switch" checked={checked} onCheckedChange={value => change({ [key]: value })} aria-label={label}><Switch.Thumb className="switch__thumb" /></Switch.Root>}
      </div>
    })}
    <div className="setrow">
      <span className="setrow__label">{t.settings.quality}</span>
      <Choice anchored className="select" label={t.settings.quality} items={QUALITIES.map(value => ({ value, label: value }))} value={quality} onChange={quality => change({ quality })}>
        <span>{quality}</span><Icon name="chevron-down" size="sm" />
      </Choice>
    </div>
    <div className="setrow">
      <span className="setrow__label">{t.settings.speed}</span>
      <Choice anchored className="select" label={t.settings.speed} items={SPEEDS.map(value => ({ value, label: speedLabel(value) }))} value={speed} onChange={speed => change({ speed })}>
        <span>{speedLabel(speed)}</span><Icon name="chevron-down" size="sm" />
      </Choice>
    </div>
    {mobile ? <MobileRouteLink /> : <RouteSettings />}
  </section>
})

function LiquidGlassSwitch() {
  const { state, dispatch } = useUser()
  const notify = useNotify()
  // Move only the thumb while the native store writes the backup and the
  // preference. The app material still follows the last successful write.
  const [checked, setChecked] = useOptimistic(state.settings.liquidGlass !== false)
  const toggle = () => startTransition(async () => {
    const liquidGlass = !checked
    setChecked(liquidGlass)
    try { await dispatch({ type: 'settings', patch: { liquidGlass } }) }
    catch (error) { notify(errorText(error)) }
  })
  return <button type="button" role="switch" className="switch" aria-label={extra.liquidGlass}
    aria-checked={checked} data-checked={dataAttr(checked)} onClick={toggle}>
    <span className="switch__thumb" />
  </button>
}

function updateBytes(bytes: number) {
  if (bytes < 1024) return `${Math.floor(bytes)} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`
}

export const SettingsPage = memo(function SettingsPage({ tablet }: { tablet: boolean }) {
  const { state, dispatch } = useUser()
  const confirm = useConfirm()
  const notify = useNotify()
  const info = useRemote(() => window.panda.app.info(), [])
  const [checking, setChecking] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [downloadPercent, setDownloadPercent] = useState<number>()
  const [downloadDetails, setDownloadDetails] = useState('')
  const transfer = useRef<{ at: number; start: number; last: number } | undefined>(undefined)
  const [update, setUpdate] = useState<{ version?: string; message: string; showReleases?: boolean; canDownload?: boolean; downloaded?: boolean; size?: number; notes?: string }>()
  const [upstreamUpdate, setUpstreamUpdate] = useState<UpstreamUpdateResult>()
  const [upstreamChecking, setUpstreamChecking] = useState(false)
  useEffect(() => window.panda.app.onUpdateProgress(({ transferred, total }) => {
    setDownloadPercent(total > 0 ? Math.min(100, Math.floor((transferred / total) * 100)) : undefined)
    if (window.panda.app.platform !== 'android' || total <= 0) return
    const now = performance.now()
    if (!transfer.current || transferred < transfer.current.last) {
      transfer.current = { at: now, start: transferred, last: transferred }
    }
    const sample = transfer.current
    sample.last = transferred
    const elapsed = (now - sample.at) / 1000
    const parts = [`${updateBytes(transferred)} / ${updateBytes(total)}`, fmt(extra.updateRemaining, { size: updateBytes(total - transferred) })]
    if (elapsed >= 0.5 && transferred > sample.start) {
      parts.push(fmt(extra.updateSpeed, { speed: updateBytes((transferred - sample.start) / elapsed) }))
    }
    setDownloadDetails(parts.join(' · '))
  }), [])
  const clear = async (what: 'history' | 'search') => {
    if (!await confirm({ title: what === 'history' ? t.me.clearHistoryTitle : t.settings.clearSearchesTitle, confirm: t.action.clear, danger: true })) return
    try { await dispatch({ type: what === 'history' ? 'history:clear' : 'search:clear' }); notify(t.toast.cleared) } catch (error) { notify(errorText(error)) }
  }
  const check = async () => {
    setChecking(true)
    setUpdate(undefined)
    setDownloadPercent(undefined)
    try {
      const result = await window.panda.app.checkUpdate()
      if (result.status === 'available') {
        setUpdate({ version: result.version, message: fmt(extra.updateAvailable, { v: result.version }), showReleases: result.canOpenReleases,
          canDownload: result.canDownload, size: result.size, notes: result.notes })
      }
      else setUpdate({ message: result.status === 'current' ? t.settings.upToDate : extra.updateUnpublished })
    } catch (error) { setUpdate({ message: errorText(error) }) }
    finally { setChecking(false) }
  }
  const checkUpstream = useCallback(async () => {
    const checkUpstreamUpdate = window.panda.app.checkUpstreamUpdate
    if (!checkUpstreamUpdate) return
    setUpstreamChecking(true)
    setUpstreamUpdate(undefined)
    try { setUpstreamUpdate(await checkUpstreamUpdate()) }
    catch (error) { notify(errorText(error)) }
    finally { setUpstreamChecking(false) }
  }, [notify])
  const platform = info.data?.platform ?? window.panda?.app.platform ?? 'win32'
  const isWindows = platform === 'win32'
  const isAndroid = platform === 'android'
  const isAppleMobile = platform === 'ios' || platform === 'ipados'
  const installAndroid = async () => {
    setInstalling(true)
    try { await window.panda.app.installUpdate() }
    catch (error) { notify(errorText(error)) }
    finally { setInstalling(false) }
  }
  const installReady = async (version?: string) => {
    const title = fmt(isWindows ? extra.updateReadyConfirm : extra.updateReadyOpenConfirm, { v: version ?? '' })
    const confirmLabel = isWindows ? extra.updateInstallNow : extra.updateOpenPackage
    if (!await confirm({ title, confirm: confirmLabel })) return
    setInstalling(true)
    try { await window.panda.app.installUpdate() }
    catch (error) { setInstalling(false); notify(errorText(error)) }
    finally { if (!isWindows) setInstalling(false) }
  }
  const download = async () => {
    if (isAppleMobile) {
      setDownloading(true)
      try {
        await window.panda.app.downloadUpdate()
        notify(extra.updateIpaOpened)
      } catch (error) { notify(errorText(error)) }
      finally { setDownloading(false) }
      return
    }
    if (isAndroid) {
      if (update?.downloaded) { await installAndroid(); return }
      transfer.current = undefined
      setDownloadDetails('')
      setDownloading(true)
      setDownloadPercent(0)
      let ready = false
      try {
        ready = await window.panda.app.downloadUpdate()
        if (ready) setUpdate(current => current ? { ...current, downloaded: true } : current)
      } catch (error) { notify(errorText(error)) }
      finally { setDownloading(false); setDownloadPercent(undefined) }
      if (ready) await installAndroid()
      return
    }
    if (update?.downloaded) { await installReady(update.version); return }
    setDownloading(true)
    setDownloadPercent(0)
    let ready = false
    try {
      ready = await window.panda.app.downloadUpdate()
      if (ready) setUpdate(current => current ? { ...current, downloaded: true } : current)
    } catch (error) { notify(errorText(error)) }
    finally { setDownloading(false); setDownloadPercent(undefined) }
    if (ready) await installReady(update?.version)
  }
  const downloadLabel = isAppleMobile
    ? extra.updateDownloadIpa
    : downloading
      ? (downloadPercent !== undefined && downloadPercent > 0 ? fmt(extra.updateDownloadingProgress, { percent: downloadPercent }) : extra.updateDownloading)
      : update?.downloaded ? (isAndroid ? extra.updateInstallApk : (isWindows ? extra.updateInstallNow : extra.updateOpenPackage)) : extra.updateDownload
  const mobile = isAndroid || isAppleMobile
  const upstreamMessage = upstreamUpdate?.status === 'available'
    ? fmt(extra.upstreamAvailable, { count: upstreamUpdate.aheadBy })
    : upstreamUpdate?.status === 'current'
      ? extra.upstreamCurrent
      : upstreamUpdate?.status === 'history-changed'
        ? extra.upstreamHistoryChanged
        : undefined
  return <main className="page settings">
    {!tablet && <header className="page__head"><h1 className="page__title">{t.settings.title}</h1></header>}
    <div className="settings__body">
    <PlaybackSettings mobile={mobile} />
    {mobile && <section className="setgroup setgroup--appearance">
      <h2 className="setgroup__label"><Icon name="eye" size="sm" />{extra.appearance}</h2>
      <div className="setrow">
        <div className="setrow__info">
          <span className="setrow__label">{extra.liquidGlass}</span>
          <span className="setrow__hint">{extra.liquidGlassHint}</span>
        </div>
        <LiquidGlassSwitch />
      </div>
    </section>}
    <section className="setgroup setgroup--data">
      <h2 className="setgroup__label">{mobile && <Icon name="history" size="sm" />}{t.settings.data}</h2>
      <div className="setrow">
        <span className="setrow__label">{mobile ? extra.watchHistory : t.settings.clearHistory}</span>
        <button className="btn btn--sm" aria-label={mobile ? t.settings.clearHistory : undefined} onClick={() => void clear('history')}>{t.action.clear}</button>
      </div>
      <div className="setrow">
        <span className="setrow__label">{mobile ? extra.searchHistory : t.settings.clearSearches}</span>
        <button className="btn btn--sm" aria-label={mobile ? t.settings.clearSearches : undefined} onClick={() => void clear('search')}>{t.action.clear}</button>
      </div>
    </section>
    <section className="setgroup setgroup--about"><h2 className="setgroup__label">{mobile && <Icon name="info" size="sm" />}{t.settings.about}</h2><div className="about"><img className="about__mark" src={muflowLogo} alt="" /><div><div className="about__name">{mobile ? 'MuFlow' : t.app.name}</div>{info.data && <div className="about__version">{fmt(t.app.version, { v: info.data.version })}</div>}</div><button className="btn btn--sm" disabled={checking || downloading || installing} onClick={() => void check()}>{checking ? extra.updateChecking : t.settings.checkUpdate}</button></div>
      <div role="status">{update && <div className="setrow setrow--update">
        <div className="setrow__info">
          <span className="setrow__label">{isAndroid && update.downloaded ? extra.updateDownloaded : update.message}
            {mobile && update.size && !downloading ? ` · ${updateBytes(update.size)}` : ''}</span>
          {mobile && update.notes && <span className="setrow__hint" style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{update.notes}</span>}
          {isAppleMobile && update.canDownload && <span className="setrow__hint">{extra.updateIpaHint}</span>}
          {isAndroid && update.showReleases && !update.canDownload && <span className="setrow__hint">{extra.updateMissingDigest}</span>}
          {isAndroid && downloading && <span className="setrow__hint">{downloadPercent === 100 ? extra.updateVerifying : downloadDetails}</span>}
          {isAndroid && downloading && <div className="update-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={downloadPercent ?? 0}><span className="update-progress__fill" style={{ width: `${downloadPercent ?? 0}%` }} /></div>}
        </div>
        {(update.canDownload || update.showReleases) && <div className="setrow__side">
          {update.canDownload && <button className="btn btn--primary btn--sm" disabled={downloading || installing} onClick={() => void download()}>{downloadLabel}</button>}
          {update.showReleases && <button className="btn btn--sm" onClick={() => void window.panda.app.openReleases().catch(error => notify(errorText(error)))}>{extra.openReleases}</button>}
        </div>}
      </div>}</div>
      {Boolean(info.error) && <ErrorState error={info.error} retry={info.reload} />}
      <div className="setrow setrow--auto-update">
        <div className="setrow__info">
          <span className="setrow__label">{extra.appUpdateAutoCheck}</span>
          <span className="setrow__hint">{extra.appUpdateAutoCheckHint}</span>
        </div>
        <button type="button" role="switch" className="switch" aria-label={extra.appUpdateAutoCheck}
          aria-checked={state.settings.appUpdateAutoCheck} data-checked={dataAttr(state.settings.appUpdateAutoCheck)}
          onClick={() => void dispatch({ type: 'settings', patch: { appUpdateAutoCheck: !state.settings.appUpdateAutoCheck } }).catch(error => notify(errorText(error)))}>
          <span className="switch__thumb" />
        </button>
      </div>
      {window.panda.app.checkUpstreamUpdate && <>
        <div className="setrow">
          <div className="setrow__info">
            <span className="setrow__label">{extra.upstreamAutoCheck}</span>
            <span className="setrow__hint">{extra.upstreamAutoCheckHint}</span>
          </div>
          <button type="button" role="switch" className="switch" aria-label={extra.upstreamAutoCheck}
            aria-checked={state.settings.upstreamUpdateAutoCheck} data-checked={dataAttr(state.settings.upstreamUpdateAutoCheck)}
            onClick={() => void dispatch({ type: 'settings', patch: { upstreamUpdateAutoCheck: !state.settings.upstreamUpdateAutoCheck } }).catch(error => notify(errorText(error)))}>
            <span className="switch__thumb" />
          </button>
        </div>
        <div className="setrow setrow--upstream" role="status">
          <div className="setrow__info">
            <span className="setrow__label">{upstreamChecking ? extra.upstreamChecking : upstreamMessage ?? extra.upstreamCheckLabel}</span>
          </div>
          <div className="setrow__side">
            {upstreamUpdate && <button className="btn btn--sm" onClick={() => void window.panda.app.openUpstreamComparison?.().catch(error => notify(errorText(error)))}>{extra.upstreamCompare}</button>}
            <button className="btn btn--sm" disabled={upstreamChecking} onClick={() => void checkUpstream()}>{extra.upstreamCheck}</button>
          </div>
        </div>
      </>}
      <AboutNotices />
    </section>
  </div></main>
})
