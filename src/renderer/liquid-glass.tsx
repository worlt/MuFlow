import { useLayoutEffect, useRef } from 'react'
import type { AppPlatform } from '../shared/api'

export type GlassTier = 'solid' | 'blur'

export interface GlassCapabilities {
  platform: AppPlatform
  userAgent: string
  supportsBackdropFilter: boolean
  prefersReducedTransparency: boolean
  prefersMoreContrast: boolean
}

/**
 * Resolve the safest, smoothest Liquid Glass rendering tier for the current
 * WebView / browser runtime:
 *
 * - `solid`: Legacy WebViews (< Chrome 90), browsers without `backdrop-filter`,
 *   or users requesting reduced transparency / increased contrast.
 * - `blur`: Single-pass GPU-accelerated optical frosted glass (iOS/iPadOS
 *   WKWebView 15+, modern Android Chromium WebView 90+). Intentionally avoids
 *   SVG `<feDisplacementMap>` in `backdrop-filter: url()` to prevent mobile
 *   GPU readback stalls and frame drops during tab switches and scrolling.
 */
export function resolveGlassTier(caps: GlassCapabilities): GlassTier {
  if (caps.prefersReducedTransparency || caps.prefersMoreContrast || !caps.supportsBackdropFilter) {
    return 'solid'
  }
  if (caps.platform === 'ios' || caps.platform === 'ipados') {
    return 'blur'
  }
  const chromeMatch = /Chrom(?:e|ium)\/(\d+)/i.exec(caps.userAgent)
  if (chromeMatch) {
    const major = Number(chromeMatch[1])
    if (!Number.isFinite(major) || major < 90) return 'solid'
    return 'blur'
  }
  return 'blur'
}

function detectSupportsBackdropFilter(): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false
  return CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)')
}

function readGlassTier(platform: AppPlatform): GlassTier {
  const reducedTransparency = typeof matchMedia === 'function'
    && matchMedia('(prefers-reduced-transparency: reduce)').matches
  const moreContrast = typeof matchMedia === 'function'
    && matchMedia('(prefers-contrast: more)').matches
  return resolveGlassTier({
    platform,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    supportsBackdropFilter: detectSupportsBackdropFilter(),
    prefersReducedTransparency: reducedTransparency,
    prefersMoreContrast: moreContrast,
  })
}

// Repainting the entire Android screen mid-slide can stall the thumb.
// A slow write, reduced motion or an older WebView may leave no slide to await.
function pendingGlassSlide() {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const thumb = document.querySelector('.mobile-tab-page[data-active] .setgroup--appearance .switch__thumb')
  return thumb?.getAnimations?.().find(animation =>
    animation.playState === 'running' && 'transitionProperty' in animation && animation.transitionProperty === 'transform')?.finished
}

export function LiquidGlassDefs({ active, platform }: { active: boolean; platform: AppPlatform }) {
  const previous = useRef(active)
  useLayoutEffect(() => {
    const changing = platform === 'android' && previous.current !== active
    previous.current = active
    const root = document.documentElement
    let disposed = false
    let frame = 0

    const sync = () => {
      if (disposed) return
      const tier = readGlassTier(platform)
      root.dataset.liquidGlass = ''
      root.dataset.glass = tier
    }

    const queries = active && typeof matchMedia === 'function'
      ? [
          matchMedia('(prefers-reduced-transparency: reduce)'),
          matchMedia('(prefers-contrast: more)'),
        ]
      : []

    const apply = () => {
      if (disposed) return
      if (changing) {
        // Restore normal control transitions after the first palette paint.
        root.dataset.glassChanging = ''
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => { delete root.dataset.glassChanging })
        })
      }
      if (!active) return
      sync()
      for (const mq of queries) {
        if (typeof mq.addEventListener === 'function') mq.addEventListener('change', sync)
        else if (typeof mq.addListener === 'function') mq.addListener(sync)
      }
    }
    const slide = changing && active && pendingGlassSlide()
    // Cancellation (e.g. leaving Settings) must still apply a saved preference.
    if (slide) void slide.then(apply, apply)
    else apply()

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      delete root.dataset.glassChanging
      delete root.dataset.liquidGlass
      delete root.dataset.glass
      for (const mq of queries) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', sync)
        else if (typeof mq.removeListener === 'function') mq.removeListener(sync)
      }
    }
  }, [active, platform])

  return null
}
