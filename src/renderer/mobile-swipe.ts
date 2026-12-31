import { createContext, useLayoutEffect, useRef, useState, type TouchEvent } from 'react'
import { go } from './router'

// A visible neighbor may load its first screen, but only the current page
// should follow the pagination sentinel.
export const PageActive = createContext(true)

type Drag = {
  x: number
  y: number
  page: HTMLElement
  width: number
  offset: number
  step: number
  neighbor?: HTMLElement
  marker?: { node: HTMLElement; centers: number[]; index: number }
  settling?: Animation[]
}

const translate = (x: number) => `translate3d(${x}px, 0, 0)`

function markerPosition(drag: Drag, offset: number) {
  const { centers, index } = drag.marker!
  const travel = centers[index + drag.step] - centers[index]
  return `translateX(calc(${centers[index] + travel * Math.abs(offset) / drag.width}px - 50%))`
}

function position(drag: Drag) {
  drag.page.style.transform = translate(drag.offset)
  if (drag.neighbor) drag.neighbor.style.transform = translate(drag.offset + drag.step * drag.width)
  if (drag.marker) drag.marker.node.style.transform = markerPosition(drag, drag.offset)
}

export function usePageSwipe(routeKey: string, paths: string[], index: number, replace: boolean) {
  const current = useRef<Drag | null>(null)
  const [preview, setPreview] = useState<string>()
  const reset = () => {
    const drag = current.current
    if (!drag) return
    current.current = null
    drag.settling?.forEach(animation => animation.cancel())
    drag.page.style.removeProperty('transform')
    drag.neighbor?.style.removeProperty('transform')
    drag.marker?.node.style.removeProperty('transform')
    drag.marker?.node.style.removeProperty('transition')
    if (drag.step) setPreview(undefined)
  }
  useLayoutEffect(() => {
    if (index < 0) return
    window.addEventListener('resize', reset)
    return () => { window.removeEventListener('resize', reset); reset() }
  }, [routeKey, index])

  // Only mounting or changing neighbors needs a React render. Subsequent
  // moves update just two compositor transforms, with no layout reads.
  useLayoutEffect(() => {
    const drag = current.current
    if (!preview || !drag) return
    drag.neighbor = drag.page.parentElement?.querySelector<HTMLElement>('.mobile-tab-page[data-preview]') ?? undefined
    position(drag)
  }, [preview])

  const finish = (commit: boolean) => {
    const drag = current.current
    if (!drag || drag.settling) return
    const { page, neighbor, step, width, offset } = drag
    const done = () => {
      if (current.current !== drag) return
      if (commit) go(paths[index + step], { replace })
      else reset()
    }
    if (!neighbor || !page.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done()
      return
    }
    const end = commit ? -step * width : 0
    const timing: KeyframeAnimationOptions = {
      duration: 130 + 150 * Math.abs(end - offset) / width,
      easing: 'cubic-bezier(.2,.72,.24,1)', fill: 'forwards',
    }
    drag.settling = [page, neighbor].map((element, i) => {
      const start = i * step * width
      return element.animate([
        { transform: translate(start + offset) }, { transform: translate(start + end) },
      ], timing)
    })
    if (drag.marker) drag.settling.push(drag.marker.node.animate([
      { transform: markerPosition(drag, offset) }, { transform: markerPosition(drag, end) },
    ], timing))
    drag.settling[0].onfinish = done
  }

  const handlers = index < 0 ? undefined : {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      if (current.current?.settling) return
      reset()
      const target = event.target as Element
      const touch = event.touches[0]
      if (event.touches.length !== 1 || !touch || !target.closest('.mobile-tab-page[data-active], .topbar__tabs, .tablet-categories')) return
      if (target.closest('.m-hero[data-paged], .shelf__track, .filters__chips, .m-rank__tabs')) return
      const strip = target.closest('.topbar__tabs, .tablet-categories')
      if (strip && strip.scrollWidth > strip.clientWidth) return
      const page = event.currentTarget.querySelector<HTMLElement>('.mobile-tab-page[data-active]')
      if (page) current.current = { x: touch.clientX, y: touch.clientY, page, width: 0, offset: 0, step: 0 }
    },
    onTouchMove(event: TouchEvent) {
      const drag = current.current
      if (!drag || drag.settling) return
      const touch = event.touches[0]
      if (!touch || event.touches.length !== 1) return finish(false)
      const dx = touch.clientX - drag.x
      const dy = Math.abs(touch.clientY - drag.y)
      if (!drag.step) {
        if (dy > 10 && dy >= Math.abs(dx)) return reset()
        if (Math.abs(dx) < 10 || Math.abs(dx) < dy * 1.5) return
      }
      const step = dx < 0 ? 1 : -1
      const next = paths[index + step]
      if (!next) {
        if (drag.step) { drag.offset = 0; position(drag) }
        return
      }
      if (!drag.step && matchMedia('(prefers-reduced-motion: reduce)').matches) return
      if (!drag.width) {
        // The tablet rail stays still. Move only the width of the scroll area.
        drag.width = drag.page.querySelector('.scroll--page')?.clientWidth || drag.page.clientWidth
        const nav = drag.page.parentElement?.querySelector('.topbar__tabs, .tablet-categories')
        const node = nav?.querySelector<HTMLElement>('.nav__indicator')
        if (nav && node) {
          const centers = Array.from(nav.querySelectorAll('a'), link => link.offsetLeft + link.offsetWidth / 2)
          drag.marker = { node, centers, index }
          node.style.transition = 'none'
        }
      }
      if (step !== drag.step) {
        // A reversal may leave a cached Home mounted behind the new preview.
        drag.neighbor?.style.removeProperty('transform')
        drag.neighbor = undefined
        drag.step = step
        setPreview(next)
      }
      drag.offset = -step * Math.min(Math.abs(dx), drag.width)
      if (drag.neighbor) position(drag)
    },
    onTouchCancel() { finish(false) },
    onTouchEnd(event: TouchEvent) {
      const drag = current.current
      if (!drag || drag.settling) return
      const end = event.changedTouches[0]
      if (!end || event.touches.length || event.defaultPrevented) return finish(false)
      const dx = end.clientX - drag.x
      const step = dx < 0 ? 1 : -1
      const commit = Math.abs(dx) >= 48 && Math.abs(dx) >= Math.abs(end.clientY - drag.y) * 1.5 && !!paths[index + step]
      if ((drag.step || commit) && event.cancelable) event.preventDefault()
      if (!drag.step && commit) drag.step = step
      finish(commit && drag.step === step)
    },
  }
  return { preview, handlers }
}
