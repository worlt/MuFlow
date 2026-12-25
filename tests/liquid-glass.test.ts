import { describe, expect, it } from 'vitest'
import { buildDisplacementPixels, computeLensDisplacement, resolveGlassTier } from '../src/renderer/liquid-glass'

describe('liquid glass tier resolution', () => {
  it('forces solid fallback when reduced transparency, more contrast, or no backdrop-filter', () => {
    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 Chrome/126.0.0.0 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: true,
      prefersMoreContrast: false,
    })).toBe('solid')

    expect(resolveGlassTier({
      platform: 'ipados',
      userAgent: 'Mozilla/5.0 AppleWebKit/605.1.15',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: true,
    })).toBe('solid')

    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 Chrome/126.0.0.0 Mobile Safari/537.36',
      supportsBackdropFilter: false,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('solid')
  })

  it('uses blur tier on iOS and iPadOS WKWebView without SVG url() refraction', () => {
    for (const platform of ['ios', 'ipados'] as const) {
      expect(resolveGlassTier({
        platform,
        userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
        supportsBackdropFilter: true,
        prefersReducedTransparency: false,
        prefersMoreContrast: false,
      })).toBe('blur')
    }
  })

  it('scales Android WebView across solid, blur, and refract by Chromium major version', () => {
    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 7.0) AppleWebKit/537.36 Chrome/52.0.2743.98 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('solid')

    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/96.0.4664.45 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('blur')

    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('refract')
  })
})

describe('liquid glass optical displacement field', () => {
  it('keeps the lens center optically flat and refracts inward near curved rims', () => {
    expect(computeLensDisplacement(0, 0, 3.75, 1, 0.44)).toEqual([0, 0])

    const [topDx, topDy] = computeLensDisplacement(0, -0.92, 3.75, 1, 0.44)
    expect(topDx).toBeCloseTo(0, 5)
    expect(topDy).toBeGreaterThan(0.3)

    const [rightDx, rightDy] = computeLensDisplacement(0.98, 0, 3.75, 1, 0.44)
    expect(rightDx).toBeLessThan(-0.3)
    expect(rightDy).toBeCloseTo(0, 5)

    const [leftDx, leftDy] = computeLensDisplacement(-0.98, 0, 3.75, 1, 0.44)
    expect(leftDx).toBeCloseTo(-rightDx, 5)
    expect(leftDy).toBeCloseTo(rightDy, 5)
  })

  it('encodes sRGB displacement pixels with neutral 128 center and full alpha', () => {
    const pixels = buildDisplacementPixels({ width: 32, height: 16, radius: 1, bevel: 0.44 })
    expect(pixels.length).toBe(32 * 16 * 4)

    const center = (8 * 32 + 16) * 4
    expect(pixels[center]).toBe(128)
    expect(pixels[center + 1]).toBe(128)
    expect(pixels[center + 2]).toBe(128)
    expect(pixels[center + 3]).toBe(255)
  })
})
