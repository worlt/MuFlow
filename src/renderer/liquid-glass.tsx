import { useEffect, useState } from 'react'
import type { AppPlatform } from '../shared/api'

export type GlassTier = 'solid' | 'blur' | 'refract'

export interface GlassCapabilities {
  platform: AppPlatform
  userAgent: string
  supportsBackdropFilter: boolean
  prefersReducedTransparency: boolean
  prefersMoreContrast: boolean
}

/**
 * Resolve the safest, highest-fidelity Liquid Glass rendering tier for the
 * current WebView / browser runtime:
 *
 * - `solid`: Legacy WebViews (< Chrome 90), browsers without `backdrop-filter`,
 *   or users requesting reduced transparency / increased contrast.
 * - `blur`: Universal frosted optical glass (iOS/iPadOS WKWebView 15+, Safari,
 *   modern Android WebView 90–109, Firefox).
 * - `refract`: Capable Chromium WebViews (Chrome/Android WebView >= 110) where
 *   live SVG `<feDisplacementMap>` backdrop refraction renders smoothly.
 */
export function resolveGlassTier(caps: GlassCapabilities): GlassTier {
  if (caps.prefersReducedTransparency || caps.prefersMoreContrast || !caps.supportsBackdropFilter) {
    return 'solid'
  }
  if (caps.platform === 'ios' || caps.platform === 'ipados') {
    // WebKit / WKWebView supports hardware-accelerated CSS backdrop blur but
    // does not yet execute SVG feDisplacementMap in backdrop-filter: url().
    return 'blur'
  }
  const chromeMatch = /Chrom(?:e|ium)\/(\d+)/i.exec(caps.userAgent)
  if (chromeMatch) {
    const major = Number(chromeMatch[1])
    if (!Number.isFinite(major) || major < 90) return 'solid'
    if (major >= 110) return 'refract'
    return 'blur'
  }
  return 'blur'
}

/**
 * Compute a smooth signed-distance-field bevel displacement vector in [-1, 1]
 * for a rounded-rectangle / capsule or circular lens using a convex glass
 * edge profile (approximating Snell's-law refraction near the rim while
 * keeping the interior optically flat so labels and icons stay razor-sharp).
 */
export function computeLensDisplacement(
  nx: number,
  ny: number,
  aspect: number,
  radius: number,
  bevel: number,
): [number, number] {
  const halfX = aspect
  const halfY = 1
  const r = Math.min(radius, halfX, halfY)
  const px = Math.abs(nx) * halfX
  const py = Math.abs(ny) * halfY

  const qx = px - (halfX - r)
  const qy = py - (halfY - r)
  const outX = Math.max(qx, 0)
  const outY = Math.max(qy, 0)
  const outside = Math.hypot(outX, outY)
  const inside = Math.min(Math.max(qx, qy), 0)
  const sdf = outside + inside - r // negative inside the shape, 0 on the edge

  if (sdf >= 0 || sdf <= -bevel) return [0, 0]

  // Normalized distance from the inner start of the bevel (0) to the rim (1).
  const t = 1 + sdf / bevel
  // Convex squircle profile: gentle near interior, stronger bend at the edge.
  const strength = Math.pow(t, 2.2)

  // Compute outward unit normal of the rounded box SDF.
  let gradX = 0
  let gradY = 0
  if (qx > 0 && qy > 0 && outside > 1e-5) {
    gradX = outX / outside
    gradY = outY / outside
  } else if (qx > qy) {
    gradX = 1
  } else {
    gradY = 1
  }

  const signX = nx < 0 ? -1 : 1
  const signY = ny < 0 ? -1 : 1
  // Converging convex lens bends rim rays slightly inward toward the center.
  return [-signX * gradX * strength, -signY * gradY * strength]
}

export interface DisplacementMapSpec {
  width: number
  height: number
  radius: number
  bevel: number
}

/**
 * Encode an optical displacement field into RGBA pixels (sRGB) where:
 *   R = 128 + round(dx * 127)
 *   G = 128 + round(dy * 127)
 *   B = 128 (neutral)
 *   A = 255
 */
export function buildDisplacementPixels(spec: DisplacementMapSpec): Uint8ClampedArray {
  const { width, height, radius, bevel } = spec
  const aspect = width / height
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const ny = ((y + 0.5) / height) * 2 - 1
    for (let x = 0; x < width; x++) {
      const nx = ((x + 0.5) / width) * 2 - 1
      const [dx, dy] = computeLensDisplacement(nx, ny, aspect, radius, bevel)
      const offset = (y * width + x) * 4
      data[offset] = Math.max(0, Math.min(255, Math.round(128 + dx * 127)))
      data[offset + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 127)))
      data[offset + 2] = 128
      data[offset + 3] = 255
    }
  }
  return data
}

function createDisplacementDataUrl(spec: DisplacementMapSpec): string | null {
  if (typeof document === 'undefined') return null
  try {
    const canvas = document.createElement('canvas')
    canvas.width = spec.width
    canvas.height = spec.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const pixels = buildDisplacementPixels(spec)
    const image = ctx.createImageData(spec.width, spec.height)
    image.data.set(pixels)
    ctx.putImageData(image, 0, 0)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

let cachedMaps: { dock: string; orb: string } | null | undefined

function getDisplacementMaps(): { dock: string; orb: string } | null {
  if (cachedMaps !== undefined) return cachedMaps
  const dock = createDisplacementDataUrl({ width: 180, height: 48, radius: 1, bevel: 0.44 })
  const orb = createDisplacementDataUrl({ width: 64, height: 64, radius: 1, bevel: 0.56 })
  cachedMaps = dock && orb ? { dock, orb } : null
  return cachedMaps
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
 * Manages the active Liquid Glass capability tier on `:root[data-glass]` and
 * mounts the shared SVG optical refraction filters when the runtime supports
 * live Chromium backdrop displacement. Desktop builds skip this completely.
 */
export function LiquidGlassDefs({ active, platform }: { active: boolean; platform: AppPlatform }) {
  const [tier, setTier] = useState<GlassTier>(() => (active ? readGlassTier(platform) : 'solid'))
  const [maps, setMaps] = useState<{ dock: string; orb: string } | null>(null)

  useEffect(() => {
    const root = document.documentElement
    if (!active) {
      delete root.dataset.glass
      return
    }

    const sync = () => {
      const next = readGlassTier(platform)
      let effective: GlassTier = next
      if (next === 'refract') {
        const generated = getDisplacementMaps()
        if (generated) {
          setMaps(generated)
        } else {
          effective = 'blur'
        }
      }
      setTier(effective)
      root.dataset.glass = effective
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
      delete root.dataset.glass
      for (const mq of queries) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', sync)
        else if (typeof mq.removeListener === 'function') mq.removeListener(sync)
      }
    }
  }, [active, platform])

  if (!active || tier !== 'refract' || !maps) return null

  return (
    <svg
      className="lg-defs"
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      <defs>
        <filter
          id="muflow-lg-dock"
          x="0"
          y="0"
          width="1"
          height="1"
          primitiveUnits="objectBoundingBox"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={maps.dock}
            x="0"
            y="0"
            width="1"
            height="1"
            preserveAspectRatio="none"
            result="dispMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="dispMap"
            scale="0.028"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <filter
          id="muflow-lg-orb"
          x="0"
          y="0"
          width="1"
          height="1"
          primitiveUnits="objectBoundingBox"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={maps.orb}
            x="0"
            y="0"
            width="1"
            height="1"
            preserveAspectRatio="none"
            result="dispMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="dispMap"
            scale="0.045"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  )
}
