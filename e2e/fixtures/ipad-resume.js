// Injected only by the iPad simulator test. Keep the packaged UI, player,
// playlist registration, hls.js and decoder. Replace provider I/O at the proxy.
(() => {
  history.replaceState(null, '', '#/detail/db-1001')
  const fixture = window.resumeTest = { reads: 0, loads: 0, locked: false, spinners: 0, events: [], requests: [] }
  const attachVideo = () => {
    const video = document.querySelector('.player__video')
    if (!video || fixture.video === video) return
    fixture.video = video
    for (const name of ['loadstart', 'durationchange', 'loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough',
      'play', 'playing', 'pause', 'waiting', 'seeking', 'seeked', 'emptied', 'stalled', 'suspend', 'error']) {
      video.addEventListener(name, () => fixture.events.push([name, Number(video.currentTime.toFixed(2)),
        video.readyState, video.networkState, video.error?.code ?? 0]))
    }
  }
  new MutationObserver(attachVideo).observe(document, { childList: true, subtree: true })
  const createURL = URL.createObjectURL
  URL.createObjectURL = object => {
    if (typeof MediaSource !== 'undefined' && object instanceof MediaSource) {
      fixture.source = object
      for (const name of ['sourceopen', 'sourceended', 'sourceclose']) {
        object.addEventListener(name, () => fixture.events.push([name, object.readyState, object.sourceBuffers.length]))
      }
    }
    return createURL(object)
  }
  const read = window.fetch.bind(window)
  const missing = () => new Response('', { status: 404 })
  const json = body => new Response(JSON.stringify(body))
  const localSegment = url => {
    fixture.loads++
    if (fixture.locked) return '/missing.mp4'
    const encoded = url.searchParams.get('u').replace(/-/g, '+').replace(/_/g, '/')
    const name = new URL(atob(encoded)).pathname
    return ['/init.mp4', '/one.m4s', '/two.m4s'].includes(name) ? name : '/missing.mp4'
  }
  const open = XMLHttpRequest.prototype.open
  XMLHttpRequest.prototype.open = function (method, address, ...args) {
    const url = new URL(address, location.href)
    if (url.pathname.startsWith('/__panda/seg/')) address = localSegment(url)
    const local = String(address)
    this.addEventListener('loadend', () => {
      let length = 0
      try { length = this.response?.byteLength ?? this.responseText?.length ?? 0 } catch {}
      fixture.requests.push({ local, status: this.status, readyState: this.readyState, length })
    }, { once: true })
    return open.call(this, method, local, ...args)
  }
  window.fetch = async (input, options) => {
    const url = new URL(input.url || input, location.href)
    if (url.origin !== location.origin) return missing()
    if (url.pathname.startsWith('/__panda/seg/')) return read(localSegment(url), options)
    if (url.pathname.startsWith('/__panda/storage/')) return options?.method === 'POST' ? new Response() : missing()
    if (url.pathname !== '/__panda/fetch') return read(input, options)
    const upstream = new URL(JSON.parse(options.body).url)
    if (upstream.pathname.endsWith('/play-sources.json')) return json({
      version: 1000, verifiedAt: '2027-01-01', maxDropRatio: 0.15, foreignBlockMaxSeconds: 60,
      sources: [{ key: 'b', name: 'b', api: 'https://b.fixture.example.org/vod', enabled: true,
        priority: 1, adPaths: [], fingerprints: [] }],
    })
    if (upstream.pathname.endsWith('/movie/1001')) return json({
      id: '1001', title: '回归影片', type: 'movie', year: '2023', durations: ['40分钟'],
    })
    if (upstream.hostname === 'b.fixture.example.org' || upstream.hostname === 'media.fixture.example.org') {
      fixture.reads++
      if (fixture.locked) return missing()
      if (upstream.pathname === '/vod') return json({ list: [{
        vod_id: '1', vod_name: '回归影片', vod_year: '2023', type_name: '电影', vod_play_from: 'fixture',
        vod_play_url: '正片$https://media.fixture.example.org/b.m3u8',
      }] })
      if (upstream.pathname === '/b.m3u8') return new Response([
        '#EXTM3U', '#EXT-X-VERSION:7', '#EXT-X-TARGETDURATION:6', '#EXT-X-MAP:URI="init.mp4"',
        '#EXTINF:6,', 'one.m4s', '#EXTINF:6,', 'two.m4s', '#EXT-X-ENDLIST',
      ].join('\n'))
    }
    return missing()
  }
  fixture.visible = visible => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: !visible })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: visible ? 'visible' : 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  }
  fixture.lock = () => {
    const player = document.querySelector('.player')
    fixture.saved = fixture.video.currentTime
    fixture.locked = true
    fixture.before = [fixture.reads, fixture.loads]
    new MutationObserver(records => {
      let waiting = player.hasAttribute('data-waiting')
      for (let index = records.length - 1; index >= 0; index--) {
        if (waiting) fixture.spinners++
        waiting = records[index].oldValue !== null
      }
    }).observe(player, { attributeFilter: ['data-waiting'], attributeOldValue: true })
    fixture.visible(false)
    const now = Date.now
    Date.now = () => now() + 75 * 60000
  }
  fixture.evict = () => {
    const buffer = fixture.source.sourceBuffers[0]
    buffer.addEventListener('updateend', () => {
      fixture.evicted = buffer.buffered.length === 0 && fixture.video.buffered.length === 0
    }, { once: true })
    buffer.remove(0, fixture.source.duration)
  }
})()
