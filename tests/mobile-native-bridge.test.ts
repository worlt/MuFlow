import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

test.each(['rejected', 'offline'])('reports failure when opening the update URL is %s', async reason => {
  vi.stubGlobal('window', {
    __PANDA_NATIVE__: { token: 'test-token', platform: 'ipados', origin: 'http://127.0.0.1:9876' },
    location: { origin: 'http://127.0.0.1:9876', search: '' },
  })
  vi.stubGlobal('fetch', async () => {
    if (reason === 'offline') throw new Error('offline')
    return new Response(null, { status: 502 })
  })
  const { nativeAction } = await import('../src/mobile/native-bridge')
  await expect(nativeAction('open-url', { url: 'https://github.com/worlt/MuFlow/releases' })).rejects.toThrow('无法打开链接')
})

test('uses the token-checked Android fullscreen bridge before loopback HTTP', async () => {
  const setFullscreen = vi.fn(() => true)
  const fetch = vi.fn()
  vi.stubGlobal('window', {
    __PANDA_NATIVE__: { token: 'session-token', platform: 'android', origin: 'http://127.0.0.1:9876' },
    location: { origin: 'http://127.0.0.1:9876', search: '' },
    MuFlowNative: { setFullscreen },
  })
  vi.stubGlobal('fetch', fetch)
  const { nativeAction } = await import('../src/mobile/native-bridge')

  await nativeAction('fullscreen', { enabled: true })

  expect(setFullscreen).toHaveBeenCalledWith(true, 'session-token')
  expect(fetch).not.toHaveBeenCalled()
})

test('falls back to authenticated HTTP when the Android bridge declines the action', async () => {
  const setFullscreen = vi.fn(() => false)
  const response = { ok: true, status: 204 }
  const fetch = vi.fn(async () => response)
  vi.stubGlobal('window', {
    __PANDA_NATIVE__: { token: 'session-token', platform: 'android', origin: 'http://127.0.0.1:9876' },
    location: { origin: 'http://127.0.0.1:9876', search: '' },
    MuFlowNative: { setFullscreen },
  })
  vi.stubGlobal('fetch', fetch)
  const { nativeAction } = await import('../src/mobile/native-bridge')

  await nativeAction('fullscreen', { enabled: false })

  expect(setFullscreen).toHaveBeenCalledWith(false, 'session-token')
  expect(fetch).toHaveBeenCalledWith('http://127.0.0.1:9876/__panda/native/fullscreen', expect.objectContaining({
    method: 'POST',
  }))
})
