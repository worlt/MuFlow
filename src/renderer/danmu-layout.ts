import type { RefObject } from 'react'
import type { DanmuTuple } from '../shared/api'
import type { DanmuAvoidBand, DanmuRenderOptions } from './danmu-engine'

export interface DanmuOverlayProps {
  videoRef: RefObject<HTMLVideoElement | null>
  comments?: readonly DanmuTuple[]
  enabled: boolean
  options: DanmuRenderOptions
  mobile: boolean
  mini: boolean
  avoidNotice?: boolean
}

export interface DanmuViewport {
  width: number
  height: number
  topControls: number
  bottomControls: number
  safeTop: number
  safeBottom: number
  portraitInline: boolean
  /** Fitted picture width; used to scale font size independently of pillarbox bars. */
  pictureWidth?: number
  avoidBand?: DanmuAvoidBand
}

export const emptyViewport: DanmuViewport = {
  width: 0,
  height: 0,
  topControls: 0,
  bottomControls: 0,
  safeTop: 0,
  safeBottom: 0,
  portraitInline: false,
}

export function renderOptions(options: DanmuRenderOptions, viewport: DanmuViewport, mobile: boolean, mini: boolean): DanmuRenderOptions {
  const base = viewport.avoidBand ? { ...options, avoidBand: viewport.avoidBand } : options
  if (!mobile) return base
  const scaleWidth = viewport.pictureWidth || viewport.width
  if (viewport.portraitInline) {
    // Reserve the lower half even for bottom-pinned comments. The area preference
    // controls density within the remaining space, independent of fullscreen.
    const scale = Math.max(0.64, Math.min(0.82, scaleWidth / 900))
    const top = viewport.topControls + 2
    const topPadding = viewport.avoidBand && top >= viewport.avoidBand.top ? Math.max(top, viewport.avoidBand.bottom) : top
    return {
      ...base, fontSize: Math.round(options.fontSize * scale), topPadding,
      bottomPadding: Math.max(viewport.bottomControls + 6, Math.ceil(viewport.height / 2) + 4),
    }
  }
  const fontSize = Math.round(options.fontSize * Math.max(0.75, Math.min(1, scaleWidth / 720)))
  const padding = mini ? 8 : 6
  return {
    ...base, fontSize, topPadding: mini ? viewport.topControls + 4 : viewport.safeTop + 2,
    bottomPadding: Math.max(viewport.bottomControls + padding, viewport.safeBottom),
  }
}

// Span the full player so comments can cross the pillarbox bars.
export function measureMobileDanmuViewport(video: HTMLVideoElement, mini: boolean): DanmuViewport {
  const { width: surfaceWidth, height: surfaceHeight } = video.getBoundingClientRect()
  const ready = Boolean(video.videoWidth && video.videoHeight)
  const scale = ready ? Math.min(surfaceWidth / video.videoWidth, surfaceHeight / video.videoHeight) : 0
  const pictureWidth = ready ? Math.floor(video.videoWidth * scale) : 0
  const player = video.parentElement
  const topControls = player?.querySelector<HTMLElement>('.player__top')
  const bottomControls = player?.querySelector<HTMLElement>('.player__bottom')
  const topStyle = topControls ? getComputedStyle(topControls) : null
  const bottomStyle = bottomControls ? getComputedStyle(bottomControls) : null
  const safeTop = parseFloat(topStyle?.paddingTop ?? '0') || 0
  // The title and icons are centered below the safe inset. Reserve their visible
  // height, not the larger touch targets or the fading controls' translated rect.
  const headerHeight = topControls?.offsetHeight ?? 0
  const contentHeight = topControls ? Math.max(0, ...Array.from(
    topControls.querySelectorAll('.player__heading, .icon'), element => element.clientHeight,
  )) : 0
  const headerBottom = contentHeight ? Math.ceil((headerHeight + safeTop + contentHeight) / 2) : headerHeight

  return {
    width: ready ? Math.floor(surfaceWidth) : 0,
    height: ready ? Math.floor(surfaceHeight) : 0,
    portraitInline: mini && window.innerHeight > window.innerWidth,
    pictureWidth,
    topControls: headerBottom,
    bottomControls: bottomControls?.offsetHeight ?? 0,
    safeTop,
    safeBottom: parseFloat(bottomStyle?.paddingBottom ?? '0') || 0,
  }
}

export function measureDanmuAvoidBand(layer: HTMLElement, video: HTMLVideoElement, viewportHeight: number): DanmuAvoidBand | undefined {
  if (viewportHeight <= 0) return undefined
  const notice = video.parentElement?.querySelector<HTMLElement>('.player__source-notice')
  if (!notice) return undefined

  const noticeBounds = notice.getBoundingClientRect()
  const layerBounds = layer.getBoundingClientRect()
  if (noticeBounds.bottom <= noticeBounds.top || layerBounds.bottom <= layerBounds.top) return undefined

  const top = Math.max(0, noticeBounds.top - layerBounds.top - 4)
  const bottom = Math.min(viewportHeight, noticeBounds.bottom - layerBounds.top + 4)
  return bottom > top ? { top, bottom } : undefined
}
