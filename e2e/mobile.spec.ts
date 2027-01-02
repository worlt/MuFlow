import { expect, test, type Locator, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fmt } from '../src/contract/copy'
import { extra } from '../src/copy.extra'
import { initialUserState } from '../src/shared/user-state'
import bundledRules from '../resources/play-sources.json'
import drpyRules from '../resources/drpy/official-routes.json'
import { CLOUD_DRIVE_PROVIDERS } from '../src/shared/cloud-drives'

const origin = 'http://127.0.0.1:29693'
const work = 'db-1001'
const primary = 'user-state'
const backup = 'user-state-backup'
const mobileBundle = process.env.PANDA_E2E_MOBILE_BUNDLE || 'dist-mobile'

function gate() {
  let open!: () => void
  const wait = new Promise<void>(resolve => { open = resolve })
  return { open, wait }
}

async function touchSwipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const session = await page.context().newCDPSession(page)
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
    for (let step = 1; step <= 12; step++) {
      await page.waitForTimeout(16)
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
        x: from.x + (to.x - from.x) * step / 12,
        y: from.y + (to.y - from.y) * step / 12,
      }] })
    }
    // Release a stationary finger so a fling cannot consume the next tap.
    await page.waitForTimeout(250)
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } finally {
    await session.detach()
  }
}

async function mobileFixture(page: Page, platform: 'android' | 'ios' | 'ipados', fixtureOrigin = origin) {
  const origin = fixtureOrigin
  const files = new Map<string, string>()
  const failures = { read: false, write: false, sourceManifest: false, bundledManifest: false }
  const customCatalogue = { empty: false }
  const writes: string[] = []
  const sources = ['a', 'b', 'c'].map((key, i) => ({
    key, name: key, api: 'https://' + key + '.fixture.example.org/vod', enabled: true, priority: i + 1,
    adPaths: [], fingerprints: [],
  }))
  const playlist = { beforeRead: async () => {}, contents: '', manifests: new Map<string, string>() }
  const registeredPlaylists = new Map<string, string>()
  const subject = { beforeRead: async () => {} }
  const requests: string[] = []
  const contentRequests: string[] = []
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) return route.abort()
    const path = url.pathname
    if (path === '/resources/play-sources.json' && failures.bundledManifest) return route.fulfill({ status: 404 })
    if (path === '/__panda/config.json') {
      return route.fulfill({ json: { token: 'test-token', platform, origin, version: '1.2.5' } })
    }
    if (path === '/__panda/media-stats/test-token') return route.fulfill({ json: { bytes: 0 } })
    if (path.startsWith('/__panda/storage/')) {
      const key = decodeURIComponent(path.substring('/__panda/storage/'.length))
      if (request.method() === 'GET') {
        if (key === primary && failures.read) return route.fulfill({ status: 500 })
        const body = files.get(key)
        return body === undefined ? route.fulfill({ status: 404 }) : route.fulfill({ body })
      }
      const body = request.postData()
      if (body === null) throw new Error('Missing file contents')
      if (key === primary && failures.write) return route.fulfill({ status: 500 })
      writes.push(key)
      files.set(key, body)
      return route.fulfill({ status: 204 })
    }
    if (path === '/__panda/fetch') {
      const payload = request.postDataJSON() as { url: string; publicOnly?: boolean; followRedirects?: boolean; headers?: Record<string, string> }
      const upstream = new URL(payload.url)
      requests.push(upstream.host)
      if (upstream.href === 'https://cdn.jsdelivr.net/gh/worlt/MuFlow@muflow/resources/drpy/official-routes.json') {
        if (!payload.publicOnly || payload.followRedirects !== false) return route.fulfill({ status: 403 })
        if (failures.sourceManifest) return route.fulfill({ status: 503 })
        return route.fulfill({ json: { ...drpyRules, version: drpyRules.version + 1 } })
      }
      if (upstream.href === 'https://cdn.jsdelivr.net/gh/worlt/MuFlow@muflow/resources/play-sources.json') {
        if (!payload.publicOnly || payload.followRedirects !== false) return route.fulfill({ status: 403 })
        if (failures.sourceManifest) return route.fulfill({ status: 503 })
        return route.fulfill({ json: { version: bundledRules.version + 1, verifiedAt: '2026-11-24', maxDropRatio: 0.15, foreignBlockMaxSeconds: 60, sources } })
      }
      contentRequests.push(upstream.host)
      if (upstream.hostname === 'top.baidu.com') {
        const board = upstream.searchParams.get('tab') === 'teleplay' ? 'teleplay' : 'movie'
        return route.fulfill({ json: { success: true, data: { cards: [{ component: 'tabImgInfoList', content: [{ content: Array.from({ length: 6 }, (_, i) => ({
          title: `热搜${i + 1}`, hotScore: { value: 1000 - i, desc: '热搜指数' }, Sa: 'fyb_' + board,
        })) }] }] } } })
      }
      if (upstream.pathname.includes('/search/movie')) {
        return route.fulfill({ json: { items: [
          { id: '1001', title: '回归影片', type: 'movie', genres: ['剧情'], card_subtitle: '2023 / 中国大陆 / 剧情', pic: { normal: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p1001.jpg' }, rating: { value: 8.2 }, year: 2023 },
          { id: '1002', title: '回归影片 第二部', type: 'movie', genres: ['剧情'], card_subtitle: '2024 / 中国大陆 / 剧情', pic: { normal: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p1002.jpg' }, rating: { value: 8.0 }, year: 2024 },
        ] } })
      }
      if (upstream.pathname.endsWith('/movie/1001')) {
        await subject.beforeRead()
        return route.fulfill({ json: {
          id: '1001', type: 'movie', title: '回归影片', year: '2023', durations: ['40分钟'],
        } })
      }
      if (upstream.pathname.endsWith('/movie/recommend')) {
        const items = Array.from({ length: 36 }, (_, i) => ({
          id: String(i + 1100), title: '频道影片 ' + (i + 1), type: 'movie',
          genres: ['剧情'], card_subtitle: '2023 / 中国大陆 / 剧情', rating: { value: 8 }, year: 2023,
        }))
        return route.fulfill({ json: { items, total: items.length, count: items.length } })
      }
      const source = sources.find(entry => new URL(entry.api).host === upstream.host)
      if (source && upstream.pathname === '/vod') {
        return route.fulfill({ json: { list: [{
          vod_id: '1', vod_name: '回归影片', vod_year: '2023', type_name: '电影', vod_play_from: 'fixture',
          vod_play_url: '正片$https://media.fixture.example.org/' + source.key + (source.key === 'b' ? '.m3u8' : '.mp4'),
        }] } })
      }
      const manifest = playlist.manifests.get(upstream.href)
      if (manifest !== undefined) return route.fulfill({ body: manifest })
      if (upstream.pathname === '/b.m3u8') {
        await playlist.beforeRead()
        return route.fulfill({ body: '#EXTM3U\r\n#EXT-X-TARGETDURATION:10\r\n#EXTINF:10,\r\nsegment.ts\r\n#EXT-X-ENDLIST\r\n' })
      }
      if (upstream.hostname === 'portal.example.org') {
        const link = upstream.pathname === '/index.php/help.html'
          ? '<a href="https://xml.example.org/api.php/seaxml/vod/at/xml/">XML 接口</a>'
          : '<a href="/index.php/help.html">采集帮助</a>'
        return route.fulfill({ body: '<!doctype html>' + link })
      }
      if (upstream.hostname === 'xml.example.org' && payload.publicOnly) {
        const path = upstream.pathname
        if (path === '/api.php/seaxml/vod/at/xml/') {
          return route.fulfill({ contentType: 'application/xml', body: `<rss version="5.1"><list pagecount="1">
            <video><id>1</id><name>回归影片</name><year>2023</year><type>电影</type>
            <dl><dd flag="stream"><![CDATA[正片$https://xml.example.org/stream.m3u8$player]]></dd></dl></video></list></rss>` })
        }
        if (path === '/stream.m3u8') {
          return route.fulfill({ body: '#EXTM3U\r\n#EXT-X-TARGETDURATION:10\r\n#EXTINF:10,\r\nvideo.ts\r\n#EXT-X-ENDLIST\r\n' })
        }
      }
      if (upstream.hostname === 'custom.catalog.example.org') {
        if (!payload.publicOnly) return route.fulfill({ status: 403 })
        if (upstream.pathname === '/drpy.js') {
          return route.fulfill({ contentType: 'text/javascript', body: "var rule = { title: '远程测试线路', host: 'https://video.example.org' };" })
        }
        if (upstream.pathname === '/repo.json') {
          return route.fulfill({ json: { sites: [{ name: '仓库 HTTP 片源', type: 4, api: '/vod' }], lives: [{ url: '/live.m3u' }] } })
        }
        if (upstream.searchParams.has('play')) {
          const file = upstream.searchParams.get('play') === 'split-11' ? 'master.m3u8' : 'index.m3u8'
          return route.fulfill({ json: { url: 'https://custom.catalog.example.org/stream/' + file, header: {
            Referer: 'https://player.example.org/', 'User-Agent': 'PandaFixture/2.0', Accept: 'video/*',
          } } })
        }
        if (upstream.pathname.startsWith('/stream/')) {
          if (payload.headers?.referer !== 'https://player.example.org/' || payload.headers['user-agent'] !== 'PandaFixture/2.0' ||
              payload.headers.accept !== 'video/*') return route.fulfill({ status: 403 })
          const media = (segment: string) => ['#EXTM3U', '#EXT-X-TARGETDURATION:10', '#EXTINF:10,', segment, '#EXT-X-ENDLIST'].join('\r\n')
          switch (upstream.pathname) {
            case '/stream/index.m3u8':
              return route.fulfill({ body: '#EXTM3U\r\n#EXT-X-TARGETDURATION:10\r\n#EXT-X-KEY:METHOD=AES-128,URI="key"\r\n#EXTINF:10,\r\nvideo.ts\r\n#EXT-X-ENDLIST\r\n' })
            case '/stream/master.m3u8':
              return route.fulfill({ body: [
                '#EXTM3U',
                '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="普通话, 立体声",DEFAULT=YES,URI="audio/list.m3u8"',
                '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="s",NAME="中文字幕",URI="subtitles.m3u8"',
                '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="other",NAME="其他",URI="other.m3u8"',
                '#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1920x1080,AUDIO="a",SUBTITLES="s"',
                'video/list.m3u8',
              ].join('\r\n') })
            case '/stream/video/list.m3u8': return route.fulfill({ body: media('video.m4s') })
            case '/stream/audio/list.m3u8': return route.fulfill({ body: media('audio.aac') })
            case '/stream/subtitles.m3u8': return route.fulfill({ body: media('captions.vtt') })
            default: return route.fulfill({ status: 404 })
          }
        }
        if (customCatalogue.empty) return route.fulfill({ json: { list: [] } })
        const row = { vod_id: '11', vod_name: '回归影片' }
        return route.fulfill({ json: { list: [upstream.searchParams.has('ids') ? {
          ...row, vod_year: '2023', type_name: '电影', vod_play_from: 'fixture',
          vod_play_url: upstream.pathname === '/split-vod' ? '正片$split-11' : '正片$play-11',
        } : row] } })
      }
      return route.fulfill({ status: 404 })
    }
    if (path === '/__panda/playlist') {
      playlist.contents = request.postData() ?? ''
      const id = String(registeredPlaylists.size + 1)
      registeredPlaylists.set(id, playlist.contents)
      return route.fulfill({ json: { id } })
    }
    const registered = /^\/__panda\/playlist\/test-token\/(\d+)\.m3u8$/.exec(path)
    if (registered) {
      const body = registeredPlaylists.get(registered[1]!)
      return body === undefined ? route.fulfill({ status: 404 }) : route.fulfill({ body, contentType: 'application/vnd.apple.mpegurl' })
    }
    if (path.startsWith('/__panda/native/')) return route.fulfill({ status: 204 })
    if (path.startsWith('/__panda/img/')) return route.fulfill({ status: 404 })
    if (path.startsWith('/__panda/seg/')) return route.fulfill({ body: castVideo, contentType: 'video/mp4' })
    const file = path === '/' ? 'index.html' : path.substring(1)
    return route.fulfill({ path: join(mobileBundle, file) })
  })
  return { files, failures, writes, playlist, subject, requests, contentRequests, sources, customCatalogue }
}

// A generated, silent 30-second clip for exercising real media loads and seeks.
const castVideo = readFileSync(join('e2e', 'fixtures', 'cast.mp4'))

async function videoHost(media = castVideo, beforeResponse?: (url: URL) => Promise<boolean>) {
  const server = createServer(async (request, response) => {
    // Match the native shells' per-request connection lifecycle.
    const headers = { Connection: 'close', 'Access-Control-Allow-Origin': '*' }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, { ...headers, 'Access-Control-Allow-Headers': 'Range' }).end()
      return
    }
    if (beforeResponse && !await beforeResponse(new URL(request.url!, 'http://127.0.0.1'))) {
      response.writeHead(503, headers).end()
      return
    }
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '')
    const start = range ? Number(range[1]) : 0
    const end = range?.[2] ? Math.min(Number(range[2]), media.length - 1) : media.length - 1
    response.writeHead(range ? 206 : 200, {
      ...headers, 'Content-Type': 'video/mp4', 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes',
      ...(range ? { 'Content-Range': `bytes ${start}-${end}/${media.length}` } : {}),
    }).end(media.subarray(start, end + 1))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Video fixture did not bind TCP')
  return { origin: `http://127.0.0.1:${address.port}`, close: () => { server.close(); server.closeAllConnections() } }
}

test('mobile restores a lost renderer at the saved position without starting sound', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const { files, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android', host.origin)
  sources.splice(1)
  await page.route(host.origin + '/__panda/seg/test-token?*', route => route.continue())
  await openInlinePlayer(page, host.origin)
  const video = page.locator('.player__video')
  const position = () => video.evaluate((v: HTMLVideoElement) => v.currentTime)
  await expect.poll(position).toBeGreaterThan(0.1)
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 8 })
  await expect.poll(position).toBeGreaterThan(8.2)
  await page.locator('.player__play').tap()
  await expect(video).toHaveJSProperty('paused', true)
  const saved = Math.floor(await position())
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await expect.poll(() => JSON.parse(files.get(primary) ?? '{}').history?.[0]?.position).toBe(saved)

  // This is a brand-new document. Only the native storage fixture survives.
  await page.goto(host.origin + '/index.html?restore=1#/detail/' + work)
  await expect.poll(position).toBeGreaterThan(saved - 0.2)
  await expect(page.locator('.player')).toHaveAttribute('data-paused', '')
  await expect(video).toHaveJSProperty('paused', true)
  expect(new URL(page.url()).search).toBe('')
  expect(await position()).toBeLessThan(saved + 0.5)
  await page.locator('.player__bigplay').tap()
  await expect.poll(position).toBeGreaterThan(saved + 0.2)
  await page.reload()
  await expect(video).toHaveJSProperty('paused', false)
})

async function openInlinePlayer(page: Page, base = origin) {
  await page.goto(`${base}/#/detail/${work}`)
  await expect(page.locator('.player__video')).toBeAttached({ timeout: 15_000 })
}

async function useLegacyBundle(page: Page, base: string) {
  const html = readFileSync(join(mobileBundle, 'index.html'), 'utf8')
    .replaceAll('type="module"', 'type="text/plain"').replaceAll('<script nomodule', '<script')
  await page.route(base + '/', route => route.fulfill({ contentType: 'text/html', body: html }))
  await page.addInitScript(() => {
    for (const key of ['PointerEvent', 'WeakRef', 'ResizeObserver', 'AbortController', 'AbortSignal']) Reflect.deleteProperty(window, key)
    if (typeof Request === 'function') Reflect.deleteProperty(Request.prototype, 'signal')
    Reflect.deleteProperty(Node.prototype, 'getRootNode')
  })
}

test('legacy Android WebView bundle opens the tablet player, seeks and switches lines', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android WebView runtime')
  const host = await videoHost(readFileSync(join('e2e', 'fixtures', 'alignment.mp4')))
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, 'android', host.origin)
  sources.splice(1, 1)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.setViewportSize({ width: 800, height: 1280 })
  // Load the packaged nomodule entry and exercise the missing APIs on WebView 52.
  await useLegacyBundle(page, host.origin)

  await openInlinePlayer(page, host.origin)
  const video = page.locator('.player__video')
  const position = () => video.evaluate((v: HTMLVideoElement) => v.currentTime)
  await expect.poll(position).toBeGreaterThan(0.5)
  await page.locator('.player__play').tap()
  await expect(video).toHaveJSProperty('paused', true)
  await page.locator('.seek').tap()
  await expect.poll(position).toBeCloseTo(15, 0)
  await expect(video).toHaveJSProperty('seeking', false)

  const current = () => page.evaluate(async id => (await window.panda.data.sources(id, 1)).current, work)
  const target = await current() === 'a' ? 'c' : 'a'
  await page.getByRole('combobox', { name: extra.line, exact: true }).selectOption({ label: target })
  await expect.poll(current).toBe(target)
  await expect.poll(position).toBeCloseTo(15, 0)
  await expect(video).toHaveJSProperty('paused', true)
  await page.locator('.player__bigplay').tap()
  await expect.poll(position).toBeGreaterThan(15.5)
})

for (const pause of [false, true]) test(`mobile startup preserves a user seek before its first frame (${pause ? 'paused' : 'playing'})`, async ({ page, browserName }, info) => {
  const host = await videoHost(readFileSync(join('e2e', 'fixtures', 'alignment.mp4')))
  page.once('close', host.close)
  const { files, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  const user = initialUserState()
  user.settings.skipIntro = false
  user.settings.muted = true
  user.history = [{ id: work, episode: 1, position: 5, duration: 30, at: Date.now() }]
  files.set(primary, JSON.stringify(user))
  // Send input through the player's real keyboard handler while its initial seek is pending.
  await page.addInitScript(({ pause }) => {
    const probe = window as typeof window & {
      pandaStartupSeek?: { before: number; target: number; paused?: boolean }
      pandaStartupEvents?: { type: string; time: number; seeking: boolean; paused: boolean; readyState: number }[]
    }
    probe.pandaStartupEvents = []
    for (const type of ['loadedmetadata', 'loadeddata', 'seeking', 'seeked', 'canplay', 'play', 'playing', 'pause', 'timeupdate']) {
      document.addEventListener(type, event => {
        const video = event.target as HTMLVideoElement
        if (video.classList?.contains('player__video')) probe.pandaStartupEvents!.push({
          type, time: video.currentTime, seeking: video.seeking, paused: video.paused, readyState: video.readyState,
        })
      }, true)
    }
    document.addEventListener('seeking', event => {
      const video = event.target as HTMLVideoElement
      if (!video.classList?.contains('player__video') || probe.pandaStartupSeek) return
      const before = video.currentTime
      probe.pandaStartupSeek = { before, target: Math.min(before + 10, video.duration) }
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      if (pause) {
        probe.pandaStartupSeek.paused = true
        if (!video.paused) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true }))
      }
    }, true)
  }, { pause })
  await page.goto(`${host.origin}/#/detail/${work}`)
  const video = page.locator('.player__video')
  await expect(video).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => page.evaluate(async () => (await window.panda.sources.metrics()).events.some(event =>
    event.stage === 'startup' && event.outcome === 'ready')), { timeout: 12000 }).toBe(true).catch(async error => {
    await info.attach('startup-state', { contentType: 'application/json', body: JSON.stringify(await page.evaluate(() => ({
      seek: (window as typeof window & { pandaStartupSeek?: unknown }).pandaStartupSeek,
      events: (window as typeof window & { pandaStartupEvents?: unknown }).pandaStartupEvents,
    }))) })
    throw error
  })
  const target = await page.evaluate(() => (window as typeof window & { pandaStartupSeek?: { target: number } }).pandaStartupSeek?.target)
  expect(target).toBeGreaterThanOrEqual(10)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(target! - 0.5)
  await expect(video).toHaveJSProperty('paused', pause)
  if (pause) expect(await video.evaluate((v: HTMLVideoElement, target) => Math.abs(v.currentTime - target), target!)).toBeLessThan(0.5)
  await expect(page.locator('.player')).not.toHaveAttribute('data-error', '')
})

test('mobile playback keeps a valid catalogue record when another detail fails', async ({ page, browserName }) => {
  await mobileFixture(page, 'android')
  let detailFailures = 0
  await page.route(`${origin}/__panda/fetch`, async route => {
    const upstream = new URL((route.request().postDataJSON() as { url: string }).url)
    if (upstream.hostname !== 'partial.fixture.example.org') return route.fallback()
    if (upstream.searchParams.has('ids')) { detailFailures++; return route.fulfill({ status: 503 }) }
    return route.fulfill({ json: { list: [
      { vod_id: 'good', vod_name: '回归影片', vod_year: '2023', type_name: '电影',
        vod_play_from: 'main', vod_play_url: '正片$https://media.fixture.example.org/a.mp4' },
      { vod_id: 'needs-detail', vod_name: '回归影片', vod_year: '2023', type_name: '电影' },
    ] } })
  })
  await page.goto(`${origin}/#/settings`)
  await expect(page.locator('.app')).toBeVisible()
  const result = await page.evaluate(async id => {
    const { routes: [route] } = await window.panda.routes.add!('partial', JSON.stringify({ sites: [
      { key: 'partial', type: 4, api: 'https://partial.fixture.example.org/vod' },
    ] }))
    await window.panda.routes.setEnabled(route!.id, true)
    await window.panda.routes.setEnabled(null, false)
    const playback = await window.panda.data.playback(id, 1)
    return { playback, health: await window.panda.sources.health(id) }
  }, work)
  expect(result.playback.format).toBe('mp4')
  expect(detailFailures).toBe(1)
  expect(result.health.globals.find(row => row.sourceKey === result.playback.sourceKey))
    .toMatchObject({ cooled: false, success: 1, failure: { catalogue: 0 } })
})

test('mobile home defers playback and spider capabilities until a work is opened', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const manifest = JSON.parse(readFileSync(join(mobileBundle, 'bundle-manifest.json'), 'utf8')) as Record<string, { file: string }>
  const requests: string[] = []
  page.on('request', request => { requests.push(new URL(request.url()).pathname.substring(1)) })
  await page.goto(origin)
  await expect(page.locator('.app')).toBeVisible()
  const deferred = Object.entries(manifest).filter(([key]) => /(?:playback\.ts|js-spider|tvbox-page\.ts)/.test(key)).map(([, chunk]) => chunk.file)
  expect(deferred.length).toBeGreaterThanOrEqual(3)
  expect(requests.filter(path => deferred.includes(path))).toEqual([])
  await page.goto(`${origin}/#/detail/${work}`)
  await expect(page.locator('.player__video')).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => requests.some(path => path === Object.entries(manifest).find(([key]) => /(?:^|\/)playback\.ts$/.test(key))![1].file)).toBe(true)
})

test('mobile health and verified offsets survive reload and an explicit retry can bypass cooldown', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  const first = await page.evaluate(async workId => {
    const input = { workId, episode: 1, position: 10, capability: 'frames' as const, elapsedMs: 20,
      from: { sourceKey: 'a', duration: 1200, durationSource: 'hls-extinf' as const },
      to: { sourceKey: 'b', duration: 1200, durationSource: 'hls-extinf' as const, fingerprint: 'same-cut' },
      samples: [{ offsetSeconds: 0, valid: true, similarity: 1 }] }
    const verdict = await window.panda.data.align(input)
    await window.panda.sources.observe('a', 30, 5)
    await window.panda.data.align({ ...input, to: { ...input.to, sourceKey: 'c', duration: 2400 } })
    dispatchEvent(new Event('pagehide'))
    return verdict.verified
  }, work)
  expect(first).toBe(true)
  await expect.poll(() => files.has('source-health-v1') && files.has('align-offsets-v1')).toBe(true)
  await page.reload()
  await expect(page.locator('.app')).toBeVisible()
  const restored = await page.evaluate(async workId => ({
    verdict: await window.panda.data.align({ workId, episode: 1, position: 10, capability: 'no-frames', elapsedMs: 0,
      from: { sourceKey: 'a', duration: 1200, durationSource: 'hls-extinf' },
      to: { sourceKey: 'b', duration: 1200, durationSource: 'hls-extinf', fingerprint: 'same-cut' } }),
    health: await window.panda.sources.health(workId),
    manual: (await window.panda.data.playbackFrom(workId, 1, 'c')).sourceKey,
  }), work)
  expect(restored.verdict).toMatchObject({ layer: 'offset-cache', offsetSeconds: 0, verified: true })
  expect(restored.health.globals.find(row => row.sourceKey === 'a')).toMatchObject({ playSeconds: 30, stallSeconds: 5 })
  expect(restored.health.globals.find(row => row.sourceKey === 'c')).toMatchObject({ cooled: true, lastFailureKind: 'alignment' })
  expect(restored.manual).toBe('c')
})

test('mobile frame alignment allows bounded metadata preparation beyond the sampling budget', async ({ page, browserName }) => {
  let delayed = false, switching = false
  const host = await videoHost(readFileSync(join('e2e', 'fixtures', 'alignment.mp4')), async url => {
    const encoded = url.searchParams.get('u')
    const upstream = encoded ? Buffer.from(encoded, 'base64url').toString() : ''
    if (upstream.endsWith('/c.mp4')) {
      if (!switching) return false
      if (!delayed) { delayed = true; await new Promise(resolve => setTimeout(resolve, 1600)) }
    }
    return true
  })
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1, 1)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  // Warm the production playback cache so this scenario isolates candidate frame preparation.
  await page.goto(`${host.origin}/#/settings`)
  await expect(page.locator('.app')).toBeVisible()
  await page.evaluate(id => window.panda.data.playback(id, 1), work)
  await openInlinePlayer(page, host.origin)
  const video = page.locator('.player__video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 15000 }).toBeGreaterThanOrEqual(2)
  if (await video.evaluate((v: HTMLVideoElement) => v.paused)) await page.locator('.player__bigplay').tap()
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime > 0.5 && !v.paused)).toBe(true)
  switching = true
  await page.locator('.player__play').tap()
  await expect(video).toHaveJSProperty('paused', true)
  // Freeze the reference clock and wait for its decoded seek frame before comparing candidates.
  await video.evaluate(async (v: HTMLVideoElement) => {
    const seeked = new Promise<void>(resolve => v.addEventListener('seeked', () => resolve(), { once: true }))
    const decoded = typeof v.requestVideoFrameCallback === 'function'
      ? new Promise<void>(resolve => v.requestVideoFrameCallback(() => resolve())) : Promise.resolve()
    v.currentTime = 8
    await Promise.all([seeked, decoded])
  })
  await expect(video).toHaveJSProperty('seeking', false)
  await page.getByRole('button', { name: extra.line, exact: true }).tap()
  await page.getByRole('menuitemradio', { name: 'c', exact: true }).tap()
  await expect.poll(() => page.evaluate(async id => (await window.panda.data.sources(id, 1)).current, work), { timeout: 12000 }).toBe('c')
  await expect.poll(() => page.evaluate(async () => (await window.panda.sources.metrics()).events.some(event =>
    event.stage === 'switch' && event.outcome === 'ready' && event.sourceKey === 'c')), { timeout: 15000 }).toBe(true)
  await expect(video).toHaveJSProperty('paused', true)
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(7)
  expect(delayed).toBe(true)
  const events = await page.evaluate(async () => (await window.panda.sources.metrics()).events)
  expect(events.some(event => event.stage === 'alignment-prepare' && event.outcome === 'ready' && event.elapsedMs > 1200)).toBe(true)
  expect(events.some(event => event.stage === 'alignment' && event.outcome === 'ready' && event.elapsedMs <= 1200)).toBe(true)
  expect(events.filter(event => event.outcome === 'rejected')).toEqual([])
})

test.afterEach(async ({ page, browserName }, info) => {
  const metrics = await page.evaluate(async () => {
    if (!window.panda?.sources?.metrics) return undefined
    return { context: { platform: window.panda.app.platform, device: navigator.userAgent, network: 'offline-fixture', mode: 'fixture' },
      events: (await window.panda.sources.metrics()).events }
  }).catch(() => undefined)
  if (metrics) {
    const name = info.title.replace(/[^a-z0-9]/gi, '-').slice(0, 100)
    const path = join('.tmp', 'playback-samples', browserName,
      `${name}-repeat-${info.repeatEachIndex}-retry-${info.retry}-${Date.now()}.json`)
    const { mkdirSync, writeFileSync } = await import('node:fs')
    const { dirname } = await import('node:path')
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify({ ...metrics, test: {
      title: info.title, project: info.project.name, repeat: info.repeatEachIndex, retry: info.retry, status: info.status,
    } }, null, 2))
    await info.attach('playback-metrics', { path, contentType: 'application/json' })
  }
})

test('mobile details auto-start inline playback and can resume a paused clip near its end', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const { files, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1)
  const user = initialUserState()
  user.settings.muted = true
  files.set(primary, JSON.stringify(user))
  let mediaRequests = 0
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => { mediaRequests++; return route.continue() })
  const nativeRequests: string[] = []
  await page.route(`${host.origin}/__panda/native/*`, route => {
    nativeRequests.push(new URL(route.request().url()).pathname)
    return route.fulfill({ status: 204 })
  })
  await page.goto(`${host.origin}/#/search?q=${encodeURIComponent('回归影片')}`)
  await page.locator('.feature__actions').getByRole('link', { name: '详情', exact: true }).tap()
  await expect(page.getByRole('heading', { name: '回归影片', exact: true })).toBeVisible()
  await expect(page.locator('.mobile-watch__preview')).toHaveCount(0)
  await expect(page.locator('.mobile-watch')).not.toHaveAttribute('data-fullscreen', '')
  const video = page.locator('.player__video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
  await expect(page.locator('.player__top').getByText('预缓冲', { exact: true })).toHaveCount(0)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) =>
    v.currentTime > 0.5 && !v.paused && v.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA,
  ), { timeout: 15_000 }).toBe(true)
  expect(mediaRequests).toBeGreaterThan(0)
  expect(nativeRequests).not.toContain('/__panda/native/fullscreen')

  await page.locator('.player__play').tap()
  await expect(video).toHaveJSProperty('paused', true)
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 24 })
  await expect(video).toHaveJSProperty('seeking', false)
  await expect(video).toHaveJSProperty('paused', true)
  await page.locator('.player__bigplay').tap()
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 18000 }).toBeGreaterThan(24.5)
})

test('mobile continue-watching cards open inline and auto-play without fullscreen', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const { files, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1)
  const user = initialUserState()
  user.settings.muted = true
  user.history = [{ id: work, episode: 1, position: 6, duration: 30, at: Date.now() }]
  files.set(primary, JSON.stringify(user))
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  const nativeRequests: string[] = []
  await page.route(`${host.origin}/__panda/native/*`, route => {
    nativeRequests.push(new URL(route.request().url()).pathname)
    return route.fulfill({ status: 204 })
  })

  await page.goto(`${host.origin}/#/me/history`)
  const card = page.locator(`[data-id="${work}"] .card__link`)
  await expect(card).toBeVisible()
  await expect(card).toHaveAttribute('href', `#/detail/${work}`)
  await expect(page.locator(`[data-id="${work}"] .card__play`)).toHaveCount(0)
  await expectMediaGlass(page.locator(`[data-id="${work}"] .card__remove .icon`))
  await card.tap()

  await expect(page.locator('.mobile-watch')).toBeVisible()
  await expect(page.locator('.mobile-watch')).not.toHaveAttribute('data-fullscreen', '')
  await expect(page.locator('.mobile-watch__preview')).toHaveCount(0)
  expect(await page.evaluate(() => location.hash)).toBe(`#/detail/${work}`)
  const video = page.locator('.player__video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(5.5)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true)
  expect(nativeRequests).not.toContain('/__panda/native/fullscreen')
})

test('mobile loading stays animated while the player waits for media', async ({ page, browserName }) => {
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  sources.splice(1)
  const held = gate()
  await page.route(`${origin}/__panda/seg/test-token?*`, async route => {
    await held.wait
    return route.fulfill({ body: castVideo, contentType: 'video/mp4' })
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openInlinePlayer(page)
    const spinner = page.locator('.player:has(video) .player__center .spinner')
    await expect(spinner).toBeVisible()
    await expect(spinner).toHaveCSS('animation-iteration-count', 'infinite')
    const initial = await spinner.evaluate(el => getComputedStyle(el).transform)
    await expect.poll(() => spinner.evaluate(el => getComputedStyle(el).transform)).not.toBe(initial)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(spinner).toHaveCSS('transform', 'none')
    await expect(spinner).toHaveCSS('animation-iteration-count', 'infinite')
    await expect.poll(() => spinner.evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(0.95)
    const video = page.locator('.player__video')
    const resolution = page.locator('.player__quality-readout')
    await expect(resolution).toHaveCount(0)
    held.open()
    if (browserName === 'chromium') {
      await expect.poll(() => video.evaluate(el => {
        const media = el as HTMLVideoElement
        return media.videoWidth > 0 && media.videoHeight > 0
      })).toBe(true)
      await expect(resolution).toHaveText(await video.evaluate(el => {
        const media = el as HTMLVideoElement
        return `${media.videoWidth}x${media.videoHeight}`
      }))
    } else {
      await expect(resolution).toHaveCount(0)
    }
  } finally { held.open() }
})

async function expectFlatSurface(element: Locator) {
  await expect(element).toHaveCSS('background-image', 'none')
  await expect(element).toHaveCSS('box-shadow', 'none')
}

async function expectPlainPlayerSurface(element: Locator) {
  await expectFlatSurface(element)
  await expect(element).toHaveCSS('backdrop-filter', 'none')
}

async function expectMediaGlass(element: Locator) {
  await expect(element).toHaveCSS('background-image', /gradient\(/)
  await expect(element).toHaveCSS('background-color', 'rgba(10, 14, 22, 0.66)')
}

async function expectInsetGlass(element: Locator) {
  await expect(element).toHaveCSS('background-image', /gradient\(/)
  await expect(element).toHaveCSS('box-shadow', /inset/)
  await expect(element).toHaveCSS('backdrop-filter', 'none')
}

async function expectAccentGlass(element: Locator) {
  await expectInsetGlass(element)
  await expect(element).toHaveCSS('background-color', 'rgba(122, 225, 177, 0.22)')
  await expect(element).toHaveCSS('color', 'rgb(193, 255, 225)')
}

async function expectRoundEnds(button: Locator) {
  const radii = await button.evaluate(el => {
    const style = getComputedStyle(el)
    const [horizontal, vertical = horizontal] = style.borderTopLeftRadius.split(' ')
    const y = vertical.endsWith('%') ? parseFloat(style.height) * parseFloat(vertical) / 100 : parseFloat(vertical)
    return [parseFloat(horizontal) - parseFloat(style.borderLeftWidth), y - parseFloat(style.borderTopWidth), el.clientHeight / 2]
  })
  expect(radii[0]).toBe(radii[2])
  expect(radii[1]).toBe(radii[2])
}

test('mobile recommendations identify the failed section and recover on retry', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  let broken = true
  await page.route('**/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    if (!url.pathname.endsWith('/movie/1001/recommendations')) return route.fallback()
    return route.fulfill({ json: broken ? {} : [{ id: '1002', type: 'movie', title: '推荐影片' }] })
  })
  await page.goto(origin + '/#/detail/' + work)
  const alert = page.locator('.mobile-watch__body [role=alert]').filter({ hasText: '相关推荐暂时无法加载' })
  await expect(alert).toBeVisible()
  broken = false
  await alert.getByRole('button', { name: '重试' }).tap()
  await expect(page.locator('.mobile-watch__body .card__title')).toHaveText('推荐影片')
  await expect(alert).toHaveCount(0)
})

test('detail summary and startup update toast follow the mobile glass preference', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const user = initialUserState()
  user.settings.upstreamUpdateAutoCheck = true
  user.settings.appUpdateAutoCheck = false
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.hostname === 'api.github.com' && url.pathname.includes('/compare/')) {
      return route.fulfill({ json: { status: 'ahead', ahead_by: 32, behind_by: 0 } })
    }
    if (url.pathname.endsWith('/movie/1001')) return route.fulfill({ json: {
      id: '1001', type: 'movie', title: '回归影片', year: '2023', intro: '影片简介', actors: [{ name: '林晓' }],
    } })
    return route.fallback()
  })
  const toast = page.locator('.toast')
  const toggle = page.locator('.watch-summary__toggle')
  for (const enabled of [true, false]) {
    user.settings.liquidGlass = enabled
    files.set(primary, JSON.stringify(user))
    await page.goto(origin + '/?glass=' + enabled + '#/detail/' + work)
    await expect(toast).toHaveText('上游项目有 32 个新提交')
    if (enabled) {
      await expect(toast).toHaveCSS('background-image', /gradient\(/)
      await expect(toast).toHaveCSS('box-shadow', /inset/)
      await expect(toast).toHaveCSS('backdrop-filter', /blur\(/)
      await expectInsetGlass(toggle)
    } else {
      await expect(toast).toHaveCSS('background-image', 'none')
      await expectFlatSurface(toggle)
    }
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const credits = page.locator('.watch-head .credits')
    await expect(credits).toContainText('林晓')
    if (enabled) {
      await expectInsetGlass(credits)
      expect(await credits.evaluate(el => parseFloat(getComputedStyle(el).paddingLeft))).toBeGreaterThan(0)
      await expect(toggle).toHaveCSS('color', 'rgb(193, 255, 225)')
    } else await expectFlatSurface(credits)
    await toggle.tap()
    await expect(credits).toHaveCount(0)
  }
})

test('inline playback controls stay within narrow and wide layouts and danmu labels center', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android', host.origin)
  const user = initialUserState()
  user.settings.muted = true
  user.settings.speed = 1.25
  files.set(primary, JSON.stringify(user))
  await page.route(host.origin + '/__panda/seg/test-token?*', route => route.continue())
  await openInlinePlayer(page, host.origin)
  const bar = page.locator('.player[data-mini] .player__bar')
  await bar.getByRole('button', { name: '暂停' }).tap()
  await expect(bar.getByRole('button', { name: extra.line, exact: true })).toBeVisible()
  for (const [width, height] of [[320, 640], [390, 844], [568, 320], [667, 375], [820, 1180], [1180, 820]] as const) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => bar.evaluate(el => {
      const bounds = el.getBoundingClientRect()
      const pickers = el.querySelector<HTMLElement>('.player__mini-actions')!
      const actions = pickers.getBoundingClientRect()
      const play = el.querySelector('.player__play')!.getBoundingClientRect()
      const fullscreen = el.querySelector('.player__fullscreen')!.getBoundingClientRect()
      const stacked = actions.top > play.top + 20
      const positioned = stacked
        ? Math.abs((actions.left + actions.right - bounds.left - bounds.right) / 2) < 1
        : actions.left >= play.right - 1 && actions.right <= fullscreen.left + 1
      return pickers.scrollWidth <= pickers.clientWidth && el.scrollWidth <= el.clientWidth && positioned &&
        actions.left >= bounds.left && actions.right <= bounds.right
    }), { message: 'Unclipped inline controls at ' + width }).toBe(true)
  }
  const inlineOffsets = await bar.locator('.player__mini-actions .btn--ghost').evaluateAll(buttons => buttons.map(el => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const label = range.getBoundingClientRect()
    const button = el.getBoundingClientRect()
    return Math.abs(label.left + label.width / 2 - button.left - button.width / 2)
  }))
  expect(Math.max(...inlineOffsets)).toBeLessThan(1)
  await page.setViewportSize({ width: 320, height: 640 })
  await bar.locator('.player__danmu-cfg').tap()
  const options = page.locator('.danmu-pop__chips .chip')
  await expect(options.first()).toBeVisible()
  const offsets = await options.evaluateAll(buttons => buttons.map(el => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const label = range.getBoundingClientRect()
    const button = el.getBoundingClientRect()
    return Math.abs(label.left + label.width / 2 - button.left - button.width / 2)
  }))
  expect(Math.max(...offsets)).toBeLessThan(1)
})

test('mobile receive-speed readout is plain text without a badge surface', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await page.goto(origin + '/#/settings')
  await expect(page.locator('.app')).toBeVisible()
  const style = await page.evaluate(() => {
    const readout = document.createElement('span')
    readout.className = 'player__network-rate'
    document.querySelector('.app')!.append(readout)
    const computed = getComputedStyle(readout)
    return {
      background: computed.backgroundColor,
      borderWidth: computed.borderTopWidth,
      borderStyle: computed.borderTopStyle,
      borderRadius: computed.borderTopLeftRadius,
      padding: computed.paddingTop,
    }
  })
  expect(style).toEqual({ background: 'rgba(0, 0, 0, 0)', borderWidth: '0px', borderStyle: 'none', borderRadius: '0px', padding: '0px' })
})

// Check both sides of the contrast pair. The old glass rule kept the dark ink
// but replaced the mint fill with a nearly transparent gradient.
async function expectMintAction(element: Locator) {
  await expectFlatSurface(element)
  await expect(element).toHaveCSS('background-color', 'rgb(122, 225, 177)')
  await expect(element).toHaveCSS('color', 'rgb(9, 11, 16)')
  await expect(element).toHaveCSS('opacity', '1')
}

test('titled episodes keep the number and title readable in the preview, sheet and tablet list', async ({ page, browserName }) => {
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  sources.splice(1)
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.pathname.endsWith('/1001')) return route.fulfill({ json: {
      id: '1001', title: '回归影片', type: 'tv', year: '2023', episodes_count: 2,
    } })
    if (url.hostname !== 'a.fixture.example.org') return route.fallback()
    return route.fulfill({ json: { list: [{
      vod_id: '10', vod_name: '回归影片', type_name: '电视剧', vod_year: '2023', vod_play_from: 'fixture',
      vod_play_url: '海岸的清晨$https://media.fixture.example.org/a.mp4#山间的夜晚$https://media.fixture.example.org/b.mp4',
    }] } })
  })
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(origin + '/#/detail/' + work)
  const checkCurrent = async (scope: string) => {
    const current = page.locator(scope + ' .eplist__item[data-current]')
    await expect(current.locator('.eplist__title')).toHaveText('海岸的清晨')
    await expectMintAction(current)
    await expect(current.locator('.eplist__num')).toHaveCSS('color', 'rgb(9, 11, 16)')
    await expect(current.locator('.eplist__title')).toHaveCSS('color', 'rgb(9, 11, 16)')
  }
  await checkCurrent('.episode-strip')
  const all = page.getByRole('button', { name: extra.allEpisodes })
  await expectInsetGlass(all)
  await expectRoundEnds(all)
  await expect(all).toHaveCSS('color', 'rgb(193, 255, 225)')
  await expect(all).toBeInViewport({ ratio: 1 })
  expect((await all.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  expect(await all.evaluate(element => {
    const style = getComputedStyle(element)
    return [style.paddingLeft, style.paddingRight]
  })).toEqual(['13px', '9px'])
  await all.tap()
  await checkCurrent('.episode-sheet')
  const sheet = page.locator('.episode-sheet')
  const picture = page.locator('.mobile-watch__stage')
  const stageTop = await picture.evaluate(node => node.getBoundingClientRect().top)
  const expectRestored = async () => {
    await expect(sheet).toHaveCount(0)
    await expect(page.locator('.mobile-watch__body')).not.toHaveAttribute('inert', '')
    await expect(all).toBeFocused()
    expect(await picture.evaluate(node => node.getBoundingClientRect().top)).toBeCloseTo(stageTop, 0)
  }
  await sheet.getByRole('button', { name: '关闭', exact: true }).tap()
  await expectRestored()
  await all.tap()
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expectRestored()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await all.tap()
  await sheet.getByRole('button', { name: '关闭', exact: true }).press('Escape')
  await expectRestored()
  await all.tap()
  await sheet.getByText('山间的夜晚', { exact: true }).tap()
  await expectRestored()
  await expect(page.locator('.episode-strip [data-current] .eplist__title')).toHaveText('山间的夜晚')
  await all.tap()
  await sheet.getByText('海岸的清晨', { exact: true }).tap()
  await expectRestored()
  await page.setViewportSize({ width: 1024, height: 768 })
  await checkCurrent('.watch-eps .eplist--cols')
})

for (const legacy of [false, true]) test(`long mobile series keep the current episode visible and show the episode picker only in fullscreen${legacy ? ' without WeakRef' : ''}`, async ({ page, browserName }) => {
test.skip(legacy && browserName !== 'chromium', 'Android WebView')
  test.setTimeout(45_000)
  const host = await videoHost()
  page.once('close', host.close)
  const { files, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1)
  const state = initialUserState()
  state.history = [{ id: work, episode: 308, position: 2, duration: 30, at: Date.now() }]
  state.settings.muted = true
  files.set(primary, JSON.stringify(state))
  const entries = Array.from({ length: 873 }, (_, index) => index + 1)
    .filter(number => number !== 421)
    .map(number => `第${number}集$https://media.fixture.example.org/${number}.mp4`)
  if (legacy) await useLegacyBundle(page, host.origin)
  await page.route(`${host.origin}/__panda/fetch`, route => {
    const upstream = new URL(route.request().postDataJSON().url)
    if (/\/(tv|movie)\/1001$/.test(upstream.pathname)) {
      return route.fulfill({ json: { id: '1001', title: '回归影片', type: 'tv', episodes_count: 873, year: '2023' } })
    }
    if (upstream.hostname === 'a.fixture.example.org') return route.fulfill({ json: { list: [{
      vod_id: '10', vod_name: '回归影片', type_name: '国产剧', vod_year: '2023', vod_play_from: 'fixture', vod_play_url: entries.join('#'),
    }] } })
    return route.fallback()
  })
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.goto(`${host.origin}/#/detail/${work}`)
  const strip = page.locator('.episode-strip')
  await expect(strip.locator('[data-current]')).toHaveText('308')
  await expect(strip.locator('[data-current]')).toBeInViewport({ ratio: 1 })
  await expect(strip.locator('.ep')).toHaveCount(50)
  await expectFlatSurface(page.locator('.mobile-watch__info'))
  await expectFlatSurface(page.locator('.review-status > .setrow'))
  await expectFlatSurface(strip)
  await expect(strip).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expectMintAction(strip.locator('[data-current]'))
  await expectInsetGlass(strip.getByRole('link', { name: '第309集' }))
  await expect(strip.getByRole('link', { name: '第309集' })).toHaveCSS('color', 'rgb(246, 247, 250)')
  if (browserName === 'chromium') {
    const box = (await strip.boundingBox())!
    const left = { x: 36, y: box.y + box.height / 2 }
    const right = { x: 354, y: left.y }
    const original = await strip.evaluate(el => el.scrollLeft)
    await touchSwipe(page, right, left)
    await expect.poll(() => strip.evaluate(el => el.scrollLeft)).toBeGreaterThan(original + 150)
    await touchSwipe(page, left, right)
    await expect(strip.locator('[data-current]')).toBeInViewport({ ratio: 1 })
  }
  const frames = () => page.evaluate(async id => (await window.panda.sources.metrics(id)).events
    .filter(event => event.stage === 'first-frame').map(event => [event.episode, event.outcome]), work)
  await expect.poll(frames, { timeout: 15_000 }).toEqual([[308, 'ready']])
  await strip.getByRole('link', { name: '第309集' }).tap()
  const video = page.locator('video')
  const heading = page.locator('.player__ep')
  await expect(heading).toHaveText('第309集')
  await expect(heading).toHaveCSS('color', 'rgba(246, 247, 250, 0.92)')
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState), { timeout: 15000 }).toBeGreaterThanOrEqual(2)
  // The short clip preloads 310 immediately. Verify the cached sources actually
  // start in both directions, including the player's own first-frame verdict.
  await expect.poll(() => page.evaluate(async id => (await window.panda.sources.metrics(id)).events.some(event =>
    event.episode === 310 && event.stage === 'resolve' && event.outcome === 'ready'), work)).toBe(true)
  const expected = [[308, 'ready'], [309, 'ready']]
  await expect.poll(frames).toEqual(expected)
  for (const number of [310, 309]) {
    await strip.getByRole('link', { name: `第${number}集`, exact: true }).tap()
    await expect(heading).toHaveText(`第${number}集`)
    await expect.poll(() => video.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0.1)).toBe(true)
    await expect(page.locator('.player__error')).toBeHidden()
    expected.push([number, 'ready'])
    await expect.poll(frames).toEqual(expected)
  }
  const sheet = page.locator('.episode-sheet')
  await page.getByRole('button', { name: extra.allEpisodes }).tap()
  await expect(sheet.getByRole('tab', { selected: true })).toHaveText('301-350')
  await expect(sheet.locator('.ep')).toHaveCount(50)
  await expect(sheet).toHaveCSS('background-color', 'rgb(19, 23, 32)')
  await expectFlatSurface(sheet.locator('.episode-picker__body'))
  await expectInsetGlass(sheet.getByRole('tab', { selected: true }))
  await expectRoundEnds(sheet.getByRole('tab', { selected: true }))
  await expectFlatSurface(sheet.getByRole('tab', { selected: false }).first())
  await expectInsetGlass(sheet.getByRole('button', { name: '跳集' }))
  await expectRoundEnds(sheet.getByRole('button', { name: '跳集' }))
  await expectMintAction(sheet.locator('[data-current]'))
  await expect(sheet.locator('[data-current]')).toBeInViewport({ ratio: 1 })
  const picture = (await video.boundingBox())!
  await expect.poll(async () => (await sheet.boundingBox())!.y).toBeCloseTo(picture.y + picture.height, 0)
  await sheet.getByRole('tab', { name: '401-450' }).tap()
  await expectInsetGlass(sheet.getByRole('tab', { name: '401-450' }))
  await expectFlatSurface(sheet.getByRole('tab', { name: '301-350' }))
  await expect(sheet.locator('.ep')).toHaveCount(49)
  await expect(heading).toHaveText('第309集')
  await sheet.getByRole('button', { name: '跳集' }).tap()
  await expect(sheet.getByRole('button', { name: '取消' })).toHaveCSS('color', 'rgb(193, 255, 225)')
  const input = sheet.getByRole('textbox')
  const play = sheet.getByRole('button', { name: '播放' })
  for (const invalid of ['0', '874', '3.5', '421']) {
    await input.fill(invalid)
    await expect(play).toBeDisabled()
    await expect(sheet.getByRole('status')).toBeVisible()
  }
  await input.fill('873')
  await expectMintAction(play)
  await play.tap()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('button', { name: extra.allEpisodes })).toBeFocused()
  await expect(heading).toHaveText('第873集')
  await expect(page.locator('.player__episodes')).toHaveCount(0)
  await expect(strip.locator('[data-current]')).toBeInViewport({ ratio: 0.99 })
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState), { timeout: 15000 }).toBeGreaterThanOrEqual(2)
  await page.getByRole('button', { name: '全屏', exact: true }).tap()
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.locator('.mobile-watch')).toHaveAttribute('data-fullscreen', '')
  await expect(page.locator('.mobile-watch')).toHaveAttribute('data-fullscreen-view', '')
  await expect(page.locator('.player__episodes')).toHaveCount(1)
  for (const selector of ['.player__speed-picker', '.player__line-picker', '.player__episodes']) {
    const control = page.locator(selector)
    await expect(control).toHaveCSS('text-align', 'center')
    await expect(control).toHaveCSS('justify-content', 'center')
  }
  const bottom = page.locator('.player[data-mobile-fullscreen] .player__bottom')
  for (const [width, height, minSeek] of [[844, 390, 410], [568, 320, 135], [1180, 820, 745]] as const) {
    await page.setViewportSize({ width, height })
    await expect(bottom).toHaveJSProperty('clientWidth', width)
    const row = await bottom.evaluate(bar => {
      // Measure the touch targets independently of the fullscreen button's press animation.
      const buttons = ['play', 'next', 'danmu-btn', 'danmu-cfg', 'speed-picker', 'episodes', 'line-picker', 'fullscreen'].map(name => {
        const button = bar.querySelector<HTMLElement>('.player__' + name)!
        return { left: button.offsetLeft, width: button.offsetWidth, height: button.offsetHeight,
          icon: button.querySelector<HTMLElement>('.icon') ? getComputedStyle(button.querySelector<HTMLElement>('.icon')!).width : undefined }
      })
      return { buttons, seek: bar.querySelector('.seek')!.clientWidth, overflow: bar.scrollWidth - bar.clientWidth }
    })
    expect(row.overflow).toBe(0)
    expect(row.seek).toBeGreaterThanOrEqual(minSeek)
    for (const button of row.buttons) {
      expect(button.width).toBeGreaterThanOrEqual(36)
      expect(button.height).toBeGreaterThanOrEqual(40)
    }
    for (const [index, button] of row.buttons.entries()) {
      const previous = row.buttons[index - 1]
      if (index === 1 || index >= 3) expect(button.left - previous!.left - previous!.width).toBe(2)
    }
    expect(row.buttons[0]!.width).toBe(row.buttons[1]!.width)
    expect(row.buttons[0]!.height).toBe(row.buttons[1]!.height)
    expect(row.buttons[0]!.icon).toBe(row.buttons[1]!.icon)
    expect(row.buttons[0]!.icon).toBe('24px')
  }
  await expect(heading).toHaveText('第873集')
  await page.locator('.player__episodes').tap()
  await expect(page.locator('.player__panel [data-current]')).toHaveText('873')
})

async function openGesturePlayer(page: Page, browserName: string, layout: 'phone' | 'tablet' | 'legacy' = 'phone', initialSpeed: 0.75 | 1 | 1.25 | 1.5 | 2 = 1.25) {
  const host = await videoHost()
  page.once('close', host.close)
  const { sources, files } = await mobileFixture(page, browserName === 'chromium' ? 'android' : layout === 'tablet' ? 'ipados' : 'ios', host.origin)
  sources.splice(1)
  const user = initialUserState()
  user.settings.muted = true
  user.settings.speed = initialSpeed
  files.set(primary, JSON.stringify(user))
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  if (layout === 'legacy') await useLegacyBundle(page, host.origin)
  await openInlinePlayer(page, host.origin)
  const video = page.locator('video.player__video')
  const gesture = page.locator('.player__gesture')
  const currentTime = () => video.evaluate((v: HTMLVideoElement) => v.currentTime)
  await expect.poll(currentTime, { timeout: 12000 }).toBeGreaterThan(0.3)
  await expect(video).toHaveJSProperty('playbackRate', initialSpeed)
  const session = browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined
  const press = async (x: number, y = 104) => {
    if (session) return session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await page.mouse.move(x, y)
    await page.mouse.down()
  }
  const move = (x: number, y = 104) => session
    ? session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    : page.mouse.move(x, y)
  const release = () => session ? session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up()
  const hold = async (x: number, y = 104) => {
    await press(x, y)
    await expect(gesture).toContainText('2×', { timeout: 2000 })
    await expect(video).toHaveJSProperty('playbackRate', 2)
    // Keep holding past the old 500 ms hint timeout, with some finger drift.
    await move(x + 16, y + 3)
    await page.waitForTimeout(800)
    await expect(gesture).toBeVisible()
    await expect(gesture).toContainText('2×')
    await expect(video).toHaveJSProperty('playbackRate', 2)
    await expect(video).toHaveJSProperty('defaultPlaybackRate', 1.25)
    await release()
    await expect(gesture).toHaveCount(0)
    await expect(video).toHaveJSProperty('playbackRate', 1.25)
    await expect(video).toHaveJSProperty('paused', false)
  }
  return { video, gesture, currentTime, press, move, release, hold, session }
}

for (const layout of ['tablet', 'legacy'] as const) test(`${layout} inline video seeks while playing and restores speed after a hold`, async ({ page, browserName }) => {
  test.skip(layout === 'legacy' && browserName !== 'chromium', 'Legacy Android WebView')
  await page.setViewportSize({ width: 1024, height: 768 })
  const { video, gesture, currentTime, press, move, release, hold, session } = await openGesturePlayer(page, browserName, layout)
  const stageRadius = await page.locator('.mobile-watch__stage').evaluate(node => getComputedStyle(node).borderTopLeftRadius)
  expect(parseFloat(stageRadius)).toBeGreaterThan(0)
  for (const selector of ['.mobile-watch__player', '.player', '.player__video', '.player__handoff']) {
    await expect(page.locator(selector)).toHaveCSS('border-top-left-radius', stageRadius)
  }
  const box = (await video.boundingBox())!
  const x = box.x + box.width * 0.3
  const y = box.y + box.height / 2
  const start = await currentTime()
  await press(x, y)
  await move(x + box.width * 0.4, y)
  await expect(gesture).toContainText('+12', { timeout: 1500 })
  await release()
  await expect.poll(currentTime).toBeGreaterThan(start + 11)
  await expect(video).toHaveJSProperty('seeking', false)
  await expect(video).toHaveJSProperty('paused', false)
  await hold(x, y)
  await press(x, y)
  await expect(video).toHaveJSProperty('playbackRate', 2)
  await move(x + 2, y + 20)
  await expect(page.locator('.player__bottom')).toHaveCSS('opacity', '0')
  await expect(gesture).toContainText('2×', { timeout: 1000 })
  await expect(video).toHaveJSProperty('playbackRate', 2)
  await release()
  await expect(video).toHaveJSProperty('playbackRate', 1.25)
  // The queued pause event can land between the two taps that resume playback.
  const doubleTap = async () => {
    await page.touchscreen.tap(x, y)
    await page.touchscreen.tap(x, y)
  }
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', true)
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', false)
  await session?.detach()
})

test('mobile video supports double taps, swipe seeking and sustained hold speed inline and fullscreen', async ({ page, browserName }) => {
  test.setTimeout(45_000)
  const { video, gesture, currentTime, press, move, release, hold, session } = await openGesturePlayer(page, browserName)
  await expect(page.locator('.player .osd')).toHaveCount(0)
  const doubleTap = async () => {
    await page.touchscreen.tap(66, 104)
    await page.touchscreen.tap(66, 104)
  }
  const watch = page.locator('.mobile-watch')
  const controls = watch.locator('.player__bottom')
  const assertOverlay = async () => {
    const picture = (await video.boundingBox())!
    const timeline = (await controls.locator('.seek').boundingBox())!
    const buttons = (await controls.locator('.player__bar').boundingBox())!
    const body = (await watch.locator('.mobile-watch__body').boundingBox())!
    expect(picture.height).toBeCloseTo(picture.width * 9 / 16, 0)
    expect(timeline.y).toBeGreaterThan(picture.y)
    expect(timeline.y + timeline.height).toBeLessThanOrEqual(buttons.y + 1)
    expect(buttons.y + buttons.height).toBeLessThanOrEqual(picture.y + picture.height + 1)
    expect(body.y).toBeCloseTo(picture.y + picture.height, 0)
    expect(await controls.locator('.player__bar').evaluate(bar => bar.scrollWidth - bar.clientWidth)).toBe(0)
    const clocks = controls.locator('.player__time time')
    const elapsed = (await clocks.first().boundingBox())!
    expect(elapsed.x + elapsed.width).toBeLessThan(timeline.x)
    expect((await clocks.last().boundingBox())!.x).toBeGreaterThan(timeline.x + timeline.width)
  }
  const reveal = async () => {
    if (await controls.evaluate(el => el.hasAttribute('inert'))) await page.touchscreen.tap(66, 90)
    await expect(controls).toHaveCSS('opacity', '1')
  }
  await reveal()
  await assertOverlay()
  await hold(250)
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', true, { timeout: 1500 })
  await expect(controls).not.toHaveAttribute('inert', '')
  await expect(watch).not.toHaveAttribute('data-fullscreen')
  const inlinePosition = await currentTime()
  const inlineBox = (await video.boundingBox())!
  const inlineX = inlineBox.x + inlineBox.width * 0.3
  const inlineReverseX = inlineBox.x + inlineBox.width * 0.7
  const inlineY = inlineBox.y + inlineBox.height / 2
  await press(inlineX, inlineY)
  await move(inlineX + inlineBox.width * 0.4, inlineY)
  await expect(gesture).toContainText('+12')
  expect(await currentTime()).toBeCloseTo(inlinePosition, 1)
  await release()
  await expect.poll(currentTime).toBeCloseTo(inlinePosition + 12, 1)
  await press(inlineReverseX, inlineY)
  await move(inlineReverseX - inlineBox.width * 0.4, inlineY)
  await expect(gesture).toContainText('-12')
  await release()
  await expect.poll(currentTime).toBeCloseTo(inlinePosition, 1)
  await press(inlineX, inlineY)
  await move(inlineX + 9, inlineY + 65)
  await release()
  await expect(gesture).toHaveCount(0)
  expect(await currentTime()).toBeCloseTo(inlinePosition, 1)
  await expect(video).toHaveJSProperty('paused', true)
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', false)
  await expect(controls).not.toHaveAttribute('inert', '')
  await controls.getByRole('button', { name: '全屏', exact: true }).tap()
  await expect(watch).toHaveAttribute('data-fullscreen', '')
  await page.setViewportSize({ width: 780, height: 390 })
  await expect(video).toHaveJSProperty('clientWidth', 780)
  await expect(watch.locator('.player')).not.toHaveAttribute('data-mini', '')
  const fullscreenButtons = ['.player__play', '.player__next', '.player__time > time', '.seek', '.player__time > span', '.player__danmu-btn', '.player__danmu-cfg', '.player__speed-picker', '.player__line-picker', '.player__fullscreen']
    .map(selector => watch.locator(`.player[data-mobile-fullscreen] ${selector}`))
  const row: Array<{ x: number; y: number; width: number; height: number }> = []
  for (const button of fullscreenButtons) {
    if (await button.count()) {
      const box = await button.boundingBox()
      if (box) row.push(box)
    }
  }
  expect(row.length).toBe(10)
  expect(row.every(box => Math.abs(box.y + box.height / 2 - row[0].y - row[0].height / 2) <= 2)).toBe(true)
  expect(row.slice(1).every((box, index) => box.x >= row[index].x + row[index].width - 1)).toBe(true)
  await expect(watch.locator('.player__next')).toBeDisabled()
  await watch.locator('.player__danmu-cfg').tap()
  const fullscreenDanmuPanel = page.locator('.danmu-pop')
  await expect(fullscreenDanmuPanel).toBeVisible()
  await fullscreenDanmuPanel.locator('.danmu-pop__close').tap()
  await expect(fullscreenDanmuPanel).toBeHidden()
  await hold(250)
  await press(100)
  await expect(gesture).toContainText('2×')
  await expect(video).toHaveJSProperty('playbackRate', 2)
  await move(100, 420)
  await expect(video).toHaveJSProperty('playbackRate', 2)
  await expect(gesture).toContainText('2×')
  await release()
  await expect(video).toHaveJSProperty('playbackRate', 1.25)
  await expect(gesture).toHaveCount(0)
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', true)
  const before = await currentTime()
  const fullscreenBox = (await video.boundingBox())!
  const fullscreenX = fullscreenBox.x + fullscreenBox.width * 0.3
  const fullscreenReverseX = fullscreenBox.x + fullscreenBox.width * 0.7
  const fullscreenY = fullscreenBox.y + fullscreenBox.height / 2
  await press(fullscreenX, fullscreenY)
  await move(fullscreenX + fullscreenBox.width * 0.4, fullscreenY)
  await expect(gesture).toContainText('+12')
  expect(await currentTime()).toBeCloseTo(before, 1)
  await release()
  await expect.poll(currentTime).toBeCloseTo(before + 12, 1)
  await expect(video).toHaveJSProperty('paused', true)
  await press(fullscreenReverseX, fullscreenY)
  await move(fullscreenReverseX - fullscreenBox.width * 0.267, fullscreenY)
  await expect(gesture).toContainText('-8')
  await release()
  await expect.poll(currentTime).toBeCloseTo(before + 4, 1)
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', false)
  await expect(video).toHaveJSProperty('playbackRate', 1.25)
  await press(250)
  await expect(video).toHaveJSProperty('playbackRate', 2)
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expect(watch).not.toHaveAttribute('data-fullscreen')
  await expect(video).toHaveJSProperty('playbackRate', 1.25)
  await expect(gesture).toHaveCount(0)
  await release()
  await page.setViewportSize({ width: 320, height: 600 })
  await expect(video).toHaveJSProperty('clientWidth', 320)
  const returnedAt = await currentTime()
  await expect.poll(() => video.evaluate((v: HTMLVideoElement, start) => ({
    advancing: v.currentTime > start + 0.25,
    seeking: v.seeking,
    paused: v.paused,
    waiting: v.closest('.player')?.hasAttribute('data-waiting'),
  }), returnedAt)).toEqual({ advancing: true, seeking: false, paused: false, waiting: false })
  await expect(controls).not.toHaveAttribute('inert', '')
  await expect(controls).toHaveCSS('opacity', '1')
  await assertOverlay()
  const narrowBox = (await video.boundingBox())!
  const narrowX = narrowBox.x + narrowBox.width / 2
  await press(narrowX, 80)
  await move(narrowX + 54, 80)
  await expect(gesture).toBeVisible()
  const preview = (await gesture.boundingBox())!
  expect(preview.y + preview.height).toBeLessThan((await controls.locator('.seek').boundingBox())!.y)
  await move(narrowX, 80)
  await release()
  await video.tap({ position: { x: 66, y: 90 } })
  await expect(controls).toHaveCSS('opacity', '0')
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', true)
  await expect(controls).toHaveCSS('opacity', '1')
  await doubleTap()
  await expect(video).toHaveJSProperty('paused', false)
  await session?.detach()
})

test('mobile video side swipes adjust brightness and volume in portrait', async ({ page, browserName }) => {
  test.setTimeout(30_000)
  const { video, gesture, press, move, release, session } = await openGesturePlayer(page, browserName)
  const swipe = async (side: 'left' | 'right', distance: number) => {
    const box = (await video.boundingBox())!
    const x = box.x + box.width * (side === 'left' ? 0.15 : 0.85)
    const y = box.y + box.height / 2
    await press(x, y)
    await move(x, y + distance)
    return { box, x, y }
  }

  await swipe('left', -boxHeight(await video.boundingBox(), 0.22))
  await expect(gesture).toHaveAttribute('data-adjusting', 'brightness')
  await expect(gesture).toContainText('122%')
  await release()
  await expect(gesture).toHaveCount(0)
  const brightPortrait = await video.evaluate(video => getComputedStyle(video).filter)
  const portraitValue = Number(brightPortrait.match(/brightness\(([^)]+)\)/)?.[1])
  expect(portraitValue).toBeGreaterThan(1.2)
  expect(portraitValue).toBeLessThan(1.24)

  await swipe('right', -boxHeight(await video.boundingBox(), 0.2))
  await expect(gesture).toHaveAttribute('data-adjusting', 'volume')
  await expect(gesture).toContainText('20%')
  await expect(video).toHaveJSProperty('muted', false)
  await expect.poll(() => video.evaluate(video => (video as HTMLVideoElement).volume)).toBeCloseTo(0.2, 2)
  await release()
  await expect(gesture).toHaveCount(0)
  await session?.detach()
})

test('mobile video side swipes adjust brightness and volume in landscape', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 780, height: 500 })
  const { video, gesture, press, move, release, session } = await openGesturePlayer(page, browserName)
  const swipe = async (side: 'left' | 'right', distance: number) => {
    const box = (await video.boundingBox())!
    const x = box.x + box.width * (side === 'left' ? 0.15 : 0.85)
    const y = box.y + box.height / 2
    await press(x, y)
    await move(x, y + distance)
  }

  await swipe('left', boxHeight(await video.boundingBox(), 0.18))
  await expect(gesture).toHaveAttribute('data-adjusting', 'brightness')
  await expect(gesture).toContainText('82%')
  await release()
  await expect(gesture).toHaveCount(0)

  await swipe('right', -boxHeight(await video.boundingBox(), 0.1))
  await expect(gesture).toHaveAttribute('data-adjusting', 'volume')
  await expect(gesture).toContainText('10%')
  await release()
  await expect(gesture).toHaveCount(0)
  await session?.detach()
})

function boxHeight(box: { height: number } | null, ratio: number) {
  return (box?.height ?? 0) * ratio
}

test('inline speed menu centers the text of every option independently of the check mark', async ({ page, browserName }) => {
  const { video, session } = await openGesturePlayer(page, browserName)
  await session?.detach()
  await page.locator('.player__play').tap()
  const speed = page.locator('.player[data-mini] .player__speed-picker')
  for (const [width, height] of [[390, 844], [820, 1180]] as const) {
    await page.setViewportSize({ width, height })
    await speed.tap()
    const menu = page.getByRole('menu')
    const options = menu.getByRole('menuitemradio')
    await expect(options).toHaveCount(5)
    await expect(options.locator('.menu__check')).toHaveCount(1)
    const offsets = await options.evaluateAll(items => items.map(item => {
      const text = item.querySelector('span')!.getBoundingClientRect()
      const row = item.getBoundingClientRect()
      return Math.abs(text.left + text.width / 2 - row.left - row.width / 2)
    }))
    expect(Math.max(...offsets)).toBeLessThan(1)
    const rate = width === 390 ? 1.5 : 1.25
    await menu.getByRole('menuitemradio', { name: rate + '×' }).tap()
    await expect(menu).toBeHidden()
    await expect(video).toHaveJSProperty('playbackRate', rate)
  }
})

test('mobile 2x holds remain visible, seek previews show playback speed and inline actions stay ordered', async ({ page, browserName }) => {
  test.setTimeout(35_000)
  const { video, gesture, press, move, release, session } = await openGesturePlayer(page, browserName, 'phone', 2)
  const player = page.locator('.mobile-watch .player')
  const readout = player.locator('.player__top .player__quality-readout')
  await expect(readout).toBeVisible()
  expect(await readout.evaluate(node => node.parentElement?.classList.contains('player__heading-title'))).toBe(false)
  expect(await readout.evaluate(node => node.parentElement?.classList.contains('player__heading'))).toBe(true)
  expect(await readout.evaluate(node => getComputedStyle(node).borderTopWidth)).toBe('0px')
  expect(await readout.evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
  const titleRow = player.locator('.player__heading-title')
  expect((await readout.boundingBox())!.y).toBeGreaterThan((await titleRow.boundingBox())!.y + (await titleRow.boundingBox())!.height - 1)
  expect(await readout.evaluate(node => getComputedStyle(node).color)).toMatch(/0\.48\)$/)
  const order = await player.locator('.player__mini-actions').evaluate(node =>
    ['.player__danmu-wrap', '.player__speed-picker', '.player__line-picker']
      .flatMap(selector => {
        const control = node.querySelector(selector)
        return control ? [control.getBoundingClientRect().left] : []
      }))
  await expect(player.locator('.player__episodes')).toHaveCount(0)
  expect(order.length).toBe(3)
  expect(order.every((x, index) => !index || x > order[index - 1]!)).toBe(true)
  for (const selector of ['.player__speed-picker', '.player__line-picker']) {
    const control = player.locator(selector)
    await expect(control).toHaveCSS('text-align', 'center')
    await expect(control).toHaveCSS('justify-content', 'center')
  }
  const actions = await player.locator('.player__mini-actions').boundingBox()
  const fullscreen = await player.locator('.player__fullscreen').boundingBox()
  expect(actions).not.toBeNull()
  expect(fullscreen).not.toBeNull()
  expect(actions!.x + actions!.width).toBeLessThanOrEqual(fullscreen!.x + 1)

  const rateChanges: number[] = []
  await video.evaluate(element => element.addEventListener('ratechange', () => {
    (window as Window & { __gestureRateChanges?: number[] }).__gestureRateChanges?.push((element as HTMLVideoElement).playbackRate)
  }))
  await page.evaluate(() => { (window as Window & { __gestureRateChanges?: number[] }).__gestureRateChanges = [] })
  await press(250)
  await expect(gesture).toContainText('2×', { timeout: 2000 })
  await expect(video).toHaveJSProperty('playbackRate', 2)
  await release()
  await expect(gesture).toHaveCount(0)
  await expect(video).toHaveJSProperty('playbackRate', 2)
  expect(await page.evaluate(() => (window as Window & { __gestureRateChanges?: number[] }).__gestureRateChanges)).toEqual([])

  const bounds = (await video.boundingBox())!
  await press(bounds.x + bounds.width * 0.3, bounds.y + bounds.height / 2)
  await move(bounds.x + bounds.width * 0.7, bounds.y + bounds.height / 2)
  await expect(gesture).toHaveAttribute('data-seeking', '')
  await expect(gesture.locator('.player__gesture-speed')).toHaveText(/^2(?:\.0)?×$/)
  const style = await gesture.evaluate(node => {
    const background = getComputedStyle(node).backgroundColor
    const color = getComputedStyle(node).color
    return { background, color, shadow: getComputedStyle(node).boxShadow }
  })
  expect(style.background).toMatch(/0\.24\)$/)
  expect(style.color).toMatch(/0\.64\)$/)
  expect(style.shadow).toBe('none')
  await release()
  await session?.detach()
})

test('the DLNA player stays local on rejection and hands playback back at the TV position', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android WebView runtime')
  const host = await videoHost()
  const origin = host.origin
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, 'android', origin)
  sources.splice(1)
  await page.route(`${origin}/__panda/seg/test-token?*`, route => route.continue())
  const commands: string[] = []
  let starts = 0
  let held = gate()
  let paused = false
  let position = 5
  let rejectSeek = true
  await page.route(`${origin}/__panda/cast/*`, async route => {
    const request = route.request()
    const action = new URL(request.url()).pathname.split('/').pop()!
    commands.push(action)
    expect(request.headers()['x-panda-token']).toBe('test-token')
    const payload = request.postDataJSON()
    if (action === 'discover') return route.fulfill({ json: { devices: [{ id: 'tv', name: '客厅电视' }] } })
    if (action === 'start') {
      expect(payload).toMatchObject({ deviceId: 'tv', title: '回归影片', format: 'mp4' })
      expect(payload.url).toContain(`${origin}/__panda/seg/test-token?`)
      expect(payload.position).toBeGreaterThanOrEqual(5)
      starts++
      await held.wait
      if (starts === 1) return route.fulfill({ status: 502 })
    } else expect(payload.id).toBe('session')
    if (action === 'pause') paused = true
    if (action === 'play') paused = false
    if (action === 'seek') {
      if (rejectSeek) return route.fulfill({ status: 502 })
      position = payload.position
    }
    return route.fulfill({ json: { id: 'session', name: '客厅电视', position, paused, stopped: action === 'stop' } })
  })
  await openInlinePlayer(page, origin)
  const video = page.locator('.player__video')
  const cast = page.getByRole('button', { name: extra.cast, exact: true })
  const dialog = page.getByRole('dialog', { name: extra.cast })
  await expect(cast).toBeEnabled()
  await expect(cast.getByText(extra.cast, { exact: true })).toBeHidden()
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 5 })
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false)
  await cast.click()
  await dialog.getByRole('button', { name: '客厅电视' }).click()
  await expect(dialog.getByRole('status')).toHaveText(extra.castConnecting)
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false)
  held.open()
  await expect(dialog.getByRole('alert')).toHaveText(extra.castFailed)
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false)

  held = gate()
  await dialog.getByRole('button', { name: '客厅电视' }).click()
  held.open()
  await expect(page.locator('.player__cast-status')).toContainText('客厅电视')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
  const remote = page.locator('.player__remote')
  await expect(page.locator('.player__bottom')).toBeHidden()
  await remote.getByRole('button', { name: '暂停', exact: true }).tap()
  await expect(remote.getByRole('button', { name: '播放', exact: true })).toBeEnabled()
  await remote.getByRole('button', { name: '快进 10 秒' }).tap()
  await expect(page.getByText(extra.castControlFailed)).toBeVisible()
  await expect(remote.locator('time').first()).toHaveText('00:05')
  rejectSeek = false
  const track = (await remote.locator('.slider__track').boundingBox())!
  const y = track.y + track.height / 2
  await touchSwipe(page, { x: track.x + track.width / 6, y }, { x: track.x + track.width / 2, y })
  await expect.poll(() => position).toBe(15)
  await expect(remote.locator('time').first()).toHaveText('00:15')
  await expect(video).toHaveJSProperty('paused', true)
  await remote.getByRole('button', { name: '播放', exact: true }).tap()
  await remote.getByRole('button', { name: extra.castStop }).tap()
  await expect(page.locator('.player__cast-status')).toHaveCount(0)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(15, 1)
  expect(commands.filter(action => action !== 'status')).toEqual(['discover', 'start', 'start', 'pause', 'seek', 'seek', 'play', 'stop'])
})

test('cancelling a pending Android cast releases the late session and permits a retry', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android WebView runtime')
  const host = await videoHost()
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, 'android', host.origin)
  sources.splice(1)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  const held = gate()
  const starts: string[] = []
  const stops: string[] = []
  await page.route(`${host.origin}/__panda/cast/*`, async route => {
    const action = new URL(route.request().url()).pathname.split('/').pop()
    const { id } = route.request().postDataJSON()
    if (action === 'discover') return route.fulfill({ json: { devices: [{ id: 'tv', name: '客厅电视' }] } })
    if (action === 'start') {
      starts.push(id)
      if (starts.length === 1) await held.wait
    }
    if (action === 'stop') stops.push(id)
    return route.fulfill({ json: { id, name: '客厅电视', position: 7, paused: false, stopped: action === 'stop' || action === 'status' } })
  })
  await openInlinePlayer(page, host.origin)
  const cast = page.getByRole('button', { name: extra.cast, exact: true })
  const dialog = page.locator('.cast-dialog')
  await cast.tap()
  await dialog.getByText('客厅电视').tap()
  await expect.poll(() => starts.length).toBe(1)
  await dialog.getByRole('button', { name: '关闭' }).tap()
  await expect.poll(() => stops).toEqual([starts[0]])
  await expect(dialog).toBeHidden()
  await cast.tap()
  await dialog.getByText('客厅电视').tap()
  await expect(page.locator('.player__remote')).toBeVisible()
  expect(starts[0]).not.toBe(starts[1])
  held.open()
  await expect(page.locator('.player__remote')).toBeHidden({ timeout: 8000 })
  await expect(page.getByText(extra.castEnded)).toBeVisible()
  await expect.poll(() => page.locator('video.player__video').evaluate(v => (v as HTMLVideoElement).currentTime)).toBeCloseTo(7, 1)
  expect(stops).toEqual([starts[0]])
})

const fullscreenDevices = [
  { name: 'Android phone', platform: 'android', browser: 'chromium', portrait: { width: 390, height: 844 }, formFactor: 'phone' },
  { name: 'Android tablet', platform: 'android', browser: 'chromium', portrait: { width: 820, height: 1180 }, formFactor: 'tablet' },
  { name: 'iPhone', platform: 'ios', browser: 'webkit', portrait: { width: 390, height: 844 }, formFactor: 'phone' },
  { name: 'iPad', platform: 'ipados', browser: 'webkit', portrait: { width: 820, height: 1180 }, formFactor: 'tablet' },
] as const

type RotationSample = { x: number; y: number; width: number; height: number }

async function firstRotationLayout(page: Page, viewport: { width: number; height: number }): Promise<RotationSample> {
  await page.evaluate(() => {
    const target = window as Window & { __pandaFirstRotation?: RotationSample }
    delete target.__pandaFirstRotation
    window.addEventListener('resize', () => {
      const element = document.querySelector<HTMLElement>('.mobile-watch__player')!
      const bounds = element.getBoundingClientRect()
      target.__pandaFirstRotation = {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
      }
    }, { once: true, capture: true })
  })
  await page.setViewportSize(viewport)
  await expect.poll(() => page.evaluate(() => Boolean((window as Window & { __pandaFirstRotation?: RotationSample }).__pandaFirstRotation))).toBe(true)
  return page.evaluate(() => {
    const sample = (window as Window & { __pandaFirstRotation?: RotationSample }).__pandaFirstRotation
    if (!sample) throw new Error('The first rotation layout was not captured')
    return sample
  })
}

async function playerBox(page: Page, selector: string) {
  return page.evaluate(selector => {
    const element = document.querySelector<HTMLElement>(selector)!
    const app = element.closest<HTMLElement>('.app')!
    const { left, right, top, bottom } = element.getBoundingClientRect()
    return {
      left, right, top, bottom,
      appWidth: app.clientWidth,
      appHeight: app.clientHeight,
    }
  }, selector)
}

async function selectFullscreenSpeed(page: Page) {
  await page.getByRole('button', { name: '倍速', exact: true }).tap()
  const speedMenu = page.getByRole('menu', { name: '倍速' })
  await expect(speedMenu).toBeVisible()
  await expectPlainPlayerSurface(page.locator('.line-sheet'))
  const bounds = await playerBox(page, '[role="menu"][aria-label="倍速"]')
  expect(bounds.left).toBeGreaterThan(bounds.appWidth / 2)
  expect(bounds.right).toBeCloseTo(bounds.appWidth, 0)
  await expect(speedMenu.getByRole('menuitemradio', { name: '1.0×' })).toHaveAttribute('aria-checked', 'true')
  await speedMenu.getByRole('menuitemradio', { name: '1.25×' }).tap()
  await expect(speedMenu).toBeHidden()
  await expect(page.locator('video.player__video')).toHaveJSProperty('playbackRate', 1.25)
}

test('a rejected native fullscreen request rolls back state and allows the next request', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const requests: boolean[] = []
  await page.route(origin + '/__panda/native/fullscreen', route => {
    requests.push(route.request().postDataJSON().enabled)
    return route.fulfill({ status: requests.length === 1 ? 503 : 204 })
  })
  await page.goto(origin + '/#/settings')
  await expect(page.getByRole('link', { name: extra.routeManageTitle, exact: true })).toBeVisible()
  const result = await page.evaluate(async () => {
    let rejected = false
    try { await window.panda.window.fullscreen(true) } catch { rejected = true }
    const restored = await window.panda.window.getState()
    await window.panda.window.fullscreen(true)
    const entered = await window.panda.window.getState()
    await window.panda.window.fullscreen(false)
    return { rejected, restored: restored.fullscreen, entered: entered.fullscreen, exited: (await window.panda.window.getState()).fullscreen }
  })
  expect(result).toEqual({ rejected: true, restored: false, entered: true, exited: false })
  expect(requests).toEqual([true, true, false])
})

for (const device of fullscreenDevices) {
  test(`${device.name} keeps playing through fullscreen rotation`, async ({ page, browserName }) => {
    test.skip(browserName !== device.browser, `${device.name} WebView runtime`)
    await page.setViewportSize(device.portrait)
    const host = await videoHost()
    page.once('close', host.close)
    const { sources } = await mobileFixture(page, device.platform, host.origin)
    sources.splice(1)
    await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
    const requests: { path: string; payload: unknown }[] = []
    const enterResponse = gate()
    await page.route(`${host.origin}/__panda/native/*`, async route => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      const payload = request.postDataJSON() as { enabled?: boolean }
      requests.push({ path, payload })
      if (payload.enabled) await enterResponse.wait
      return route.fulfill({ status: 204 })
    })

    try {
      await openInlinePlayer(page, host.origin)
      const app = page.locator('.app')
      const watch = page.locator('.mobile-watch')
      const video = watch.locator('.player__video')
      await expect(app).toHaveAttribute('data-form-factor', device.formFactor)
      // Resolve and decode have their own production budgets. Measure clock progress
      // only after the real video has decoded data, before testing the rotation.
      await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
      await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0)
      // cast.mp4 is 160x90. WebKit can transiently return the onscreen box
      // from videoWidth/videoHeight during playback or rotation.
      const resolution = watch.locator('.player__heading .player__quality-readout')
      await expect(resolution).toBeInViewport({ ratio: 1 })
      const original = await video.elementHandle()
      const startTime = await video.evaluate((element: HTMLVideoElement) => element.currentTime)
      const inlineScroll = await watch.locator('.mobile-watch__body').evaluate(element => {
        element.scrollTop = 100
        return element.scrollTop
      })
      const enter = watch.getByRole('button', { name: '全屏', exact: true })
      const back = watch.locator('.player__top').getByRole('button', { name: '退出全屏', exact: true })
      await enter.tap()
      await expect(watch).toHaveAttribute('data-fullscreen', '')
      await expect(watch).toHaveAttribute('data-fullscreen-transition', '')
      // Keep the inline page in place while Android accepts the native rotation
      // request. Hide it as soon as the landscape viewport arrives.
      await expect(watch.locator('.mobile-watch__info')).toBeVisible()
      const path = '/__panda/native/fullscreen'
      await expect.poll(() => requests).toEqual([{ path, payload: { enabled: true } }])
      // The native window owns rotate-and-scale. The live video must not shrink
      // and wait for orientation, or fade independently of that transition.
      await expect(watch.locator('.mobile-watch__player')).toHaveCSS('transform', 'none')
      await expect(watch.locator('.mobile-watch__player')).toHaveCSS('opacity', '1')

      const landscape = { width: device.portrait.height, height: device.portrait.width }
      if (device.formFactor === 'phone') {
        const first = await firstRotationLayout(page, landscape)
        expect(first.x).toBeCloseTo(0)
        expect(first.y).toBeCloseTo(0)
        expect(first.width).toBeCloseTo(landscape.width)
        expect(first.height).toBeCloseTo(landscape.height)
      } else await page.setViewportSize(landscape)
      await expect(app).toHaveAttribute('data-form-factor', device.formFactor)
      await expect(watch).toHaveAttribute('data-fullscreen-view', '')
      await expect(watch).not.toHaveAttribute('data-fullscreen-transition', '')
      await expect(video).toHaveCSS('border-top-left-radius', '0px')
      await expect(watch.locator('.mobile-watch__info')).toBeHidden()
      await expect(watch.locator('.mobile-watch__player')).toHaveCSS('transform', 'none')
      expect(await video.evaluate((element, previous) => element === previous, original)).toBe(true)
      await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(startTime)

      const controls = watch.locator('.player__bar')
      await expect(resolution).toBeInViewport({ ratio: 1 })
      await expectPlainPlayerSurface(controls)
      await expect(controls).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expectPlainPlayerSurface(controls.locator('.player__play'))
      await expectPlainPlayerSurface(controls.locator('.player__fullscreen'))
      const pause = await controls.getByRole('button', { name: '暂停', exact: true }).boundingBox()
      const speed = await controls.getByRole('button', { name: '倍速', exact: true }).boundingBox()
      const midpoint = await page.evaluate(() => innerWidth / 2)
      expect(pause!.x + pause!.width / 2).toBeLessThan(midpoint)
      expect(speed!.x + speed!.width / 2).toBeGreaterThan(midpoint)
      await selectFullscreenSpeed(page)
      const exit = controls.getByRole('button', { name: '退出全屏', exact: true })
      await expect(exit).toBeInViewport({ ratio: 1 })
      await expect(exit.locator('use')).toHaveAttribute('href', /#fullscreen-exit$/)
      const button = await exit.boundingBox()
      const expectedRight = await watch.locator('.player__bottom').evaluate(element => {
        const style = getComputedStyle(element)
        return element.getBoundingClientRect().right - parseFloat(style.paddingRight)
      })
      expect(button!.x + button!.width).toBeCloseTo(expectedRight, 0)
      await expect(back).toBeVisible()
      if (device.formFactor === 'tablet') await exit.tap()
      else if (device.platform === 'android') {
        expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
      } else await back.tap()
      await expect(watch).not.toHaveAttribute('data-fullscreen', '')
      await expect(watch).toHaveAttribute('data-fullscreen-transition', '')
      await expect(watch.locator('.mobile-watch__player')).toHaveCSS('transform', 'none')
      await expect(watch.locator('.mobile-watch__player')).toHaveCSS('opacity', '1')
      expect(requests).toEqual([{ path, payload: { enabled: true } }])
      enterResponse.open()
      await expect.poll(() => requests).toEqual([{ path, payload: { enabled: true } }, { path, payload: { enabled: false } }])
      if (device.formFactor === 'phone') {
        const first = await firstRotationLayout(page, device.portrait)
        expect(first.width).toBeCloseTo(device.portrait.width)
        expect(first.height).toBeCloseTo(device.portrait.width * 9 / 16)
      } else await page.setViewportSize(device.portrait)
      await expect(watch).not.toHaveAttribute('data-fullscreen-transition', '')
      await expect(watch.locator('.mobile-watch__player')).toHaveCSS('transform', 'none')
      await expect(watch.locator('.mobile-watch__info')).toBeVisible()
      await expect(watch.locator('.player')).toHaveAttribute('data-mini', '')
      await expect(enter).toBeInViewport()
      expect(await watch.locator('.mobile-watch__body').evaluate(element => element.scrollTop)).toBeCloseTo(inlineScroll)
      expect(await video.evaluate((element, previous) => element === previous, original)).toBe(true)
      await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(startTime)
    } finally {
      enterResponse.open()
    }
  })
}

test('short landscape player keeps timeline controls separate and both drawers usable', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  await page.setViewportSize({ width: 320, height: 568 })
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  await page.route(host.origin + '/__panda/seg/test-token?*', route => route.continue())
  await openInlinePlayer(page, host.origin)
  const watch = page.locator('.mobile-watch')
  const video = watch.locator('video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(0)
  await watch.getByRole('button', { name: '全屏', exact: true }).tap()
  await expect(watch).toHaveAttribute('data-fullscreen', '')
  await page.setViewportSize({ width: 568, height: 320 })
  await expect(watch).toHaveAttribute('data-fullscreen-view', '')
  await expect(watch).not.toHaveAttribute('data-fullscreen-transition', '')

  const play = await playerBox(page, '.player__play')
  const seek = await playerBox(page, '.seek')
  const danmu = await playerBox(page, '.player__danmu-btn')
  expect(play.top).toBeCloseTo(seek.top, 0)
  expect(play.top).toBeCloseTo(danmu.top, 0)
  expect(play.right).toBeLessThan(seek.left)
  expect(seek.right).toBeLessThan(danmu.left)
  await watch.locator('.player__play').tap()
  await expect(video).toHaveJSProperty('paused', true)
  await expectPlainPlayerSurface(watch.locator('.player__bigplay'))

  const settings = watch.locator('.player__danmu-cfg')
  await settings.tap()
  const panel = page.locator('.danmu-pop')
  await expectPlainPlayerSurface(panel)
  const danmuLeft = (await playerBox(page, '.danmu-pop')).left
  await expectPlainPlayerSurface(settings)
  const close = panel.locator('.danmu-pop__close')
  await expectPlainPlayerSurface(close)
  await panel.evaluate(el => { el.scrollTop = el.scrollHeight })
  expect(await panel.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  await expect(panel.getByRole('textbox').last()).toBeInViewport({ ratio: 1 })
  await expect(close).toBeInViewport({ ratio: 1 })
  await close.tap()
  await expect(panel).toBeHidden()

  await watch.getByRole('button', { name: extra.line, exact: true }).tap()
  const sheet = page.locator('.line-sheet')
  await expectPlainPlayerSurface(sheet)
  await expectPlainPlayerSurface(sheet.locator('.line-sheet__close'))
  expect((await playerBox(page, '.line-sheet')).left).toBeCloseTo(danmuLeft, 0)
  await expect(sheet.getByRole('menuitemradio', { checked: true })).toBeInViewport({ ratio: 1 })
  await sheet.locator('.line-sheet__close').tap()
  await expect(sheet).toBeHidden()
  await watch.locator('.player__play').tap()
  await expect(video).toHaveJSProperty('paused', false)
})

test('mobile route picker opens from the right and scrolls through every line', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  const longName = '影视资源 · 高清备用线路（华南）' + 'HD'.repeat(10)
  sources.splice(1)
  sources[0]!.name = longName
  sources.push(...Array.from({ length: 18 }, (_, index) => {
    const number = String(index + 1).padStart(2, '0')
    return {
      key: `route-${number}`,
      name: `自定义片源 ${number}`,
      api: `https://route-${number}.fixture.example.org/vod`,
      enabled: true,
      priority: index + 10,
      adPaths: [],
      fingerprints: [],
    }
  }))
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())

  await openInlinePlayer(page, host.origin)
  await expectPlainPlayerSurface(page.locator('.player__bigplay'))
  const video = page.locator('video.player__video')
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)

  await page.getByRole('button', { name: extra.line, exact: true }).tap()
  const sheet = page.locator('.line-sheet')
  await expect(sheet).toBeVisible()
  await expectPlainPlayerSurface(sheet)
  await expect(sheet).toHaveCSS('background-color', 'rgb(19, 23, 32)')
  expect(await sheet.evaluate(element => Boolean(element.closest('.app')))).toBe(true)

  const geometry = await playerBox(page, '.line-sheet')
  expect(geometry.right).toBeCloseTo(geometry.appWidth, 0)
  expect((geometry.left + geometry.right) / 2).toBeGreaterThan(geometry.appWidth / 2)
  expect(geometry.top).toBeCloseTo(0, 0)
  expect(geometry.bottom).toBeCloseTo(geometry.appHeight, 0)

  const list = sheet.locator('.line-sheet__body')
  const label = list.getByText(longName, { exact: true })
  await expect(label).toBeVisible()
  expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
  expect(await list.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true)
  await expect(list).toHaveCSS('overflow-y', 'auto')
  await list.evaluate(element => { element.scrollTop = 0 })
  if (browserName === 'chromium') {
    const box = (await list.boundingBox())!
    await touchSwipe(page,
      { x: box.x + box.width / 2, y: box.y + box.height * 0.8 },
      { x: box.x + box.width / 2, y: box.y + box.height * 0.2 },
    )
    await expect.poll(() => list.evaluate(element => element.scrollTop)).toBeGreaterThan(100)
  }
  await list.evaluate(element => { element.scrollTop = element.scrollHeight })
  const last = page.getByRole('menuitemradio').last()
  await expect(last).toHaveAccessibleName('自定义片源 18')
  await expect(last).toBeInViewport({ ratio: 1 })
  await last.tap()
  await expect(sheet).toBeHidden()
  await expect.poll(() => page.evaluate(async id => {
    if ((await window.panda.data.sources(id, 1)).current === 'route-18') return true
    return (await window.panda.sources.metrics()).events.some(event => event.stage === 'switch' && event.sourceKey === 'route-18')
  }, work)).toBe(true)
})

test('Android fullscreen route picker stays on the right and scrolls by touch after rotation', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android phone rotation runtime')
  const portrait = { width: 390, height: 844 }
  await page.setViewportSize(portrait)
  const host = await videoHost()
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, 'android', host.origin)
  sources.splice(1)
  sources.push(...Array.from({ length: 18 }, (_, index) => {
    const number = String(index + 1).padStart(2, '0')
    return {
      key: `route-${number}`,
      name: `自定义片源 ${number}`,
      api: `https://route-${number}.fixture.example.org/vod`,
      enabled: true,
      priority: index + 10,
      adPaths: [],
      fingerprints: [],
    }
  }))
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.route(`${host.origin}/__panda/native/*`, route => route.fulfill({ status: 204 }))

  try {
    await openInlinePlayer(page, host.origin)
    const watch = page.locator('.mobile-watch')
    const video = watch.locator('.player__video')
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
    await watch.getByRole('button', { name: '全屏', exact: true }).tap()
    await expect(watch).toHaveAttribute('data-fullscreen', '')
    await page.setViewportSize({ width: portrait.height, height: portrait.width })
    await expect(watch).toHaveAttribute('data-fullscreen-view', '')
    await expect(page.locator('.app')).toHaveCSS('transform', 'none')

    await watch.getByRole('button', { name: extra.line, exact: true }).tap()
    const sheet = page.locator('.line-sheet')
    await expect(sheet).toBeVisible()
    expect(await sheet.evaluate(element => Boolean(element.closest('.app')))).toBe(true)
    const geometry = await playerBox(page, '.line-sheet')
    expect(geometry.right).toBeCloseTo(geometry.appWidth, 0)
    expect(geometry.left).toBeGreaterThan(geometry.appWidth / 2)
    expect(geometry.top).toBeCloseTo(0, 0)
    expect(geometry.bottom).toBeCloseTo(geometry.appHeight, 0)

    const list = sheet.locator('.line-sheet__body')
    await expect(list).toHaveCSS('overflow-y', 'auto')
    const box = (await list.boundingBox())!
    const scroll = async (up: boolean) => {
      const x = box.x + box.width / 2
      await touchSwipe(page,
        { x, y: box.y + box.height * (up ? 0.15 : 0.85) },
        { x, y: box.y + box.height * (up ? 0.85 : 0.15) },
      )
    }
    const offset = () => list.evaluate(el => el.scrollTop)
    const max = await list.evaluate(el => el.scrollHeight - el.clientHeight)
    expect(max).toBeGreaterThan(0)
    for (let step = 0; step < 12 && await offset() > 1; step++) await scroll(true)
    expect(await offset()).toBeLessThanOrEqual(1)
    for (let step = 0; step < 20 && await offset() < max - 1; step++) await scroll(false)
    expect(await offset()).toBeGreaterThan(max - 2)
    await scroll(true)
    await expect.poll(offset).toBeLessThan(max - 2)
    for (let step = 0; step < 3 && await offset() < max - 1; step++) await scroll(false)
    const last = page.getByRole('menuitemradio').last()
    await expect(last).toHaveAccessibleName('自定义片源 18')
    await expect(last).toBeInViewport({ ratio: 1 })
    await last.tap()
    await expect(sheet).toBeHidden()
    await expect.poll(() => page.evaluate(async id => {
      if ((await window.panda.data.sources(id, 1)).current === 'route-18') return true
      return (await window.panda.sources.metrics()).events.some(event => event.stage === 'switch' && event.sourceKey === 'route-18')
    }, work)).toBe(true)
  } finally {
    await page.setViewportSize(portrait)
  }
})

test('Android fullscreen danmu spans the upright player bounds after rotation', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android phone rotation runtime')
  const portrait = { width: 390, height: 844 }
  await page.setViewportSize(portrait)
  const host = await videoHost()
  page.once('close', host.close)
  await mobileFixture(page, 'android', host.origin)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.route(`${host.origin}/__panda/native/*`, route => route.fulfill({ status: 204 }))

  try {
    await page.goto(host.origin + '/#/settings')
    await expect(page.locator('.app')).toBeVisible()
    await page.evaluate(() => {
      const comments: Array<[number, 1, number, string]> = Array.from({ length: 8 }, (_, index) => [
        0.1 + index * 0.15, 1, index % 2 ? 0x79d4a1 : 0xffffff, `全屏弹幕 ${index + 1}`,
      ])
      window.panda.danmu!.fetch = async () => ({ comments, candidates: [], totalRaw: comments.length })
    })
    await page.evaluate(id => { location.hash = '#/detail/' + id }, work)
    const watch = page.locator('.mobile-watch')
    const video = watch.locator('.player__video')
    const layer = watch.locator('.player__danmu[data-engine="danmujs"]')
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.4)
    await expect(layer).toHaveAttribute('data-enabled', '')

    await watch.getByRole('button', { name: '全屏', exact: true }).tap()
    await expect(watch).toHaveAttribute('data-fullscreen', '')
    await page.setViewportSize({ width: portrait.height, height: portrait.width })
    await expect(watch).toHaveAttribute('data-fullscreen-view', '')
    await expect(page.locator('.app')).toHaveCSS('transform', 'none')
    const expected = await page.evaluate(() => {
      const app = document.querySelector<HTMLElement>('.app')!
      const video = document.querySelector<HTMLVideoElement>('.player__video')!
      const scale = Math.min(app.clientWidth / video.videoWidth, app.clientHeight / video.videoHeight)
      return { width: app.clientWidth, height: app.clientHeight, pictureWidth: Math.floor(video.videoWidth * scale) }
    })
    await expect.poll(() => layer.evaluate(element => ({
      width: Math.round(parseFloat(element.style.width)),
      height: Math.round(parseFloat(element.style.height)),
    }))).toEqual({ width: expected.width, height: expected.height })
    expect(expected.width).toBeGreaterThan(expected.height)
    // Pillarboxed pictures keep the full player width so comments are not clipped at the picture edge.
    expect(expected.pictureWidth).toBeLessThan(expected.width)
    const bullets = layer.locator('.player__danmu-stage > div')
    const scrolling = bullets.filter({ hasText: '全屏弹幕' }).first()
    await expect(scrolling).toBeVisible({ timeout: 5_000 })
    const topLane = () => bullets.evaluateAll(elements => Math.min(...elements
      .filter(element => getComputedStyle(element).opacity !== '0')
      .map(element => element.getBoundingClientRect().top)))
    await expect.poll(topLane).toBeLessThanOrEqual(3)
    expect(await topLane()).toBeGreaterThanOrEqual(0)
    await expect(layer).toHaveCSS('mask-image', /linear-gradient.*linear-gradient/)
    const handle = await scrolling.elementHandle()
    const before = (await handle!.boundingBox())!
    await watch.locator('.player').evaluate(element => { element.setAttribute('data-idle', '') })
    await expect(layer).toHaveCSS('mask-image', 'none')
    await page.waitForTimeout(350)
    const after = (await handle!.boundingBox())!
    expect(before.width).toBeGreaterThan(0)
    expect(before.height).toBeGreaterThan(0)
    expect(after.y).toBeCloseTo(before.y, 0)
    expect(after.x).toBeLessThan(before.x - 3)
    await watch.locator('.player').evaluate(element => { element.removeAttribute('data-idle') })
    await expect(layer).toHaveCSS('mask-image', /linear-gradient.*linear-gradient/)
    expect((await handle!.boundingBox())!.y).toBeCloseTo(before.y, 0)
  } finally {
    await page.setViewportSize(portrait)
  }
})

test('mobile danmu scrolls from the first row above fixed comments in landscape fullscreen', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android phone rotation runtime')
  const portrait = { width: 390, height: 844 }
  await page.setViewportSize(portrait)
  const host = await videoHost()
  page.once('close', host.close)
  await mobileFixture(page, 'android', host.origin)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.route(`${host.origin}/__panda/native/*`, route => route.fulfill({ status: 204 }))

  try {
    await page.goto(host.origin + '/#/settings')
    await expect(page.locator('.app')).toBeVisible()
    await page.evaluate(() => {
      const comments: Array<[number, 1 | 4 | 5, number, string]> = []
      for (let index = 0; index < 250; index++) {
        comments.push([2.5 + index * 0.1, 1, index % 2 ? 0x79d4a1 : 0xffffff, `滚动弹幕 ${index + 1}`])
      }
      for (let index = 0; index < 48; index++) {
        comments.push([3 + index * 0.5, 5, 0xffd302, `固定顶部 ${index + 1}`])
      }
      comments.sort((left, right) => left[0] - right[0])
      window.panda.danmu!.fetch = async () => ({ comments, candidates: [], totalRaw: comments.length })
    })
    await page.evaluate(id => { location.hash = '#/detail/' + id }, work)
    const watch = page.locator('.mobile-watch')
    const video = watch.locator('.player__video')
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.4)
    await watch.getByRole('button', { name: '全屏', exact: true }).tap()
    await expect(watch).toHaveAttribute('data-fullscreen', '')
    await page.setViewportSize({ width: portrait.height, height: portrait.width })
    await expect(watch).toHaveAttribute('data-fullscreen-view', '')
    await expect(page.locator('.app')).toHaveCSS('transform', 'none')
    // The built-in source notice reserves the upper band for 13s; remove it so the
    // landscape fullscreen player keeps its normal multi-lane danmu area.
    await page.evaluate(() => {
      document.querySelector('.player__source-notice')?.remove()
      window.dispatchEvent(new Event('resize'))
    })
    await page.waitForTimeout(300)

    const report = await page.evaluate(async () => {
      const violations: Array<{ fixed: string; scroll: string; overlapX: number; overlapY: number }> = []
      let scrollSeen = 0, fixedSeen = 0, samples = 0, together = 0
      let firstRowUsed = false
      const stage = document.querySelector<HTMLElement>('.player__danmu-stage')!
      const until = performance.now() + 6_000
      while (performance.now() < until) {
        const bounds = stage.getBoundingClientRect()
        const items = Array.from(stage.querySelectorAll<HTMLElement>('[data-line-index]'))
          .filter(element => element.style.top && element.style.opacity !== '0' && getComputedStyle(element).visibility === 'visible')
          .map(element => ({ text: element.textContent ?? '', rect: element.getBoundingClientRect() }))
          .filter(({ rect }) => rect.right > bounds.left && rect.left < bounds.right && rect.top < bounds.bottom)
        const fixed = items.filter(item => item.text.startsWith('固定'))
        const scroll = items.filter(item => item.text.startsWith('滚动'))
        scrollSeen += scroll.length
        fixedSeen += fixed.length
        if (fixed.length && scroll.length) together++
        if (scroll.some(item => Math.abs(item.rect.top - bounds.top) < 1)) firstRowUsed = true
        samples++
        for (const left of fixed) {
          for (const right of scroll) {
            const overlapX = Math.min(left.rect.right, right.rect.right) - Math.max(left.rect.left, right.rect.left)
            const overlapY = Math.min(left.rect.bottom, right.rect.bottom) - Math.max(left.rect.top, right.rect.top)
            if (right.rect.bottom > left.rect.top + 1) violations.push({ fixed: left.text, scroll: right.text, overlapX, overlapY })
          }
        }
        await new Promise(resolve => setTimeout(resolve, 120))
      }
      return { scrollSeen, fixedSeen, samples, together, firstRowUsed, violations: violations.slice(0, 8) }
    })
    expect(report.samples).toBeGreaterThan(10)
    expect(report.scrollSeen).toBeGreaterThan(0)
    expect(report.fixedSeen).toBeGreaterThan(0)
    expect(report.together).toBeGreaterThan(0)
    expect(report.firstRowUsed).toBe(true)
    expect(report.violations).toEqual([])
  } finally {
    await page.setViewportSize(portrait)
  }
})

test('a narrow phone keeps the reduced-motion source warning on one line and out of the controls', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 320, height: 685 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const host = await videoHost()
  page.once('close', host.close)
  const { sources, files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1)
  const user = initialUserState()
  user.settings.muted = true
  files.set(primary, JSON.stringify(user))
  await page.route(host.origin + '/__panda/seg/test-token?*', route => route.continue())
  await openInlinePlayer(page, host.origin)
  const notice = page.locator('.player__source-notice-pill')
  await expect(notice).toBeVisible({ timeout: 15_000 })
  await expect(notice).toHaveText(extra.compactSourceAdNotice)
  await expect(notice).toHaveCSS('background-color', 'rgba(20, 23, 30, 0.95)')
  const bounds = (await notice.boundingBox())!
  expect(bounds.x).toBeGreaterThanOrEqual(0)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320)
  expect(bounds.height).toBeLessThanOrEqual(24)
  await page.locator('.player__video').tap()
  await expect(page.locator('.player__play')).toBeVisible()
  await expect(notice).toHaveCSS('visibility', 'hidden')
  await expect(page.locator('.player__source-notice-track')).toHaveCSS('animation-play-state', 'paused')
})

test('mobile danmu runs through danmu.js and follows playback, pause, and seek', async ({ page }) => {
  const portrait = { width: 320, height: 685 }
  await page.setViewportSize(portrait)
  const host = await videoHost()
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, 'ios', host.origin)
  sources.splice(1)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.route(`${host.origin}/__panda/native/*`, route => route.fulfill({ status: 204 }))

  try {
    await page.goto(host.origin + '/#/settings')
    await expect(page.locator('.app')).toBeVisible()
    await page.evaluate(() => {
      const comments: Array<[number, 1 | 4 | 5, number, string]> = Array.from({ length: 140 }, (_, index) => [
        0.1 + index * 0.2,
        index === 20 ? 5 : index === 40 ? 4 : 1,
        index % 2 ? 0x79d4a1 : 0xffffff,
        index === 20 || index === 40 ? `固定弹幕 ${index + 1}` : `移动端弹幕 ${index + 1}`,
      ])
      window.panda.danmu!.fetch = async () => ({ comments, candidates: [], totalRaw: comments.length })
    })
    await page.evaluate(id => { location.hash = '#/detail/' + id }, work)
    await expect(page.locator('.mobile-watch .player__video')).toBeAttached({ timeout: 15_000 })
    const watch = page.locator('.mobile-watch')
    const video = watch.locator('.player__video')
    const layer = watch.locator('.player__danmu[data-engine="danmujs"]')
    const bullets = layer.locator('.player__danmu-stage > div')
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 15_000 }).toBeGreaterThan(0.25)
    await expect(layer).toHaveAttribute('data-enabled', '')
    await expect(watch.locator('canvas.player__danmu')).toHaveCount(0)
    await expect.poll(() => bullets.count(), { timeout: 8_000 }).toBeGreaterThan(0)
    await expect.poll(async () => (await bullets.allTextContents()).some(text => /^移动端弹幕 \d+$/.test(text)), { timeout: 8_000 }).toBe(true)

    const moving = bullets.filter({ hasText: '移动端弹幕' }).first()
    await expect(moving).toBeVisible()
    const before = (await moving.boundingBox())!
    const header = (await watch.locator('.player__top').boundingBox())!
    const title = (await watch.locator('.player__heading').boundingBox())!
    expect(before.y).toBeGreaterThanOrEqual(title.y + title.height)
    expect(before.y).toBeLessThan(header.y + header.height)
    const media = (await video.boundingBox())!
    expect(before.y).toBeGreaterThanOrEqual(media.y)
    expect(before.y + before.height).toBeLessThanOrEqual(media.y + media.height)
    await page.waitForTimeout(350)
    const after = (await moving.boundingBox())!
    expect(after.x).toBeLessThan(before.x - 4)

    await watch.locator('.player__danmu-cfg').tap()
    const panel = page.locator('.danmu-pop')
    await expect(panel).toBeVisible()
    const font = panel.getByRole('button', { name: '26', exact: true })
    const target = (await font.boundingBox())!
    expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(40)
    await font.tap()
    await expect.poll(() => moving.evaluate(element => element.style.fontSize)).toBe('17px')
    await panel.locator('.danmu-pop__close').tap()
    const layerBeforeIdle = await layer.boundingBox()
    const laneBeforeIdle = (await moving.boundingBox())!.y
    await watch.locator('.player').evaluate(element => { element.setAttribute('data-idle', '') })
    const notice = (await watch.locator('.player__source-notice-pill').boundingBox())!
    expect(notice.height).toBeLessThanOrEqual(24)
    expect(notice.y + notice.height).toBeLessThanOrEqual(laneBeforeIdle)
    expect(await layer.evaluate(element => getComputedStyle(element).transform)).toBe('none')
    const layerWhileIdle = await layer.boundingBox()
    expect(Math.abs(layerWhileIdle!.y - layerBeforeIdle!.y)).toBeLessThan(1)
    expect((await moving.boundingBox())!.y).toBeCloseTo(laneBeforeIdle, 0)
    await watch.locator('.player').evaluate(element => { element.removeAttribute('data-idle') })

    await watch.locator('.player__play').tap()
    await expect(video).toHaveJSProperty('paused', true)
    const pausedAt = await moving.boundingBox()
    await page.waitForTimeout(350)
    const stillPaused = await moving.boundingBox()
    expect(pausedAt).not.toBeNull()
    expect(stillPaused).not.toBeNull()
    expect(Math.abs(stillPaused!.x - pausedAt!.x)).toBeLessThan(2)

    await video.evaluate((element: HTMLVideoElement) => { element.currentTime = 12 })
    await expect(video).toHaveJSProperty('seeking', false)
    await expect.poll(() => bullets.count()).toBe(0)
    await watch.locator('.player__play').tap()
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(12)
    await expect.poll(() => bullets.count(), { timeout: 8_000 }).toBeGreaterThan(0)
    await expect.poll(async () => (await bullets.allTextContents()).some(text => {
      const match = text.match(/^移动端弹幕 (\d+)$/)
      return Boolean(match && Number(match[1]) >= 55)
    }), { timeout: 8_000 }).toBe(true)
  } finally {
    await page.setViewportSize(portrait)
  }
})

test('Android phone follows native fullscreen rotation for gestures, timeline and keyboard', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android WebView runtime')
  const portrait = { width: 390, height: 844 }
  await page.setViewportSize(portrait)
  const host = await videoHost()
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, 'android', host.origin)
  sources.splice(1)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  const requests: string[] = []
  await page.route(`${host.origin}/__panda/native/*`, route => {
    requests.push(new URL(route.request().url()).pathname)
    return route.fulfill({ status: 204 })
  })
  try {
    await openInlinePlayer(page, host.origin)
    const watch = page.locator('.mobile-watch')
    const video = watch.locator('.player__video')
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0)
    const original = await video.elementHandle()
    const scrolled = await watch.locator('.mobile-watch__body').evaluate(element => {
      element.scrollTop = 100
      return element.scrollTop
    })
    await watch.getByRole('button', { name: '全屏', exact: true }).tap()
    await expect(watch).toHaveAttribute('data-fullscreen', '')
    await expect(watch.locator('.mobile-watch__info')).toBeVisible()
    await expect.poll(() => requests).toEqual(['/__panda/native/fullscreen'])
    expect(await page.locator('.app').evaluate(element => getComputedStyle(element).transform)).toBe('none')
    await expect(watch).not.toHaveAttribute('data-fullscreen-view', '')
    await page.setViewportSize({ width: portrait.height, height: portrait.width })
    await expect(watch).toHaveAttribute('data-fullscreen-view', '')
    const enteredAt = await video.evaluate((element: HTMLVideoElement) => element.currentTime)
    await expect(page.locator('.app')).toHaveCSS('transform', 'none')
    expect(await watch.locator('.mobile-watch__player').boundingBox()).toEqual({
      x: 0, y: 0, width: portrait.height, height: portrait.width,
    })
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(enteredAt)
    expect(await video.evaluate((element, previous) => element === previous, original)).toBe(true)

    await watch.getByRole('button', { name: '暂停', exact: true }).tap()
    await expect(video).toHaveJSProperty('paused', true)
    const beforeSwipe = await video.evaluate((element: HTMLVideoElement) => element.currentTime)
    const picture = (await video.boundingBox())!
    const swipeY = picture.y + picture.height / 2
    await touchSwipe(page,
      { x: picture.x + 4, y: swipeY },
      { x: picture.x + 4 + picture.width * 0.2, y: swipeY },
    )
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeCloseTo(beforeSwipe + 6, 1)
    const timeline = watch.getByRole('slider', { name: '播放进度', exact: true })
    const track = (await timeline.boundingBox())!
    await timeline.tap({ position: { x: track.width * 0.75, y: track.height / 2 } })
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeCloseTo(22.5, 1)
    await watch.locator('.player__play').tap()
    await expect(video).toHaveJSProperty('paused', false)

    await selectFullscreenSpeed(page)
    await watch.locator('.player__danmu-cfg').tap()
    const danmuPanel = page.locator('.danmu-pop')
    await expect(danmuPanel).toBeVisible()
    expect(await danmuPanel.evaluate(element => Boolean(element.closest('.app')))).toBe(true)
    await danmuPanel.locator('input[type="text"]').first().focus()
    await expect(page.locator('.app')).toHaveCSS('transform', 'none')
    await danmuPanel.locator('.danmu-pop__close').tap()
    await expect(danmuPanel).toBeHidden()

    const exitAt = await video.evaluate((element: HTMLVideoElement) => element.currentTime)
    await watch.locator('.player__bar').getByRole('button', { name: '退出全屏', exact: true }).tap()
    await expect(watch).not.toHaveAttribute('data-fullscreen', '')
    await page.setViewportSize(portrait)
    await expect(watch).not.toHaveAttribute('data-fullscreen-view', '')
    await expect(watch.locator('.mobile-watch__info')).toBeVisible()
    await expect(watch.locator('.player')).toHaveAttribute('data-mini', '')
    expect(await page.locator('.app').evaluate(element => getComputedStyle(element).transform)).toBe('none')
    await expect.poll(() => requests).toEqual(['/__panda/native/fullscreen', '/__panda/native/fullscreen'])
    expect(await video.evaluate((element, previous) => element === previous, original)).toBe(true)
    expect(await watch.locator('.mobile-watch__body').evaluate(element => element.scrollTop)).toBeCloseTo(scrolled)
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(exitAt)
  } finally {
    await page.setViewportSize(portrait)
  }
})

test('Android tablet keeps the DLNA picker and session across rotation', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android WebView runtime')
  const portrait = { width: 820, height: 1180 }
  const landscape = { width: 1180, height: 820 }
  await page.setViewportSize(portrait)
  const host = await videoHost()
  const origin = host.origin
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, 'android', origin)
  sources.splice(1)
  await page.route(`${origin}/__panda/seg/test-token?*`, route => route.continue())
  const commands: string[] = []
  await page.route(`${origin}/__panda/cast/*`, async route => {
    const request = route.request()
    const action = new URL(request.url()).pathname.split('/').pop()!
    commands.push(action)
    if (action === 'discover') return route.fulfill({ json: { devices: [{ id: 'tv', name: '客厅电视' }] } })
    if (action === 'start') expect(request.postDataJSON()).toMatchObject({ deviceId: 'tv', format: 'mp4' })
    else expect(request.postDataJSON()).toEqual({ id: 'session' })
    return route.fulfill({ json: { id: 'session', name: '客厅电视', position: 14, paused: false, stopped: action === 'stop' } })
  })

  await openInlinePlayer(page, origin)
  const app = page.locator('.app')
  const video = page.locator('.player__video')
  const cast = page.getByRole('button', { name: extra.cast, exact: true })
  const label = cast.getByText(extra.cast, { exact: true })
  const dialog = page.getByRole('dialog', { name: extra.cast })
  const device = dialog.getByRole('button', { name: '客厅电视' })
  await expect(app).toHaveAttribute('data-form-factor', 'tablet')
  await expect(label).toBeVisible()
  await cast.tap()
  await expect(device).toBeVisible()
  await page.setViewportSize(landscape)
  await expect(app).toHaveAttribute('data-form-factor', 'tablet')
  await device.tap()
  await expect(cast).toHaveAttribute('data-active', '')
  await expect(label).toBeVisible()
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)

  await page.setViewportSize(portrait)
  await expect(cast).toHaveAttribute('data-active', '')
  await cast.tap()
  await expect(dialog.getByText(/正在投屏至 客厅电视/)).toBeVisible()
  await dialog.getByRole('button', { name: extra.castStop }).tap()
  await expect(dialog).toBeHidden()
  await expect(cast).not.toHaveAttribute('data-active', '')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(14)
  expect(commands.filter(action => action !== 'status')).toEqual(['discover', 'start', 'stop'])
})

test('iPhone keeps local playback when AirPlay is dismissed or the relay fails', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'iPhone WebKit runtime')
  const host = await videoHost()
  const receiver = await videoHost(castVideo, async () => false)
  page.once('close', () => { host.close(); receiver.close() })
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'webkitShowPlaybackTargetPicker', { configurable: true, value() {} })
  })
  const { sources } = await mobileFixture(page, 'ios', host.origin)
  sources.splice(1)
  await page.route(`${host.origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.route(`${receiver.origin}/play/*`, route => route.continue())
  const released: string[] = []
  let preparations = 0
  await page.route(`${host.origin}/__panda/cast/*`, route => {
    if (route.request().url().endsWith('/prepare')) {
      const id = String(++preparations)
      return route.fulfill({ json: { id, url: `${receiver.origin}/play/${id}.mp4` } })
    }
    released.push(route.request().postDataJSON().id)
    return route.fulfill({ json: {} })
  })
  await openInlinePlayer(page, host.origin)
  const video = page.locator('.player__video')
  const cast = page.getByRole('button', { name: extra.cast, exact: true })
  const dialog = page.locator('.cast-dialog')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 12_000 }).toBeGreaterThan(0)
  await page.locator('.player__play').tap()
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 12 })
  await expect(video).toHaveJSProperty('seeking', false)
  const local = await video.getAttribute('src')
  await cast.tap()
  await expect(dialog.getByRole('button', { name: extra.castAirPlay })).toBeEnabled()
  await dialog.getByRole('button', { name: '关闭', exact: true }).tap()
  await expect.poll(() => released).toEqual(['1'])
  await expect(video).toHaveAttribute('src', local!)
  await expect(video).toHaveJSProperty('paused', true)
  await cast.tap()
  await dialog.getByRole('button', { name: extra.castAirPlay }).tap()
  await expect(dialog.getByRole('button', { name: '重试' })).toBeVisible({ timeout: 17_000 })
  await expect.poll(() => released).toEqual(['1', '2'])
  await expect(video).toHaveAttribute('src', local!)
  await expect(page.locator('.player__remote')).toHaveCount(0)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(12, 1)
  await expect(video).toHaveJSProperty('paused', true)
})

test('iPad keeps AirPlay across rotation and returns to the local route on disconnect', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'iPad WebKit runtime')
  const host = await videoHost()
  const receiver = await videoHost()
  const origin = host.origin
  page.once('close', () => { host.close(); receiver.close() })
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'webkitShowPlaybackTargetPicker', { configurable: true, value: function (this: HTMLVideoElement) {
      Object.defineProperty(this, 'webkitCurrentPlaybackTargetIsWireless', { configurable: true, writable: true, value: true })
      this.dispatchEvent(new Event('webkitcurrentplaybacktargetiswirelesschanged'))
    } })
  })
  const { sources } = await mobileFixture(page, 'ipados', origin)
  sources.splice(1)
  const relay = receiver.origin + '/play/test/video.mp4'
  await page.route(`${origin}/__panda/seg/test-token?*`, route => route.continue())
  await page.route(relay, route => route.continue())
  const actions: string[] = []
  await page.route(`${origin}/__panda/cast/*`, async route => {
    const action = new URL(route.request().url()).pathname.split('/').pop()!
    actions.push(action)
    if (action === 'prepare') {
      expect(route.request().postDataJSON().url).toContain(`${origin}/__panda/seg/test-token?`)
      return route.fulfill({ json: { id: 'airplay', url: relay } })
    }
    expect(route.request().postDataJSON()).toEqual({ id: 'airplay' })
    return route.fulfill({ json: {} })
  })
  await openInlinePlayer(page, origin)
  const app = page.locator('.app')
  const video = page.locator('.player__video')
  const cast = page.getByRole('button', { name: extra.cast, exact: true })
  const label = cast.getByText(extra.cast, { exact: true })
  await expect(app).toHaveAttribute('data-form-factor', 'tablet')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 15000 }).toBeGreaterThanOrEqual(2)
  await expect(cast).toBeEnabled()
  await expect(label).toBeVisible()
  const local = await video.getAttribute('src')
  const playingAt = await video.evaluate((v: HTMLVideoElement) => v.currentTime)
  await cast.click()
  const picker = page.getByRole('button', { name: extra.castAirPlay })
  await expect(picker).toBeEnabled()
  expect(await video.getAttribute('src')).toBe(local)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(playingAt + 0.3)
  await expect(page.locator('.player__remote')).toHaveCount(0)
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect(app).toHaveAttribute('data-form-factor', 'tablet')
  await picker.click()
  await expect(cast).toHaveAttribute('data-active', '')
  await expect(label).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(cast).toHaveAttribute('data-active', '')
  await expect(video).toHaveAttribute('src', relay)
  await expect(page.locator('.cast-dialog')).toBeHidden()
  const remote = page.locator('.player__remote')
  await expect(remote).toBeVisible()
  await expect(page.locator('.player__bottom')).toBeHidden()
  await remote.getByRole('button', { name: '暂停', exact: true }).tap()
  await expect(video).toHaveJSProperty('paused', true)
  await remote.locator('.slider__track').tap()
  await expect(remote.locator('time').first()).toHaveText('00:15')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(15, 1)
  await remote.getByRole('button', { name: '快退 10 秒' }).tap()
  await expect(remote.locator('time').first()).toHaveText('00:05')
  await expect(video).toHaveJSProperty('seeking', false)
  await video.evaluate((v: HTMLVideoElement) => {
    Reflect.set(v, 'webkitCurrentPlaybackTargetIsWireless', false)
    v.dispatchEvent(new Event('webkitcurrentplaybacktargetiswirelesschanged'))
  })
  await expect(video).toHaveAttribute('src', /\/__panda\/seg\/test-token\?/)
  await expect(remote).toHaveCount(0)
  await expect(page.locator('.player__bottom')).toBeVisible()
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(5, 1)
  await expect(video).toHaveJSProperty('paused', true)
  await expect.poll(() => actions.join(',')).toBe('prepare,stop')
})

const expectSettingsReady = (page: Page) => expect(page.locator('.app[data-form-factor="phone"] .page__title')).toHaveText('设置')

const openSettings = async (page: Page) => {
  await page.goto(origin + '/#/settings')
  await expectSettingsReady(page)
}

test('about documents keep glass on their own surface and honor the appearance setting', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  for (const glass of [true, false]) {
    if (!glass) {
      await page.getByRole('switch', { name: extra.liquidGlass }).tap()
      await expect(page.locator('html')).not.toHaveAttribute('data-liquid-glass')
    }
    for (const name of [extra.sourceNoticeTitle, extra.openSourceLicenses]) {
      const trigger = page.getByRole('button', { name, exact: true })
      await trigger.scrollIntoViewIfNeeded()
      await trigger.tap()
      const sheet = page.getByRole('dialog', { name })
      await expect(sheet).toBeVisible()
      const close = sheet.getByRole('button', { name: '关闭' })
      if (glass) {
        await expect(sheet).toHaveCSS('background-color', 'rgba(16, 22, 32, 0.76)')
        await expect(sheet).toHaveCSS('box-shadow', /inset/)
        await expect(sheet).toHaveCSS('backdrop-filter', /blur\(20px\)/)
        await expect(page.locator('.dialog-backdrop')).toHaveCSS('backdrop-filter', 'none')
        await expectInsetGlass(close)
      } else {
        await expect(sheet).toHaveCSS('background-image', 'none')
        await expect(close).toHaveCSS('background-image', 'none')
      }
      expect(await sheet.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      if (name === extra.openSourceLicenses) expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
      else await close.tap()
      await expect(sheet).toHaveCount(0)
    }
  }
})

test('settings pickers and clear buttons have 44px touch targets without taller pills', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.setViewportSize({ width: 393, height: 895 })
  await openSettings(page)
  const controls = page.locator('.settings__body .select, .setgroup--data .btn--sm')
  await expect(controls).toHaveCount(4)
  for (const glass of [true, false]) {
    const toggle = page.getByRole('switch', { name: extra.liquidGlass })
    if (!glass) await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-checked', String(glass))
    for (const control of await controls.all()) {
      await control.scrollIntoViewIfNeeded()
      await expect(control).toHaveCSS('height', '34px')
      expect(await control.evaluate(el => {
        const rect = el.getBoundingClientRect()
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        return [-21.5, 21.5].every(dy => el.contains(document.elementFromPoint(x, y + dy)))
      })).toBe(true)
    }
  }
})

test('mobile poster corners match the skeleton before, during and after image loading', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const catalogue = gate()
  const image = gate()
  await page.route(`${origin}/__panda/fetch`, async route => {
    if (!new URL(route.request().postDataJSON().url).pathname.endsWith('/movie/recommend')) return route.fallback()
    await catalogue.wait
    const items = [
      { id: '1100', title: '海报', type: 'movie', pic: { normal: 'https://img1.doubanio.com/view/photo/p1100.jpg' } },
      { id: '1101', title: '无图', type: 'movie' },
    ]
    return route.fulfill({ json: { items, total: items.length, count: items.length } })
  })
  await page.route('**/__panda/img/**', async route => {
    await image.wait
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="teal"/></svg>',
    })
  })
  try {
    await page.goto(origin + '/#/channel/movie')
    const skeleton = page.locator('.card__media.skel').first()
    await expect(skeleton).toBeVisible()
    const corners = (target: Locator) => target.evaluate(el => {
      const style = getComputedStyle(el)
      return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius]
    })
    const radius = await corners(skeleton)
    expect(radius.every(value => parseFloat(value) > 0)).toBe(true)
    catalogue.open()
    const frame = page.locator('.card[data-id="db-1100"] .card__media')
    const poster = frame.locator('.card__img')
    expect(await corners(frame)).toEqual(radius)
    await expect(poster).toHaveCSS('opacity', '0')
    expect(await corners(poster)).toEqual(radius)
    expect(await corners(page.locator('.card__fallback').first())).toEqual(radius)
    image.open()
    await expect(poster).toHaveAttribute('data-loaded', '')
    expect(await corners(poster)).toEqual(radius)
    await expect(poster).toHaveCSS('opacity', '1')
    expect(await corners(poster)).toEqual(radius)
  } finally {
    catalogue.open()
    image.open()
  }
})

test('liquid glass reaches page controls and toggles without resizing them', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await page.goto(origin + '/#/settings')
  const root = page.locator('html')
  const toggle = page.getByRole('switch', { name: extra.liquidGlass })
  const dockLens = page.locator('.bottom-nav__lens')
  const secondaryButton = page.locator('.settings__body .btn--sm:not(.btn--primary)').first()
  await expect(dockLens).toHaveCount(1)
  const controls = page.locator('.settings__body').locator('.setgroup, .select, .btn--sm, .switch, .switch__thumb')
  const sizes = () => controls.evaluateAll(nodes => nodes.map(node => [node.clientWidth, node.clientHeight]))
  const matchesDockLens = () => toggle.evaluate(node => {
    const dock = document.querySelector('.bottom-nav__lens')!
    const track = getComputedStyle(node)
    const thumb = getComputedStyle(node.querySelector('.switch__thumb')!)
    const lens = getComputedStyle(dock)
    return track.backgroundImage === lens.backgroundImage
      && track.boxShadow === lens.boxShadow
      && thumb.backgroundImage === lens.backgroundImage
      && thumb.boxShadow === lens.boxShadow
  })
  const reflections = () => controls.evaluateAll(nodes => nodes.every(node => {
    const style = getComputedStyle(node)
    const separateLight = node.matches('.app[data-platform="android"][data-form-factor="phone"] .setgroup')
    const light = separateLight ? getComputedStyle(node, '::before') : style
    return light.backgroundImage.includes('gradient(') && light.opacity === '1' && style.boxShadow.includes('inset')
  }))
  await expect(toggle).toBeChecked()
  await expect(root).toHaveAttribute('data-glass', 'blur')
  // The async version label changes the height of the tablet About group.
  await expect(page.locator('.settings__body .about__version')).toBeVisible()
  // Read the compiled cascade. A components rule can lose to the ordinary pages layer.
  await expect.poll(reflections).toBe(true)
  await expect(toggle).toHaveCSS('backdrop-filter', 'none')
  await expect(toggle.locator('.switch__thumb')).toHaveCSS('backdrop-filter', 'none')
  await expect(toggle).toHaveCSS('background-color', 'rgba(122, 225, 177, 0.68)')
  await expect(toggle).toHaveCSS('outline-style', 'none')
  await expect(toggle.locator('.switch__thumb')).toHaveCSS('background-color', 'rgba(248, 252, 255, 0.9)')
  await expect(toggle.locator('.switch__thumb')).toHaveCSS('outline-style', 'none')
  await expectInsetGlass(secondaryButton)
  if (browserName === 'webkit') expect(await matchesDockLens()).toBe(true)
  else expect(await toggle.evaluate(node => getComputedStyle(node).boxShadow.includes('inset'))).toBe(true)
  const original = await sizes()
  await toggle.tap()
  await expect(root).not.toHaveAttribute('data-liquid-glass', '')
  await expect(page.locator('.settings__body .setgroup').first()).toHaveCSS('background-image', 'none')
  await expect(toggle.locator('.switch__thumb')).toHaveCSS('background-image', 'none')
  await expect(secondaryButton).toHaveCSS('background-image', 'none')
  expect(await sizes()).toEqual(original)
  const dockItem = page.locator('.bottom-nav__item').first()
  const dockBox = (await dockItem.boundingBox())!
  await dockItem.evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true }))
  await page.mouse.move(dockBox.x + dockBox.width / 2, dockBox.y + dockBox.height / 2)
  await page.mouse.down()
  await expect(dockItem).toHaveCSS('opacity', '1')
  await page.mouse.up()
  await toggle.tap()
  await expect(root).toHaveAttribute('data-glass', 'blur')
  await expect.poll(reflections).toBe(true)
  await expectInsetGlass(secondaryButton)
  if (browserName === 'webkit') expect(await matchesDockLens()).toBe(true)
  else expect(await toggle.evaluate(node => getComputedStyle(node).boxShadow.includes('inset'))).toBe(true)
  expect(await sizes()).toEqual(original)
  if (browserName === 'chromium') {
    await page.emulateMedia({ contrast: 'more' })
    await expect(root).toHaveAttribute('data-glass', 'solid')
    await expect(toggle).toHaveCSS('background-color', 'rgba(122, 225, 177, 0.68)')
    await expect(toggle.locator('.switch__thumb')).toHaveCSS('background-color', 'rgba(248, 252, 255, 0.9)')
    await expect(toggle.locator('.switch__thumb')).toHaveCSS('background-image', /linear-gradient\(/)
    expect(await sizes()).toEqual(original)
  }
})

test('liquid glass switch responds before storage finishes and recovers from a failed write', async ({ page }) => {
  const { files, failures } = await mobileFixture(page, 'android')
  const off = initialUserState()
  off.settings.liquidGlass = false
  files.set(primary, JSON.stringify(off))
  await page.goto(origin + '/#/settings')
  const toggle = page.getByRole('switch', { name: extra.liquidGlass })
  const root = page.locator('html')
  await expect(toggle).not.toBeChecked()
  const held = gate()
  await page.route('**/__panda/storage/user-state', async route => {
    if (route.request().method() === 'PUT') await held.wait
    await route.fallback()
  })
  failures.write = true
  try {
    await toggle.tap()
    await expect(toggle).toBeChecked({ timeout: 1500 })
    await expect(root).not.toHaveAttribute('data-liquid-glass', '')
  } finally {
    held.open()
  }
  await expect(page.getByText(extra.saveError, { exact: true })).toBeVisible()
  await expect(toggle).not.toBeChecked()
  await expect(root).not.toHaveAttribute('data-liquid-glass', '')
  failures.write = false
  await toggle.tap()
  await expect(root).toHaveAttribute('data-liquid-glass', '')
  await expect(toggle).toBeChecked()
  expect(JSON.parse(files.get(primary)!).settings.liquidGlass).toBe(true)
})

test('Android liquid glass activation moves the thumb without repainting other control colors on every frame', async ({ page }) => {
  const { files } = await mobileFixture(page, 'android')
  const off = initialUserState()
  off.settings.liquidGlass = false
  files.set(primary, JSON.stringify(off))
  await page.goto(origin + '/#/settings')
  const toggle = page.getByRole('switch', { name: extra.liquidGlass })
  await expect(toggle).not.toBeChecked()
  const dock = page.locator('.bottom-nav__item').first()
  const transitions = await toggle.evaluate(async el => {
    if (!(el instanceof HTMLButtonElement)) throw new Error('Missing appearance switch')
    const colors: string[] = []
    const lights = new Set<string>()
    const thumb = el.querySelector('.switch__thumb')!
    let moved = false
    let movingAtPaint = false
    const observe = (event: TransitionEvent) => {
      const target = event.target as HTMLElement
      if (target === thumb && event.propertyName === 'transform') moved = true
      if (event.propertyName === 'opacity' && event.pseudoElement === '::before') lights.add(target.classList[0])
      if (!el.contains(target) && target.closest('.settings__body, .bottom-nav')
          && ['background-color', 'color'].includes(event.propertyName)) colors.push(target.className)
    }
    document.addEventListener('transitionrun', observe)
    await new Promise<void>(resolve => {
      const observer = new MutationObserver(() => {
        if (!document.documentElement.hasAttribute('data-liquid-glass')) return
        movingAtPaint = thumb.getAnimations().some(animation => animation.playState === 'running')
        observer.disconnect()
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      })
      observer.observe(document.documentElement, { attributeFilter: ['data-liquid-glass'] })
      el.click()
    })
    document.removeEventListener('transitionrun', observe)
    return { colors, lights: [...lights].sort(), moved, movingAtPaint }
  })
  expect(transitions.colors).toEqual([])
  expect(transitions.lights).toEqual(['app', 'setgroup'])
  expect(transitions.moved).toBe(true)
  expect(transitions.movingAtPaint).toBe(false)
  await expect(dock).toHaveCSS('transition-property', /color/)
  const lighting = () => page.locator('.app, .setgroup--appearance').evaluateAll(nodes =>
    nodes.map(node => getComputedStyle(node, '::before').opacity))
  await expect.poll(lighting).toEqual(['1', '1'])
  await toggle.tap()
  await expect.poll(lighting).toEqual(['0', '0'])
  await expect(toggle).not.toBeChecked()
})

test('Android liquid glass keeps the last tap during a pending write and honors reduced motion', async ({ page }) => {
  const { files, writes } = await mobileFixture(page, 'android')
  const settings = initialUserState()
  settings.settings.liquidGlass = false
  files.set(primary, JSON.stringify(settings))
  await page.goto(origin + '/#/settings')
  const toggle = page.getByRole('switch', { name: extra.liquidGlass })
  await expect(toggle).not.toBeChecked()
  const held = gate()
  await page.route('**/__panda/storage/user-state', async route => {
    if (route.request().method() === 'PUT') await held.wait
    await route.fallback()
  })
  try {
    await toggle.tap()
    await expect(toggle).toBeChecked()
    await toggle.tap()
    await expect(toggle).not.toBeChecked()
  } finally {
    held.open()
  }
  await expect.poll(() => writes.filter(key => key === primary).length).toBe(2)
  expect(JSON.parse(files.get(primary)!).settings.liquidGlass).toBe(false)
  await expect(page.locator('html')).not.toHaveAttribute('data-liquid-glass', '')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await toggle.tap()
  await expect(page.locator('html')).toHaveAttribute('data-liquid-glass', '')
  await expect(page.locator('html')).not.toHaveAttribute('data-glass-changing', '')
  await expect(toggle).toBeChecked()
  // motion.css clamps transitions to 0.01 ms. Engines serialize the seconds
  // differently, including scientific notation.
  const duration = await page.locator('.setgroup--appearance').evaluate(node =>
    parseFloat(getComputedStyle(node, '::before').transitionDuration))
  expect(duration).toBeLessThanOrEqual(0.00001)
  await page.reload()
  await expect(toggle).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'blur')
})

test('Android liquid glass finishes a saved change if Settings is hidden mid-slide', async ({ page }) => {
  const { files } = await mobileFixture(page, 'android')
  const settings = initialUserState()
  settings.settings.liquidGlass = false
  files.set(primary, JSON.stringify(settings))
  await page.goto(origin + '/#/settings')
  const toggle = page.getByRole('switch', { name: extra.liquidGlass })
  await expect(toggle).not.toBeChecked()
  // Give the navigation a deterministic opportunity to cancel the slide.
  await page.addStyleTag({ content: '.setgroup--appearance .switch__thumb { transition-duration: 5s !important }' })
  await toggle.tap()
  await expect.poll(() => JSON.parse(files.get(primary)!).settings.liquidGlass).toBe(true)
  await expect(page.locator('html')).not.toHaveAttribute('data-liquid-glass', '')
  await page.locator('.bottom-nav a[href="#/me"]').tap()
  await expect(page.locator('.app')).toHaveAttribute('data-active-tab', 'library')
  await expect(page.locator('html')).toHaveAttribute('data-liquid-glass', '', { timeout: 2000 })
  await expect(page.locator('html')).not.toHaveAttribute('data-glass-changing', '')
  expect(await page.locator('.app').evaluate(node => getComputedStyle(node, '::before').content)).toBe('none')
  await page.locator('.bottom-nav a[href="#/settings"]').tap()
  await expect(toggle).toBeChecked()
})

test('mobile Back keeps the phone layout while restoring Settings focus and the dock', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  const root = page.locator('html')
  const manage = page.getByRole('link', { name: extra.routeManageTitle, exact: true })
  await expect(root).toHaveAttribute('data-bottom-nav', '')
  const padding = await page.locator('.page.settings').evaluate(el => getComputedStyle(el).paddingBottom)
  const viewport = page.locator('.mobile-tab-page[data-active] .scroll__viewport')
  const top = await viewport.evaluate(el => {
    el.scrollTop = 120
    return el.scrollTop
  })
  expect(top).toBeGreaterThan(0)
  await manage.tap()
  await expect(page.locator('.route-page')).toHaveAttribute('data-view', 'list')
  await expect(root).not.toHaveAttribute('data-bottom-nav', '')

  const groups = page.locator('.route-page__bar .route-note')
  await expect(groups).toHaveText('已开启 2 / 2 组')
  await page.getByRole('switch', { name: extra.drpyLine }).tap()
  await expect(groups).toHaveText('已开启 1 / 2 组')

  // A check after navigation would miss a layout or label change at focus.
  const restored = await page.evaluateHandle(() => {
    const states: Array<{ layout?: string; dock: boolean; padding: string; top: number; groups: string | null }> = []
    document.addEventListener('focusin', event => {
      if (!(event.target instanceof Element) || !event.target.matches('.route-settings__trigger')) return
      const root = document.documentElement
      states.push({
        layout: root.hasAttribute('data-mobile') ? root.dataset.formFactor : 'desktop',
        dock: root.hasAttribute('data-bottom-nav'),
        padding: getComputedStyle(event.target.closest('.page')!).paddingBottom,
        top: event.target.closest('.scroll__viewport')!.scrollTop,
        groups: document.getElementById('route-group-count')!.textContent,
      })
    })
    return states
  })
  await page.evaluate(() => window.__pandaHandleBack?.())
  await expect(manage).toBeFocused()
  await expect(root).toHaveAttribute('data-bottom-nav', '')
  expect(await restored.jsonValue()).toEqual([{ layout: 'phone', dock: true, padding, top, groups: '已开启 1 / 2 组' }])
  await expect(manage).toHaveAccessibleDescription('已开启 1 / 2 组')
  expect(await viewport.evaluate(el => el.scrollTop)).toBe(top)
  const app = page.locator('.app')
  await expect(app).toHaveCSS('will-change', 'auto')
  await page.locator('.bottom-nav a[href="#/me"]').tap()
  await expect(app).toHaveAttribute('data-active-tab', 'library')
  await expect(app).toHaveCSS('will-change', 'auto')
  await page.locator('.bottom-nav a[href="#/settings"]').tap()
  await expect(manage).toBeVisible()
  await expect(app).toHaveCSS('will-change', 'auto')
})

test('mobile Back slides away the outgoing frame and skips motion when requested', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  const manage = page.getByRole('link', { name: extra.routeManageTitle, exact: true })
  await manage.tap()
  const add = page.locator('.route-page__footer .btn')
  await add.tap()
  const manager = page.locator('.route-page')
  await expect(manager).toHaveAttribute('data-view', 'add')
  const animations = await page.evaluateHandle(() => {
    const names: string[] = []
    document.addEventListener('animationstart', event => {
      if (event.animationName.startsWith('mobile-return-')) names.push(event.animationName)
    })
    return names
  })
  const returns = () => animations.evaluate(names => names.filter(name => name === 'mobile-return-out').length)
  await manager.getByRole('button', { name: '返回' }).tap()
  await expect(manager).toHaveAttribute('data-view', 'list')
  await expect.poll(returns).toBe(1)
  await expect.poll(() => animations.evaluate(names => names.includes('mobile-return-in'))).toBe(true)
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expect(manage).toBeFocused()
  await expect.poll(returns).toBe(2)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await manage.tap()
  await add.tap()
  await expect(manager).toHaveAttribute('data-view', 'add')
  await manager.getByRole('button', { name: '返回' }).tap()
  await expect(manager).toHaveAttribute('data-view', 'list')
  await page.goBack()
  await expect(manage).toBeFocused()
  await expect(page.locator('.app')).toHaveCSS('will-change', 'auto')
  expect(await returns()).toBe(2)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.app')).toHaveCSS('will-change', 'auto')
})

test('mobile Back refreshes the route count and clears it if the new read fails', async ({ page }) => {
  await mobileFixture(page, 'android')
  await openSettings(page)
  const manage = page.locator('.route-settings__trigger')
  const groups = page.locator('.route-page__bar .route-note')
  const app = page.locator('.app')
  await manage.tap()
  await expect(groups).toHaveText('已开启 2 / 2 组')
  // Change the fixture after the manager has read it. A forward visit must
  // refresh the description even if the old count is already available.
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  await page.evaluate(() => { location.hash = '#/settings' })
  await expect(manage).toBeFocused()
  await expect(manage).toHaveAccessibleDescription('已开启 1 / 2 组')
  await expect(app).toHaveCSS('will-change', 'auto')

  await manage.tap()
  await expect(groups).toHaveText('已开启 1 / 2 组')
  await page.evaluate(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined })
    window.panda.drpy.get = async () => { throw new Error('Fixture read failed') }
    window.__pandaHandleBack?.()
  })
  await expect(manage).toBeFocused()
  await expect(manage).toHaveAccessibleDescription(extra.routePurpose)
  await expect(app).toHaveCSS('will-change', 'auto')
})

test('mobile hot searches recover on tap, keep a labelled chart across reload and refresh on reconnect', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'chromium' ? 'android' : 'ios')
  let available = false
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.hostname === 'top.baidu.com' && !available) return route.fulfill({ status: 503 })
    return route.fallback()
  })
  await page.goto(origin + '/#/search')
  const home = page.locator('.search-home')
  await expect(home.getByText(extra.hotSearchUnavailable)).toBeVisible()
  available = true
  await home.getByRole('button', { name: '重试' }).tap()
  await expect(home.locator('.hotlist__title').first()).toHaveText('热搜1')
  await expect.poll(() => files.has('hot-search-v1')).toBe(true)
  available = false
  await page.reload()
  await expect(home.getByText(extra.hotSearchCached)).toBeVisible()
  await expect(home.locator('.hotlist__title').first()).toHaveText('热搜1')
  available = true
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(home.getByLabel(extra.hotSearchSource)).toBeVisible()
  await expect(home.getByText(extra.hotSearchCached)).toHaveCount(0)
})

test('mobile search panel stays open while retrying unavailable hot searches', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  if (browserName === 'webkit') await page.setViewportSize({ width: 1024, height: 768 })
  let available = false
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.hostname === 'top.baidu.com' && !available) return route.fulfill({ status: 404 })
    return route.fallback()
  })
  await page.goto(origin + '/#/')
  await page.getByRole('combobox', { name: '搜索' }).tap()
  const panel = page.locator('.search__panel')
  await expect(panel.getByText(extra.hotSearchUnavailable)).toBeVisible()
  available = true
  await panel.getByRole('button', { name: '重试' }).tap()
  await expect(panel.locator('.hotlist__title').first()).toHaveText('热搜1')
  await expect(panel).toBeVisible()
})

test('search Back reveals the restored page without the View Transition API', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'chromium' ? 'android' : 'ios')
  await page.addInitScript(() => Object.defineProperty(document, 'startViewTransition', { value: undefined }))
  await page.goto(origin + '/#/search?q=' + encodeURIComponent('回归影片'))
  await expect(page.locator('.feature__title')).toBeVisible()
  const back = () => page.evaluate(() => {
    const result = window.__pandaHandleBack?.()
    return { result, motion: document.querySelector('.app')!.getAnimations().some(a => a.effect?.getTiming().duration === 190) }
  })
  expect(await back()).toEqual({ result: 'back', motion: true })
  await expect(page.locator('.search-home')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(origin + '/#/search?q=' + encodeURIComponent('回归影片'))
  await expect(page.locator('.feature__title')).toBeVisible()
  await page.evaluate(() => Promise.all(document.querySelector('.app')!.getAnimations().map(a => a.finished)).then(() => {}))
  expect(await back()).toEqual({ result: 'back', motion: false })
  await expect(page.locator('.search-home')).toBeVisible()
})

test('focused settings controls and nested Back work on WebViews without WeakRef', async ({ page }) => {
  await mobileFixture(page, 'android')
  await page.setViewportSize({ width: 320, height: 685 })
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'WeakRef') })
  await openSettings(page)
  const manage = page.getByRole('link', { name: extra.routeManageTitle, exact: true })
  const manager = page.locator('main.route-page')
  const back = async () => expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  for (let i = 0; i < 2; i++) {
    // The settings link should regain focus when we return from the full page.
    await manage.focus()
    await manage.press('Enter')
    await expect(manager).toBeVisible()
    await manager.getByRole('button', { name: extra.customRouteAddTitle, exact: true }).tap()
    await expect(page.locator('.route-settings__add')).toBeVisible()
    await back()
    await expect(manager).toHaveAttribute('data-view', 'list')
    await back()
    await expect(manager).toHaveCount(0)
    await expect(manage).toBeFocused()
  }
  const quality = page.locator('.settings .select').first()
  await quality.tap()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitemradio', { checked: true })).toBeFocused()
  await page.setViewportSize({ width: 685, height: 320 })
  await expect(menu).toBeInViewport({ ratio: 0.99 })
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(quality).toHaveText('480P')
  await page.setViewportSize({ width: 320, height: 685 })
  await quality.tap()
  await expect(menu.getByRole('menuitemradio', { name: '480P' })).toHaveAttribute('aria-checked', 'true')
  await back()
  await expect(menu).toBeHidden()
  await expect(quality).toBeFocused()
  const clear = page.getByRole('button', { name: '清空观看历史' })
  await clear.focus()
  await clear.press('Enter')
  await expect(page.locator('.dialog')).toBeVisible()
  await back()
  await expect(page.locator('.dialog')).toHaveCount(0)
  await expectSettingsReady(page)
})

test('a new install reads the bundled source manifest during a CDN outage', async ({ page, browserName }) => {
  const { failures, files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  failures.sourceManifest = true
  const bundled = JSON.parse(readFileSync(join('dist-mobile', 'resources', 'play-sources.json'), 'utf8')) as {
    sources: { enabled: boolean; name: string }[]
  }
  await openSettings(page)
  const names = await page.evaluate(() => window.panda.routes.builtInSources())
  expect(names).toEqual(bundled.sources.filter(source => source.enabled).map(source => source.name))
  expect(files.has('default-sources-v1')).toBe(false)
})

test('mobile can play a custom source on first launch with the default manifest unavailable', async ({ page, browserName }) => {
  const { failures, files, requests, customCatalogue } = await mobileFixture(page, 'android')
  failures.sourceManifest = true
  failures.bundledManifest = true
  await openSettings(page)
  const names = () => page.evaluate(() => window.panda.routes.builtInSources())
  await expect(names()).rejects.toThrow(extra.defaultSourcesUnavailable)
  expect(files.has('default-sources-v1')).toBe(false)

  await page.evaluate(async () => {
    const routes = window.panda.routes
    const snapshot = await routes.add!('自定义测试线路', 'https://custom.catalog.example.org/repo.json')
    await routes.setEnabled(snapshot.routes[0]!.id, true)
  })
  const playback = () => page.evaluate(id => window.panda.data.playback(id, 1), work)
  customCatalogue.empty = true
  await expect(playback()).rejects.toThrow(extra.defaultSourcesUnavailable)

  customCatalogue.empty = false
  await page.evaluate(() => window.panda.routes.setEnabled(null, false))
  const defaultRequests = requests.filter(host => host === 'cdn.jsdelivr.net').length
  expect(await playback()).toMatchObject({ format: 'hls', builtIn: false })
  expect(requests.filter(host => host === 'cdn.jsdelivr.net')).toHaveLength(defaultRequests)

  failures.sourceManifest = false
  await page.reload()
  await expectSettingsReady(page)
  expect(await names()).toEqual(['a', 'b', 'c'])
  expect(files.has('default-sources-v1')).toBe(true)
  failures.sourceManifest = true
  await page.reload()
  await expectSettingsReady(page)
  expect(await names()).toEqual(['a', 'b', 'c'])
})

test('mobile plays an imported episode during the download and can retry an incomplete catalogue', async ({ page, browserName }) => {
  const host = await videoHost()
  const origin = host.origin
  page.once('close', host.close)
  const { sources, failures } = await mobileFixture(page, 'android', origin)
  failures.bundledManifest = true
  await page.route(`${origin}/__panda/seg/test-token?*`, route => route.continue())
  const customApi = 'https://series.catalog.example.org/vod'
  const download = gate()
  let outage = true
  let downloads = 0
  await page.route(origin + '/__panda/fetch', async route => {
    const upstream = new URL(route.request().postDataJSON().url)
    if (upstream.hostname === 'cdn.jsdelivr.net' && upstream.pathname.endsWith('/play-sources.json')) {
      if (++downloads === 1) await download.wait
      return outage ? route.fulfill({ status: 503 }) : route.fallback()
    }
    if (upstream.hostname.endsWith('douban.com') && upstream.pathname.endsWith('/1001')) {
      return route.fulfill({ json: { id: '1001', type: 'tv', title: '回归剧集', year: '2023' } })
    }
    const api = upstream.origin + upstream.pathname
    const builtIn = sources.some(source => source.api === api)
    if (builtIn || customApi === api) {
      const episodes = ['第1集$https://media.example.org/1.mp4']
      if (builtIn) episodes.push('第2集$https://media.example.org/2.mp4')
      return route.fulfill({ json: { list: [{ vod_id: 1, vod_name: '回归剧集', vod_year: '2023',
        type_name: '电视剧', vod_play_from: 'mp4', vod_play_url: episodes.join('#') }] } })
    }
    return route.fallback()
  })
  await page.goto(origin + '/#/settings')
  await expectSettingsReady(page)
  await page.evaluate(async api => {
    const { routes } = await window.panda.routes.add!('Series', JSON.stringify({ sites: [{ name: 'Series', type: 1, api }] }))
    await window.panda.routes.setEnabled(routes[0]!.id, true)
  }, customApi)

  let early: boolean | undefined
  const first = page.evaluate(id => window.panda.data.playback(id, 1), work).then(result => { early = result.builtIn })
  try {
    await Promise.all([expect.poll(() => early, { timeout: 4_000 }).toBe(false), first])
    expect(downloads).toBe(1)
  } finally { download.open() }

  const availability = () => page.evaluate(id => window.panda.data.availability(id, 2), work)
  await expect(availability()).rejects.toThrow(extra.defaultSourcesUnavailable)
  await expect(page.evaluate(id => window.panda.data.sources(id, 2), work)).rejects.toThrow(extra.defaultSourcesUnavailable)
  await page.evaluate(id => { location.hash = '#/play/' + id + '/2' }, work)
  const error = page.locator('.player__error')
  await expect(error.getByText(extra.defaultSourcesUnavailable, { exact: true })).toBeVisible()

  outage = false
  await expect.poll(() => availability().catch(() => null), { timeout: 12_000, intervals: [500] }).toMatchObject({ episodes: 2 })
  await error.getByRole('button', { name: '重试' }).click()
  const video = page.locator('video')
  await expect(video).toHaveAttribute('src', new RegExp(Buffer.from('https://media.example.org/2.mp4').toString('base64url')), { timeout: 12_000 })
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 12_000 }).toBeGreaterThan(0)
  expect(downloads).toBe(2)
})

test('mobile keeps imported HLS filtering independent of the default manifest', async ({ page, browserName }) => {
  const { sources, playlist } = await mobileFixture(page, 'android')
  const customApi = 'https://custom-hls.catalog.example.org/vod'
  const media = 'https://media.example.org/episode.m3u8'
  playlist.manifests.set(media, ['#EXTM3U', '#EXT-X-TARGETDURATION:10',
    ...Array.from({ length: 10 }, (_, i) => `#EXTINF:10,\r\ncore/${i}.ts`),
    '#EXT-X-DISCONTINUITY', '#EXTINF:10,', 'other/end.ts', '#EXT-X-ENDLIST'].join('\r\n'))
  await page.route(origin + '/__panda/fetch', route => {
    const upstream = new URL(route.request().postDataJSON().url)
    if (upstream.hostname === 'cdn.jsdelivr.net' && upstream.pathname.endsWith('/play-sources.json')) {
      return route.fulfill({ json: { version: bundledRules.version + 2, verifiedAt: '2026-12-09', maxDropRatio: 0.15, foreignBlockMaxSeconds: 0, sources: sources.slice(0, 1) } })
    }
    if ([customApi, sources[0]!.api].includes(upstream.origin + upstream.pathname)) {
      return route.fulfill({ json: { list: [{ vod_id: 1, vod_name: '回归影片', vod_year: '2023',
        type_name: '电影', vod_play_from: 'fixture', vod_play_url: '正片$' + media }] } })
    }
    return route.fallback()
  })
  await openSettings(page)
  const importedKey = await page.evaluate(async ({ id, api }) => {
    const { routes } = await window.panda.routes.add!('HLS', JSON.stringify({ sites: [{ name: 'HLS', type: 1, api }] }))
    await window.panda.routes.setEnabled(routes[0]!.id, true)
    return (await window.panda.data.sources(id, 1)).list.find(source => source.name === 'HLS')!.key
  }, { id: work, api: customApi })
  const manifest = (from: string) => page.evaluate(async ({ id, from }) => {
    const playback = await window.panda.data.playbackFrom(id, 1, from)
    return { seconds: playback.duration, text: await (await fetch(playback.url)).text() }
  }, { id: work, from })
  const mixed = await manifest(importedKey)
  expect(mixed.seconds).toBe(100)
  expect(mixed.text.match(/^#EXTINF:/gm)).toHaveLength(10)
  expect((await manifest('a')).seconds).toBe(110)
  await page.evaluate(() => window.panda.routes.setEnabled(null, false))
  expect(await manifest(importedKey)).toEqual(mixed)
})

test('route manager keeps add actions readable before and after entering a route', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await page.goto(origin + '/#/settings/routes')
  const add = page.locator('.route-page__footer .btn')
  await expectAccentGlass(add)
  await add.tap()
  const form = page.locator('.route-settings__add')
  const submit = form.locator('button[type=submit]:visible')
  const selected = form.getByRole('tab', { selected: true })
  await expectInsetGlass(form.locator('textarea:visible'))
  await expectInsetGlass(selected)
  await expectFlatSurface(form.getByRole('tab', { selected: false }).first())
  await expectFlatSurface(form.locator('.tabs'))
  await expect(submit).toBeDisabled()
  await expect(submit).toHaveCSS('opacity', '1')
  await expect(submit).toHaveCSS('background-color', 'rgb(37, 43, 56)')
  await expect(submit).toHaveCSS('color', 'rgba(246, 247, 250, 0.77)')
  await form.locator('textarea:visible').fill('https://custom.catalog.example.org/vod')
  await expect(submit).toBeEnabled()
  await expectAccentGlass(submit)
  await page.setViewportSize({ width: 820, height: 1080 })
  if (browserName === 'chromium') {
    await page.emulateMedia({ contrast: 'more' })
    await expect(page.locator('html')).toHaveAttribute('data-glass', 'solid')
    await expectFlatSurface(selected)
    await expectMintAction(submit)
  } else await expectAccentGlass(submit)
  await form.locator('textarea:visible').fill('')
  await expect(submit).toBeDisabled()
  await expect(submit).toHaveCSS('background-color', 'rgb(37, 43, 56)')
})

test('route manager opens as a full page and keeps controls clear of system bars across rotation', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await openSettings(page)
  const link = page.getByRole('link', { name: extra.routeManageTitle })
  await link.tap()
  await expect(page).toHaveURL(/#\/settings\/routes$/)
  const manager = page.getByRole('main', { name: extra.routeManageTitle })
  await expect(manager.getByText(extra.routeMineEmpty)).toBeVisible()
  await expect(manager.locator('.route-placeholder svg, .route-placeholder img')).toHaveCount(0)
  await expect(page.locator('.settings, .bottom-nav, .topbar, .tablet-rail, [role=dialog]')).toHaveCount(0)
  const add = manager.getByRole('button', { name: extra.customRouteAddTitle })
  const back = manager.getByRole('button', { name: '返回' })
  await expectInsetGlass(back)
  await expectAccentGlass(add)
  await page.evaluate(() => {
    const style = document.documentElement.style
    style.setProperty('--android-sat', '28px')
    style.setProperty('--android-sab', '32px')
    style.setProperty('--android-sal', '16px')
  })
  for (const [width, height] of [[320, 568], [844, 390], [768, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    await expect(add).toBeInViewport({ ratio: 1 })
    await expect(back).toBeInViewport({ ratio: 1 })
    const bar = await back.boundingBox()
    const action = await add.boundingBox()
    expect(bar!.x).toBeGreaterThanOrEqual(16)
    expect(bar!.y).toBeGreaterThanOrEqual(28)
    expect(bar!.height).toBeGreaterThanOrEqual(48)
    expect(action!.height).toBeGreaterThanOrEqual(48)
    expect(action!.y + action!.height).toBeLessThanOrEqual(height - 32)
    expect(await manager.locator('.route-settings__body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await manager.getByRole('switch', { name: extra.drpyLine }).tap()
  await expect(manager.getByRole('switch', { name: extra.drpyLine })).not.toBeChecked()
  await back.tap()
  await expect(link).toContainText('已开启 1 / 2 组')
})

test('route manager keeps the controls outside the scrolling sources and preserves position on cancel', async ({ page, browserName }) => {
  const { failures, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  failures.bundledManifest = true
  for (let i = 1; i <= 27; i++) sources.push({
    ...sources[0], key: 's' + i, name: '片库 ' + i, api: 'https://s' + i + '.fixture.example.org/vod',
  })
  await page.goto(origin + '/#/settings/routes')
  const manager = page.getByRole('main')
  await manager.getByRole('button', { name: '查看「内置第三方片源」' }).tap()
  const list = manager.locator('.route-site-frame')
  const head = manager.locator('.route-sites__head')
  const batch = manager.getByRole('button', { name: extra.routeBatch, exact: true })
  await expect(list.locator('.route-site')).toHaveCount(30)
  // Keep the light on switches and leave repeated rows and their controls flat.
  await expect(page.locator('html')).toHaveAttribute('data-liquid-glass', '')
  const panels = manager.locator('.route-sites__head, .route-site-frame, .route-filter input')
  await expect(panels).toHaveCount(3)
  expect(await panels.evaluateAll(nodes => nodes.every(node => {
    const style = getComputedStyle(node)
    const filter = style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter') || 'none'
    return style.backgroundImage === 'none' && style.boxShadow === 'none' && filter === 'none'
  }))).toBe(true)
  expect(await manager.locator('.route-switch .switch').evaluateAll(nodes => nodes.every(node => {
    const style = getComputedStyle(node)
    return style.backgroundImage.includes('gradient(')
      && (style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter') || 'none') === 'none'
  }))).toBe(true)
  for (const [width, height] of [[320, 568], [844, 390], [768, 1024], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await list.evaluate(el => { el.scrollTop = 0 })
    const before = await head.boundingBox()
    const box = (await list.boundingBox())!
    expect(box.height).toBeGreaterThan(120)
    if (browserName === 'chromium' && width === 320) {
      const x = Math.floor(box.x + box.width / 2)
      await touchSwipe(page, { x, y: box.y + box.height - 16 }, { x, y: box.y + 16 })
      await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(30)
    }
    await list.evaluate(el => { el.scrollTop = el.scrollHeight })
    await expect(list.locator('.route-site').last()).toBeInViewport({ ratio: .98 })
    await expect(batch).toBeInViewport({ ratio: 1 })
    await expect(manager.getByRole('searchbox')).toBeInViewport({ ratio: 1 })
    expect(await head.boundingBox()).toEqual(before)
    expect(await manager.locator('.route-settings__body').evaluate(el => el.scrollTop)).toBe(0)
  }
  const offset = await list.evaluate(el => el.scrollTop)
  await manager.getByRole('button', { name: '移除「内置第三方片源」' }).tap()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  expect(await list.evaluate(el => el.scrollTop)).toBe(offset)
  await batch.tap()
  await expect(manager.getByRole('button', { name: /移除/ })).toHaveCount(0)
  await expect(manager.getByRole('button', { name: extra.routeBatchExit })).toBeInViewport()
  await manager.getByRole('button', { name: extra.routeBatchExit }).tap()
  await expect(batch).toBeVisible()
  if (browserName === 'chromium') {
    await page.setViewportSize({ width: 320, height: 568 })
    await manager.getByRole('searchbox').fill('片库 27')
    await page.evaluate(() => document.documentElement.style.setProperty('--android-ime', '300px'))
    await expect.poll(async () => {
      const result = (await list.locator('.route-site').boundingBox())!
      return result.y + result.height
    }).toBeLessThanOrEqual(268)
  }
})

test('liquid glass preference applies to route management and restores its original materials', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await openSettings(page)
  const glassToggle = page.getByRole('switch', { name: extra.liquidGlass })
  await expect(glassToggle).toBeChecked()
  await page.goto(origin + '/#/settings/routes')
  const manager = page.locator('main.route-page')
  await expect(manager).toBeVisible()
  const frame = manager.locator('.route-group, .route-site-frame').first()
  const routeSwitch = manager.locator('.switch').first()
  await expectFlatSurface(frame)
  await expect(frame).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(routeSwitch).toHaveCSS('background-image', /gradient\(/)
  await expect(routeSwitch).toHaveCSS('outline-style', 'none')
  await expect(routeSwitch.locator('.switch__thumb')).toHaveCSS('outline-style', 'none')
  await expect(routeSwitch.locator('.switch__thumb')).toHaveCSS('background-image', /gradient\(/)
  const frameLayout = await frame.evaluate(el => {
    const style = getComputedStyle(el)
    return [style.width, style.minHeight, style.borderRadius, style.padding]
  })
  const switchSize = await routeSwitch.evaluate(el => [el.clientWidth, el.clientHeight])

  await page.goto(origin + '/#/settings')
  await glassToggle.tap()
  await expect(page.locator('html')).not.toHaveAttribute('data-liquid-glass', '')
  await page.goto(origin + '/#/settings/routes')
  await expect(manager).toBeVisible()
  await expect(manager.locator('.route-group, .route-site-frame').first()).toHaveCSS('background-image', 'none')
  await expect(manager.locator('.switch').first()).toHaveCSS('background-image', 'none')
  await expect(manager.locator('.switch .switch__thumb').first()).toHaveCSS('background-image', 'none')
  expect(await manager.locator('.route-group, .route-site-frame').first().evaluate(el => {
    const style = getComputedStyle(el)
    return [style.width, style.minHeight, style.borderRadius, style.padding]
  })).toEqual(frameLayout)
  expect(await manager.locator('.switch').first().evaluate(el => [el.clientWidth, el.clientHeight])).toEqual(switchSize)
  await expectFlatSurface(manager.locator('.route-page__footer .btn'))
  await expect(manager.locator('.route-page__footer .btn')).toHaveCSS('background-color', 'rgb(122, 225, 177)')
  await manager.locator('.route-page__footer .btn').tap()
  await expect(manager.locator('.route-settings__add textarea:visible')).toHaveCSS('background-image', 'none')
  await expect(manager.getByRole('tab', { selected: true })).toHaveCSS('background-image', 'none')

  await page.goto(origin + '/#/settings')
  await glassToggle.tap()
  await expect(page.locator('html')).toHaveAttribute('data-liquid-glass', '')
})

test('route manager filters manual tests and applies only the checked changes in one recoverable write', async ({ page, browserName }) => {
  const { failures, files, writes, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  failures.bundledManifest = true
  sources.push(...['d', 'e', 'f', 'g', 'h'].map(key => ({
    ...sources[0], key, name: '其他' + key, api: 'https://' + key + '.fixture.example.org/vod',
  })))
  const probes: string[] = []
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.searchParams.get('ac') !== 'list') return route.fallback()
    probes.push(url.hostname)
    return route.fulfill({ status: /^[ab]\./.test(url.hostname) ? 503 : 200, body: '{}' })
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await openSettings(page)
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).tap()
  const manager = page.getByRole('main')
  const button = (name: string) => manager.getByRole('button', { name, exact: true })
  await button('查看「内置第三方片源」').tap()
  await expect(manager.locator('.route-site')).toHaveCount(8)
  await expect(manager.getByRole('checkbox')).toHaveCount(0)
  await expectInsetGlass(button(extra.routeTestHint))
  await expectInsetGlass(button(extra.routeBatch))
  expect(probes).toHaveLength(0)
  await button(extra.routeTestHint).tap()
  await expect(manager.getByText('6 个已连通，2 个未连通')).toBeVisible()
  expect(probes).toHaveLength(8)
  expect(files.has('custom-routes')).toBe(false)
  await button(extra.routeFilterFailed).tap()
  await expectInsetGlass(button(extra.routeFilterFailed))
  await expectFlatSurface(button(extra.routeFilterAll))
  await expectFlatSurface(manager.locator('.route-filters'))
  await expect(manager.locator('.route-site')).toHaveCount(2)
  await button(extra.routeBatch).tap()
  expect(await manager.locator('.route-settings__body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await expect(manager.getByRole('searchbox')).toHaveCount(0)
  await expect(manager.getByText('已选 0 / 2 个片源')).toBeVisible()
  const tick = manager.locator('.route-site .route-tick').first()
  await expect(tick).toHaveCSS('color', 'rgba(0, 0, 0, 0)')
  await expectInsetGlass(button('全选这 2 个'))
  await button('全选这 2 个').tap()
  await expect(manager.getByRole('checkbox', { checked: true })).toHaveCount(2)
  await expectMintAction(tick)
  await expect(button('开启 0 个')).toBeDisabled()
  await expectFlatSurface(button('开启 0 个'))
  await expect(button('开启 0 个')).toHaveCSS('color', 'rgba(246, 247, 250, 0.63)')
  await expect(button('开启 0 个')).toHaveCSS('opacity', '1')
  await expect(button('关闭 2 个')).toBeInViewport({ ratio: 1 })
  await expectInsetGlass(button('关闭 2 个'))
  await expect(button('关闭 2 个')).toHaveCSS('color', 'rgb(246, 247, 250)')
  await button(extra.routeUnpickAll).tap()
  await expect(manager.getByRole('checkbox', { checked: true })).toHaveCount(0)
  await button('全选这 2 个').tap()
  await page.route(origin + '/__panda/storage/custom-routes', route => route.fulfill({ status: 500 }), { times: 1 })
  await button('关闭 2 个').tap()
  await expect(manager.getByRole('alert')).toHaveText(extra.saveError)
  await expect(manager.getByRole('checkbox', { checked: true })).toHaveCount(2)
  expect(files.has('custom-routes')).toBe(false)
  await button('关闭 2 个').tap()
  await expect(manager.getByText('已关闭 2 个片源')).toBeVisible()
  expect(writes.filter(key => key === 'custom-routes')).toHaveLength(1)
  expect(JSON.parse(files.get('custom-routes')!).disabledBuiltInKeys.sort()).toEqual(['a', 'b'])
  await button(extra.routeFilterAll).tap()
  await button(extra.routeBatch).tap()
  for (const name of ['a', 'b', 'c']) await manager.getByRole('checkbox', { name, exact: true }).check()
  await expect(button('关闭 1 个')).toBeEnabled()
  await expect(button('开启 2 个')).toBeEnabled()
  await button('开启 2 个').tap()
  await expect(manager.getByText('已开启 2 个片源')).toBeVisible()
  expect(writes.filter(key => key === 'custom-routes')).toHaveLength(2)
  expect(JSON.parse(files.get('custom-routes')!).disabledBuiltInKeys).toBeUndefined()
  const search = manager.getByRole('searchbox', { name: extra.routeSiteSearch })
  await search.fill('不存在')
  await expect(manager.getByText(extra.routeNoMatchFilter)).toBeVisible()
  await search.fill('其他')
  await expect(manager.locator('.route-site')).toHaveCount(5)
  await button(extra.routeBatch).tap()
  await button('全选这 5 个').tap()
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expect(search).toHaveValue('其他')
  await expect(manager.getByRole('checkbox')).toHaveCount(0)
  expect(writes.filter(key => key === 'custom-routes')).toHaveLength(2)
  expect(await manager.locator('.route-settings__body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
})

test('route manager shows the group state, warns about no routes and restores only the chosen built-in group', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await openSettings(page)
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).tap()
  const manager = page.getByRole('main')
  const button = (name: string) => manager.getByRole('button', { name, exact: true })
  const toggle = (name: string) => manager.getByRole('switch', { name, exact: true })
  await toggle(extra.drpyLine).tap()
  await toggle(extra.customRouteBuiltIn).tap()
  await expect(manager.getByText(extra.routeOffHelp)).toBeVisible()
  const builtIn = await page.evaluate(async () => (await window.panda.drpy.get()).groups.filter(group => group.kind === 'builtin'))
  const siteNames = builtIn.flatMap(group => group.sites.map(site => site.name)).filter(Boolean)
  const privateHosts = builtIn.flatMap(group => group.sites.map(site => site.host)).filter(Boolean)
  const expectHostsHidden = async () => {
    const markup = await manager.innerHTML()
    for (const host of privateHosts) expect(markup).not.toContain(host)
  }
  await expectHostsHidden()
  await button('查看「内置 DRPY 线路」').tap()
  for (const siteName of siteNames) {
    await expect(toggle(siteName)).toBeDisabled()
    await expect(manager.getByText(siteName, { exact: true })).toBeVisible()
  }
  const siteName = siteNames[0]
  await expectHostsHidden()
  await toggle(extra.routeSwitchGroup).tap()
  await expect(toggle(siteName)).toBeEnabled()
  await toggle(siteName).tap()
  await expect(toggle(siteName)).not.toBeChecked()
  await toggle(extra.routeSwitchGroup).tap()
  await expect(toggle(siteName)).toBeDisabled()
  await toggle(extra.routeSwitchGroup).tap()
  await expect(toggle(siteName)).toBeEnabled()
  await expect(toggle(siteName)).not.toBeChecked()
  await toggle(siteName).tap()
  await expect(toggle(siteName)).toBeChecked()
  await expectHostsHidden()
  await button('返回').tap()
  await expectHostsHidden()
  await expect(toggle(extra.drpyLine)).toBeChecked()
  await expect(manager.getByText(extra.routeOffHelp)).toHaveCount(0)
  for (const name of [extra.drpyLine, extra.customRouteBuiltIn]) {
    await button('查看「' + name + '」').tap()
    await button('移除「' + name + '」').tap()
    const confirmation = page.getByRole('alertdialog', { name: '移除「' + name + '」？' })
    await expect(confirmation).toContainText(extra.routeRemovalHelp)
    await confirmation.getByRole('button', { name: '取消' }).tap()
    await button('移除「' + name + '」').tap()
    await confirmation.getByRole('button', { name: extra.routeRemoveGroup }).tap()
    await expect(button('恢复「' + name + '」')).toBeVisible()
  }
  await button('恢复「内置第三方片源」').tap()
  await expect(toggle(extra.customRouteBuiltIn)).toBeChecked()
  await expect(button('恢复「内置 DRPY 线路」')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('main', { name: extra.routeManageTitle })).toBeVisible()
  await expect(toggle(extra.customRouteBuiltIn)).toBeChecked()
  await expect(button('恢复「内置 DRPY 线路」')).toBeVisible()
})

test('route manager finds long import names and keeps the list position and query after viewing a route', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await page.setViewportSize({ width: 320, height: 568 })
  await openSettings(page)
  const longName = '影片库' + 'Movies'.repeat(12)
  await page.evaluate(async name => {
    for (let i = 0; i < 8; i++) {
      await window.panda.routes.add!(i === 7 ? name : '收藏' + i, JSON.stringify({
        sites: [{ name: '片库', type: 4, api: 'https://custom.catalog.example.org/vod?source=' + i }],
      }))
    }
  }, longName)
  await page.reload()
  const entry = page.locator('.route-settings__trigger')
  await expect(entry).toContainText('已开启 2 / 10 组')
  await entry.tap({ position: { x: 16, y: 24 } })
  const manager = page.getByRole('main')
  const search = manager.getByRole('searchbox', { name: extra.routeImportSearch })
  await search.fill('movies')
  await expect(manager.locator('.route-entry')).toHaveCount(3)
  const body = manager.locator('.route-settings__body')
  expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await manager.getByRole('button', { name: '查看「' + longName + '」' }).tap()
  await expect(manager.getByRole('heading', { name: longName })).toBeVisible()
  await expect(manager.getByText(extra.routeConfigDetails)).toBeVisible()
  expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await manager.getByRole('button', { name: '返回' }).tap()
  await expect(search).toHaveValue('movies')
  await search.fill('')
  await manager.getByRole('button', { name: '查看「' + longName + '」' }).scrollIntoViewIfNeeded()
  const imports = manager.locator('.route-imports')
  const offset = await imports.evaluate(el => el.scrollTop)
  expect(offset).toBeGreaterThan(100)
  expect(await body.evaluate(el => el.scrollTop)).toBe(0)
  await expect(search).toBeInViewport({ ratio: 1 })
  await expect(manager.getByRole('switch', { name: extra.drpyLine })).toBeInViewport({ ratio: 1 })
  await expect(manager.getByRole('button', { name: extra.customRouteAddTitle })).toBeInViewport({ ratio: 1 })
  await manager.getByRole('button', { name: '查看「' + longName + '」' }).tap()
  await manager.getByRole('button', { name: '返回' }).tap()
  await expect.poll(() => imports.evaluate(el => el.scrollTop)).toBeCloseTo(offset, 0)
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.locator('.app')).toHaveAttribute('data-form-factor', 'tablet')
  expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
})

test('mobile DRPY switches from a local JS file to a remote JS address without pasting rules', async ({ page }) => {
  const { files } = await mobileFixture(page, 'android')
  await openSettings(page)
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).click()
  const settings = page.getByRole('main', { name: extra.routeManageTitle })
  await settings.getByRole('button', { name: extra.customRouteAddTitle, exact: true }).click()
  const form = page.getByRole('main', { name: extra.customRouteAddTitle })
  const tab = form.getByRole('tab', { name: extra.customRouteAddDrpy, exact: true })
  await tab.click()
  await expect(tab).toHaveCSS('color', await form.locator('h1').evaluate(title => getComputedStyle(title).color))
  await expect(form.locator('.drpy-upload__primary, textarea:visible')).toHaveCount(0)
  const address = form.getByRole('textbox', { name: extra.drpyRemoteInput, exact: true })
  await expect(address).toHaveAttribute('placeholder', '或输入远程 JS 地址')
  const submit = form.getByRole('button', { name: extra.customRouteAdd, exact: true })
  await expect(address).toHaveAttribute('type', 'url')
  await expect(submit).toBeDisabled()
  await address.fill('{"sites":[]}')
  await expect(submit).toBeDisabled()
  await address.fill('https://custom.catalog.example.org/old.json')
  const picker = form.locator('input[type=file]')
  await expect(picker).toHaveAttribute('accept', /^\.js,/)
  await picker.setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(drpyRules)) })
  await expect(form.getByRole('alert')).toHaveText(extra.drpyFileType)
  await expect(submit).toBeDisabled()
  await picker.setInputFiles({ name: 'renamed.js', mimeType: 'text/javascript', buffer: Buffer.from(JSON.stringify(drpyRules)) })
  await expect(form.getByRole('alert')).toHaveText(extra.drpyScriptFormat)
  await expect(submit).toBeDisabled()
  const fileName = 'local-'.repeat(16) + 'example.JS'
  await picker.setInputFiles({
    name: fileName, mimeType: 'application/javascript', buffer: Buffer.from(drpyRules.sites[0].ext.script),
  })
  await expect(form.getByText(fileName, { exact: true })).toBeVisible()
  await expect(address).toHaveValue('')
  await form.getByRole('button', { name: extra.routeDiscardFile }).tap()
  await expect(form.getByText(fileName, { exact: true })).toHaveCount(0)
  await expect(submit).toBeDisabled()
  await picker.setInputFiles({
    name: fileName, mimeType: 'application/javascript', buffer: Buffer.from(drpyRules.sites[0].ext.script),
  })
  await expect(form.getByText(fileName, { exact: true })).toBeVisible()
  expect(await form.locator('.route-settings__body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  const url = 'https://custom.catalog.example.org/drpy.js'
  await address.fill(url)
  await expect(form.getByText(fileName, { exact: true })).toHaveCount(0)
  await expect(address).toHaveCSS('outline-color', await address.evaluate(el => getComputedStyle(el).color))
  await submit.click()
  await expect(settings.getByText('远程测试线路', { exact: true })).toBeVisible()
  expect(JSON.parse(files.get('drpy-routes')!).groups).toMatchObject([{ name: '远程测试线路', kind: 'remote', url }])
})

test('tablets import the 厂长资源 DRPY script from the file picker', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  const android = browserName === 'chromium'
  await mobileFixture(page, android ? 'android' : 'ipados')
  await page.goto(origin + '/#/settings')
  await expect(page.locator('.app')).toHaveAttribute('data-form-factor', 'tablet')
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).click()
  const settings = page.getByRole('main', { name: extra.routeManageTitle })
  await settings.getByRole('button', { name: extra.customRouteAddTitle, exact: true }).click()
  const form = page.getByRole('main', { name: extra.customRouteAddTitle })
  await form.getByRole('tab', { name: extra.customRouteAddDrpy, exact: true }).click()
  await form.locator('input[type=file]').setInputFiles('resources/drpy/changzhang.js')
  await expect(form.getByText('changzhang.js', { exact: true })).toBeVisible()
  await form.getByRole('button', { name: extra.customRouteAdd, exact: true }).click()
  await settings.getByRole('button', { name: fmt(extra.customRouteViewNamed, { name: 'changzhang' }), exact: true }).click()
  await expect(page.locator('.route-site')).toContainText('厂长资源')
})

test('mobile imports a TVBox repository together with a CMS portal and opens the XML source', async ({ page, browserName }) => {
  const { files, playlist } = await mobileFixture(page, 'android')
  const input = 'https://custom.catalog.example.org/repo.json\r\nportal.example.org'
  await openSettings(page)
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).click()
  const settings = page.getByRole('main', { name: extra.routeManageTitle })
  await settings.getByRole('button', { name: extra.customRouteAddTitle, exact: true }).click()
  const form = page.getByRole('main', { name: extra.customRouteAddTitle })
  await expect(form.getByRole('tab')).toHaveText(['常规线路', 'DRPY 线路'])
  await form.getByRole('textbox', { name: extra.customRouteName, exact: true }).fill('混合线路')
  await form.getByLabel(extra.customRouteConfig).fill(input)
  const draft = await form.getByLabel(extra.customRouteConfig).inputValue()
  await form.getByRole('tab', { name: 'DRPY 线路', exact: true }).click()
  await expect(form.getByRole('button', { name: extra.drpyUploadFile, exact: true })).toBeVisible()
  await expect(form.getByRole('button', { name: extra.customRouteAdd, exact: true })).toBeDisabled()
  await form.getByRole('tab', { name: '常规线路', exact: true }).click()
  await expect(form.getByRole('textbox', { name: extra.customRouteName, exact: true })).toHaveValue('混合线路')
  await expect(form.getByLabel(extra.customRouteConfig)).toHaveValue(draft)
  await form.getByRole('button', { name: extra.customRouteAdd, exact: true }).click()
  await expect(settings.getByText(extra.routeAddedOff)).toBeVisible()
  await settings.getByRole('switch', { name: '混合线路', checked: false }).click()
  await expect(settings.getByRole('switch', { name: '混合线路', checked: true })).toBeVisible()
  await settings.getByRole('switch', { name: '内置第三方片源', checked: true }).click()
  await expect(settings.getByRole('switch', { name: '内置第三方片源', checked: false })).toBeVisible()
  await page.reload()
  await expect(settings).toBeVisible()
  const { list } = await page.evaluate(id => window.panda.data.sources(id, 1), work)
  expect(list.map(row => row.name).sort()).toEqual(['混合线路 · 2', '混合线路 · 仓库 HTTP 片源'])
  const source = list.find(row => row.name === '混合线路 · 2')!
  const playback = await page.evaluate(({ id, key }) => window.panda.data.playbackFrom(id, 1, key), { id: work, key: source.key })
  expect(playback).toMatchObject({ sourceKey: source.key, format: 'hls' })
  const segment = new URL(playlist.contents.split(/\r?\n/).find(line => line.startsWith(origin))!)
  expect(Buffer.from(segment.searchParams.get('u')!, 'base64url').toString('utf8')).toBe('https://xml.example.org/video.ts')
  expect(segment.searchParams.get('public')).toBe('1')
  const savedRoute = JSON.parse(files.get('custom-routes')!).routes[0] as { configText: string; enabled: boolean }
  expect(savedRoute.enabled).toBe(true)
  expect(savedRoute.configText.replace(/\r\n?/g, '\n')).toBe(input.replace(/\r\n?/g, '\n'))
})

test('mobile startup skips sources that return a catalogue and playlist but cannot deliver media', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const probed: string[] = []
  await page.route(origin + '/__panda/seg/test-token?*', route => {
    const url = new URL(route.request().url())
    const media = new URL(Buffer.from(url.searchParams.get('u')!, 'base64url').toString())
    probed.push(media.pathname)
    return media.pathname === '/c.mp4'
      ? route.fulfill({ body: castVideo, contentType: 'video/mp4' })
      : route.fulfill({ status: 503, body: 'Unavailable' })
  })
  await openSettings(page)
  const chosen = await page.evaluate(id => window.panda.data.playback(id, 1), work)
  expect(chosen.sourceKey).toBe('c')
  expect(probed).toEqual(expect.arrayContaining(['/a.mp4', '/c.mp4']))
})

test('mobile startup keeps trying after six failed lines and reuses the successful probe', async ({ page, browserName }) => {
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  sources.splice(0, sources.length, ...Array.from({ length: 7 }, (_, i) => {
    const key = 's' + (i + 1)
    return { key, name: key, api: 'https://' + key + '.fixture.example.org/vod', enabled: true,
      priority: i + 1, adPaths: [], fingerprints: [] }
  }))
  const probes: string[] = []
  await page.route('**/__panda/seg/**', route => {
    const url = new URL(route.request().url())
    const upstream = new URL(Buffer.from(url.searchParams.get('u')!, 'base64url').toString())
    probes.push(upstream.pathname)
    return upstream.pathname === '/s7.mp4'
      ? route.fulfill({ body: castVideo, contentType: 'video/mp4' })
      : route.fulfill({ status: 503 })
  })
  await openSettings(page)
  const result = await page.evaluate(async id => {
    const { list } = await window.panda.data.sources(id, 1)
    const results = await Promise.all([window.panda.data.playback(id, 1), window.panda.data.playback(id, 1)])
    const reused = await window.panda.data.playback(id, 1)
    return { count: list.length, keys: [...results, reused].map(playback => playback.sourceKey) }
  }, work)
  expect(result).toEqual({ count: 7, keys: ['s7', 's7', 's7'] })
  expect(probes).toHaveLength(7)
})

test('a slow default catalogue cannot block playback or change the requested episode', async ({ page, browserName }) => {
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  sources.pop()
  const slow = gate()
  const entered = gate()
  await page.route(origin + '/__panda/fetch', async route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.pathname.endsWith('/1001')) {
      return route.fulfill({ json: { id: '1001', title: '回归影片', type: 'tv', year: '2023', episodes_count: 3 } })
    }
    if (url.hostname.endsWith('.fixture.example.org') && url.pathname === '/vod') {
      const key = url.hostname[0]
      const numbers = key === 'b' ? ['第3集上', '第2集', '第1集'] : ['第1集', '第2集', '第3集']
      if (key === 'a') { entered.open(); await slow.wait }
      const entries = numbers.map(name => name + '$https://media.fixture.example.org/' + key + name[1] + '.mp4')
      return route.fulfill({ json: { list: [{ vod_id: '1', vod_name: '回归影片', vod_year: '2023',
        type_name: '电视剧', vod_play_from: 'fixture', vod_play_url: entries.join('#') }] } })
    }
    return route.fallback()
  })
  await openSettings(page)
  let url: string | undefined
  const pending = page.evaluate(id => window.panda.data.playback(id, 1), work)
    .then(result => {
      url = Buffer.from(new URL(result.url).searchParams.get('u')!, 'base64url').toString()
    })
  try {
    await entered.wait
    await expect.poll(() => url, { timeout: 5_000 }).toBe('https://media.fixture.example.org/b1.mp4')
  } finally { slow.open(); await pending }
})

test('mobile shows verified episodes while built-in DRPY loads, starts it and switches back while paused', async ({ page, browserName }) => {
  await checkBuiltinDrpySwitch(page, browserName === 'webkit' ? 'ios' : 'android')
})

test('iPad switches to an extensionless DRPY MP4 and preserves the paused position', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'iPadOS WebKit')
  await page.setViewportSize({ width: 1024, height: 768 })
  await checkBuiltinDrpySwitch(page, 'ipados')
})

async function checkBuiltinDrpySwitch(page: Page, platform: 'android' | 'ios' | 'ipados') {
  const host = await videoHost()
  page.once('close', host.close)
  const { files, sources } = await mobileFixture(page, platform, host.origin)
  sources.splice(1)
  const user = initialUserState()
  user.settings.muted = true
  files.set(primary, JSON.stringify(user))
  const title = gate()
  const media: string[] = []
  const formats = new Set<string | null>()
  let linesRequested = false
  await page.route(host.origin + '/__panda/seg/test-token?*', route => {
    const params = new URL(route.request().url()).searchParams
    media.push(Buffer.from(params.get('u')!, 'base64url').toString())
    formats.add(params.get('format'))
    return route.continue()
  })
  await page.route(host.origin + '/__panda/fetch', async route => {
    const upstream = new URL(route.request().postDataJSON().url)
    if (upstream.pathname.endsWith('/1001')) return route.fulfill({ json: {
      id: '1001', type: 'tv', title: '回归剧集', year: '2023', episodes_count: 4,
    } })
    if (upstream.hostname === 'a.fixture.example.org') return route.fulfill({ json: { list: [{
      vod_id: '1', vod_name: '回归剧集', vod_year: '2023', type_name: '电视剧', vod_play_from: 'fixture',
      vod_play_url: '第1集$https://media.fixture.example.org/1.mp4#第2集$https://media.fixture.example.org/2.mp4',
    }] } })
    if (upstream.hostname !== 'www.ikanpp.com') return route.fallback()
    if (upstream.pathname === '/search') return route.fulfill({ body: '<a href="/title/ik1001"><img alt="回归剧集"></a>' })
    if (upstream.pathname === '/title/ik1001') {
      await title.wait
      return route.fulfill({ body: '<h1>回归剧集</h1><title>回归剧集 (2023)</title>' })
    }
    if (upstream.pathname === '/api/lines') {
      linesRequested = true
      return route.fulfill({ json: { lines: [{ sourceId: 'official:s', sourceName: '4K极速',
        episodes: [1, 2, 3].map(number => ({ name: '第' + number + '集', url: '/api/play?line=official%3As&exact=1&ep=' + number })),
      }] } })
    }
    if (upstream.pathname === '/__fortress/play-session') return route.fulfill({
      headers: { 'x-upstream-headers': JSON.stringify({ 'set-cookie': 'play_session=fixture; Path=/' }) }, json: { ok: true },
    })
    if (upstream.pathname === '/api/play') return route.fulfill({ json: {
      url: 'https://media.fixture.example.org/official-' + upstream.searchParams.get('ep'), kind: 'mp4', line: 'official:s',
    } })
    return route.fallback()
  })
  const strip = page.getByRole('link', { name: /^第\d+集$/ })
  try {
    await page.goto(host.origin + '/#/detail/' + work)
    await expect(strip).toHaveCount(2)
    await expect.poll(() => linesRequested).toBe(true)
    expect(media).toEqual([])
  } finally { title.open() }
  await expect(strip).toHaveCount(3)
  const video = page.locator('.player__video')
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState)).toBeGreaterThanOrEqual(2)
  // This short fixture can already be inside the next-episode preload window on WebKit.
  expect(media[0]).toBe('https://media.fixture.example.org/official-1')
  const startup = media.filter(url => url !== 'https://media.fixture.example.org/official-2')
  expect([...new Set(startup)]).toEqual(['https://media.fixture.example.org/official-1'])
  expect([...formats]).toEqual([platform === 'android' ? null : 'mp4'])
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.5)
  await page.locator('.player__play').tap()
  await expect(video).toHaveJSProperty('paused', true)
  const position = await video.evaluate((v: HTMLVideoElement) => v.currentTime)
  const lines = await page.evaluate(id => window.panda.data.sources(id, 1), work)
  const official = lines.list.find(line => line.name.includes('爱看'))!
  expect(lines.current).toBe(official.key)
  for (const target of [lines.list.find(line => line.key === 'a')!, official]) {
    await page.getByRole('button', { name: extra.line, exact: true }).tap()
    await page.getByRole('menuitemradio', { name: target.name, exact: true }).tap()
    await expect.poll(() => page.evaluate(async key => (await window.panda.sources.metrics()).events.some(event =>
      event.stage === 'switch' && event.outcome === 'ready' && event.sourceKey === key), target.key), { timeout: 15000 }).toBe(true)
    expect(await page.evaluate(async id => (await window.panda.data.sources(id, 1)).current, work)).toBe(target.key)
    await expect(video).toHaveJSProperty('paused', true)
    expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(position, 1)
  }
  await page.getByRole('button', { name: extra.line, exact: true }).tap()
  await page.getByRole('menuitemradio', { name: 'a', exact: true }).tap()
  await expect.poll(() => page.evaluate(async id => (await window.panda.data.sources(id, 1)).current, work)).toBe('a')
  await strip.nth(1).tap()
  await expect.poll(() => page.evaluate(async id => (await window.panda.data.sources(id, 2)).current, work)).toBe('a')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
  await strip.nth(2).tap()
  await expect(page.locator('.player__error')).toContainText(extra.manualLineFailed)
  expect(media.some(url => url.endsWith('official-3'))).toBe(false)
  await page.getByRole('button', { name: extra.chooseLine, exact: true }).tap()
  await page.getByRole('menuitemradio', { name: extra.automaticLine, exact: true }).tap()
  await expect.poll(() => page.evaluate(async id => (await window.panda.data.sources(id, 3)).current, work)).toBe(official.key)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3)
}

test('mobile late catalogue responses extend the line menu and preserve the inline player', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const base = host.origin
  await mobileFixture(page, 'android', base)
  await page.route(`${base}/__panda/seg/*`, route => route.continue())
  const late = gate()
  const slow = gate()
  await page.route(base + '/__panda/fetch', async route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.pathname.endsWith('/1001')) return route.fulfill({ json: {
      id: '1001', title: '回归影片', type: 'tv', year: '2023', episodes_count: 3,
    } })
    if (!url.hostname.endsWith('.catalogue.example.org')) return route.fallback()
    const name = url.hostname.split('.')[0]
    if (name === 'late') await late.wait
    if (name === 'slow') { await slow.wait; return route.fulfill({ json: { list: [] } }) }
    return route.fulfill({ json: { list: [{
      vod_id: name, vod_name: '回归影片', vod_year: '2023', type_name: name === 'late' ? '电视剧' : '古装',
      vod_play_from: 'main', vod_play_url: Array.from({ length: 3 }, (_, i) =>
        `${name === 'early' ? '[1.7GB]Show.S01E0' + (i + 1) + '.mp4【4K】' : '第' + (i + 1) + '集'}$https://media.fixture.example.org/${name}${i + 1}.mp4`).join('#'),
    }] } })
  })
  await page.goto(base + '/#/settings')
  await expect(page.locator('.settings__body')).toBeVisible()
  await page.evaluate(async () => {
    const config = JSON.stringify({ sites: ['early', 'late', 'slow'].map(name => ({
      key: name, name, type: 1, api: `https://${name}.catalogue.example.org/api.php/provide/vod/`,
    })) })
    const { routes: [route] } = await window.panda.routes.add!('目录合并', config)
    await window.panda.routes.setEnabled(route.id, true)
    await window.panda.routes.setEnabled(null, false)
  })
  try {
    await openInlinePlayer(page, base)
    const video = page.locator('video')
    await video.evaluate(v => Reflect.set(v, 'catalogueNode', true))
    const before = await page.evaluate(id => window.panda.data.sources(id, 1), work)
    expect(before.list.map(source => source.name)).toEqual(['目录合并 · early'])
    // Release the network response before its production catalogue deadline.
    // WebKit's media preparation can outlast that deadline on a busy runner.
    late.open()
    await expect.poll(() => page.evaluate(async id => (await window.panda.data.sources(id, 1)).list.map(source => source.name).sort(), work),
      { timeout: 3_000 }).toEqual(['目录合并 · early', '目录合并 · late'])
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.5)
    await video.evaluate((v: HTMLVideoElement) => v.pause())
    const position = await video.evaluate((v: HTMLVideoElement) => v.currentTime)
    await page.getByRole('button', { name: extra.line, exact: true }).click()
    await expect(page.getByRole('menuitemradio', { name: '目录合并 · late', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    expect(await page.evaluate(async id => (await window.panda.data.sources(id, 1)).current, work)).toBe(before.current)
    expect(await video.evaluate(v => Reflect.get(v, 'catalogueNode'))).toBe(true)
    await expect(video).toHaveJSProperty('paused', true)
    expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(position, 1)
  } finally { late.open(); slow.open() }
})

test('Android plugin settings show a plain cloud management button and isolate provider login states', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android native login protocol')
  const { files } = await mobileFixture(page, 'android')
  const accounts = new Set<string>()
  const actions: string[] = []
  let approved = false
  let shareCloud = false
  const providerName = (id: string) => id === 'quark' ? '夸克网盘' : id === 'baidu' ? '百度网盘' : id
  await page.route(origin + '/__panda/spider/*', async route => {
    const operation = new URL(route.request().url()).pathname.split('/').at(-1)!
    const payload = route.request().postDataJSON() as { scope: string; scopes: string[]; provider: string; spec: unknown; shareCloud: boolean }
    if (operation === 'review') return route.fulfill({ json: { scope: payload.scope, spec: payload.spec, sha256: 'a'.repeat(64), approved, shareCloud } })
    if (operation === 'approve') {
      shareCloud = payload.shareCloud
      approved = true
      return route.fulfill({ json: {} })
    }
    if (operation === 'configure') return route.fulfill({ json: {} })
    if (operation === 'cloud-state') return route.fulfill({ json: { states: Object.fromEntries(payload.scopes.map(scope => [scope,
      CLOUD_DRIVE_PROVIDERS.map(provider => ({ provider, name: providerName(provider), loggedIn: accounts.has(provider), supported: provider !== 'alipan', browserLogin: true, credentialKind: 'Cookie' })),
    ])) } })
    if (operation.startsWith('cloud-')) {
      expect(approved).toBe(true)
      actions.push(operation + ':' + payload.provider)
      if (operation === 'cloud-save') accounts.add(payload.provider)
      if (operation === 'cloud-logout') accounts.delete(payload.provider)
      return route.fulfill({ json: {} })
    }
    return route.fulfill({ status: 400, json: { error: 'Unexpected native operation' } })
  })
  await openSettings(page)
  await page.evaluate(async () => {
    await window.panda.routes.add!('网盘仓库', JSON.stringify({ spider: 'https://box.example.org/plugin.jar', sites: [
      { key: 'cloud', name: '木偶网盘', type: 3, api: 'csp_AiNewMuOuGuard' },
      { key: 'config', name: '配置中心', type: 3, api: 'csp_PanConfigGuard', searchable: 0 },
    ] }))
  })
  await page.reload()
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).click()
  await page.getByRole('main').getByRole('button', { name: '查看「网盘仓库」', exact: true }).click()
  const detail = page.getByRole('main', { name: extra.customRouteDetail })
  await expectInsetGlass(detail.getByRole('button', { name: extra.tvBoxPlugins, exact: true }))
  await expectInsetGlass(detail.getByRole('button', { name: extra.customRouteEdit, exact: true }))
  await page.getByRole('main').getByRole('button', { name: extra.tvBoxPlugins, exact: true }).click()
  const plugins = page.getByRole('main', { name: extra.tvBoxPlugins })
  await expect(plugins.getByText(extra.tvBoxPluginStatus + extra.tvBoxPending, { exact: true })).toBeVisible()
  await expect(plugins.getByLabel(extra.tvBoxPluginSource)).toHaveValue('https://box.example.org/plugin.jar')
  await expect(plugins.getByLabel(extra.tvBoxFingerprint)).toHaveValue('a'.repeat(64))
  await plugins.getByRole('button', { name: extra.tvBoxApprove, exact: true }).click()
  await expect(plugins.getByText(extra.tvBoxPluginStatus + extra.tvBoxApproved, { exact: true })).toBeVisible()
  expect(shareCloud).toBe(false)
  await plugins.getByRole('button', { name: extra.tvBoxAllowCloud, exact: true }).click()
  await expect(plugins.getByRole('button', { name: extra.tvBoxRevokeCloud })).toBeVisible()
  expect(shareCloud).toBe(true)
  const management = plugins.locator('.setrow').filter({ has: page.getByText(extra.cloudDriveLogin, { exact: true }) })
  expect((await management.textContent())?.replace(/\s/g, '')).toBe(extra.cloudDriveLogin + extra.cloudDriveManage)
  await management.getByRole('button', { name: extra.cloudDriveManage, exact: true }).click()
  const manager = page.getByRole('main', { name: extra.cloudDriveLogin })
  const quark = manager.locator('.cloud-drives__row').filter({ hasText: '夸克网盘' })
  const baidu = manager.locator('.cloud-drives__row').filter({ hasText: '百度网盘' })
  const alipan = manager.locator('.cloud-drives__row').filter({ hasText: 'alipan' })
  await expect(alipan.locator('.cloud-drives__status')).toHaveText(extra.cloudDriveUnsupported)
  await expect(alipan.getByRole('button', { name: 'alipan' + extra.cloudDriveLogIn, exact: true })).toBeDisabled()
  await expect(quark.locator('.cloud-drives__status')).toHaveText(extra.cloudDriveLoggedOut)
  await quark.getByRole('button', { name: '夸克网盘' + extra.cloudDriveLogIn, exact: true }).click()
  expect(actions).toContain('cloud-login:quark')
  await expect(quark.locator('.cloud-drives__status')).toHaveText(extra.cloudDriveLoggedOut)
  await quark.getByRole('button', { name: '夸克网盘' + extra.cloudDriveCredential, exact: true }).click()
  const credentials = page.getByRole('dialog', { name: '夸克网盘' + extra.cloudDriveCredential, exact: true })
  await expect(credentials.locator('textarea')).toBeVisible()
  await expect(credentials.locator('textarea')).toBeFocused()
  await credentials.locator('textarea').fill('__pus=cancelled-account')
  await credentials.getByRole('button', { name: '取消', exact: true }).click()
  await expect(credentials).toHaveCount(0)
  await expect(manager).toBeVisible()
  await expect(quark.getByRole('button', { name: '夸克网盘' + extra.cloudDriveCredential, exact: true })).toBeFocused()
  expect(actions).not.toContain('cloud-save:quark')
  await quark.getByRole('button', { name: '夸克网盘' + extra.cloudDriveCredential, exact: true }).click()
  await expect(credentials.locator('textarea')).toHaveValue('')
  expect(await page.evaluate(() => window.__pandaHandleBack!())).toBe('handled')
  await expect(credentials).toHaveCount(0)
  await expect(manager).toBeVisible()
  await quark.getByRole('button', { name: '夸克网盘' + extra.cloudDriveCredential, exact: true }).click()
  await credentials.locator('textarea').fill('__pus=fixture-account')
  await credentials.getByRole('button', { name: extra.cloudDriveSave, exact: true }).click()
  await expect(credentials).toHaveCount(0)
  await expect(quark.locator('.cloud-drives__status')).toHaveText(extra.cloudDriveLoggedIn)
  await expect(baidu.locator('.cloud-drives__status')).toHaveText(extra.cloudDriveLoggedOut)
  expect(files.get('custom-routes')).not.toContain('fixture-account')
  await quark.getByRole('button', { name: extra.cloudDriveLogOut, exact: true }).click()
  await expect(quark.locator('.cloud-drives__status')).toHaveText(extra.cloudDriveLoggedOut)
  await manager.getByRole('button', { name: '返回', exact: true }).click()
  await expect(plugins.getByText(extra.tvBoxPluginStatus + extra.tvBoxApproved, { exact: true })).toBeVisible()
  await plugins.getByRole('button', { name: extra.tvBoxRevokeCloud }).click()
  await expect(plugins.getByRole('button', { name: extra.tvBoxAllowCloud })).toBeVisible()
  expect(shareCloud).toBe(false)
})

test('iOS manages built-in DRPY, imports self-authored JS from Add and plays while built-ins are disabled', async ({ page }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const base = host.origin
  const { files } = await mobileFixture(page, 'ios', base)
  const user = initialUserState()
  user.settings.muted = true
  files.set(primary, JSON.stringify(user))
  await page.route(base + '/__panda/seg/test-token?*', route => route.continue())
  const script = [
    'var rule = {',
    "  title: '苹果测试站', host: 'https://drpy.fixture.example.org',",
    "  class_name: '电影', class_url: 'movie', searchUrl: '/search?q=**',",
    "  搜索: async function(input, ctx) { return { page: 1, pagecount: 1, list: [{ vod_id: '1', vod_name: '回归影片' }] }; },",
    "  二级: async function(input, ctx) { return { vod_id: '1', vod_name: '回归影片', vod_year: '2023', type_name: '电影', vod_play_from: 'DRPY 官方', vod_play_url: '正片$entry' }; },",
    "  lazy: async function(input, ctx) { return { parse: 0, url: 'https://media.fixture.example.org/a.mp4' }; },",
    '};',
  ].join('\r\n')
  const builtInLine = '内置 DRPY 线路'
  await page.goto(base + '/#/settings')
  await expect(page.locator('.settings__body')).toBeVisible()
  expect(await page.evaluate(() => ({
    add: typeof window.panda.routes.add,
    plugins: typeof window.panda.routes.plugins,
    cloud: typeof window.panda.routes.cloudDrives,
    drpy: typeof window.panda.drpy.upload,
  }))).toEqual({ add: 'function', plugins: 'undefined', cloud: 'undefined', drpy: 'function' })
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).click()
  const settings = page.getByRole('main', { name: extra.routeManageTitle })
  await expect(settings.getByRole('button', { name: '查看「内置第三方片源」', exact: true })).toBeVisible()
  expect(extra.drpyLine).toBe(builtInLine)
  await expect(settings.getByRole('button', { name: extra.customRouteAddTitle, exact: true })).toBeVisible()
  const listRows = settings.locator('.route-entry')
  await expect(listRows.first()).toContainText(extra.customRouteAddDrpy)
  const drpyRow = listRows.filter({ hasText: extra.customRouteAddDrpy })
  await expect(drpyRow.getByRole('switch', { name: builtInLine })).toBeChecked()
  await drpyRow.getByRole('button', { name: fmt(extra.customRouteViewNamed, { name: builtInLine }), exact: true }).click()
  const drpyView = page.getByRole('main', { name: extra.drpyViewTitle })
  await expect(drpyView.getByRole('switch', { name: extra.routeSwitchGroup })).toBeChecked()
  await expect(drpyView.locator('textarea, input')).toHaveCount(0)
  await expect(drpyView.locator('.route-site')).toHaveCount(1)
  const builtInSites = await page.evaluate(async () => (await window.panda.drpy.get()).groups
    .filter(group => group.kind === 'builtin').flatMap(group => group.sites.map(site => ({ name: site.name, host: site.host }))))
  for (const site of builtInSites) {
    await expect(drpyView.getByRole('switch', { name: site.name, exact: true })).toBeChecked()
    await expect(drpyView).toContainText(site.name)
    if (site.host) await expect(drpyView).not.toContainText(site.host)
  }
  expect(JSON.parse(files.get('default-drpy-v1')!).version).toBe(drpyRules.version + 1)
  await drpyView.getByRole('button', { name: '返回', exact: true }).click()
  await expect(settings).toBeVisible()

  const openAdd = () => settings.getByRole('button', { name: extra.customRouteAddTitle, exact: true }).click()
  await openAdd()
  const addPage = page.getByRole('main', { name: extra.customRouteAddTitle })
  await expect(addPage.getByRole('tab')).toHaveText(['常规线路', 'DRPY 线路'])
  await addPage.getByRole('tab', { name: extra.customRouteAddDrpy, exact: true }).click()
  await expect(addPage.locator('textarea:visible')).toHaveCount(0)
  await expect(addPage.getByRole('textbox', { name: extra.drpyConfigName })).toBeVisible()
  await expect(addPage.getByText(extra.drpyUploadIntro, { exact: true })).toHaveCount(0)
  await expect(addPage.getByText(extra.drpyFileHint, { exact: true })).toHaveCount(0)
  const address = addPage.getByRole('textbox', { name: extra.drpyRemoteInput, exact: true })
  await expect(address).toHaveAttribute('placeholder', extra.drpyRemoteHint)
  const uploadButton = addPage.getByRole('button', { name: extra.drpyUploadFile, exact: true })
  await expect(uploadButton).toBeVisible()
  await expect(uploadButton).toBeEnabled()
  const uploadBox = await uploadButton.boundingBox()
  const addressBox = await address.boundingBox()
  expect(uploadBox!.y + uploadBox!.height).toBeLessThanOrEqual(addressBox!.y)
  const dialogBox = await addPage.boundingBox()
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0)
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(391)
  expect(await addPage.locator('.route-settings__body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expect(settings).toBeVisible()
  await openAdd()
  await addPage.getByRole('tab', { name: extra.customRouteAddDrpy, exact: true }).click()
  await addPage.locator('input[type=file]').setInputFiles({
    name: 'ios-drpy.js', mimeType: 'text/javascript', buffer: Buffer.from(script),
  })
  await expect(addPage.getByText('ios-drpy.js', { exact: true })).toBeVisible()
  await expect(address).toHaveValue('')
  await addPage.getByRole('button', { name: extra.routeDiscardFile }).click()
  await expect(addPage.getByText('ios-drpy.js', { exact: true })).toHaveCount(0)
  await expect(address).toBeEnabled()
  await expect(addPage.getByRole('button', { name: extra.customRouteAdd, exact: true })).toBeDisabled()
  await addPage.locator('input[type=file]').setInputFiles({
    name: 'ios-drpy.js', mimeType: 'text/javascript', buffer: Buffer.from(script),
  })
  await expect(addPage.getByText('ios-drpy.js', { exact: true })).toBeVisible()
  await addPage.getByRole('button', { name: extra.customRouteAdd, exact: true }).click()
  await expect(settings).toBeVisible()

  const userRow = settings.locator('.route-entry').filter({ hasText: 'ios-drpy' })
  await expect(userRow).toBeVisible()
  await expect(userRow.getByRole('switch', { name: 'ios-drpy' })).toBeChecked()
  const groupState = () => page.evaluate(async () => {
    const snapshot = await window.panda.drpy.get()
    return { enabled: snapshot.enabled, group: snapshot.groups.find(group => group.name === 'ios-drpy')?.enabled }
  })
  const groupToggle = userRow.getByRole('switch', { name: 'ios-drpy' })
  await groupToggle.click()
  await expect(groupToggle).not.toBeChecked()
  await expect.poll(groupState).toEqual({ enabled: true, group: false })
  await groupToggle.click()
  await expect(groupToggle).toBeChecked()
  await expect.poll(groupState).toEqual({ enabled: true, group: true })
  await userRow.getByRole('button', { name: fmt(extra.customRouteViewNamed, { name: 'ios-drpy' }), exact: true }).click()
  const detail = page.getByRole('main', { name: extra.drpyDetailTitle })
  await expect(detail.getByRole('heading', { name: 'ios-drpy', exact: true })).toBeVisible()
  await expect(detail.getByRole('switch', { name: extra.routeSwitchGroup })).toBeChecked()
  await expect(detail.getByLabel(extra.drpyConfigText)).toBeHidden()
  await detail.getByText(extra.routeConfigDetails).click()
  await expect(detail.getByLabel(extra.drpyConfigText)).toHaveValue(script.replace(/\r\n?/g, '\n'))
  const siteToggle = detail.getByRole('switch', { name: '苹果测试站' })
  await siteToggle.click()
  await expect(siteToggle).not.toBeChecked()
  await expect(detail.getByText(extra.routeChooseSite)).toBeVisible()
  await siteToggle.click()
  await expect(siteToggle).toBeChecked()
  await detail.getByRole('button', { name: '返回', exact: true }).click()
  await expect(settings).toBeVisible()
  expect(files.get('drpy-routes')).toContain('苹果测试站')
  expect(files.get('custom-routes')).toBeUndefined()

  await settings.getByRole('switch', { name: builtInLine }).click()
  await expect(settings.getByRole('switch', { name: builtInLine })).not.toBeChecked()
  await expect.poll(groupState).toEqual({ enabled: false, group: true })
  await expect(userRow.getByRole('switch', { name: 'ios-drpy' })).toBeChecked()

  await page.evaluate(() => window.panda.routes.setEnabled(null, false))
  const choices = await page.evaluate(id => window.panda.data.sources(id, 1), work)
  const names = choices.list.map(choice => choice.name)
  expect(names).toContain('ios-drpy')
  expect(names).not.toContain('爱看（官方）')
  await openInlinePlayer(page, base)
  const video = page.locator('video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(0.5)
  await expect(page.locator('.player__error')).toBeHidden()
})

test('mobile detail keeps verified episode counts while late file directories arrive and shows completion metadata', async ({ page, browserName }) => {
  await mobileFixture(page, 'android')
  const late = gate()
  let normalCount = 1
  await page.route(origin + '/__panda/fetch', async route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.pathname.endsWith('/1001')) return route.fulfill({ json: { id: '1001', title: '回归影片', type: 'tv', year: '2023', episodes_count: 50 } })
    if (!url.hostname.endsWith('.episodes.example.org')) return route.fallback()
    const key = url.hostname.split('.')[0]
    if (key === 'late') await late.wait
    return route.fulfill({ json: { list: [{ vod_id: key, vod_name: '回归影片', vod_year: '2023', type_name: '电视剧', vod_play_from: '普通',
      vod_play_url: Array.from({ length: key === 'late' ? 26 : normalCount }, (_, i) => `${key === 'late' ? 'Show.S01E' + (i + 1) + '.2160p.mp4【4K】' : '第' + (i + 1) + '集'}$https://media.example.org/${i + 1}.mp4`).join('#'),
    }] } })
  })
  await openSettings(page)
  await page.evaluate(async () => {
    const { routes: [route] } = await window.panda.routes.add!('集数核对', JSON.stringify({ sites: ['normal', 'late'].map(key => ({
      key, name: key, type: 1, api: `https://${key}.episodes.example.org/vod`,
    })) }))
    await window.panda.routes.setEnabled(route.id, true)
    await window.panda.routes.setEnabled(null, false)
  })
  try {
    await page.goto(origin + '/#/detail/' + work)
    await expect(page.getByText('1/50集', { exact: true })).toBeVisible()
    await expect(page.locator('.watch-head__meta')).toContainText('连载中')
    normalCount = 24
    await page.reload()
    await expect(page.getByText('24/50集', { exact: true })).toBeVisible()
    await expect(page.locator('.watch-head__meta')).toContainText('连载中')
    late.open()
    await expect.poll(() => page.evaluate(async id => (await window.panda.data.sources(id, 1)).list.length, work)).toBe(2)
    await expect(page.getByText('24/50集', { exact: true })).toBeVisible()
    const availability = await page.evaluate(id => window.panda.data.availability(id), work)
    expect(availability.episodes).toBe(24)
    await page.reload()
    await expect(page.getByText('24/50集', { exact: true })).toBeVisible()
    await expect(page.locator('.watch-head__meta')).toContainText('连载中')
    normalCount = 50
    await page.reload()
    await expect(page.getByText('50/50集', { exact: true })).toBeVisible()
    await expect(page.locator('.watch-head__meta')).toContainText('已完结')
  } finally { late.open() }
})

test('route manager returns to the video after opening from a missing source', async ({ page, browserName }) => {
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  sources.splice(1)
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    return url.hostname === 'a.fixture.example.org' ? route.fulfill({ status: 503 }) : route.fallback()
  })
  await openInlinePlayer(page)
  await expectMintAction(page.locator('.player__recovery .btn--primary'))
  await page.getByRole('button', { name: extra.sourceManage }).tap()
  await expect(page.getByRole('main', { name: extra.routeManageTitle })).toBeVisible()
  await page.getByRole('button', { name: '返回', exact: true }).tap()
  await expect(page).toHaveURL(origin + '/#/detail/' + work)
  await expect(page.locator('.player__video')).toBeAttached()
})

test('mobile playback refreshes a stale URL in the background and resumes after a long pause', async ({ page, browserName }) => {
  const host = await videoHost(castVideo, async url => !url.searchParams.has('expired'))
  page.once('close', host.close)
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1)
  let phase: 'initial' | 'down' | 'renewed' = 'initial'
  let catalogueReads = 0
  await page.route(host.origin + '/__panda/seg/test-token?*', route => route.continue())
  await page.route(host.origin + '/__panda/fetch', route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.hostname !== 'a.fixture.example.org') return route.fallback()
    catalogueReads++
    if (phase === 'down') return route.fulfill({ status: 503 })
    return route.fulfill({ json: { list: [{
      vod_id: '1', vod_name: '回归影片', vod_year: '2023', type_name: '电影', vod_play_from: 'fixture',
      vod_play_url: '正片$https://media.fixture.example.org/' + phase + '.mp4',
    }] } })
  })
  await openInlinePlayer(page, host.origin)
  const video = page.locator('.player__video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 12_000 }).toBeGreaterThanOrEqual(2)
  if (await video.evaluate((v: HTMLVideoElement) => v.paused)) await page.locator('.player__bigplay').tap()
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 9 })
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(9.2)
  const readsBeforeExpiry = catalogueReads
  await page.evaluate(() => {
    let bytes = 0
    window.panda.data.mediaTransferBytes = async () => bytes
    setInterval(() => { bytes += 128 * 1024 }, 200)
  })
  phase = 'down'
  // Resume a paused element with an expired address and let it emit a real MediaError.
  await video.evaluate((v: HTMLVideoElement) => { v.pause(); v.src = '/__panda/seg/test-token?expired'; void v.play().catch(() => {}) })
  await expect.poll(() => catalogueReads, { timeout: 12_000 }).toBeGreaterThan(readsBeforeExpiry)
  await expect(page.locator('.player')).toHaveAttribute('data-auto-recovery', '')
  await expect(page.locator('.player__error')).toHaveCount(0)
  await expect(page.locator('.player__network-rate')).toBeVisible({ timeout: 5_000 })
  phase = 'renewed'
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => {
    const encoded = v.src && new URL(v.src).searchParams.get('u')
    return encoded ? atob(encoded.replace(/-/g, '+').replace(/_/g, '/')) : ''
  }), { timeout: 12_000 }).toContain('/renewed.mp4')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.seeking && v.readyState >= 2 && v.currentTime >= 9)).toBe(true)
  if (await video.evaluate((v: HTMLVideoElement) => v.paused)) await page.locator('.player__bigplay').tap()
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(10)
  await expect(page.locator('.player__error')).toHaveCount(0)
})

test('mobile explicit retry reloads a catalogue after its upstream recovers', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const origin = host.origin
  const { sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', origin)
  await page.setViewportSize({ width: 320, height: 600 })
  await page.route(`${origin}/__panda/seg/test-token?*`, route => route.continue())
  sources.splice(1)
  let unavailable = true
  let catalogueReads = 0
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.hostname === 'a.fixture.example.org') {
      catalogueReads++
      if (unavailable) return route.fulfill({ status: 503 })
    }
    return route.fallback()
  })
  await openInlinePlayer(page, origin)
  const error = page.locator('.player__error')
  await expect(error.getByText(extra.sourceUnavailable, { exact: true })).toBeVisible()
  await expect(page.locator('.player__bottom')).toBeHidden()
  const retry = error.getByRole('button', { name: '重试', exact: true })
  await expect(retry).toBeInViewport({ ratio: 1 })
  const before = catalogueReads
  unavailable = false
  await retry.tap()
  await expect(page.locator('.player__bottom')).toBeVisible()
  const video = page.locator('video')
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState), { timeout: 12_000 }).toBeGreaterThanOrEqual(2)
  if (await video.evaluate((element: HTMLVideoElement) => element.paused)) await page.locator('.player__bigplay').tap()
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 12_000 }).toBeGreaterThan(0)
  expect(catalogueReads).toBeGreaterThan(before)
})

test('Android recovers an imported JAR line when its first native media probe fails', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android native JAR transport')
  await page.addInitScript(() => { Reflect.deleteProperty(AbortSignal, 'timeout') })
  const host = await videoHost()
  page.once('close', host.close)
  const origin = host.origin
  await mobileFixture(page, 'android', origin)
  let players = 0
  let probes = 0
  const fingerprint = 'a'.repeat(64)
  await page.route(origin + '/__panda/spider/*', route => {
    if (route.request().url().endsWith('/review')) return route.fulfill({ json: { sha256: fingerprint, approved: false } })
    if (route.request().url().endsWith('/approve')) return route.fulfill({ json: {} })
    const { call } = route.request().postDataJSON() as { call?: { action: string } }
    if (!call) return route.fulfill({ json: {} })
    const player = call.action === 'player'
    if (player) players++
    const row = { vod_id: 'native-film', vod_name: '回归影片', vod_year: '2023', type_name: '电影',
      ...(call.action === 'detail' ? { vod_play_from: 'native', vod_play_url: '正片$opaque-native-id' } : {}) }
    return route.fulfill({ json: { nativeMedia: player, text: JSON.stringify(player
      ? { url: '/__panda/spider/media/12345678-1234-1234-1234-123456789abc', type: 'mp4', parse: 0 }
      : { list: [row] }) } })
  })
  await page.route(origin + '/__panda/seg/test-token?*', route => {
    if (++probes === 1) return route.fulfill({ status: 502 })
    return route.continue()
  })
  await page.goto(origin + '/#/settings')
  await expectSettingsReady(page)
  const reviewed = await page.evaluate(async () => {
    const result = await window.panda.routes.add!('Native', JSON.stringify({ spider: 'https://box.fixture.example.org/plugin.jar',
      sites: [{ key: 'native', name: 'Native', type: 3, api: 'csp_Native' }] }))
    const id = result.routes[0]!.id
    const [plugin] = await window.panda.routes.plugins!(id)
    await window.panda.routes.approvePlugin!(id, plugin!)
    await window.panda.routes.setEnabled(id, true)
    await window.panda.routes.setEnabled(null, false)
    location.hash = '#/detail/db-1001'
    return plugin?.sha256
  })
  expect(reviewed).toBe(fingerprint)
  await expect.poll(() => page.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime), { timeout: 12_000 }).toBeGreaterThan(0)
  expect(players).toBeGreaterThan(1)
  expect(probes).toBeGreaterThan(1)
  await expect(page.locator('.player__error')).toBeHidden()
})

test('mobile startup gives a playable higher quality source time to match the requested quality', async ({ page, browserName }) => {
  const { playlist } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const media = 'https://media.fixture.example.org'
  playlist.manifests.set(media + '/b.m3u8', [
    '#EXTM3U', '#EXT-X-STREAM-INF:BANDWIDTH=1000000,RESOLUTION=1920x1080', 'b-hd.m3u8',
  ].join('\r\n'))
  playlist.manifests.set(media + '/b-hd.m3u8', '#EXTM3U\r\n#EXT-X-TARGETDURATION:30\r\n#EXTINF:30,\r\nb-hd.mp4\r\n#EXT-X-ENDLIST\r\n')
  await page.route(origin + '/__panda/seg/test-token?*', async route => {
    const url = new URL(route.request().url())
    const upstream = new URL(Buffer.from(url.searchParams.get('u')!, 'base64url').toString())
    if (upstream.pathname === '/b-hd.mp4') await new Promise(resolve => setTimeout(resolve, 120))
    await route.fulfill({ body: castVideo, contentType: 'video/mp4' })
  })
  await openSettings(page)
  const chosen = await page.evaluate(id => window.panda.data.playback(id, 1), work)
  expect(chosen).toMatchObject({ sourceKey: 'b', quality: '1080P' })
})

test('mobile playback honors the 4K preference when a 4K source is available', async ({ page, browserName }) => {
  const { playlist } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const media = 'https://media.fixture.example.org'
  playlist.manifests.set(media + '/b.m3u8', [
    '#EXTM3U',
    '#EXT-X-STREAM-INF:BANDWIDTH=10000000,RESOLUTION=3840x2160',
    'b-4k.m3u8',
    '#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080',
    'b-hd.m3u8',
  ].join('\r\n'))
  playlist.manifests.set(media + '/b-4k.m3u8', '#EXTM3U\r\n#EXT-X-TARGETDURATION:30\r\n#EXTINF:30,\r\nb-4k.mp4\r\n#EXT-X-ENDLIST\r\n')
  playlist.manifests.set(media + '/b-hd.m3u8', '#EXTM3U\r\n#EXT-X-TARGETDURATION:30\r\n#EXTINF:30,\r\nb-hd.mp4\r\n#EXT-X-ENDLIST\r\n')
  await page.route(origin + '/__panda/fetch', async route => {
    const payload = route.request().postDataJSON() as { url: string }
    const upstream = new URL(payload.url)
    if (upstream.href === media + '/b-4k.m3u8') await new Promise(resolve => setTimeout(resolve, 180))
    await route.fallback()
  })
  await openSettings(page)
  await page.locator('.settings .select').first().tap()
  await page.getByRole('menuitemradio', { name: '4K' }).tap()
  await expect(page.locator('.settings .select').first()).toHaveText('4K')
  const saved = await page.evaluate(async () => (await window.panda.user.get()).settings.quality)
  expect(saved).toBe('4K')
  await page.reload()
  await expectSettingsReady(page)
  await expect(page.locator('.settings .select').first()).toHaveText('4K')
  expect(await page.evaluate(async () => (await window.panda.user.get()).settings.quality)).toBe('4K')
  const playback = await page.evaluate(id => window.panda.data.playback(id, 1, '4K'), work)
  expect(playback).toMatchObject({ sourceKey: 'b', quality: '4K' })
})

test('personal route details show latency tests for their saved sources', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  const route = await page.evaluate(async () => {
    const result = await window.panda.routes.add!('自定义测试线路', JSON.stringify({ sites: [
      { type: 1, name: '测试站点', api: 'https://custom.catalog.example.org/vod' },
    ] }))
    await window.panda.routes.setEnabled(result.routes[0]!.id, true)
    return result.routes[0]!
  })
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).tap()
  const manager = page.getByRole('main')
  await manager.getByRole('button', { name: '查看「自定义测试线路」' }).tap()
  const testButton = manager.getByRole('button', { name: extra.routeTestHint })
  const actions = manager.locator('.route-bottom__actions')
  const edit = actions.getByRole('button', { name: extra.customRouteEdit })
  await expectInsetGlass(edit)
  await expect(edit).toHaveCSS('color', 'rgb(193, 255, 225)')
  const row = (await actions.boundingBox())!
  const box = (await edit.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(48)
  if (browserName === 'chromium') {
    const plugins = actions.getByRole('button', { name: extra.tvBoxPlugins })
    await expectInsetGlass(plugins)
    const other = (await plugins.boundingBox())!
    expect(other.y).toBeCloseTo(box.y, 0)
    expect(other.width).toBeCloseTo(box.width, 0)
    expect(box.x - other.x - other.width).toBeGreaterThanOrEqual(8)
  } else expect(box.width).toBeCloseTo(row.width, 0)
  await testButton.tap()
  await expect(manager.locator('.route-test')).toContainText('1 个已连通')
  await expect(manager.getByText(/\d+ ms/)).toBeVisible()
  expect(route.sources).toHaveLength(1)
})

test('mobile startup falls back when a successful HLS video probe has no audio playlist', async ({ page, browserName }) => {
  const { playlist } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const media = 'https://media.fixture.example.org'
  const audioRequests: string[] = []
  playlist.manifests.set(media + '/b.m3u8', [
    '#EXTM3U',
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="Stereo",DEFAULT=YES,AUTOSELECT=YES,URI="missing-audio.m3u8"',
    '#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1920x1080,AUDIO="a"',
    'video/list.m3u8',
  ].join('\r\n'))
  playlist.manifests.set(media + '/video/list.m3u8', '#EXTM3U\r\n#EXT-X-TARGETDURATION:10\r\n#EXTINF:10,\r\nfast.ts\r\n#EXT-X-ENDLIST\r\n')
  page.on('request', request => {
    if (request.url() !== origin + '/__panda/fetch') return
    const { url } = request.postDataJSON() as { url: string }
    if (url === media + '/missing-audio.m3u8') audioRequests.push(url)
  })
  await page.route('**/__panda/seg/**', async route => {
    const url = new URL(route.request().url())
    const upstream = new URL(Buffer.from(url.searchParams.get('u')!, 'base64url').toString())
    if (upstream.pathname === '/a.mp4') return route.fulfill({ status: 404 })
    if (upstream.pathname === '/fast.ts') return route.fulfill({ body: Buffer.alloc(1880, 0x47), contentType: 'video/mp2t' })
    if (upstream.pathname === '/c.mp4') await new Promise(resolve => setTimeout(resolve, 800))
    return route.fulfill({ body: castVideo, contentType: 'video/mp4' })
  })
  await openSettings(page)
  const chosen = await page.evaluate(id => window.panda.data.playback(id, 1), work)
  expect(chosen).toMatchObject({ sourceKey: 'c', format: 'mp4' })
  expect(audioRequests).toHaveLength(1)
})

test('relative CMS media uses the redirected response that supplied its playback fields', async ({ page, browserName }) => {
  await mobileFixture(page, 'android')
  const originApi = 'https://redirect.example.org'
  const cases = [
    { path: '/search-only', expected: 'https://search.example.org/catalog/search.mp4' },
    { path: '/metadata-detail', expected: 'https://search.example.org/catalog/search.mp4' },
    { path: '/playback-detail', expected: 'https://detail.example.org/videos/detail.mp4' },
  ]
  const details: string[] = []
  await page.route(origin + '/__panda/fetch', route => {
    const upstream = new URL((route.request().postDataJSON() as { url: string }).url)
    if (upstream.origin !== originApi) return route.fallback()
    const isDetail = upstream.searchParams.has('ids')
    if (isDetail) details.push(upstream.pathname)
    const row = { vod_id: '1', vod_name: '回归影片' }
    const playback = isDetail && upstream.pathname === '/playback-detail'
      ? { vod_play_from: 'detail', vod_play_url: '正片$detail.mp4' }
      : isDetail ? { vod_play_from: 'unused', vod_play_url: '' }
      : { vod_play_from: 'search', vod_play_url: '正片$search.mp4' }
    const metadata = isDetail || upstream.pathname === '/search-only' ? { vod_year: '2023' } : {}
    return route.fulfill({
      headers: { 'X-Upstream-Url': isDetail ? 'https://detail.example.org/videos/cms.php' : 'https://search.example.org/catalog/cms.php' },
      json: { list: [{ ...row, ...metadata, ...playback }] },
    })
  })
  await openSettings(page)
  const actual = await page.evaluate(async ({ id, api, paths }) => {
    const config = JSON.stringify({ sites: paths.map(path => ({ name: path, type: 1, api: api + path })) })
    const { routes: [route] } = await window.panda.routes.add!('重定向回归', config)
    await window.panda.routes.setEnabled(route!.id, true)
    await window.panda.routes.setEnabled(null, false)
    const { list } = await window.panda.data.sources(id, 1)
    const urls: string[] = []
    for (const path of paths) {
      const source = list.find(value => value.name === '重定向回归 · ' + path)!
      const chosen = await window.panda.data.playbackFrom(id, 1, source.key)
      urls.push(new URL(chosen.url).searchParams.get('u')!)
    }
    return urls
  }, { id: work, api: originApi, paths: cases.map(value => value.path) })
  expect(actual.map(value => Buffer.from(value, 'base64url').toString())).toEqual(cases.map(value => value.expected))
  expect([...new Set(details)].sort()).toEqual(['/metadata-detail', '/playback-detail'])
})

test('built-in HLS preserves the chosen variant with its separate audio playlist', async ({ page, browserName }) => {
  const { playlist } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const source = 'https://media.fixture.example.org'
  playlist.manifests.set(source + '/b.m3u8', [
    '#EXTM3U',
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="Stereo",DEFAULT=YES,AUTOSELECT=YES,URI="audio/list.m3u8"',
    '#EXT-X-STREAM-INF:BANDWIDTH=1200000,RESOLUTION=1280x720,AUDIO="a"',
    'video/list.m3u8',
  ].join('\r\n'))
  const mediaPlaylist = (segment: string) => ['#EXTM3U', '#EXT-X-TARGETDURATION:10', '#EXTINF:10,', segment, '#EXT-X-ENDLIST'].join('\r\n')
  playlist.manifests.set(source + '/audio/list.m3u8', mediaPlaylist('segment.aac'))
  playlist.manifests.set(source + '/video/list.m3u8', mediaPlaylist('segment.ts'))

  await openSettings(page)
  const resolved = await page.evaluate(async id => {
    const playback = await window.panda.data.playbackFrom(id, 1, 'b')
    const master = await (await fetch(playback.url)).text()
    const children = [...master.matchAll(/(?:URI="|^)(http[^\s"]+)/gm)]
      .map(match => match[1]!).filter(url => url.includes('/__panda/playlist/'))
    return { master, children: await Promise.all(children.map(async url => (await fetch(url)).text())) }
  }, work)
  expect(resolved.master).toContain('AUDIO="a"')
  const upstream = resolved.children.map(body => {
    const mediaUrl = new URL(body.split(/\r?\n/).find(line => line.startsWith(origin))!)
    expect(mediaUrl.searchParams.get('public')).toBe('1')
    expect(Buffer.from(mediaUrl.searchParams.get('r')!, 'base64url').toString()).toBe('https://b.fixture.example.org/')
    return Buffer.from(mediaUrl.searchParams.get('u')!, 'base64url').toString()
  })
  expect(upstream).toEqual([source + '/audio/segment.aac', source + '/video/segment.ts'])
})

test('custom HLS preserves the chosen variant with its audio and subtitle playlists', async ({ page, browserName }) => {
  await mobileFixture(page, 'android')
  await openSettings(page)
  const playlists = await page.evaluate(async id => {
    const config = JSON.stringify({ sites: [{ name: '独立音轨', type: 4, api: 'https://custom.catalog.example.org/split-vod' }] })
    const { routes } = await window.panda.routes.add!('独立音轨线路', config)
    await window.panda.routes.setEnabled(routes[0]!.id, true)
    const { list } = await window.panda.data.sources(id, 1)
    const source = list.find(source => source.name === '独立音轨线路')!
    const playback = await window.panda.data.playbackFrom(id, 1, source.key)
    const master = await (await fetch(playback.url)).text()
    const resources = [...master.matchAll(/(?:URI="|^)(http[^\s"]+)/gm)].map(match => match[1]!)
    return { master, children: await Promise.all(resources.map(async url => (await fetch(url)).text())) }
  }, work)
  expect(playlists.master).toContain('AUDIO="a",SUBTITLES="s"')
  expect(playlists.master).toContain('NAME="普通话, 立体声"')
  expect(playlists.master).not.toContain('GROUP-ID="other"')
  const upstream = playlists.children.map(body => {
    const mediaUrl = new URL(body.split(/\r?\n/).find(line => line.startsWith(origin))!)
    expect(mediaUrl.searchParams.get('public')).toBe('1')
    expect(Buffer.from(mediaUrl.searchParams.get('r')!, 'base64url').toString()).toBe('https://player.example.org/')
    return Buffer.from(mediaUrl.searchParams.get('u')!, 'base64url').toString()
  })
  expect(upstream).toEqual([
    'https://custom.catalog.example.org/stream/audio/audio.aac',
    'https://custom.catalog.example.org/stream/captions.vtt',
    'https://custom.catalog.example.org/stream/video/video.m4s',
  ])
})

test('mobile custom routes coexist with built-in sources and keep independent settings across reload', async ({ page, browserName }) => {
  const { playlist, requests, files } = await mobileFixture(page, 'android')
  const manage = page.getByRole('link', { name: extra.routeManageTitle, exact: true })
  await page.goto(origin + '/#/')
  await expect(manage).toHaveCount(0)
  await openSettings(page)
  await expect(page.getByText(extra.customRouteBuiltIn, { exact: true })).toHaveCount(0)
  await manage.click()
  const settings = page.getByRole('main', { name: extra.routeManageTitle })
  const form = page.getByRole('main', { name: extra.customRouteAddTitle })
  const detail = page.getByRole('main', { name: extra.customRouteDetail })
  const editor = page.getByRole('main', { name: extra.customRouteEditTitle })
  const inspect = (name: string) => settings.getByRole('button', { name: '查看「' + name + '」' }).click()
  const openForm = () => settings.getByRole('button', { name: extra.customRouteAddTitle, exact: true }).click()
  const submit = () => form.getByRole('button', { name: extra.customRouteAdd, exact: true }).click()
  const input = form.getByLabel(extra.customRouteConfig)
  const siteConfig = (site: string, path: string) => JSON.stringify({
    sites: [{ name: site, type: 4, api: 'https://custom.catalog.example.org/' + path }],
  })
  const addSite = async (name: string, site: string, path: string) => {
    await form.getByRole('textbox', { name: extra.customRouteName, exact: true }).fill(name)
    await input.fill(siteConfig(site, path))
    await submit()
    await expect(settings).toBeVisible()
    await settings.getByRole('switch', { name, checked: false }).click()
    await expect(settings.getByRole('switch', { name })).toBeChecked()
  }
  const sources = () => page.evaluate(id => window.panda.data.sources(id, 1), work)
  await openForm()
  await input.fill('invalid')
  await submit()
  await expect(form.getByRole('alert')).toHaveText(extra.customRouteFormat)
  await addSite('手机自定义', 'HTTP 回归站点', 'vod')
  await openForm()
  await addSite('备用线路', '备用站点', 'secondary-vod')
  await inspect('备用线路')
  await expect(detail.getByLabel(extra.customRouteConfig)).toBeHidden()
  await detail.getByText(extra.routeConfigDetails).click()
  await expect(detail.getByLabel(extra.customRouteConfig)).toHaveValue(siteConfig('备用站点', 'secondary-vod'))
  await detail.getByRole('button', { name: extra.customRouteEdit }).click()
  const replacement = siteConfig('编辑后站点', 'replacement-vod')
  await editor.getByLabel(extra.customRouteConfig).fill(replacement)
  await editor.getByRole('button', { name: extra.customRouteSave }).click()
  await detail.getByText(extra.routeConfigDetails).click()
  await expect(detail.getByLabel(extra.customRouteConfig)).toHaveValue(replacement)
  await page.reload()
  await expect(settings).toBeVisible()
  await expect(settings.getByRole('switch', { name: '手机自定义', checked: true })).toBeVisible()
  await expect(settings.getByRole('switch', { name: '备用线路', checked: true })).toBeVisible()
  await expect(settings.getByRole('switch', { name: '内置第三方片源', checked: true })).toBeVisible()
  const mixed = await sources()
  expect(mixed.list.map(entry => entry.name).sort()).toEqual(['a', 'b', 'c', '手机自定义', '备用线路'].sort())
  const customKey = mixed.list.find(entry => entry.name === '手机自定义')!.key
  expect(await page.evaluate(async ({ id, source }) => {
    const playback = await window.panda.data.playbackFrom(id, 1, source)
    return { format: playback.format, sourceKey: playback.sourceKey, body: await (await fetch(playback.url)).text() }
  }, { id: work, source: customKey })).toEqual({ format: 'hls', sourceKey: customKey, body: playlist.contents })
  expect(playlist.contents.match(/\/seg\/test-token\?.*?&public=1/g)).toHaveLength(2)
  for (const match of playlist.contents.matchAll(/http[^\s"]+/g)) {
    const media = new URL(match[0])
    const decode = (key: string) => Buffer.from(media.searchParams.get(key)!, 'base64url').toString('utf8')
    expect(decode('r')).toBe('https://player.example.org/')
    expect(decode('a')).toBe('PandaFixture/2.0')
    expect(decode('accept')).toBe('video/*')
  }

  const proposal = await page.evaluate(({ id, from }) => window.panda.data.prepareSwitch(id, 1, { quality: '1080P', from }), { id: work, from: customKey })
  await settings.getByRole('switch', { name: '内置第三方片源', checked: true }).click()
  await expect(settings.getByRole('switch', { name: '内置第三方片源', checked: false })).toBeVisible()
  expect(await page.evaluate(({ id, selectionId }) => window.panda.data.acceptSwitch(id, 1, selectionId!), { id: work, selectionId: proposal.selectionId })).toBe(false)
  const callsBeforeCustomOnly = requests.length
  expect((await sources()).list.map(entry => entry.name).sort()).toEqual(['手机自定义', '备用线路'].sort())
  expect(requests.slice(callsBeforeCustomOnly).filter(host => host.endsWith('.fixture.example.org'))).toEqual([])
  await settings.getByRole('switch', { name: '手机自定义', checked: true }).click()
  await expect(settings.getByRole('switch', { name: '手机自定义', checked: false })).toBeVisible()
  expect((await sources()).list.map(entry => entry.name)).toEqual(['备用线路'])
  await expect(page.evaluate(({ id, source }) => window.panda.data.playbackFrom(id, 1, source), { id: work, source: customKey })).rejects.toThrow(extra.noEpisode)
  await settings.getByRole('switch', { name: '备用线路', checked: true }).click()
  await expect(settings.getByRole('switch', { name: '备用线路', checked: false })).toBeVisible()
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  await expect(page.evaluate(id => window.panda.data.playback(id, 1), work)).rejects.toThrow(extra.customRouteNoneEnabled)
  await page.evaluate(() => window.panda.drpy.setEnabled(true))
  await settings.getByRole('switch', { name: '内置第三方片源', checked: false }).click()
  await expect(settings.getByRole('switch', { name: '内置第三方片源', checked: true })).toBeVisible()
  expect((await sources()).list.map(entry => entry.key).sort()).toEqual(['a', 'b', 'c'])

  await inspect('手机自定义')
  const remove = () => detail.getByRole('button', { name: extra.customRouteRemoveShort }).click()
  const deletion = page.getByRole('alertdialog', { name: '删除「手机自定义」？' })
  await remove()
  await expect(deletion).toContainText(extra.routeRemoveHelp)
  await deletion.getByRole('button', { name: '取消' }).click()
  await expect(detail.getByRole('heading', { name: '手机自定义' })).toBeVisible()
  await remove()
  await deletion.getByRole('button', { name: extra.customRouteRemoveShort }).click()
  await expect(settings).toBeVisible()
  await expect(settings.getByText('手机自定义')).toHaveCount(0)
  expect(JSON.parse(files.get('custom-routes')!)).toMatchObject({ builtInEnabled: true, routes: [{ name: '备用线路', enabled: false }] })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.locator('.app')).toHaveAttribute('data-form-factor', 'tablet')
  await openForm()
  await expect(input).toBeVisible()
  await expect(input).toHaveValue('')
  await page.keyboard.press('Escape')
  await expect(settings).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()
  await expect(manage).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1024)
})

test('iPadOS 15.3 starts the production app without newer browser APIs', async ({ page }, info) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await mobileFixture(page, 'ipados')
  await page.addInitScript(() => {
    Reflect.deleteProperty(Object, 'hasOwn')
    Reflect.deleteProperty(window, 'structuredClone')
    Reflect.deleteProperty(Array.prototype, 'at')
    Reflect.deleteProperty(Array.prototype, 'findLast')
    Reflect.deleteProperty(Crypto.prototype, 'randomUUID')
    Reflect.deleteProperty(AbortSignal.prototype, 'throwIfAborted')
    const nativeRegExp = RegExp
    const check = (args: unknown[]) => {
      if (/\(\?<([=!])/.test(String(args[0]))) throw new SyntaxError('RegExp lookbehind is unavailable in iPadOS 15.3')
    }
    window.RegExp = new Proxy(nativeRegExp, {
      construct(target, args, newTarget) { check(args); return Reflect.construct(target, args, newTarget) },
      apply(target, thisArg, args) { check(args); return Reflect.apply(target, thisArg, args) },
    })
  })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin)
  await expect(page.locator('.app')).toBeVisible().catch(async error => {
    await info.attach('startup-errors', { contentType: 'application/json', body: JSON.stringify(errors) })
    throw error
  })
  await expect(page.locator('.app')).toHaveAttribute('data-form-factor', 'tablet')
  await page.goto(origin + '/#/settings')
  await expect(page.locator('.page__title')).toHaveText('设置')
  expect(errors).toEqual([])
})

test('the production mobile build opens and lays out settings without newer browser APIs', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'structuredClone')
    Reflect.deleteProperty(Array.prototype, 'at')
    Reflect.deleteProperty(Array.prototype, 'findLast')
    Reflect.deleteProperty(Crypto.prototype, 'randomUUID')
    Reflect.deleteProperty(AbortSignal.prototype, 'throwIfAborted')
  })
  await openSettings(page)
  await expect(page.locator('.page__title')).toHaveCSS('font-size', '20px')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  const verified = await page.evaluate(async id => {
    const input = { workId: id, episode: 1, position: 10, capability: 'frames' as const, elapsedMs: 20,
      from: { sourceKey: 'a', duration: 1200, durationSource: 'hls-extinf' as const },
      to: { sourceKey: 'b', duration: 1200, durationSource: 'hls-extinf' as const, fingerprint: 'legacy-cut' },
      samples: [{ offsetSeconds: 0, valid: true, similarity: 1 }] }
    return (await window.panda.data.align(input)).verified && (await window.panda.data.align(input)).verified
  }, work)
  expect(verified).toBe(true)
  expect(errors).toEqual([])
})

test('Android 7 Chrome 64-65 tablet WebView starts and runs without native AbortController or getAnimations', async ({ page }, info) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  const { files } = await mobileFixture(page, 'android')
  files.set(backup, JSON.stringify(initialUserState()))
  files.set(primary, '{')
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'AbortController')
    Reflect.deleteProperty(window, 'AbortSignal')
    if (typeof Request === 'function') Reflect.deleteProperty(Request.prototype, 'signal')
    if (typeof Element === 'function') Reflect.deleteProperty(Element.prototype, 'getAnimations')
    Reflect.deleteProperty(Object, 'hasOwn')
    Reflect.deleteProperty(window, 'structuredClone')
    Reflect.deleteProperty(Array.prototype, 'at')
    Reflect.deleteProperty(Array.prototype, 'findLast')
    if (typeof Crypto === 'function') Reflect.deleteProperty(Crypto.prototype, 'randomUUID')
  })
  await page.goto(origin)
  await expect(page.locator('.app')).toBeVisible().catch(async error => {
    await info.attach('startup-errors', { contentType: 'application/json', body: JSON.stringify(errors) })
    throw error
  })
  await expect(page.locator('.app')).toHaveAttribute('data-form-factor', 'tablet')
  const abortCheck = await page.evaluate(async () => {
    const preAborted = new AbortController()
    preAborted.abort()
    let preResult = 'resolved'
    try {
      await fetch('/__panda/config.json', { signal: preAborted.signal })
    } catch (error) {
      preResult = (error as { name?: string })?.name ?? 'rejected'
    }
    const inFlight = new AbortController()
    const init: RequestInit = { signal: inFlight.signal }
    const pending = fetch('/__panda/config.json', init)
    inFlight.abort()
    let flightResult = 'resolved'
    try {
      await pending
    } catch (error) {
      flightResult = (error as { name?: string })?.name ?? 'rejected'
    }
    return { preResult, flightResult, initKeptSignal: init.signal === inFlight.signal }
  })
  expect(abortCheck).toEqual({ preResult: 'AbortError', flightResult: 'AbortError', initKeptSignal: true })
  await page.goto(origin + '/#/settings')
  await page.getByRole('button', { name: extra.restoreBackup }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: extra.restoreBackup }).click()
  await expect(page.getByRole('alertdialog')).toBeHidden()
  await expect(page.getByRole('heading', { name: extra.stateCorrupt, exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('a first mobile save can be recovered after damage to the primary file', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  await page.evaluate(id => window.panda.user.dispatch({ type: 'favorite', id }), work)
  expect(JSON.parse(files.get(backup)!)).toEqual(JSON.parse(files.get(primary)!))
  files.set(primary, '{')
  await page.reload()
  await page.getByRole('button', { name: extra.restoreBackup }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: extra.restoreBackup }).click()
  await expect(page.locator('.page__title')).toHaveText('设置')
  expect(JSON.parse(files.get(primary)!).favorites).toEqual([work])
})

test('a failed storage write preserves prior state and concurrent successful writes survive reload', async ({ page, browserName }) => {
  const { files, failures } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  files.set(primary, JSON.stringify(initialUserState()))
  await openSettings(page)
  failures.write = true
  const failure = await page.evaluate(async () => {
    try {
      await window.panda.user.dispatch({ type: 'settings', patch: { volume: 0.42 } })
      return null
    } catch (error) { return (error as Error).message }
  })
  expect(failure).toBe(extra.saveError)
  expect(await page.evaluate(async () => (await window.panda.user.get()).settings.volume)).toBe(initialUserState().settings.volume)
  expect(JSON.parse(files.get(primary)!).settings.volume).toBe(initialUserState().settings.volume)

  failures.write = false
  await page.evaluate(async (id) => {
    const unsubscribe = window.panda.user.subscribe(() => { throw new Error('Failing subscriber') })
    try {
      await Promise.all([
        window.panda.user.dispatch({ type: 'favorite', id }),
        window.panda.user.dispatch({ type: 'settings', patch: { volume: 0.42 } }),
      ])
    } finally { unsubscribe() }
  }, work)
  await page.reload()
  await expect(page.locator('.page__title')).toHaveText('设置')
  const restored = await page.evaluate(() => window.panda.user.get())
  expect(restored.favorites).toEqual([work])
  expect(restored.settings.volume).toBe(0.42)
  expect(JSON.parse(files.get(backup)!).favorites).toEqual([work])
})

test('a storage read error offers retry and leaves valid persisted data untouched', async ({ page, browserName }) => {
  const { files, failures, writes } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  files.set(primary, JSON.stringify({ ...initialUserState(), favorites: [work] }))
  failures.read = true
  await page.goto(origin + '/#/settings')
  await expect(page.getByText(extra.stateCorrupt, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: extra.restoreBackup })).toHaveCount(0)
  expect(writes).toEqual([])
  failures.read = false
  await page.getByRole('button', { name: /重试/ }).click()
  await expect(page.locator('.page__title')).toHaveText('设置')
  expect(await page.evaluate(async () => (await window.panda.user.get()).favorites)).toEqual([work])
})

test('corrupt mobile state is archived when the viewer restores a backup', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const corrupted = '{"favorites":'
  files.set(primary, corrupted)
  files.set(backup, JSON.stringify({ ...initialUserState(), favorites: [work] }))
  await page.goto(origin + '/#/settings')
  await page.getByRole('button', { name: extra.restoreBackup }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: extra.restoreBackup }).click()
  await expect(page.locator('.page__title')).toHaveText('设置')
  expect(JSON.parse(files.get(primary)!).favorites).toEqual([work])
  expect([...files.entries()].filter(([key]) => key.startsWith('user-state-corrupt-')).map(([, contents]) => contents)).toEqual([corrupted])
})

test('mobile switch alignment rejects a candidate with a suspect duration', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  const verdict = await page.evaluate(workId => window.panda.data.align({
    workId, episode: 1, position: 610, capability: 'frames', elapsedMs: 0,
    from: { sourceKey: 'a', duration: 2400, durationSource: 'hls-extinf' },
    to: { sourceKey: 'b', duration: 4800, durationSource: 'hls-extinf' },
  }), work)
  expect(verdict.durationJudge.verdict).toBe('suspect')
  expect(verdict.reason).toBe('duration-suspect')
  expect(verdict.verified).toBe(false)
  expect(verdict.offsetSeconds).toBeUndefined()
})

test('mobile danmu cancellation stops a request waiting for subject metadata', async ({ page, browserName }) => {
  const { subject, contentRequests, files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const user = initialUserState()
  user.settings.appUpdateAutoCheck = false
  user.settings.upstreamUpdateAutoCheck = false
  files.set(primary, JSON.stringify(user))
  const metadata = gate()
  const requested = gate()
  subject.beforeRead = () => {
    requested.open()
    return metadata.wait
  }
  await openSettings(page)
  const danmu = page.evaluate(async id => {
    try {
      await window.panda.danmu!.fetch({ id, episode: 1, requestKey: 'mobile-cancel' })
      return null
    } catch (error) { return (error as Error).name }
  }, work)
  await requested.wait
  try { await page.evaluate(() => window.panda.danmu!.cancel('mobile-cancel')) }
  finally { metadata.open() }
  expect(await danmu).toBe('AbortError')
  expect(contentRequests).toEqual(['m.douban.com'])
})

test('an older mobile playback response or switch proposal cannot overwrite an accepted source', async ({ page, browserName }) => {
  const { playlist } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  const olderResponse = gate()
  const requested = gate()
  playlist.beforeRead = () => {
    requested.open()
    return olderResponse.wait
  }
  expect(await page.evaluate(async id => (await window.panda.data.playbackFrom(id, 1, 'a')).sourceKey, work)).toBe('a')
  const older = page.evaluate(async id => (await window.panda.data.playbackFrom(id, 1, 'b')).sourceKey, work)
  await requested.wait
  try {
    const result = await page.evaluate(async id => {
      const api = window.panda.data
      const first = await api.prepareSwitch(id, 1, { from: 'c', quality: '1080P' })
      const beforeAccept = (await api.sources(id, 1)).current
      const latest = await api.prepareSwitch(id, 1, { from: 'c', quality: '1080P' })
      return {
        beforeAccept,
        rejected: await api.acceptSwitch(id, 1, first.selectionId!),
        accepted: await api.acceptSwitch(id, 1, latest.selectionId!),
      }
    }, work)
    expect(result).toEqual({ beforeAccept: 'a', rejected: false, accepted: true })
  } finally { olderResponse.open() }
  expect(await older).toBe('b')
  expect(await page.evaluate(async id => (await window.panda.data.sources(id, 1)).current, work)).toBe('c')
})

test('mobile search distinguishes an outage, incomplete results and a successful empty search', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  let phase: 'offline' | 'fallback' | 'inconclusive' | 'empty' = 'offline'
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (url.pathname.endsWith('/search/movie')) {
      return phase === 'empty' ? route.fulfill({ json: { items: [] } }) : route.fulfill({ status: 503 })
    }
    if (url.pathname === '/j/subject_suggest') {
      return phase === 'fallback' ? route.fulfill({ json: [{
        id: '1001', title: '回归影片', type: 'movie', url: 'https://movie.douban.com/subject/1001/',
      }] })
        : phase === 'inconclusive' ? route.fulfill({ json: [] }) : route.fulfill({ status: 503 })
    }
    return route.fallback()
  })
  await page.goto(origin + '/#/search?q=' + encodeURIComponent('回归影片'))
  const main = page.locator('main')
  await expect(main.getByRole('alert')).toContainText(extra.searchIncomplete)
  phase = 'fallback'
  await main.getByRole('button', { name: '重试', exact: true }).click()
  await expect(main.getByRole('status')).toContainText(extra.partialSearch)
  await expect(main.getByRole('heading', { name: '回归影片', level: 2 })).toBeVisible()
  phase = 'offline'
  const retry = main.getByRole('button', { name: '重试', exact: true })
  await retry.click()
  await expect(retry).toBeDisabled()
  await expect(main.locator('.feature__title')).toHaveText('回归影片')
  await expect(retry).toBeEnabled()
  await expect(main.locator('.feature__title')).toHaveText('回归影片')
  phase = 'inconclusive'
  await page.goto(origin + '/#/search?q=' + encodeURIComponent('未匹配的片名'))
  await expect(main.getByRole('alert')).toContainText(extra.searchIncomplete)
  await expect(main.getByText(extra.partialSearch)).toHaveCount(0)
  await expect(main.getByText('没有找到相关内容')).toHaveCount(0)
  phase = 'empty'
  await main.getByRole('button', { name: '重试', exact: true }).click()
  await expect(main.getByText('没有找到相关内容')).toBeVisible()
  await expect(main.getByRole('button', { name: '重试', exact: true })).toHaveCount(0)
})

test('mobile search recovers a missing page and clears an unavailable category after retry', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  let recovering = false
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.pathname.endsWith('/search/movie')) {
      if (!recovering) return route.fulfill({ status: 404 })
      const first = url.searchParams.get('start') === '0'
      return route.fulfill({ json: { total: Number(url.searchParams.get('count')) + 1, items: [
        { id: first ? '1001' : '1003', title: first ? '回归影片' : '续集', type: 'movie' },
      ] } })
    }
    if (url.pathname === '/j/subject_suggest') return route.fulfill({ json: ['1001', '1002'].map(id => ({
      type: 'movie', id, url: `https://movie.douban.com/subject/${id}/`,
    })) })
    if (url.pathname.endsWith('/movie/1002')) return route.fulfill({ json: { id: '1002', type: 'tv', title: '剧集版' } })
    return route.fallback()
  })
  await page.goto(`${origin}/#/search?q=${encodeURIComponent('回归')}`)
  await page.getByRole('tab', { name: '剧集' }).click()
  await expect(page.locator('.card__title')).toHaveText('剧集版')
  recovering = true
  await page.locator('main').getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  await expect(page.locator('.card__title')).toHaveText('续集')
})

test('mobile initials search puts full titles ahead of partial matches', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (!url.pathname.endsWith('/search/movie')) return route.fallback()
    const query = url.searchParams.get('q')
    const items = query === 'ST' ? [{ id: '1003', title: 'St. Luke’s', type: 'movie' }]
      : query === '三体' ? [{ id: '26647087', title: '三体', type: 'tv' }, { id: '9999', title: '无关结果', type: 'movie' }] : []
    return route.fulfill({ json: { items } })
  })
  await page.goto(origin + '/#/search?q=ST')
  await expect(page.locator('main .card__title')).toHaveText(['三体', 'St. Luke’s'])
})

test('cancelling the mobile library leaves a shared subject request available to the detail page', async ({ page, browserName }) => {
  const { subject } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const entered = gate()
  const release = gate()
  subject.beforeRead = async () => { entered.open(); await release.wait }
  await openSettings(page)
  const library = page.evaluate(id => window.panda.data.libraryPage([id], undefined, 'library', false), work)
  await entered.wait
  const detail = page.evaluate(async id => {
    const result = window.panda.data.subject(id)
    // The subject reader must subscribe to the outstanding request before the library leaves.
    await new Promise(resolve => setTimeout(resolve, 0))
    await window.panda.data.cancelLibrary('library')
    return result
  }, work)
  try {
    await expect(library).resolves.toMatchObject({ items: [], failures: [] })
  } finally { release.open() }
  await expect(detail).resolves.toMatchObject({ id: work })
})

test('mobile library reads all pages in order, validates stored cards and keeps full channel types', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const ids = Array.from({ length: 33 }, (_, i) => `db-${1001 + i}`)
  files.set('meta-store', JSON.stringify(ids.map((id, i) => ({
    updatedAt: Date.now(), kind: 'movie', item: { id, title: `片名${i}`, type: 'anime', score: i ? 8 : 'bad', genres: ['动画'] },
  }))))
  await openSettings(page)
  const items = await page.evaluate(ids => window.panda.data.byIds(ids), ids)
  expect(items.map(item => item.id)).toEqual(ids)
  expect(items[0]?.score).toBeUndefined()
  const fresh = await page.evaluate(id => window.panda.data.subject(id), work)
  expect(fresh.type).toBe('anime')
  expect(fresh.title).toBe('回归影片')
  await expect(page.evaluate(ids => window.panda.data.libraryPage(ids, '1'), ids)).rejects.toThrow(/cursor/)
})

test('library undo dismisses the removal notice across tabs and still reports save failures', async ({ page, browserName }) => {
  const { files, failures } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const user = initialUserState()
  user.favorites = [work]
  user.history = [{ id: work, episode: 1, position: 10, duration: 60, at: Date.now() }]
  await page.setViewportSize({ width: 393, height: 895 })
  const remove = page.locator('.library .card__remove')
  const undo = page.getByRole('button', { name: '撤销' })
  for (const glass of [true, false]) {
    user.settings.liquidGlass = glass
    files.set(primary, JSON.stringify(user))
    await page.goto(origin + '/?glass=' + glass + '#/me')
    for (const next of ['历史', '收藏']) {
      await remove.tap()
      await expect(undo).toBeVisible()
      expect(await undo.evaluate(el => Math.min(el.clientWidth, el.clientHeight))).toBeGreaterThanOrEqual(44)
      await undo.tap()
      await page.getByRole('tab', { name: next }).tap()
      await expect(page.locator('.toast')).toHaveCount(0, { timeout: 1000 })
      await expect.poll(() => JSON.parse(files.get(primary)!)).toMatchObject({ favorites: user.favorites, history: user.history })
    }
  }
  await remove.tap()
  await expect(undo).toBeVisible()
  failures.write = true
  await undo.tap()
  await expect(page.locator('.toast')).toHaveText([extra.saveError])
  await expect(undo).toHaveCount(0)
  expect(JSON.parse(files.get(primary)!).favorites).toEqual([])
})

test('mobile library removes only selected favorites, handles cancellation, write failures and undo', async ({ page, browserName }) => {
  const { files, writes, failures } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const favorites = ['db-2010', 'db-2011', 'db-2012']
  const history = favorites.map(id => ({ id, episode: 1, position: 10, duration: 60, at: Date.now() }))
  files.set(primary, JSON.stringify({ ...initialUserState(), favorites, history }))
  files.set('meta-store', JSON.stringify(favorites.map(id => ({
    updatedAt: Date.now(), kind: 'tv', item: { id, title: id, type: 'tv', genres: [] },
  }))))
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(origin + '/#/me')
  const library = page.locator('.library')
  const buttons = (name: string) => library.getByRole('button', { name, exact: true })
  const cards = library.locator('.card[data-id]')
  await expect(cards).toHaveCount(3)
  await expect(cards.locator('.card__play')).toHaveCount(0)
  await expect(cards.locator('.card__remove')).toHaveCount(3)
  await expect(cards.first().locator('a')).toHaveAttribute('href', '#/detail/db-2010')
  await cards.nth(1).locator('.card__remove').tap()
  await expect(cards).toHaveCount(2)
  await page.getByRole('button', { name: '撤销' }).tap()
  await expect(cards).toHaveCount(3)
  expect(JSON.parse(files.get(primary)!).favorites).toEqual(favorites)
  await buttons('多选').tap()
  await expect(buttons('删除（0）')).toBeDisabled()
  await expect(cards.locator('a, .card__remove')).toHaveCount(0)
  await buttons('db-2010').tap()
  await buttons('db-2012').press('Space')
  await expect(buttons('db-2012')).toHaveAttribute('aria-pressed', 'true')
  await expect(library.locator('.card__check .icon')).toHaveCount(2)
  await expect(page).toHaveURL(/#\/me$/)
  const remove = buttons('删除（2）')
  const dialog = page.getByRole('alertdialog', { name: '取消这 2 部影片的收藏？' })
  await remove.tap()
  await dialog.getByRole('button', { name: '取消', exact: true }).tap()
  await expect(dialog).toBeHidden()
  await expect(cards).toHaveCount(3)
  failures.write = true
  await remove.tap()
  await dialog.getByRole('button', { name: '取消收藏' }).tap()
  await expect(page.getByText(extra.saveError, { exact: true })).toBeVisible()
  await expect(remove).toBeEnabled()
  expect(JSON.parse(files.get(primary)!).favorites).toEqual(favorites)
  failures.write = false
  const before = writes.filter(key => key === primary).length
  await remove.tap()
  await dialog.getByRole('button', { name: '取消收藏' }).tap()
  await expect(cards).toHaveCount(1)
  await expect(cards).toHaveAttribute('data-id', 'db-2011')
  await expect(buttons('多选')).toBeVisible()
  expect(writes.filter(key => key === primary)).toHaveLength(before + 1)
  expect(JSON.parse(files.get(backup)!).favorites).toEqual(favorites)
  expect(JSON.parse(files.get(primary)!).history).toEqual(history)
  await page.reload()
  await expect(cards).toHaveCount(1)
})

test('mobile library select all covers unloaded history and never carries across tabs', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  const history = Array.from({ length: 65 }, (_, i) => ({
    id: `db-${3000 + i}`, episode: 1, position: 6, duration: 60, at: Date.now() - i * 1000,
  }))
  const favorites = [history[0]!.id]
  files.set(primary, JSON.stringify({ ...initialUserState(), favorites, history }))
  files.set('meta-store', JSON.stringify(history.map(({ id }) => ({
    updatedAt: Date.now(), kind: 'tv', item: { id, title: id, type: 'tv', genres: [] },
  }))))
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto(origin + '/#/me/history')
  const library = page.locator('.library')
  const button = (name: string) => library.getByRole('button', { name, exact: true })
  await expect(library.locator('.card[data-id]')).toHaveCount(30)
  await expect(library.locator('.card__play')).toHaveCount(0)
  await expect(library.locator('.card__progress')).toHaveCount(30)
  await button('多选').tap()
  await button('全选').tap()
  await expect(button('删除（65）')).toBeEnabled()
  await button('取消全选').tap()
  await expect(button('删除（0）')).toBeDisabled()
  await button('db-3000').tap()
  await library.getByRole('tab', { name: '收藏' }).tap()
  await button('多选').tap()
  await expect(button('删除（0）')).toBeDisabled()
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expect(button('多选')).toBeVisible()
  await library.getByRole('tab', { name: '历史' }).tap()
  await button('多选').tap()
  await button('全选').tap()
  await page.locator('.scroll__viewport').evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect(library.locator('.card[data-id]')).toHaveCount(60)
  await expect(button('db-3050')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('删除（65）')).toBeInViewport({ ratio: 1 })
  await button('删除（65）').tap()
  const dialog = page.getByRole('alertdialog', { name: '删除这 65 条观看历史？' })
  await dialog.getByRole('button', { name: '删除' }).tap()
  await expect(library.getByText('还没有观看记录')).toBeVisible()
  expect(JSON.parse(files.get(primary)!)).toMatchObject({ favorites, history: [] })
})

test('rewatching the first unloaded history entry shows it immediately on return', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const history = Array.from({ length: 65 }, (_, i) => ({
    id: `db-${2000 + i}`, episode: 3, position: 12, duration: 60, at: Date.now() - i * 1000,
  }))
  files.set(primary, JSON.stringify({ ...initialUserState(), history }))
  files.set('meta-store', JSON.stringify(history.map(({ id }) => ({
    updatedAt: Date.now(), kind: 'tv', item: { id, title: id, type: 'tv', genres: [] },
  }))))
  await page.goto(origin + '/#/me/history')
  const cards = page.locator('.mobile-tab-page[data-active] main .card')
  await expect(cards).toHaveCount(30)
  await page.evaluate(() => { location.hash = '/settings' })
  await expect(cards).toHaveCount(0)
  await page.evaluate(async entry => {
    await window.panda.user.dispatch({ type: 'history:record', entry: { ...entry, at: Date.now() } })
    window.history.back()
  }, history[30]!)
  await expect(cards.first()).toHaveAttribute('data-id', 'db-2030')
  await expect(cards).toHaveCount(31)
  await page.locator('.mobile-tab-page[data-active] .scroll__viewport').evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect(cards).toHaveCount(61)
})

test('history edits on page two retain earlier cards, scroll position and the next page', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const history = Array.from({ length: 65 }, (_, i) => ({
    id: `db-${2000 + i}`, episode: 3, position: 12, duration: 60, at: Date.now() - i * 1000,
  }))
  files.set(primary, JSON.stringify({ ...initialUserState(), history }))
  files.set('meta-store', JSON.stringify(history.map(({ id }) => ({
    updatedAt: Date.now(), kind: 'tv', item: { id, title: id, type: 'tv', genres: [] },
  }))))
  await page.goto(origin + '/#/me/history')
  const cards = page.locator('.mobile-tab-page[data-active] main .card')
  await expect(cards).toHaveCount(30)
  const viewport = page.locator('.scroll__viewport')
  await viewport.evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect(cards).toHaveCount(60)
  const remove = page.locator('[data-id="db-2040"] .card__remove')
  await remove.scrollIntoViewIfNeeded()
  const top = await viewport.evaluate(el => el.scrollTop)
  await remove.click()
  await expect(remove).toHaveCount(0)
  await expect(cards).toHaveCount(59)
  await expect(page.locator('[data-id="db-2059"]')).toHaveCount(1)
  expect(await viewport.evaluate(el => el.scrollTop)).toBeGreaterThanOrEqual(top - 160)
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(remove).toHaveCount(1)
  await expect(cards).toHaveCount(60)
  // Trigger removal without scrolling the next-page sentinel into view.
  const last = page.locator('[data-id="db-2059"] .card__remove')
  await last.evaluate(button => (button as HTMLButtonElement).click())
  await expect(cards).toHaveCount(59)
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(last).toHaveCount(1)
  await expect(cards).toHaveCount(60)
  await viewport.evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect(cards).toHaveCount(65)
  expect(await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-id')))).toEqual(history.map(entry => entry.id))
})

test('a missing history entry can be removed and undone on a narrow phone', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const missing = { id: 'db-9999', episode: 4, position: 46, duration: 110, at: Date.now() }
  const available = { ...missing, id: work, at: missing.at - 1000 }
  files.set(primary, JSON.stringify({ ...initialUserState(), history: [missing, available] }))
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(origin + '/#/me/history')
  const remove = page.getByRole('button', { name: /移除第 1 个条目/ })
  await expect(remove).toBeVisible()
  expect(await page.locator('.scroll__viewport').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await remove.click()
  await expect(page.locator('.card__title')).toHaveText('回归影片')
  await expect(page.locator('.toast')).toHaveCSS('background-color', 'rgba(10, 14, 22, 0.8)')
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(remove).toBeVisible()
  expect(JSON.parse(files.get(primary)!).history).toEqual([missing, available])
  await page.getByRole('button', { name: '多选' }).tap()
  await page.locator('.library-failures button').tap()
  await expect(page.locator('.library-failures button')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '删除（1）' }).tap()
  await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).tap()
  await expect(page.locator('.library-failures')).toHaveCount(0)
  expect(JSON.parse(files.get(primary)!).history).toEqual([available])
})

test('a missing favorite can be removed by ID and stays removed after reload', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  files.set(primary, JSON.stringify({ ...initialUserState(), favorites: ['db-9999'] }))
  await page.goto(origin + '/#/me')
  const main = page.locator('main')
  await main.getByRole('button', { name: '取消收藏', exact: true }).click()
  await expect(main.getByText('还没有收藏')).toBeVisible()
  await page.reload()
  await expect(main.getByText('还没有收藏')).toBeVisible()
  expect(JSON.parse(files.get(primary)!).favorites).toEqual([])
})

test('channel pagination exposes a loading status only while requesting the next page', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const pending = gate()
  const offsets: number[] = []
  await page.route(origin + '/__panda/fetch', async route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (!url.pathname.endsWith('/movie/recommend')) return route.fallback()
    const start = Number(url.searchParams.get('start'))
    offsets.push(start)
    if (start) await pending.wait
    const items = Array.from({ length: start ? 1 : 30 }, (_, i) => ({
      id: String(5010 + start + i), title: '频道影片 ' + (start + i + 1), type: 'movie', year: 2023,
    }))
    return route.fulfill({ json: { items, count: 30, total: 31 } })
  })
  await page.goto(origin + '/#/channel/movie')
  const channel = page.locator('.mobile-tab-page[data-tab="channel"]')
  const cards = channel.locator('.grid--poster .card')
  const status = channel.getByRole('status', { name: extra.loading })
  const viewport = channel.locator('.scroll__viewport')
  try {
    await expect(cards).toHaveCount(30)
    await expect(status).toHaveCount(0)
    expect(offsets).toEqual([0])
    const height = await viewport.evaluate(el => el.scrollHeight)
    await viewport.evaluate(el => { el.scrollTop = el.scrollHeight })
    await expect(status).toBeVisible()
    expect(await viewport.evaluate(el => el.scrollHeight)).toBe(height)
  } finally { pending.open() }
  await expect(cards).toHaveCount(31)
  await expect(status).toHaveCount(0)
  expect(offsets).toEqual([0, 30])
})

test('changing channel sort loads the new query without URLSearchParams.size', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.addInitScript(() => { Reflect.deleteProperty(URLSearchParams.prototype, 'size') })
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL((route.request().postDataJSON() as { url: string }).url)
    if (!url.pathname.endsWith('/movie/recommend')) return route.fallback()
    const latest = url.searchParams.get('sort') === 'R'
    return route.fulfill({ json: { count: 30, total: 1, items: [{
      id: latest ? '5011' : '5010', title: latest ? '最新测试片' : '最热测试片', type: 'movie', genres: ['剧情'], year: 2023,
    }] } })
  })
  await page.goto(origin + '/#/channel/movie')
  await expect(page.getByText('最热测试片', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: '最新', exact: true }).click()
  await expect(page.getByText('最新测试片', { exact: true }).first()).toBeVisible()
})

async function openPhoneCarousel(page: Page, platform: 'ios' | 'android', reducedMotion: 'reduce' | 'no-preference') {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ reducedMotion })
  await mobileFixture(page, platform)
  await page.route(`${origin}/__panda/fetch`, route => {
    const url = new URL(route.request().postDataJSON().url)
    if (!url.pathname.endsWith('/tv/recommend')) return route.fallback()
    const items = [1, 2, 3].map(index => ({
      id: String(1200 + index), type: 'tv', title: `推荐剧集${index}`,
      pic: { normal: `https://img1.doubanio.com/view/photo/p${index}.jpg` },
    }))
    return route.fulfill({ json: { items, count: items.length, total: items.length } })
  })
  await page.goto(`${origin}/#/`)
  const timer = page.locator('.m-hero__dot[data-active] .hero__timer')
  await expect(timer).toBeAttached()
  return timer
}

test('mobile swipe previews track the finger, spring back and promote the same adjacent page', async ({ page, browserName }) => {
  await openPhoneCarousel(page, browserName === 'chromium' ? 'android' : 'ios', 'no-preference')
  const session = browserName === 'chromium' ? await page.context().newCDPSession(page) : null
  const drag = async (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', x: number) => {
    const point = { x, y: 450 }
    const released = type === 'touchEnd' || type === 'touchCancel'
    if (session) return session.send('Input.dispatchTouchEvent', { type, touchPoints: released ? [] : [point] })
    await page.evaluate(({ type, point, released }) => {
      const target = document.querySelector('.mobile-tab-page[data-active] .scroll__viewport')!
      const touches = [{ clientX: point.x, clientY: point.y }]
      target.dispatchEvent(Object.assign(new Event(type.toLowerCase(), { bubbles: true, cancelable: true }), {
        touches: released ? [] : touches, changedTouches: touches,
      }))
    }, { type, point, released })
  }
  const active = page.locator('.mobile-tab-page[data-active]')
  const preview = page.locator('.mobile-tab-page[data-preview]')
  const start = async (x: number, to: number) => {
    await drag('touchStart', x)
    await drag('touchMove', to)
    await expect(preview).toHaveAttribute('inert')
    await expect(preview).toHaveAttribute('aria-hidden', 'true')
    await expect(active).toHaveCount(1)
    await expect.poll(async () => (await active.boundingBox())!.x).toBeCloseTo(to - x, 0)
    const adjacent = (await preview.boundingBox())!
    expect(adjacent.x).toBeCloseTo((to < x ? 320 : -320) + to - x, 0)
  }
  await start(255, 220)
  await drag('touchEnd', 220)
  await expect(preview).toHaveCount(0)
  await expect(active).toHaveCSS('transform', 'none')
  await expect(page).toHaveURL(origin + '/#/')
  await start(255, 155)
  await drag('touchMove', 95)
  await expect(preview.locator('h1')).toHaveText('剧集')
  await expect.poll(async () => (await preview.boundingBox())!.x).toBeCloseTo(160, 0)
  const markerDelta = await page.locator('.topbar__tabs').evaluate(el => {
    const center = (node: Element) => {
      const rect = node.getBoundingClientRect()
      return rect.x + rect.width / 2
    }
    const links = el.querySelectorAll('a')
    return center(el.querySelector('.nav__indicator')!) - (center(links[0]) + center(links[1])) / 2
  })
  expect(Math.abs(markerDelta)).toBeLessThan(1)
  const neighbor = await preview.elementHandle()
  await expect(page).toHaveURL(origin + '/#/')
  await drag('touchEnd', 95)
  await expect(page).toHaveURL(origin + '/#/channel/tv')
  await expect(preview).toHaveCount(0)
  expect(await neighbor!.evaluate(el => el.matches('[data-active]:not([inert])'))).toBe(true)
  await expect(active).toHaveCSS('transform', 'none')
  await start(160, 240)
  await expect(preview.locator('.m-hero')).toBeVisible()
  await drag('touchMove', 120)
  await expect(preview.locator('h1')).toHaveText('电影')
  await expect(page.locator('.mobile-tab-page[data-tab=home]')).toHaveCSS('transform', 'none')
  await drag('touchCancel', 120)
  await expect(preview).toHaveCount(0)
  await expect(page).toHaveURL(origin + '/#/channel/tv')
  await start(65, 210)
  await expect(preview.locator('.m-hero')).toBeVisible()
  await drag('touchEnd', 210)
  await expect(page).toHaveURL(origin + '/#/')
  await expect(active).toHaveCSS('transform', 'none')
  await expect(page.locator('.mobile-tab-page:not([hidden])')).toHaveCount(1)

  await page.setViewportSize({ width: 820, height: 1080 })
  await page.goto(origin + '/#/me')
  const rail = page.locator('.tablet-rail')
  await expect(rail).toBeVisible()
  const before = await rail.boundingBox()
  const historySize = await page.evaluate(() => history.length)
  await drag('touchStart', 620)
  await drag('touchMove', 320)
  await expect(preview.locator('h1')).toHaveText('历史')
  const first = (await active.locator('.scroll--page').boundingBox())!
  const second = (await preview.locator('.scroll--page').boundingBox())!
  expect(first.x + first.width).toBeCloseTo(second.x, 0)
  expect(await rail.boundingBox()).toEqual(before)
  await drag('touchEnd', 320)
  await expect(page).toHaveURL(origin + '/#/me/history')
  await expect(active).toHaveCSS('transform', 'none')
  expect(await page.evaluate(() => history.length)).toBe(historySize)
  await session?.detach()
})

test('mobile page swipes follow the category order and switch both library tabs without activating cards', async ({ page, browserName }) => {
  const android = browserName === 'chromium'
  await openPhoneCarousel(page, android ? 'android' : 'ios', 'reduce')
  const swipe = async (left: boolean, y: number, distance = 180) => {
    const from = { x: (left ? 245 : 65) + (page.viewportSize()!.width >= 600 ? 160 : 0), y }
    const to = { x: from.x + (left ? -distance : distance), y: y + 6 }
    if (android) return touchSwipe(page, from, to)
    // Playwright has no native drag gesture on WebKit. Deliver the same touch sequence to the hit target.
    await page.evaluate(({ from, to }) => {
      const target = document.elementFromPoint(from.x, from.y)!
      for (const type of ['touchstart', 'touchmove', 'touchend']) {
        const point = type === 'touchstart' ? from : to
        const touches = [{ clientX: point.x, clientY: point.y }]
        target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
          touches: type === 'touchend' ? [] : touches, changedTouches: touches,
        }))
      }
    }, { from, to })
  }
  const category = page.locator('.topbar__tab[aria-current=page]')
  await swipe(false, 450)
  await expect(category).toHaveText('推荐')
  await swipe(true, 450, 28)
  await expect(category).toHaveText('推荐')
  for (const label of ['剧集', '电影', '综艺', '动漫', '纪录片', '纪录片']) {
    await swipe(true, 450)
    await expect(category).toHaveText(label)
    await expect(category).toBeInViewport({ ratio: 0.95 })
  }
  await swipe(false, 450)
  await expect(category).toHaveText('动漫')
  await page.evaluate(async id => {
    await window.panda.user.dispatch({ type: 'favorite', id })
    await window.panda.user.dispatch({ type: 'history:record', entry: { id, episode: 1, at: Date.now(), position: 2, duration: 30 } })
  }, work)
  await page.locator('.bottom-nav a[href="#/me"]').tap()
  const current = page.getByRole('tab', { selected: true })
  await expect(current).toHaveText('收藏')
  await expect(page.locator('.library .card__media')).toBeVisible()
  await swipe(true, 130)
  await expect(current).toHaveText('历史')
  await expect(page.locator('.library .card__progress')).toBeVisible()
  await swipe(false, 150)
  await expect(current).toHaveText('收藏')
  await expect(page.locator('.library .card__remove')).toBeVisible()
  await swipe(true, 400)
  await expect(current).toHaveText('历史')
  await swipe(true, 400)
  await expect(current).toHaveText('历史')
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.locator('.tablet-rail')).toBeVisible()
  await swipe(false, 410)
  await expect(current).toHaveText('收藏')
})

test('Android mobile carousel gives the current slide a full interval on a cached Home return', async ({ page }) => {
  const timer = await openPhoneCarousel(page, 'android', 'no-preference')
  const title = page.locator('.m-hero__title')
  await expect(title).toHaveText('推荐剧集1')
  await expect(timer).toHaveCSS('animation-name', 'mobile-hero-timer')
  // Leave near the end of the interval without waiting for a real autoplay cycle.
  await timer.evaluate(el => { el.getAnimations()[0].currentTime = 5500 })
  await page.locator('.bottom-nav a[href="#/settings"]').tap()
  await expect(page.locator('.mobile-tab-page[data-keep-layout]')).toHaveAttribute('hidden', '')
  await expect(timer).toHaveCSS('animation-play-state', 'paused')
  expect(await timer.evaluate(el => el.getAnimations().length)).toBe(0)

  await page.locator('.bottom-nav a[href="#/"]').tap()
  await expect(title).toHaveText('推荐剧集1')
  await expect(timer).toHaveCSS('animation-name', 'mobile-hero-timer')
  await expect(timer).toHaveCSS('animation-play-state', 'running')
  await expect(timer).toHaveCSS('animation-duration', '7s')
  await timer.evaluate(el => el.getAnimations()[0].finish())
  await expect(title).toHaveText('推荐剧集2')
})

test('mobile carousel respects reduced motion and channel changes keep the selected tab in view', async ({ page, browserName }) => {
  const timer = await openPhoneCarousel(page, browserName === 'webkit' ? 'ios' : 'android', 'reduce')
  await expectMediaGlass(page.locator('.m-hero__play').first())
  const caption = page.locator('.m-hero__caption')
  await expect(caption).toHaveCSS('text-shadow', browserName === 'chromium' ? /0px 3px 8px$/ : /0px 6px 30px$/)
  await expect(timer).toHaveCSS('animation-name', 'none')
  const dots = page.locator('.m-hero__dot')
  expect(await dots.evaluateAll(nodes => nodes.map(el => [el.clientWidth, el.clientHeight, getComputedStyle(el, '::before').width]))).toEqual([
    [24, 32, '7px'], [24, 32, '5px'], [24, 32, '5px'],
  ])
  await dots.nth(1).tap({ position: { x: 2, y: 16 } })
  await expect(page.locator('.m-hero__title')).toHaveText('推荐剧集2')
  if (browserName === 'chromium') {
    await touchSwipe(page, { x: 242, y: 198 }, { x: 75, y: 183 })
    await expect(page.locator('.m-hero__title')).toHaveText('推荐剧集3')
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(timer).toHaveCSS('animation-name', 'mobile-hero-timer')
  await expect(caption).toHaveCSS('animation-name', 'mobile-hero-caption-next')
  await page.goto(`${origin}/#/channel/doc`)
  const selected = page.locator('.topbar__tab[aria-current]')
  await expect(selected).toHaveText('纪录片')
  if (browserName === 'chromium') await expect(timer).toHaveCSS('animation-play-state', 'paused')
  await expect.poll(() => selected.evaluate(tab => {
    const bounds = tab.getBoundingClientRect()
    const line = document.querySelector('.nav__indicator')!.getBoundingClientRect()
    return bounds.right <= innerWidth && Math.abs(line.x + line.width / 2 - bounds.x - bounds.width / 2) < 1
  })).toBe(true)
  await page.locator('.bottom-nav a[href="#/"]').tap()
  await expect(caption).toBeVisible()
  await expect(timer).toHaveCSS('animation-play-state', 'running')
})

test('mobile channel fallback honors the sort and keeps filtered result sets separate', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await openSettings(page)
  const titles = [
    { id: '1', title: '甲', year: 2020, rate: 7 },
    { id: '2', title: '乙', year: 2021, rate: 9 },
    { id: '3', title: '丙', year: 2025, rate: 8 },
  ]
  await page.route(origin + '/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.pathname.endsWith('/movie/recommend')) return route.fulfill({ status: 404 })
    if (url.pathname.includes('/subject_collection/')) return route.fulfill({ json: { subject_collection_items: titles } })
    return route.fallback()
  })
  const sorted = (sort: 'new' | 'score' | 'hot') => page.evaluate(async value => {
    const result = await window.panda.data.channel('movie', { sort: value })
    return result.items.map(item => item.title)
  }, sort)
  expect(await sorted('score')).toEqual(['乙', '丙', '甲'])
  expect(await sorted('new')).toEqual(['丙', '乙', '甲'])
  expect(await sorted('hot')).toEqual(['甲', '乙', '丙'])
  await expect(page.evaluate(() => window.panda.data.channel('movie', { sort: 'hot', genre: '动作' }))).rejects.toThrow()
})

test('phone channel filters stay within the viewport and scroll horizontally', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.goto(`${origin}/#/channel/movie`)
  const rows = page.locator('.filters__row:not(.filters__row--sort)')
  await expect(rows).toHaveCount(3)
  const filters = page.locator('.filters')
  await expect(filters).toHaveCSS('background-image', 'none')
  const controls = filters.locator('.chip')
  const flatSelections = () => controls.evaluateAll(buttons => buttons.every(button => {
    const style = getComputedStyle(button)
    const pressed = button.getAttribute('aria-pressed') === 'true'
    const filled = style.backgroundColor !== 'rgba(0, 0, 0, 0)'
    return pressed === filled && style.backgroundImage === 'none' && style.boxShadow === 'none'
      && (style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter') || 'none') === 'none'
      && button.clientWidth >= 44 && button.getBoundingClientRect().height >= 40
  }))
  await expect.poll(flatSelections).toBe(true)
  const sort = filters.getByRole('group', { name: '排序' })
  await sort.getByRole('button', { name: '高分' }).tap()
  await rows.first().getByRole('button', { name: '剧情', exact: true }).tap()
  await expect(sort.locator('[aria-pressed=true]')).toHaveText('高分')
  await expect(rows.first().locator('[aria-pressed=true]')).toHaveText('剧情')
  await expect.poll(flatSelections).toBe(true)
  const metrics = await rows.evaluateAll(elements => elements.map(row => {
    const chips = row.querySelector<HTMLElement>('.filters__chips')!
    return {
      rowWidth: row.getBoundingClientRect().width,
      clientWidth: chips.clientWidth,
      scrollWidth: chips.scrollWidth,
    }
  }))
  for (const metric of metrics) {
    expect(metric.rowWidth).toBeLessThanOrEqual(390)
    expect(metric.scrollWidth).toBeGreaterThan(metric.clientWidth)
  }
})

test('Android filter rows respond to swipes, select revealed chips, and retain vertical page scrolling', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Android touch input uses Chromium CDP')
  await page.setViewportSize({ width: 360, height: 640 })
  await mobileFixture(page, 'android')
  await page.goto(`${origin}/#/channel/movie`)
  await page.getByRole('group', { name: '类型', exact: true }).getByRole('button', { name: '剧情', exact: true }).tap()
  await expect(page.getByRole('group', { name: '类型', exact: true }).getByRole('button', { name: '剧情', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('group', { name: '类型', exact: true }).getByRole('button', { name: '全部', exact: true }).tap()
  for (const name of ['类型', '地区', '年份']) {
    const row = page.getByRole('group', { name, exact: true })
    const chips = row.locator('.filters__chips')
    const box = (await chips.boundingBox())!
    const left = { x: box.x + 24, y: box.y + box.height / 2 }
    const right = { x: box.x + box.width - 28, y: left.y }
    await touchSwipe(page, right, left)
    await expect.poll(() => chips.evaluate(el => el.scrollLeft)).toBeGreaterThan(40)
    await chips.evaluate(el => new Promise<void>(resolve => {
      let previous = el.scrollLeft
      let still = 0
      const frame = () => {
        still = Math.abs(el.scrollLeft - previous) < 0.1 ? still + 1 : 0
        previous = el.scrollLeft
        if (still >= 4) resolve()
        else requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    }))
    const revealed = await chips.evaluate(el => {
      const bounds = el.getBoundingClientRect()
      const button = [...el.querySelectorAll('button')].find(button => {
        const rect = button.getBoundingClientRect()
        return rect.left > bounds.left + 4 && rect.right < bounds.right - 24 && button.textContent !== '全部'
      })!
      const rect = button.getBoundingClientRect()
      return { name: button.textContent!, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
    })
    expect(await page.evaluate(point => document.elementFromPoint(point.x, point.y)?.textContent, revealed)).toBe(revealed.name)
    await page.touchscreen.tap(revealed.x, revealed.y)
    await expect(row.getByRole('button', { name: revealed.name, exact: true })).toHaveAttribute('aria-pressed', 'true')
    for (let pass = 0; pass < 4 && await chips.evaluate(el => el.scrollLeft) > 1; pass++) {
      await touchSwipe(page, left, right)
      await chips.evaluate(el => new Promise<void>(resolve => {
        let previous = el.scrollLeft
        let still = 0
        const frame = () => {
          still = Math.abs(el.scrollLeft - previous) < 0.1 ? still + 1 : 0
          previous = el.scrollLeft
          if (still >= 4) resolve()
          else requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }))
    }
    await expect.poll(() => chips.evaluate(el => el.scrollLeft)).toBeLessThan(2)
    await row.getByRole('button', { name: '全部', exact: true }).tap()
  }
  await expect(page.getByRole('link', { name: /^频道影片 1(?:\s|$)/ })).toBeVisible()
  const viewport = page.locator('.scroll--page > .scroll__viewport')
  await touchSwipe(page, { x: 180, y: 430 }, { x: 180, y: 235 })
  await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBeGreaterThan(40)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test.describe('high-density narrow phone', () => {
  test.use({ viewport: { width: 320, height: 685 }, deviceScaleFactor: 3.375 })

  test('Android compacts the layout while preserving system bar clearance', async ({ page, browserName }) => {
    const android = browserName === 'chromium'
    await mobileFixture(page, android ? 'android' : 'ios')
    await page.goto(origin + '/#/settings')
    await expectSettingsReady(page)
    const layout = await page.evaluate(() => {
      document.documentElement.style.setProperty('--android-sab', '35px')
      const viewport = window.visualViewport!
      const dock = document.querySelector('.bottom-nav')!.getBoundingClientRect()
      return {
        width: innerWidth,
        right: document.documentElement.scrollWidth,
        clearance: (viewport.height - dock.bottom) * viewport.scale,
      }
    })
    expect(layout.width).toBe(android ? 340 : 320)
    expect(layout.right).toBe(layout.width)
    expect(Math.abs(layout.clearance - 35)).toBeLessThan(1)
    await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).tap()
    await expect(page.getByRole('main', { name: extra.routeManageTitle })).toBeVisible()
  })
})

test('person headings keep the photo or fallback beside the name on phones and tablets', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  const longName = '很长的影人姓名'.repeat(6)
  await page.route('**/__panda/fetch', route => {
    const path = new URL(route.request().postDataJSON().url).pathname
    if (path.endsWith('/celebrity/5001')) return route.fulfill({ json: { title: '王明', cover: { normal: { url: 'https://img1.doubanio.com/view/celebrity/public/p1.jpg' } } } })
    if (path.endsWith('/celebrity/5002')) return route.fulfill({ json: { title: longName } })
    if (path.endsWith('/works')) return route.fulfill({ json: { works: [], total: 0 } })
    return route.fallback()
  })
  await page.route('**/__panda/img/**', route => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="320"/>',
  }))
  const head = page.locator('.page__head--person')
  const avatar = head.locator('.cast__avatar')
  for (const id of ['5001', '5002']) {
    await page.goto(origin + '/#/person/' + id)
    await expect(head.locator('h1')).toHaveText(id === '5001' ? '王明' : longName)
    if (id === '5001') await expect(avatar.locator('img')).toHaveAttribute('data-loaded', '')
    else await expect(avatar).toHaveText('很')
    for (const width of [393, 320, 768, 1024]) {
      await page.setViewportSize({ width, height: 895 })
      await expect.poll(() => head.evaluate(el => {
        const photo = el.querySelector('.cast__avatar')!.getBoundingClientRect()
        const name = el.querySelector('.page__heading')!.getBoundingClientRect()
        const left = el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft)
        return Math.abs(photo.left - left) < 1 && photo.width === photo.height && name.left - photo.right >= 12
          && name.left - photo.right <= 16 && name.right <= innerWidth
          && Math.abs(name.top + name.height / 2 - photo.top - photo.height / 2) < 1
      })).toBe(true)
    }
  }
})

test('phone continue target, portraits and player Back survive a missing credits response', async ({ page, browserName }) => {
  const host = await videoHost()
  page.once('close', host.close)
  const { files, sources } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android', host.origin)
  sources.splice(1)
  await page.route(host.origin + '/__panda/seg/test-token?*', route => route.continue())
  const title = '回归影片'
  const user = initialUserState()
  user.settings.muted = true
  user.history = [{ id: work, episode: 1, position: 6, duration: 30, at: Date.now() }]
  files.set(primary, JSON.stringify(user))
  files.set('meta-store', JSON.stringify([{ updatedAt: Date.now(), kind: 'movie', item: { id: work, title, type: 'movie', genres: [] } }]))
  files.set('home-v1', JSON.stringify({ version: 1, at: Date.now(), lists: {
    tv: [], movies: [work], variety: [], anime: [], doc: [], tvRank: [], movieRank: [], animeRank: [],
  } }))
  await page.route('**/__panda/fetch', route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.pathname.endsWith('/celebrity/5001')) return route.fulfill({ json: { title: '王明' } })
    if (url.pathname.endsWith('/celebrity/5001/works')) return route.fulfill({ json: { works: [], total: 0 } })
    if (!url.pathname.endsWith('/movie/1001')) return route.fallback()
    return route.fulfill({ json: { id: '1001', title, type: 'movie', year: 2023, actors: [
      { id: '5001', name: '王明', avatar: { normal: 'https://img1.doubanio.com/view/celebrity/public/p1.jpg' } },
      { name: '林晓' },
    ] } })
  })
  await page.route('**/__panda/img/**', route => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="320"><rect width="200" height="320" fill="navy"/></svg>',
  }))
  await page.setViewportSize({ width: 320, height: 685 })
  await page.goto(host.origin + '/#/')
  const card = page.locator('.shelf .card--wide[data-id]').first()
  await expect(card).toBeVisible()
  await expect(card.locator('.card__play--center')).toHaveCount(0)
  await expect(card.locator('.card__remove')).toHaveCount(0)
  const media = (await card.locator('.card__media').boundingBox())!
  await page.touchscreen.tap(media.x + media.width / 2, media.y + media.height / 2)
  const portrait = page.locator('.cast__avatar img')
  await expect(portrait).toHaveAttribute('data-loaded', '')
  await expect(portrait).toHaveCSS('opacity', '1')
  expect(await portrait.boundingBox()).toMatchObject({ width: 54, height: 54 })
  await expect(page.locator('.cast__avatar').last()).toHaveText('林')
  await page.locator('a.cast__item').tap()
  await expect(page.locator('.page__head--person .page__title')).toHaveText('王明')
  await expect(page.locator('.bottom-nav')).toHaveCount(0)
  await expect(page.locator('html')).toHaveCSS('--bottom-nav-h', '0px')
  await page.locator('.topbar__back').tap()
  await expect(portrait).toHaveAttribute('data-loaded', '')
  const backButton = page.locator('.player__top .icon-btn').first()
  await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(2)
  await page.locator('.player__danmu-cfg').tap()
  await expect(page.locator('.danmu-pop')).toBeVisible()
  await backButton.tap()
  await expect(page.locator('.danmu-pop')).toHaveCount(0)
  await expect(page.locator('.mobile-watch')).toBeVisible()
  await backButton.tap()
  await expect(page).toHaveURL(host.origin + '/#/')
  await expect(card).toBeVisible()
  await expect(page.locator('.bottom-nav')).toBeVisible()
})

test('route search keeps the exact station and record through playback, episodes and back', async ({ page, browserName }) => {
  const android = browserName === 'chromium'
  const { sources, files } = await mobileFixture(page, android ? 'android' : 'ios')
  const longName = '影视资源 · 高清备用线路（华南）' + 'HD'.repeat(10)
  sources[0]!.name = longName
  sources[1]!.name = '小看'
  sources[2]!.name = '小山'
  const searches: string[] = [], details: string[] = []
  const slow = gate()
  let failMore = true
  await page.route('**/__panda/fetch', async route => {
    const payload = route.request().postDataJSON()
    const url = new URL(payload.url)
    if (url.pathname !== '/vod') return route.fallback()
    expect(payload.publicOnly).toBe(true)
    const site = url.hostname[0]!
    const item = { vod_id: 'same', vod_name: '回归影片', vod_year: '2025', type_name: '电视剧', vod_remarks: '更新至2集', vod_pic: 'https://art.example.org/poster.jpg' }
    if (url.searchParams.has('ids')) {
      details.push(site + '/' + url.searchParams.get('ids'))
      return route.fulfill({ json: { list: [{ ...item, vod_id: 'wrong', vod_play_url: '正片$https://media.example.org/wrong.mp4' }, {
        ...item, vod_content: '<p>线路介绍</p>', vod_play_from: site,
        vod_play_url: [1, 2].map(n => '第' + n + '集$https://media.example.org/' + site + n + '.mp4').join('#'),
      }] } })
    }
    searches.push(site)
    if (site === 'a') await slow.wait
    if (site === 'c') return route.fulfill({ status: 503 })
    const more = url.searchParams.get('pg') === '2'
    if (more && failMore) {
      failMore = false
      return route.fulfill({ status: 503 })
    }
    return route.fulfill({ json: { pagecount: site === 'b' ? 2 : 1, list: more ? [item, { ...item, vod_id: 'next', vod_name: '第二页' }]
      : [item, item, { ...item, vod_id: 'different', vod_name: '站内推荐' }, { ...item, vod_id: 'blocked', type_name: '伦理片' }] } })
  })
  await page.route('**/__panda/seg/**', route => {
    const proxy = new URL(route.request().url())
    const target = Buffer.from(proxy.searchParams.get('u')!, 'base64url').toString('utf8')
    if (!target.endsWith('.jpg')) return route.fallback()
    expect(proxy.searchParams.get('public')).toBe('1')
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="teal"/></svg>' })
  })
  await page.goto(origin + '/#/search?q=' + encodeURIComponent('回归影片'))
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  await expect(page.locator('.topbar__back')).toBeVisible()
  const toggle = page.locator('.search__mode')
  const rail = page.locator('.route-search__rail')
  const cards = page.locator('.route-card')
  await toggle.tap()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.field__input')).toHaveValue('回归影片')
  try {
    await expect(rail.locator('button')).toHaveText(['过滤1 条', '小看2 条'])
    await expect(cards.locator('.route-card__source')).toHaveText(['小看'])
    await expect(page.locator('.route-search__head .spinner')).toBeVisible()
  } finally { slow.open() }
  await expect(page.locator('.route-search__head .spinner')).toHaveCount(0)
  await expect(rail.locator('button')).toHaveText(['过滤2 条', '小看2 条', longName + '2 条'])
  await expect(cards.locator('.route-card__source')).toHaveText(['小看', longName])
  await expect(page.locator('.route-search')).not.toContainText(extra.partialSearch)
  await expect(page.locator('.route-search').getByRole('button', { name: '重试' })).toHaveCount(0)
  await expect(cards.first().locator('img')).toHaveAttribute('data-loaded', '')
  expect(await cards.first().getAttribute('href')).not.toBe(await cards.last().getAttribute('href'))
  await rail.getByText(longName).tap()
  const heading = page.locator('.route-search__head h2')
  await expect(heading).toHaveText(longName)
  expect(await heading.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
  await rail.getByText('小看').tap()
  await expect(cards.locator('.route-card__source')).toHaveText(['小看', '小看'])
  await page.locator('.route-search__more').tap()
  await expect(page.locator('.route-search__retry')).toBeVisible()
  await expect(cards).toHaveCount(2)
  await rail.getByText('过滤').tap()
  await expect(page.locator('.route-search__retry')).toHaveCount(0)
  await expect(rail.locator('button')).toHaveText(['过滤2 条', '小看2 条', longName + '2 条'])
  await rail.getByText('小看').tap()
  await page.locator('.route-search__retry button').tap()
  await expect(cards.locator('.route-card__title')).toHaveText(['回归影片', '站内推荐', '第二页'])
  await expect(cards.first().locator('img')).toHaveAttribute('data-loaded', '')
  expect(searches.sort()).toEqual(['a', 'b', 'b', 'b', 'c'])
  await cards.first().tap()
  await expect(page.locator('.watch-head__title')).toHaveText('回归影片')
  await expect(page.locator('.watch-head__meta')).toContainText('小看')
  await expect(page.locator('.detail__synopsis')).toHaveText('线路介绍')
  const playing = () => page.locator('.player__video').evaluate((el: HTMLVideoElement) => {
    if (!el.src) return ''
    const raw = new URL(el.src).searchParams.get('u')
    return raw && atob(raw.replace(/-/g, '+').replace(/_/g, '/'))
  })
  await expect.poll(playing).toBe('https://media.example.org/b1.mp4')
  await page.locator('.watch-eps .ep').last().tap()
  await expect.poll(playing).toBe('https://media.example.org/b2.mp4')
  const favorite = page.locator('.watch-fav')
  await expectInsetGlass(favorite)
  await expect(favorite).toHaveCSS('color', 'rgb(246, 247, 250)')
  await favorite.tap()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  await expect(favorite).toHaveCSS('color', 'rgb(193, 255, 225)')
  const id = (await page.evaluate(() => location.hash.split('/').pop()))!
  await expect.poll(() => JSON.parse(files.get(primary)!).favorites).toContain(id)
  expect(files.get(primary)).not.toContain('media.example.org')
  expect(files.get(primary)).not.toContain('test-token')
  expect(details).toEqual(['b/same'])
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('back')
  await expect(rail.locator('[aria-pressed=true]')).toContainText('小看')
  await expect(rail.locator('button')).toHaveText(['过滤2 条', '小看3 条', longName + '2 条'])
  await expect(cards).toHaveCount(3)
  expect(searches).toHaveLength(5)
  await toggle.tap()
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  await page.reload()
  await expect(page.locator('.feature__title')).toBeVisible()
  const restored = await page.evaluate(async id => {
    const titles = (await window.panda.data.byIds(['db-1001', id])).map(item => item.title)
    const choices = await window.panda.data.sources(id, 2)
    await window.panda.routes.setBuiltInSourceEnabled!('b', false)
    const error = await window.panda.data.availability(id).then(() => '', error => error.message)
    return { titles, choices: choices.list, error }
  }, id)
  expect(restored).toEqual({ titles: ['回归影片', '回归影片'], choices: [{ key: 'b', name: '小看' }], error: extra.routeNotAvailable })
  expect(details).toEqual(['b/same', 'b/same'])
})

test('route search loads the same portraits and recommendations without delaying station playback', async ({ page, browserName }) => {
  const { sources } = await mobileFixture(page, browserName === 'chromium' ? 'android' : 'ipados')
  sources.splice(1)
  sources[0]!.name = '我的线路'
  const metadata = gate()
  const queries: string[] = []
  await page.route('**/__panda/fetch', async route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.pathname === '/vod') {
      const record = { vod_id: 'station-42', vod_name: '回归影片', type_name: '电影' }
      return route.fulfill({ json: { list: [url.searchParams.has('ids') ? {
        ...record, vod_year: 2023, vod_actor: '王明', vod_content: '来自线路的介绍',
        vod_play_from: 'fixture', vod_play_url: '正片$https://media.fixture.example.org/station-42.mp4',
      } : record] } })
    }
    if (url.pathname.endsWith('/search/movie')) {
      queries.push(url.searchParams.get('q')!)
      await metadata.wait
    }
    if (url.pathname.endsWith('/movie/1001/credits')) return route.fulfill({ json: { items: [
      { id: '5001', name: '王明', category: '演员', simple_character: '饰 小林',
        avatar: { normal: 'https://img1.doubanio.com/view/celebrity/public/p1.jpg' } },
    ] } })
    if (url.pathname.endsWith('/movie/1001/recommendations')) return route.fulfill({ json: [
      { id: '1001', title: '回归影片' }, { id: '1002', title: '回归影片 第二部' },
    ] })
    return route.fallback()
  })
  await page.route('**/__panda/img/**', route => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><circle cx="40" cy="40" r="40"/></svg>',
  }))
  await page.goto(origin + '/#/')
  await expect(page.locator('.search__mode')).toBeVisible()
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  await page.locator('.search__mode').tap()
  await page.locator('.field__input').fill('回归')
  await page.locator('.field__input').press('Enter')
  const card = page.locator('.route-card')
  await expect(card).toHaveCount(1)
  expect(queries).toEqual([])
  await card.tap()
  try {
    await expect(page.locator('.detail__synopsis')).toHaveText('来自线路的介绍')
    await expect(page.locator('.cast__avatar')).toHaveCount(0)
    await expect.poll(() => page.locator('video').evaluate((el: HTMLVideoElement) => {
      const target = el.src && new URL(el.src).searchParams.get('u')
      return target && atob(target.replace(/-/g, '+').replace(/_/g, '/'))
    })).toBe('https://media.fixture.example.org/station-42.mp4')
  } finally { metadata.open() }
  await expect(page.locator('.cast__avatar img')).toHaveAttribute('data-loaded', '')
  await expect(page.locator('a.cast__item')).toHaveAttribute('href', '#/person/5001')
  await expect(page.locator('.cast__role')).toHaveText('饰 小林')
  await expect(page.getByRole('heading', { name: '相关推荐' })).toBeVisible()
  await expect(page.locator('.mobile-watch .card__link')).toHaveAttribute('href', '#/detail/db-1002')
  await expect(page.locator('.watch-head__meta')).toContainText('我的线路')
  await expect(page.locator('.detail__synopsis')).toHaveText('来自线路的介绍')
  await expect(page).toHaveURL(/#\/detail\/route-[a-f0-9]{64}$/)
  expect(queries).toEqual(['回归影片'])
})

test('route search shows saved import names on the rail, cards and details after reload', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'chromium' ? 'android' : 'ipados')
  await page.goto(origin + '/#/')
  await expect(page.locator('.search__mode')).toBeVisible()
  await page.evaluate(async () => {
    const { routes, drpy } = window.panda
    await drpy.setEnabled(false)
    await routes.setEnabled(null, false)
    await routes.add!('我的直连', 'https://a.fixture.example.org/vod')
    const saved = await routes.add!('我的片库', JSON.stringify({
      sites: [{ type: 1, name: 'json', api: 'https://c.fixture.example.org/vod' }],
    }))
    for (const route of saved.routes) await routes.setEnabled(route.id, true)
  })
  await page.reload()
  await page.locator('.field__input').fill('回归影片')
  await page.locator('.search__mode').tap()
  const rail = page.locator('.route-search__rail')
  for (const name of ['我的直连', '我的片库']) {
    await expect(rail.getByText(name, { exact: true })).toBeVisible()
    await expect(page.locator('.route-card__source').filter({ hasText: name })).toHaveText(name)
  }
  await expect(rail).toHaveCSS('background-image', 'none')
  await expect(rail).toHaveCSS('box-shadow', 'none')
  await expect(rail.locator('button').first()).toHaveCSS('background-image', /linear-gradient\(/)
  await expectFlatSurface(page.locator('.route-card').first())
  await expectFlatSurface(page.locator('.route-card__source').first())
  await expect(page.locator('.route-card__source')).toHaveCount(2)
  await rail.getByText('我的片库').tap()
  await expect(page.locator('.route-search__head h2')).toHaveText('我的片库')
  await expect(page.locator('.route-card__source')).toHaveText(['我的片库'])
  await page.locator('.route-card').tap()
  await expect(page.locator('.watch-head__meta')).toContainText('我的片库')
  await page.locator('.player__line-picker').tap()
  await expect(page.getByRole('menuitemradio')).toHaveText([extra.automaticLine + ' · 我的片库', '我的片库'])
  await page.locator('.line-sheet__close').tap()
  await page.goto(origin + '/#/detail/' + work)
  await page.locator('.player__line-picker').tap()
  await expect(page.getByRole('menuitemradio', { name: '我的直连', exact: true })).toBeVisible()
  await expect(page.locator('.line-sheet')).not.toContainText('fixture.example.org')
  await page.locator('.line-sheet__close').tap()
  await page.locator('.player__fullscreen').tap()
  await page.setViewportSize({ width: 844, height: 390 })
  await page.locator('.player[data-mobile-fullscreen] .player__line-picker').tap()
  await expect(page.getByRole('menuitemradio', { name: '我的直连', exact: true })).toBeVisible()
  await expect(page.locator('.line-sheet')).not.toContainText('fixture.example.org')
})

test('mobile search keeps icon-only modes accessible across compact and tablet widths', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await page.goto(origin + '/#/')
  const input = page.locator('.field__input')
  const mode = page.locator('.search__mode')
  for (const width of [320, 390, 600, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(page.locator('.app')).toHaveAttribute('data-form-factor', width < 600 ? 'phone' : 'tablet')
    await expect(mode).toHaveText('')
    await expect(mode).toHaveAccessibleName(extra.routeSearchOn)
    await expect(mode).toHaveCSS('width', '44px')
    await expect(mode).toHaveCSS('height', '44px')
    await expect(mode).toBeInViewport({ ratio: 1 })
    const space = await input.evaluate(async (el: HTMLInputElement) => {
      await document.fonts.ready
      const style = getComputedStyle(el, '::placeholder')
      const context = document.createElement('canvas').getContext('2d')!
      context.font = style.fontSize + ' ' + style.fontFamily
      return el.clientWidth - context.measureText(el.placeholder).width
    })
    expect(space, `hint space at ${width}px`).toBeGreaterThanOrEqual(-1)
    await mode.tap()
    await expect(mode).toHaveText('')
    await expect(mode).toHaveAccessibleName(extra.routeSearchOff)
    await input.fill('回归影片')
    await expect(mode).toBeInViewport({ ratio: 1 })
    expect((await input.boundingBox())!.width).toBeGreaterThan(70)
    await page.locator('.field__clear').tap()
    await mode.tap()
    await input.press('Escape')
  }
})

test('route search remembers both modes across dismissal, home, history and restart', async ({ page, browserName }) => {
  const { files } = await mobileFixture(page, browserName === 'chromium' ? 'android' : 'ipados')
  await page.goto(origin + '/#/')
  const toggle = page.locator('.search__mode')
  const input = page.locator('.field__input')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(toggle.locator('.field__icon use')).toHaveAttribute('href', /#search$/)
  await expect(toggle).toHaveText('')
  await expect(toggle).toHaveAttribute('aria-label', extra.routeSearchOn)
  // Focusing search expands the field on phones. Measure within that field.
  const textInset = () => input.evaluate(el => el.getBoundingClientRect().left - el.closest('.field')!.getBoundingClientRect().left)
  const start = await textInset()
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  await toggle.tap()
  await expect(toggle.locator('.field__icon use')).toHaveAttribute('href', /#tv$/)
  await expect(toggle).toHaveText('')
  await expect(toggle).toHaveAttribute('aria-label', extra.routeSearchOff)
  expect(await textInset()).toBeCloseTo(start, 0)
  await input.press('Escape')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => JSON.parse(files.get(primary) ?? '{}').settings?.routeSearch).toBe(true)
  await page.reload()
  await expect(input).toHaveAttribute('placeholder', extra.routeSearchPlaceholder)
  await input.fill('回归影片')
  await expect(toggle).toHaveAccessibleName(extra.routeSearchOff)
  await expect(page.locator('.search__panel .suggest__item')).toHaveText('回归影片')
  await expect(page.locator('.search__panel .suggest__item use')).toHaveAttribute('href', /#tv$/)
  await input.press('Enter')
  await expect(page.locator('.route-card')).toHaveCount(3)
  await page.evaluate(() => window.__pandaHandleBack?.())
  const recent = page.locator('.search-home .chip').getByText('回归影片')
  await expect(recent).toBeVisible()
  await recent.tap()
  await expect(page.locator('.route-card')).toHaveCount(3)
  await toggle.tap()
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  await expect(toggle).toHaveAccessibleName(extra.routeSearchOn)
  await expect.poll(() => JSON.parse(files.get(primary)!).settings.routeSearch).toBe(false)
  await page.goto(origin + '/#/')
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(input).toHaveAttribute('placeholder', extra.mobileSearchPlaceholder)
  await input.fill('回归')
  await expect(page.locator('.suggest__type').first()).toHaveText('电影 · 2023')
})

test('route search hides pending, failed, empty and unusable stations', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'chromium' ? 'android' : 'ios')
  const slow = gate()
  await page.route('**/__panda/fetch', async route => {
    const url = new URL(route.request().postDataJSON().url)
    if (url.pathname !== '/vod') return route.fallback()
    if (url.hostname.startsWith('a.')) {
      await slow.wait
      return route.fulfill({ status: 503 })
    }
    const list = url.hostname.startsWith('b.') ? [] : [{ vod_id: '', vod_name: '回归影片' }]
    return route.fulfill({ json: { list } })
  })
  await page.goto(origin + '/#/search?q=' + encodeURIComponent('回归影片'))
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  await page.locator('.search__mode').tap()
  const search = page.locator('.route-search')
  try {
    await expect(search.locator('.spinner')).toBeVisible()
    await expect(search.locator('.route-search__rail button')).toHaveText(['过滤0 条'])
  } finally { slow.open() }
  await expect(search.locator('.empty')).toBeVisible()
  await expect(search.locator('.spinner, .skel')).toHaveCount(0)
  await expect(search.locator('button')).toHaveText(['过滤0 条'])
  await expect(search).not.toContainText(extra.partialSearch)
})

test('route search can start before typing and keeps mobile search controls in bounds', async ({ page, browserName }) => {
  const android = browserName === 'chromium'
  const { sources } = await mobileFixture(page, android ? 'android' : 'ipados')
  sources[0]!.name = '特别长的自定义线路名称'
  await page.goto(origin + '/#/')
  const input = page.locator('.field__input')
  await expect(input).toBeVisible()
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  await page.locator('.search__mode').tap()
  await expect(input).toBeFocused()
  await input.fill('回归影片')
  await page.locator('.search__panel .suggest__item').tap()
  await expect(page.locator('.route-card')).toHaveCount(3)
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(page.locator('.app')).toHaveAttribute('data-form-factor', width < 600 ? 'phone' : 'tablet')
    const row = page.locator('.topbar__row, .tablet-topbar__row')
    const back = row.getByRole('button', { name: '返回', exact: true })
    await expect(back).toBeInViewport({ ratio: 1 })
    await expect(back).toHaveCSS('width', '44px')
    await expect.poll(() => row.evaluate(el => {
      const style = getComputedStyle(el)
      const field = el.querySelector('.field')!.getBoundingClientRect()
      const arrow = el.querySelector('.topbar__back')!.getBoundingClientRect()
      return field.left >= arrow.right && Math.abs(el.getBoundingClientRect().right - parseFloat(style.paddingRight) - field.right) < 1
    })).toBe(true)
    expect(await page.locator('.route-search__layout').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    const art = await page.locator('.route-card__poster').first().boundingBox()
    expect(art!.width).toBeGreaterThan(90)
    expect(art!.height).toBeGreaterThan(art!.width)
  }
  await input.tap()
  await input.fill('回归')
  await input.press('Enter')
  await expect(page.locator('.search__mode')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.route-card')).toHaveCount(3)
})

test('phone search suggestions stay above the channel tabs', async ({ page }) => {
  await mobileFixture(page, 'android')
  await page.goto(`${origin}/#/`)
  await page.locator('.field__input').click()
  await expect(page.locator('.topbar .field')).toHaveCSS('background-image', /linear-gradient\(/)
  await expect(page.locator('.topbar .field')).toHaveCSS('box-shadow', /inset/)
  await expect(page.locator('.hotlist')).toHaveCSS('background-image', 'none')
  await expect(page.locator('.hotlist')).toHaveCSS('box-shadow', 'none')
  await expect(page.locator('.hotlist__item').first()).toHaveCSS('background-image', 'none')
  await page.locator('.field__input').fill('回归')
  const first = page.locator('.suggest__item').first()
  await expect(first).toBeVisible()
  await expect(first).toHaveCSS('background-image', 'none')
  await expect(first.locator('.suggest__type')).toHaveText('电影 · 2023')
  const overlap = await page.evaluate(() => {
    const item = document.querySelector('.suggest__item')!.getBoundingClientRect()
    const tabs = document.querySelector('.topbar__tabs')!.getBoundingClientRect()
    return { itemTop: item.top, tabsBottom: tabs.bottom }
  })
  expect(overlap.itemTop).toBeLessThan(overlap.tabsBottom)
  await first.click()
  await expect(page).toHaveURL(/#\/detail\/db-1001$/)
  await expect(page.locator('.mobile-watch')).toBeVisible()
})

test('phone search keeps recent terms and returns to the search home after consecutive submissions', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.goto(origin + '/#/')
  const navigation = page.locator('.bottom-nav')
  const input = page.getByRole('combobox', { name: '搜索' })
  const panel = page.locator('.search__panel')
  const back = page.locator('.topbar__back')
  const goBack = async () => {
    await expect(back).toBeInViewport({ ratio: 1 })
    await back.tap()
  }
  await expect(navigation).toBeVisible()
  await input.tap()
  await expect(panel).toHaveAttribute('data-open', '')
  await expect(navigation).toHaveCount(0)
  await expect(panel).toHaveCSS('bottom', '0px')
  await expect(input).toHaveCSS('font-size', '16px')
  await expect(input).toHaveAttribute('type', 'text')
  await expect(input).toHaveAttribute('enterkeyhint', 'search')
  await goBack()
  await expect(page).toHaveURL(origin + '/#/')
  await expect(navigation).toBeVisible()
  await input.tap()
  await input.fill('回归影片')
  await expect(panel.getByRole('option').first()).toBeVisible()
  await expect(navigation).toHaveCount(0)
  await page.getByRole('button', { name: '清除', exact: true }).tap()
  await expect(input).toHaveValue('')
  await input.fill('回归影片')
  await input.press('Enter')
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  const actions = page.locator('.feature__actions .btn')
  await expectFlatSurface(page.locator('.feature'))
  await expectAccentGlass(page.locator('.feature__actions .btn--primary'))
  await expectInsetGlass(page.locator('.feature__actions .btn:not(.btn--primary)'))
  await expect(page.locator('.feature__actions .btn:not(.btn--primary)')).toHaveCSS('background-color', 'rgba(195, 222, 250, 0.14)')
  const [play, detail] = await actions.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().toJSON()))
  expect(detail.x - play.x - play.width).toBeGreaterThanOrEqual(7)
  expect(detail.width).toBeCloseTo(play.width, 0)
  expect(detail.y).toBeCloseTo(play.y, 0)
  expect(detail.height).toBeCloseTo(44, 2)
  await expect(navigation).toHaveCount(0)
  await input.tap()
  await input.fill('新的关键词')
  await expect(panel).toHaveAttribute('data-open', '')
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('handled')
  await expect(panel).not.toHaveAttribute('data-open')
  await expect(input).toHaveValue('回归影片')
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  await input.tap()
  await expect(panel).toHaveAttribute('data-open', '')
  await input.press('Enter')
  await expect(panel).not.toHaveAttribute('data-open')
  await expect(input).not.toBeFocused()
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  const entries = await page.evaluate(() => history.length)
  for (const term of ['第二部', '回归']) {
    await input.tap()
    await input.fill(term)
    await input.press('Enter')
    await expect(page).toHaveURL(`${origin}/#/search?q=${encodeURIComponent(term)}`)
  }
  expect(await page.evaluate(() => history.length)).toBe(entries)
  expect(await page.evaluate(() => window.__pandaHandleBack?.())).toBe('back')
  const home = page.locator('main.search-home')
  await expect(page).toHaveURL(`${origin}/#/search`)
  await expect(input).toHaveValue('')
  await expect(input).not.toBeFocused()
  await expect(navigation).toHaveCount(0)
  await expect(home.locator('.search__chips a')).toHaveText(['回归', '第二部', '回归影片'])
  await home.getByRole('link', { name: '回归影片', exact: true }).tap()
  await expect(page.locator('.feature__title')).toHaveText('回归影片')
  await goBack()
  await expect(page).toHaveURL(`${origin}/#/search`)
  await expect(home.getByText('最近搜索')).toBeVisible()
  await goBack()
  await expect(page).toHaveURL(/#\/$/)
  await expect(navigation).toBeVisible()
})

async function expectFlatRankRows(page: Page) {
  const rows = page.locator('.rank__item')
  await expect(rows.first()).toBeVisible()
  expect(await rows.evaluateAll(items => items.every(item => {
    const style = getComputedStyle(item)
    return style.backgroundImage === 'none' && style.boxShadow === 'none'
  }))).toBe(true)
}

test('phone home keeps glass on the ranking panel across board switches', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 320, height: 690 })
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  const at = Date.now()
  const items = [
    { id: 'db-1002', type: 'tv', title: '长剧集片名'.repeat(8), score: 9.2 },
    { id: 'db-1003', type: 'tv', title: '暂未评分' },
    { id: work, type: 'movie', title: '回归影片', score: 8.2 },
    { id: 'db-1004', type: 'anime', title: '回归动画' },
  ]
  files.set('meta-store', JSON.stringify(items.map(item => ({ updatedAt: at, kind: 'movie', item: { ...item, genres: ['剧情'] } }))))
  files.set('home-v1', JSON.stringify({ version: 1, at, lists: {
    tv: [], movies: [], variety: [], anime: [], doc: [], tvRank: ['db-1002', 'db-1003'], movieRank: [work], animeRank: ['db-1004'],
  } }))
  await page.goto(origin + '/#/')
  const panel = page.locator('.m-rank__card')
  await expect(panel).toHaveCSS('background-image', /gradient\(/)
  await expect(panel.getByRole('tab', { name: '剧集榜' })).toHaveAttribute('aria-selected', 'true')
  await expect(panel.locator('.rank__score')).toHaveText('9.2')
  await expect(panel.locator('.rank__score')).toBeInViewport({ ratio: 1 })
  await expectFlatRankRows(page)
  await panel.getByRole('tab', { name: '电影榜' }).tap()
  await expect(panel.locator('.rank__name')).toHaveText('回归影片')
  await expect(panel.locator('.m-rank__more')).toHaveAttribute('href', '#/channel/movie')
  await expectFlatRankRows(page)

  await panel.locator('.rank__item').tap()
  await expect(page).toHaveURL(`${origin}/#/detail/${work}`)
  await expect(page.locator('.mobile-watch')).toBeVisible()
  await page.evaluate(() => window.__pandaHandleBack?.())
  // WebKit can retain :hover under the tap point when the list reappears.
  await expect(panel.locator('.rank__list')).toHaveCSS('opacity', '1')
  await expect(panel.locator('.rank__item').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('tablet home keeps the anime ranking and its scores available across rotation', async ({ page, browserName }) => {
  const landscape = { width: 1143, height: 686 }
  await page.setViewportSize(landscape)
  const { files } = await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  const at = Date.now()
  const poster = 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p1001.jpg'
  const items = [
    { id: work, title: '首页推荐', type: 'movie', poster },
    { id: 'db-1002', title: '暂未评分', type: 'anime', poster },
    { id: 'db-1003', title: '超长动画片名'.repeat(10), type: 'anime', poster, score: 8.1 },
    { id: 'db-1004', title: '推荐剧集', type: 'tv', poster },
  ]
  files.set('meta-store', JSON.stringify(items.map(item => ({ updatedAt: at, kind: 'movie', item: { ...item, genres: [] } }))))
  files.set('home-v1', JSON.stringify({ version: 1, at, lists: {
    tv: ['db-1004'], movies: [work], variety: [], anime: [], doc: [], tvRank: ['db-1004'], movieRank: [work], animeRank: ['db-1002', 'db-1003'],
  } }))
  await page.goto(origin + '/#/')
  for (const size of [landscape, { width: 686, height: 1143 }, landscape]) {
    await page.setViewportSize(size)
    const wide = size.width > size.height
    const score = page.locator(wide ? '.m-hero-side__score' : '.rank__score')
    await expect(score).toHaveText('8.1')
    await expect(score).toBeInViewport({ ratio: 1 })
    await expect(page.getByText('动漫榜', { exact: true })).toHaveCount(1)
    await expectFlatRankRows(page)
    if (wide) await expect(page.locator('.m-hero-side__head a')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => Math.abs(document.documentElement.scrollWidth - visualViewport!.width))).toBeLessThan(1)
  }
})

test('tablet channels keep filters aligned and the selection visible across rotation', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1180, height: 820 })
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await page.goto(`${origin}/#/channel/movie`)
  const rows = page.locator('.filters__row')
  const region = page.getByRole('group', { name: '地区' })
  const selected = region.getByRole('button', { name: '南非', exact: true })
  await expect(rows).toHaveCount(3)
  await region.locator('.filters__expand').tap()
  await selected.tap()
  await expect(selected).toHaveAttribute('aria-pressed', 'true')
  await expect(selected).toHaveCSS('background-image', /gradient\(/)
  await expect(page.locator('.filters')).toHaveCSS('background-image', /gradient\(/)
  await expect(region.locator('.filters__expand')).toHaveAttribute('aria-expanded', 'false')
  for (const [width, height] of [[1180, 820], [820, 1180], [600, 960], [1024, 768]]) {
    await page.setViewportSize({ width, height })
    await expect(selected).toBeInViewport({ ratio: 0.99 })
    await expect.poll(() => rows.evaluateAll(elements => {
      const metrics = elements.map(row => {
        const chips = row.querySelector('.filters__chips')!.getBoundingClientRect()
        const expand = row.querySelector('.filters__expand')!.getBoundingClientRect()
        return [chips.left, chips.right, expand.left, expand.right]
      })
      return metrics.every(row => row.every((edge, index) => edge === metrics[0][index] && edge <= innerWidth))
    })).toBe(true)
    expect(await page.locator('main').evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
  }
  const score = page.getByRole('tab', { name: '高分' })
  await score.tap()
  await page.locator('.filters__toolbar').getByRole('button', { name: '清除筛选' }).tap()
  await expect(score).toHaveAttribute('aria-selected', 'true')
  await expect(region.locator('[aria-pressed=true]')).toHaveText('全部')
  const first = page.locator('.grid .card__link').first()
  await expect(first).toBeVisible()
  const gridTop = (await first.boundingBox())!.y
  await page.getByRole('button', { name: extra.hideFilters }).tap()
  await expect(rows.first()).toBeHidden()
  await expect.poll(async () => (await first.boundingBox())!.y).toBeLessThan(gridTop - 100)
  await page.getByRole('button', { name: extra.showFilters }).tap()
  await expect.poll(async () => (await first.boundingBox())!.y).toBeCloseTo(gridTop, 0)
})

test('tablet keyboard leaves search and the focused route address above the IME', async ({ page, browserName }) => {
  const ipad = browserName === 'webkit'
  const height = ipad ? 820 : 686
  await page.setViewportSize({ width: ipad ? 1180 : 1143, height })
  await mobileFixture(page, ipad ? 'ipados' : 'android')
  await page.goto(origin + '/#/settings')
  await expect(page.locator('.tablet-topbar__title')).toHaveText('设置')
  const keyboard = (inset: number) => page.evaluate(({ ipad, inset }) => {
    if (ipad) {
      // A docked iPad keyboard shrinks the visual viewport, not the layout viewport.
      const viewport = window.visualViewport!
      Object.defineProperty(viewport, 'height', { configurable: true, value: window.innerHeight - inset })
      viewport.dispatchEvent(new Event('resize'))
      return
    }
    const style = document.documentElement.style
    style.setProperty('--android-sat', '24px')
    style.setProperty('--android-sab', '33px')
    style.setProperty('--android-ime', inset + 'px')
  }, { ipad, inset })
  await keyboard(0)
  const search = page.locator('.field__input')
  await search.tap()
  await expect(page.locator('.hotlist__item').last()).toBeVisible()
  await keyboard(373)
  const panel = page.locator('.search__panel')
  await expect.poll(() => panel.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(height - 373)
  await keyboard(0)
  await search.press('Escape')
  await page.getByRole('link', { name: extra.routeManageTitle, exact: true }).tap()
  await page.getByRole('button', { name: extra.customRouteAddTitle, exact: true }).tap()
  const address = page.locator('.route-settings__add textarea')
  await address.tap()
  await keyboard(373)
  await expect(address).toBeFocused()
  await expect(address).toBeInViewport({ ratio: 1 })
  await expect.poll(() => address.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(height - 373)
  await expect.poll(() => page.locator('.route-settings__body').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(height - 373)
  await expect(page.locator('.route-settings__add button[type=submit]:visible')).toBeInViewport({ ratio: 1 })
  await keyboard(0)
  await expect.poll(() => page.locator('.route-settings__body').evaluate(el => el.getBoundingClientRect().bottom)).toBeGreaterThan(height - 150)
  const name = page.getByRole('textbox', { name: extra.customRouteName, exact: true })
  await expect(name).toBeInViewport({ ratio: 1 })
  await name.fill('平板片库')
  await address.fill(JSON.stringify({ sites: [{ name: '片库', type: 4, api: 'https://custom.catalog.example.org/vod' }] }))
  await page.locator('.route-settings__add button[type=submit]:visible').tap()
  const entry = page.locator('.route-imports .route-entry')
  await expect(entry).toContainText(extra.routeAddedOff)
  await entry.getByRole('switch').tap()
  await expect(entry.getByRole('switch')).toBeChecked()
  await page.setViewportSize({ width: 820, height: 1180 })
  await entry.getByRole('button', { name: '查看「平板片库」' }).tap()
  await expect(page.getByRole('heading', { name: '平板片库' })).toBeVisible()
  const back = page.locator('.route-page__bar').getByRole('button', { name: '返回' })
  await back.tap()
  await expect(entry.getByRole('switch')).toBeChecked()
  await back.tap()
  await expect(page.locator('.route-settings__trigger')).toContainText('已开启 3 / 3 组')
})

test('tablet search uses the available row and keeps glass actions and route filters across rotation', async ({ page, browserName }) => {
  const ipad = browserName === 'webkit'
  await page.setViewportSize({ width: 820, height: 1180 })
  await mobileFixture(page, ipad ? 'ipados' : 'android')
  await page.goto(origin + '/#/')
  const field = page.locator('.tablet-topbar .field__input')
  await field.tap()
  await page.locator('.topbar__back').tap()
  await expect(field).not.toBeFocused()
  await expect(page.locator('.search__panel')).toBeHidden()
  await expect(page).toHaveURL(origin + '/#/')
  await field.fill('回归影片')
  await field.press('Enter')
  const actions = page.locator('.feature__actions')
  const play = actions.getByRole('link', { name: '播放', exact: true })
  const detail = actions.getByRole('link', { name: '详情', exact: true })
  const row = page.locator('.tablet-topbar__row')
  const mode = row.locator('.search__mode')
  await expect(play).toBeVisible()
  await page.evaluate(() => window.panda.drpy.setEnabled(false))
  for (const [width, height] of [[600, 900], [820, 1180], [1180, 820]]) {
    await page.setViewportSize({ width, height })
    await expect(row.getByRole('button', { name: '返回', exact: true })).toBeInViewport({ ratio: 1 })
    await expect.poll(() => row.evaluate(el => el.clientWidth - el.querySelector('.field')!.clientWidth)).toBeLessThanOrEqual(64)
    await expectAccentGlass(play)
    await expectInsetGlass(detail)
    await expect(play).toHaveCSS('height', '44px')
    const [left, right] = await Promise.all([play.boundingBox(), detail.boundingBox()])
    expect(left!.width).toBeCloseTo(right!.width, 0)
    expect(right!.x + right!.width).toBeLessThan(width)
  }
  await mode.tap()
  await expect(page.locator('.route-card')).toHaveCount(3)
  const station = page.locator('.route-search__rail button').nth(1)
  await station.tap()
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect(station).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.route-card')).toHaveCount(1)
  await expect(field).toHaveValue('回归影片')
  await page.locator('.route-card').tap()
  await expect(page.locator('.watch-head__title')).toBeVisible()
  await page.locator('.player__top').getByRole('button', { name: '返回', exact: true }).tap()
  await expect(station).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.route-card')).toHaveCount(1)
  await field.fill('临时修改')
  const back = row.getByRole('button', { name: '返回', exact: true })
  await back.tap()
  await expect(field).toHaveValue('回归影片')
  await expect(page.locator('.route-card')).toHaveCount(1)
  await mode.tap()
  await expect(play).toBeVisible()
  await back.tap()
  await expect(page.locator('.search-home')).toBeVisible()
  await back.tap()
  await expect(page).toHaveURL(origin + '/#/')
  await page.locator('.tablet-rail a[href="#/settings"]').tap()
  await page.getByRole('switch', { name: extra.liquidGlass }).tap()
  await expect(page.locator('html')).not.toHaveAttribute('data-liquid-glass', '')
  await field.fill('回归影片')
  await field.press('Enter')
  await expectFlatSurface(play)
  await expect(play).toHaveCSS('background-color', 'rgb(122, 225, 177)')
  await expect(play).toHaveCSS('color', 'rgb(11, 12, 15)')
  // The plain secondary button keeps its one-pixel outline.
  await expect(detail).toHaveCSS('background-image', 'none')
  await expect(detail).toHaveCSS('backdrop-filter', 'none')
})

test('tablet search shares the category row and suggestions stay tappable', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await mobileFixture(page, 'ipados')
  await page.goto(`${origin}/#/`)
  await page.locator('.field__input').click()
  await page.locator('.field__input').fill('回归')
  const first = page.locator('.suggest__item').first()
  await expect(first).toBeVisible()
  const layout = await page.evaluate(() => {
    const tabs = document.querySelector('.tablet-categories')!.getBoundingClientRect()
    const field = document.querySelector('.field__input')!.getBoundingClientRect()
    return { gap: field.left - tabs.right, offset: Math.abs(tabs.top + tabs.height / 2 - field.top - field.height / 2) }
  })
  expect(layout.gap).toBeGreaterThan(0)
  expect(layout.offset).toBeLessThan(2)
  await expect(first).toBeInViewport({ ratio: 1 })
  await first.tap()
  await expect(page).toHaveURL(/#\/detail\/db-1001$/)
})

test('recent search chips truncate inside the phone search panel', async ({ page }) => {
  const long = '这是一个特别特别长的最近搜索词用来检查搜索面板中的标签是否会把布局撑破或者被直接裁剪掉'.repeat(2)
  const { files } = await mobileFixture(page, 'android')
  files.set('user-state', JSON.stringify({ favorites: [], history: [], searches: [long], settings: {} }))
  await page.goto(`${origin}/#/`)
  await page.locator('.field__input').click()
  const chip = page.locator('.search__chips .chip').first()
  await expect(chip).toBeVisible()
  await expect(chip).toHaveCSS('background-image', /linear-gradient\(/)
  await expect(chip).toHaveCSS('box-shadow', /inset/)
  const fits = await page.evaluate(() => {
    const chipRect = document.querySelector('.search__chips .chip')!.getBoundingClientRect()
    const panelRect = document.querySelector('.search__panel')!.getBoundingClientRect()
    return chipRect.width <= panelRect.width && chipRect.right <= panelRect.right
  })
  expect(fits).toBe(true)
})

test('phone landscape detail keeps the summary beside the player', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 667, height: 375 })
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.goto(`${origin}/#/detail/${work}`)
  await expect(page.locator('.mobile-watch')).toBeVisible()
  const metrics = await page.evaluate(() => {
    const stage = document.querySelector('.mobile-watch__stage')!.getBoundingClientRect()
    const body = document.querySelector('.mobile-watch__body')!.getBoundingClientRect()
    return { stageRight: stage.right, bodyLeft: body.left, bodyHeight: body.height, docWidth: document.documentElement.scrollWidth }
  })
  expect(metrics.bodyLeft).toBeGreaterThan(metrics.stageRight - 1)
  expect(metrics.bodyHeight).toBeGreaterThan(150)
  expect(metrics.docWidth).toBe(667)
})

test('phone channel indicator measures before changing its styles', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.goto(`${origin}/#/`)
  await expect(page.locator('.topbar__tabs .nav__indicator')).toBeAttached()
  const readsAndWrites = await page.locator('.topbar__tabs').evaluate(async node => {
    await document.fonts.ready
    const current = node.querySelector<HTMLElement>('[aria-current=page]')!
    const indicator = node.querySelector<HTMLElement>('.nav__indicator')!
    const measurements = { offsetLeft: current.offsetLeft, offsetWidth: current.offsetWidth }
    const operations: string[] = []
    const setProperty = indicator.style.setProperty.bind(indicator.style)
    for (const property of ['offsetLeft', 'offsetWidth'] as const) {
      Object.defineProperty(current, property, { configurable: true, get: () => {
        operations.push(property)
        return measurements[property]
      } })
    }
    indicator.style.setProperty = (name, value, priority) => {
      operations.push(name)
      setProperty(name, value, priority)
    }
    try {
      node.style.width = `${node.clientWidth - 10}px`
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return operations
    } finally {
      for (const property of ['offsetLeft', 'offsetWidth']) Reflect.deleteProperty(current, property)
      Reflect.deleteProperty(indicator.style, 'setProperty')
      node.style.removeProperty('width')
    }
  })
  expect(readsAndWrites.length).toBeGreaterThanOrEqual(4)
  for (let index = 0; index < readsAndWrites.length; index += 4) {
    expect(readsAndWrites.slice(index, index + 4)).toEqual(['offsetLeft', 'offsetWidth', '--x', '--w'])
  }
  await page.locator('.topbar__tabs a[href="#/channel/tv"]').tap()
  await expect(page.locator('.topbar__tabs a[aria-current=page]')).toHaveAttribute('href', '#/channel/tv')
  const position = await page.locator('.topbar__tabs').evaluate(node => {
    const current = node.querySelector<HTMLElement>('[aria-current=page]')!
    const indicator = node.querySelector<HTMLElement>('.nav__indicator')!
    return { left: current.offsetLeft, width: current.offsetWidth,
      x: parseFloat(indicator.style.getPropertyValue('--x')), w: parseFloat(indicator.style.getPropertyValue('--w')) }
  })
  expect(position.x).toBe(position.left)
  expect(position.w).toBe(position.width)
})

test('phone library indicator keeps its position while the cached page is hidden', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.goto(origin + '/#/me')
  const library = page.locator('.mobile-tab-page[data-tab="library"]')
  const indicator = library.locator('.tabs__indicator')
  const selected = library.getByRole('tab', { selected: true })
  const distance = () => indicator.evaluate(el => {
    const line = el.getBoundingClientRect()
    const tab = el.parentElement!.querySelector('[aria-selected="true"]')!.getBoundingClientRect()
    return Math.abs(line.x + line.width / 2 - tab.x - tab.width / 2)
  })
  await expect(selected).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await expect.poll(distance).toBeLessThan(1)
  const width = await selected.evaluate(el => (el as HTMLElement).offsetWidth)
  expect(width).toBeGreaterThan(0)
  await page.locator('.bottom-nav a[href="#/settings"]').tap()
  await expect(library).toHaveAttribute('hidden', '')
  const hiddenWidth = await indicator.evaluate(async el => {
    // Allow the resize notification for display: none to run.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return el.style.getPropertyValue('--active-tab-width')
  })
  expect(hiddenWidth).toBe(`${width}px`)
  await page.locator('.bottom-nav a[href="#/me"]').tap()
  await expect(selected).toBeVisible()
  await expect.poll(distance).toBeLessThan(1)
  await library.getByRole('tab').nth(1).tap()
  await expect(library.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect.poll(distance).toBeLessThan(1)
})

test('phone bottom navigation stays current while destination pages render', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.goto(`${origin}/#/`)
  const nav = page.locator('.bottom-nav')
  const destinations = [
    { href: '#/channel/tv', page: '.filters' },
    { href: '#/me', page: '.page__head' },
    { href: '#/settings', page: '.settings__body' },
    { href: '#/', page: '.scroll__viewport main:not(:has(.settings__body, .page__head, .filters))' },
  ]
  for (let round = 0; round < 3; round++) {
    for (const destination of destinations) {
      await nav.locator(`a[href="${destination.href}"]`).tap()
      await expect(nav.locator('a[aria-current=page]')).toHaveCount(1)
      await expect(nav.locator(`a[href="${destination.href}"]`)).toHaveAttribute('aria-current', 'page')
      await expect(page.locator('.app > div:not([hidden])').locator(destination.page)).toBeVisible()
    }
  }
})

test('Android bottom navigation releases a tapped item during the lens glide', async ({ page }) => {
  await mobileFixture(page, 'android')
  await page.goto(origin + '/#/')
  const dock = page.locator('.bottom-nav')
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'blur')
  // Compare animation order instead of wall-clock delays on a busy test host.
  const events = await dock.evaluateHandle(nav => {
    if (!(nav instanceof HTMLElement)) throw new Error('Missing bottom navigation')
    const log: string[] = []
    nav.addEventListener('animationend', event => {
      if (event.target instanceof Element && event.target.matches('.bottom-nav__item')) {
        log.push(`${event.animationName}:${event.elapsedTime}`)
      }
    })
    nav.addEventListener('transitionend', event => {
      if (!(event.target instanceof Element)) return
      if (event.propertyName === 'transform' && event.target.matches('.bottom-nav__lens')) log.push('lens')
      if (event.propertyName === 'color' && event.target.matches('.bottom-nav__item:not([aria-current])')) {
        log.push(`outgoing:${event.elapsedTime}`)
      }
    })
    return log
  })
  const settings = dock.locator('a[href="#/settings"]')
  const home = dock.locator('a[href="#/"]')
  for (const item of [settings, home, settings]) {
    await item.tap()
    await expect(item).toHaveAttribute('aria-current', 'page')
    await expect.poll(() => events.evaluate(log => log.includes('lens'))).toBe(true)
    const completed = await events.evaluate(log => log.splice(0))
    expect(completed.pop()).toBe('lens')
    expect(completed.sort()).toEqual(['mobile-tab-release:0.11', 'outgoing:0.11'])
    await expect(item).toHaveCSS('transform', 'none')
  }
  await home.press('Enter')
  await expect(home).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => events.evaluate(log => log.includes('lens'))).toBe(true)
  expect(await events.evaluate(log => log.splice(0))).toEqual(['outgoing:0.11', 'lens'])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await settings.tap()
  await expect(settings).toHaveAttribute('aria-current', 'page')
  await expect(settings).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByRole('switch', { name: extra.liquidGlass }).tap()
  await expect(page.locator('html')).not.toHaveAttribute('data-liquid-glass', '')
  await home.tap()
  await expect(home).toHaveAttribute('aria-current', 'page')
  await expect(home).toHaveCSS('animation-name', 'none')
  await events.dispose()
})

test('Android bottom navigation keeps the glass gradients independent of token updates', async ({ page }) => {
  await mobileFixture(page, 'android')
  await page.goto(origin + '/#/')
  const dock = page.locator('.bottom-nav')
  const lens = dock.locator('.bottom-nav__lens')
  await expect(dock).toHaveCSS('background-color', 'rgba(20, 23, 30, 0.78)')
  await expect(dock).toHaveCSS('backdrop-filter', 'none')
  await expect(lens).toHaveCSS('transition-duration', '0.21s, 0.16s')

  // Compare the shipped gradients with the shared material in the same engine.
  // WebView 131 rerasterizes both layers on a tab change if they use var().
  // The CSS minifier omits the default 0% and 100% endpoints on literal gradients.
  const gradients = () => dock.evaluate(nav => [
    getComputedStyle(nav).backgroundImage,
    getComputedStyle(nav.querySelector('.bottom-nav__lens')!).backgroundImage,
  ].map(image => image.replace(/\) 0%,/, '),').replace(/\) 100%\)/, '))')))
  const reference = await page.addStyleTag({ content: `
    .bottom-nav { background-image: var(--lg-sheen), none !important; }
    .bottom-nav__lens { background-image: var(--lg-lens-bg) !important; }
  ` })
  const expected = await gradients()
  await reference.evaluate(el => el.parentNode!.removeChild(el))
  expect(expected.every(image => image.includes('linear-gradient('))).toBe(true)
  expect(await gradients()).toEqual(expected)
  await page.addStyleTag({ content: '.bottom-nav { --lg-sheen: none; --lg-lens-bg: none; }' })
  for (const href of ['#/channel/tv', '#/']) {
    const item = dock.locator(`a[href="${href}"]`)
    await item.tap()
    await expect(item).toHaveAttribute('aria-current', 'page')
    await expect.poll(() => item.evaluate(el => {
      const target = el.getBoundingClientRect()
      const glass = el.parentElement!.querySelector('.bottom-nav__lens')!.getBoundingClientRect()
      return Math.abs(glass.x + glass.width / 2 - target.x - target.width / 2)
    })).toBeLessThan(1)
    expect(await gradients()).toEqual(expected)
  }
})

test('Android bottom navigation retains the dock and lens shadows through Settings', async ({ page }) => {
  await mobileFixture(page, 'android')
  await page.goto(origin + '/#/')
  const dock = page.locator('.bottom-nav')
  const shadows = () => dock.evaluate(nav => [
    getComputedStyle(nav).boxShadow,
    getComputedStyle(nav.querySelector('.bottom-nav__lens')!).boxShadow,
  ])
  await expect(dock).toHaveCSS('background-color', 'rgba(20, 23, 30, 0.78)')
  const home = await shadows()
  expect(home.every(value => value.includes('inset'))).toBe(true)
  for (const href of ['#/me', '#/settings', '#/']) {
    await dock.locator(`a[href="${href}"]`).tap()
    await expect(dock.locator('[aria-current=page]')).toHaveAttribute('href', href)
    expect(await shadows()).toEqual(home)
    const icon = dock.locator('[aria-current=page] .icon')
    if (href === '#/settings') await expect(icon).toHaveCSS('filter', 'none')
    else await expect(icon).toHaveCSS('filter', /drop-shadow/)
  }
})

test('Android bottom navigation fades only the incoming channel or settings viewport', async ({ page }) => {
  await mobileFixture(page, 'android')
  await page.goto(origin + '/#/')
  const app = page.locator('.app')
  const visible = page.locator('.mobile-tab-page[data-active]')
  const settings = page.locator('.mobile-tab-page[data-tab="settings"]')
  const nav = page.locator('.bottom-nav')
  await expect(visible).toHaveCSS('animation-name', 'none')
  for (const href of ['#/channel/tv', '#/settings', '#/channel/tv']) {
    await nav.locator(`a[href="${href}"]`).tap()
    await expect(nav.locator('a[aria-current=page]')).toHaveAttribute('href', href)
    await expect(visible).toHaveCSS('animation-name', 'mobile-tab-arrive')
    await expect(visible).toHaveCSS('transform', 'none')
    await expect(visible).toHaveCSS('opacity', '1')
    await expect(app).toHaveCSS('will-change', 'auto')
    if (href === '#/settings') await expect(settings).toHaveCSS('will-change', 'opacity')
    await expect(visible.locator(href === '#/settings' ? '.setgroup__label' : '.filters__row--sort').first()).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.mobile-tab-page:not([hidden])')).toHaveCount(1)
    await expect(nav).toHaveCSS('animation-name', 'none')
  }
  await expect(settings).toBeHidden()
  await expect(settings).toHaveCSS('will-change', 'auto')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await nav.locator('a[href="#/settings"]').tap()
  await expect(visible.locator('.settings')).toBeVisible()
  await expect(visible).toHaveCSS('animation-name', 'none')
  await expect(settings).toHaveCSS('will-change', 'auto')
  await expect(app).toHaveCSS('will-change', 'auto')
})

test('phone bottom navigation reuses visited tab pages without animated overlap', async ({ page, browserName }) => {
  await mobileFixture(page, browserName === 'webkit' ? 'ios' : 'android')
  await page.goto(`${origin}/#/`)
  const nav = page.locator('.bottom-nav')
  await expect(page.locator('.mobile-tab-page')).toHaveCount(1)
  await nav.locator('a[href="#/channel/tv"]').tap()
  await expect(page.locator('.mobile-tab-page[data-entering], .mobile-tab-page[data-exiting]')).toHaveCount(0)
  await expect(page.locator('.mobile-tab-page:not([hidden])')).toHaveCount(1)
  await expect(page.locator('.mobile-tab-page[hidden]')).toHaveCount(1)
  const channelPage = await page.locator('.filters').elementHandle()
  expect(channelPage).not.toBeNull()
  await nav.locator('a[href="#/me"]').tap()
  const libraryResults = page.locator('.mobile-tab-page[data-active] .empty')
  await expect(libraryResults).toBeVisible()
  const libraryResult = await libraryResults.elementHandle()
  await nav.locator('a[href="#/settings"]').tap()
  await nav.locator('a[href="#/channel/tv"]').tap()
  await nav.locator('a[href="#/me"]').tap()
  expect(await libraryResult!.evaluate(node => node === document.querySelector('.mobile-tab-page[data-active] .empty'))).toBe(true)
  await nav.locator('a[href="#/channel/tv"]').tap()
  await expect(page.locator('.filters')).toBeVisible()
  expect(await channelPage!.evaluate(node => node === document.querySelector('.filters'))).toBe(true)
  await nav.locator('a[href="#/"]').tap()
  await nav.locator('a[href="#/settings"]').tap()
  await nav.locator('a[href="#/"]').tap()
  const homeLocator = page.locator('.mobile-tab-page[data-active] .page')
  await expect(homeLocator).toBeVisible()
  const home = await homeLocator.elementHandle()
  await nav.locator('a[href="#/me"]').tap()
  await nav.locator('a[href="#/"]').tap()
  expect(await home!.evaluate(node => node === document.querySelector('.mobile-tab-page[data-active] .page'))).toBe(true)
})

async function openScrollablePhoneHome(page: Page, platform: 'android' | 'ios') {
  const { files } = await mobileFixture(page, platform)
  const at = Date.now()
  const items = Array.from({ length: 6 }, (_, index) => ({
    id: `db-${2100 + index}`, title: `滚动回归影片 ${index + 1}`, type: 'movie', genres: [],
    poster: 'https://img1.doubanio.com/view/photo/s_ratio_poster/public/p1001.jpg',
  }))
  const ids = items.map(item => item.id)
  files.set('meta-store', JSON.stringify(items.map(item => ({ updatedAt: at, kind: 'movie', item }))))
  files.set('home-v1', JSON.stringify({ version: 1, at, lists: {
    tv: ids, movies: ids, variety: ids, anime: ids, doc: ids, tvRank: [], movieRank: [], animeRank: [],
  } }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${origin}/#/`)
  await expect(page.locator('.mobile-tab-page')).toHaveCount(1)
  const viewport = page.locator('.mobile-tab-page[data-active] .scroll__viewport')
  await expect(viewport.locator('.card').first()).toBeAttached()
  await expect.poll(() => viewport.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(500)
  return viewport
}

test('Android phone hides cached browse pages and restores the active header', async ({ page }) => {
  const viewport = await openScrollablePhoneHome(page, 'android')
  const nav = page.locator('.bottom-nav')
  const hidden = page.locator('.mobile-tab-page[hidden]')
  const topbar = page.locator('.topbar')
  const home = page.locator('.mobile-tab-page[data-tab="home"]')
  const homePadding = await home.locator('.page').evaluate(el => getComputedStyle(el).paddingTop)
  const checkHiddenHome = async () => {
    await expect(home).toHaveAttribute('hidden', '')
    await expect(home).toHaveAttribute('inert', '')
    await expect(home).toHaveAttribute('aria-hidden', 'true')
    expect(await home.evaluate(el => {
      const viewport = el.querySelector<HTMLElement>('.scroll__viewport')!
      viewport.focus()
      return {
        opacity: getComputedStyle(el).opacity,
        padding: getComputedStyle(el.querySelector('.page')!).paddingTop,
        scroll: Math.round(viewport.scrollTop),
        focused: el.contains(document.activeElement),
        hit: document.elementsFromPoint(innerWidth / 2, innerHeight / 2).some(node => el.contains(node)),
      }
    })).toEqual({ opacity: '0', padding: homePadding, scroll: 240, focused: false, hit: false })
  }
  await viewport.evaluate(el => { el.scrollTop = 240 })
  await expect(topbar).toHaveAttribute('data-scrolled', '')
  for (const href of ['#/channel/tv', '#/', '#/channel/tv']) {
    await nav.locator(`a[href="${href}"]`).tap()
    await expect(nav.locator('[aria-current=page]')).toHaveAttribute('href', href)
    await expect(hidden).toHaveCount(1)
    await expect(hidden).toHaveAttribute('inert', '')
    await expect(hidden).toHaveAttribute('aria-hidden', 'true')
    await expect(page.locator('.mobile-tab-page[data-active]')).toHaveCSS('transform', 'none')
    if (href === '#/') {
      await expect(hidden).toHaveAttribute('data-tab', 'channel')
      await expect(hidden).toHaveCSS('display', 'none')
      await expect(home).toHaveCSS('opacity', '1')
      await expect(topbar).toHaveAttribute('data-scrolled', '')
      await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBeCloseTo(240, 0)
    } else {
      await checkHiddenHome()
      await expect(topbar).not.toHaveAttribute('data-scrolled', '')
    }
  }
  await nav.locator('a[href="#/settings"]').tap()
  await expect(hidden).toHaveCount(2)
  await checkHiddenHome()
  await expect(page.locator('.mobile-tab-page[data-tab="channel"]')).toHaveCSS('display', 'none')
  await nav.locator('a[href="#/"]').tap()
  await expect(topbar).toHaveAttribute('data-scrolled', '')
  expect(await hidden.evaluateAll(tabs => tabs.every(tab => !tab.getClientRects().length))).toBe(true)
})

test('hidden phone PageScroll events preserve the active tab header state', async ({ page, browserName }) => {
  const viewport = await openScrollablePhoneHome(page, browserName === 'webkit' ? 'ios' : 'android')
  const nav = page.locator('.bottom-nav')
  await nav.locator('a[href="#/channel/tv"]').tap()
  await expect(page.locator('.mobile-tab-page[data-active] .filters')).toBeVisible()
  const channelViewport = await viewport.elementHandle()
  expect(channelViewport).not.toBeNull()
  await nav.locator('a[href="#/"]').tap()
  await expect(viewport.locator('.card').first()).toBeAttached()
  await viewport.evaluate(async el => {
    // Let native hide/show ResizeObserver notifications finish before injecting a late scroll event.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    el.scrollTop = 240
    el.dispatchEvent(new Event('scroll'))
  })
  const topbar = page.locator('.topbar')
  await expect(topbar).toHaveAttribute('data-scrolled', '')
  const hiddenEvent = await channelViewport!.evaluate(async el => {
    const hidden = el.closest<HTMLElement>('.mobile-tab-page')!.hidden
    const top = el.scrollTop
    el.dispatchEvent(new Event('scroll'))
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return { hidden, top }
  })
  expect(hiddenEvent).toEqual({ hidden: true, top: 0 })
  await expect(topbar).toHaveAttribute('data-scrolled', '')
  await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBeCloseTo(240, 0)
})

test('cached phone PageScroll observers skip hidden layout reads', async ({ page, browserName }) => {
  const viewport = await openScrollablePhoneHome(page, browserName === 'webkit' ? 'ios' : 'android')
  const homeViewport = await viewport.elementHandle()
  expect(homeViewport).not.toBeNull()
  await homeViewport!.evaluate(el => {
    // Delegate to the native getter so real hide/show observer delivery and geometry stay intact.
    let prototype = Object.getPrototypeOf(el)
    while (prototype && !Object.getOwnPropertyDescriptor(prototype, 'scrollHeight')) prototype = Object.getPrototypeOf(prototype)
    const read = Object.getOwnPropertyDescriptor(prototype, 'scrollHeight')!.get!
    let hiddenReads = 0
    let visibleReads = 0
    el.setAttribute('data-hidden-scroll-height-reads', '0')
    el.setAttribute('data-visible-scroll-height-reads', '0')
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => {
      if (el.closest<HTMLElement>('.mobile-tab-page')!.hidden) {
        el.setAttribute('data-hidden-scroll-height-reads', String(++hiddenReads))
      } else {
        el.setAttribute('data-visible-scroll-height-reads', String(++visibleReads))
      }
      return read.call(el)
    } })
    // Check the wrapper while visible without requiring production code to read layout on activation.
    void el.scrollHeight
  })
  try {
    const nav = page.locator('.bottom-nav')
    await nav.locator('a[href="#/channel/tv"]').tap()
    await expect(page.locator('.mobile-tab-page[data-active] .filters')).toBeVisible()
    const hidden = await homeViewport!.evaluate(async el => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return { hidden: el.closest<HTMLElement>('.mobile-tab-page')!.hidden,
        reads: Number(el.getAttribute('data-hidden-scroll-height-reads')) }
    })
    expect(hidden).toEqual({ hidden: true, reads: 0 })
    expect(await homeViewport!.evaluate(el => Number(el.getAttribute('data-visible-scroll-height-reads')))).toBeGreaterThan(0)
  } finally {
    await homeViewport!.evaluate(el => {
      Reflect.deleteProperty(el, 'scrollHeight')
      el.removeAttribute('data-hidden-scroll-height-reads')
      el.removeAttribute('data-visible-scroll-height-reads')
    })
  }
})

test('phone Home return position survives unrelated tabs and a cleared tab cache', async ({ page, browserName }) => {
  const viewport = await openScrollablePhoneHome(page, browserName === 'webkit' ? 'ios' : 'android')
  const homeViewport = await viewport.elementHandle()
  expect(homeViewport).not.toBeNull()
  const top = await viewport.evaluate(el => {
    el.scrollTop = 240
    el.dispatchEvent(new Event('scroll'))
    return el.scrollTop
  })
  expect(top).toBeGreaterThan(200)
  await expect(page.locator('.topbar')).toHaveAttribute('data-scrolled', '')
  const nav = page.locator('.bottom-nav')
  for (const href of ['#/channel/tv', '#/me', '#/settings']) {
    await nav.locator(`a[href="${href}"]`).tap()
    await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute('href', href)
    expect(await homeViewport!.evaluate(el => el.isConnected && el.closest<HTMLElement>('.mobile-tab-page')!.hidden)).toBe(true)
  }
  // Leave the tab routes without reloading so restoration must use the saved page memory.
  await page.evaluate(() => { location.hash = '/search' })
  await expect(page.locator('main.search-home')).toBeVisible()
  await expect(page.locator('.mobile-tab-page')).toHaveCount(0)
  expect(await homeViewport!.evaluate(el => el.isConnected)).toBe(false)
  await page.evaluate(() => { location.hash = '/' })
  await expect(viewport.locator('.card').first()).toBeAttached()
  await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBeCloseTo(top, 0)
})

test('tablet rail switches cached pages without animated overlap on iPad and Android tablets', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await mobileFixture(page, browserName === 'webkit' ? 'ipados' : 'android')
  await page.goto(`${origin}/#/`)
  const rail = page.locator('.tablet-rail')
  await rail.locator('a[href="#/channel/tv"]').tap()
  await expect(page.locator('.mobile-tab-page[data-entering], .mobile-tab-page[data-exiting]')).toHaveCount(0)
  await expect(page.locator('.mobile-tab-page:not([hidden])')).toHaveCount(1)
  await expect(page.locator('.mobile-tab-page[hidden]')).toHaveCount(1)
  await expect(page.locator('.mobile-tab-page[hidden]')).toHaveAttribute('aria-hidden', 'true')
  await expect(page.locator('.mobile-tab-page[hidden]')).toHaveAttribute('inert', '')
  await expect(rail.locator('a[href="#/channel/tv"]')).toHaveAttribute('aria-current', 'page')
})
