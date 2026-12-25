import { describe, expect, it } from 'vitest'
import { resolveGlassTier } from '../src/renderer/liquid-glass'
import { DEFAULT_SETTINGS } from '../src/contract/constants'
import { parseUserState, reduceUser } from '../src/shared/user-state'

describe('Liquid Glass capability tier resolution', () => {
  it('falls back to solid when reduced transparency, high contrast, or missing backdrop-filter', () => {
    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: true,
      prefersMoreContrast: false,
    })).toBe('solid')

    expect(resolveGlassTier({
      platform: 'ipados',
      userAgent: 'Mozilla/5.0 AppleWebKit/605.1.15 Mobile/15E148',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: true,
    })).toBe('solid')

    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Mobile Safari/537.36',
      supportsBackdropFilter: false,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('solid')
  })

  it('uses single-pass GPU blur for iOS and iPadOS WKWebView', () => {
    expect(resolveGlassTier({
      platform: 'ipados',
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('blur')

    expect(resolveGlassTier({
      platform: 'ios',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('blur')
  })

  it('selects solid on legacy Android WebView and single-pass blur on modern Android WebView', () => {
    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 7.0) AppleWebKit/537.36 Chrome/52.0.2743.98 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('solid')

    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/96.0.4664.45 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('blur')

    expect(resolveGlassTier({
      platform: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0.6778.104 Mobile Safari/537.36',
      supportsBackdropFilter: true,
      prefersReducedTransparency: false,
      prefersMoreContrast: false,
    })).toBe('blur')
  })
})

describe('Liquid Glass setting persistence', () => {
  it('defaults to enabled and toggles cleanly via user-state reducer', () => {
    expect(DEFAULT_SETTINGS.liquidGlass).toBe(true)
    const loaded = parseUserState(JSON.stringify({ favorites: [], history: [], searches: [], settings: {} }))
    expect(loaded.settings.liquidGlass).toBe(true)

    const disabled = reduceUser(loaded, { type: 'settings', patch: { liquidGlass: false } })
    expect(disabled.settings.liquidGlass).toBe(false)

    const reenabled = reduceUser(disabled, { type: 'settings', patch: { liquidGlass: true } })
    expect(reenabled.settings.liquidGlass).toBe(true)
  })
})
