import { useLayoutEffect } from 'react'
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

/**
 * Synchronously manages `:root[data-liquid-glass]` and `:root[data-glass]` for
 * mobile/tablet builds so toggling Liquid Glass in Settings takes effect in a
 * single frame with no restart, no DOM remounts, and zero desktop impact.
 */
export function LiquidGlassDefs({ active, platform }: { active: boolean; platform: AppPlatform }) {
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!active) {
      delete root.dataset.liquidGlass
      delete root.dataset.glass
      return
    }

    const sync = () => {
      root.dataset.liquidGlass = ''
      root.dataset.glass = readGlassTier(platform)
    }

    sync()

    const queries = typeof matchMedia === 'function'
      ? [
          matchMedia('(prefers-reduced-transparency: reduce)'),
          matchMedia('(prefers-contrast: more)'),
        ]
      : []

    for (const mq of queries) {
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', sync)
      else if (typeof mq.addListener === 'function') mq.addListener(sync)
    }

    return () => {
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
