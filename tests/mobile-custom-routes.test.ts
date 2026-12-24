import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { extra } from '../src/copy.extra'
import { mobileCustomRoutes } from '../src/mobile/custom-routes'

const cms = JSON.stringify({
  page: 1,
  pagecount: 1,
  total: 1,
  list: [{ vod_id: 1, vod_name: '测试影片', vod_year: '2023' }],
})

beforeEach(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('window', {
    __PANDA_NATIVE__: { token: '', platform: 'ipados', origin: 'http://127.0.0.1' },
    location: { origin: 'http://127.0.0.1' },
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value) },
    },
  })
  vi.stubGlobal('fetch', vi.fn(async () => new Response(cms, {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })))
})

afterEach(() => vi.unstubAllGlobals())

test('iPad can save and enable a public non-JAR catalogue route locally', async () => {
  const routes = mobileCustomRoutes('ipados')
  const { routes: [added] } = await routes.add('iPad 公共线路', JSON.stringify({
    sites: [{ type: 1, api: 'https://catalogue.example.org/api.php/provide/vod' }],
  }))

  expect(added?.enabled).toBe(false)
  await routes.setEnabled(added!.id, true)
  expect((await routes.pool()).sources.map(source => source.name)).toEqual(['catalogue.example.org'])
})

test('iPad keeps the explicit unsupported message for JAR routes', async () => {
  const routes = mobileCustomRoutes('ipados')
  await expect(routes.add('Android 插件线路', JSON.stringify({
    spider: 'https://catalogue.example.org/plugin.jar',
    sites: [{ type: 3, api: 'csp_Plugin' }],
  }))).rejects.toThrow(extra.customRouteJarUnsupportedApple)
})
