import { describe, expect, it } from 'vitest'
import { extra } from '../src/copy.extra'
import { matchesPlaybackLine, playbackLineKey, playbackSourceChoices, playbackSourceKey } from '../src/shared/playback-sources'

describe('playback line choices', () => {
  const source = { key: 'tvbox:station', name: '站点' }
  const first = { source, lineName: '线路一' }
  const second = { source, lineName: '线路二' }

  it('keeps the playing flag selected when another flag arrives at the same station', () => {
    const selected = playbackLineKey(source.key, first.lineName)
    expect(playbackSourceChoices([first], source.key, selected)).toEqual({ list: [source], current: source.key })
    const extended = playbackSourceChoices([second, first, first], source.key, selected)
    expect(extended.list.map(value => value.name)).toEqual(['站点 / 线路二', '站点 / 线路一'])
    expect(extended.current).toBe(selected)
    expect(extended.list.find(value => value.key === selected)?.name).toBe('站点 / 线路一')
  })

  it('selects just the requested flag while preserving old station-level choices', () => {
    const selected = playbackLineKey(source.key, second.lineName)
    expect([first, second].filter(line => matchesPlaybackLine(line, selected))).toEqual([second])
    expect([first, second].filter(line => matchesPlaybackLine(line, source.key))).toEqual([first, second])
    expect(playbackSourceKey(selected)).toBe(source.key)
    expect(playbackSourceKey(source.key)).toBe(source.key)
  })

  it('uses the configured source name instead of exposing URL-shaped line labels', () => {
    const choices = playbackSourceChoices([
      { source, lineName: 'https://media.example/video/one.m3u8?token=private' },
      { source, lineName: 'https://media.example/video/two.m3u8?token=private' },
    ])
    expect(choices.list.map(value => value.name)).toEqual(['站点', '站点'])
    expect(JSON.stringify(choices.list)).not.toContain('https://')
  })

  it('uses the saved name for a direct import and keeps the selected flag intact after a rename', () => {
    const site = { key: 'custom:direct', name: 'catalogue.example.org' }
    const lines = ['media.example.org/video', '//media.example.org/file', '高清'].map(lineName => ({ source: site, lineName }))
    const current = playbackLineKey(site.key, lines[0]!.lineName)
    const choices = playbackSourceChoices(lines, site.key, current, key => key === site.key ? '客厅 2.0' : undefined)
    expect(choices.list.map(entry => entry.name)).toEqual(['客厅 2.0', '客厅 2.0', '客厅 2.0 / 高清'])
    expect(choices.current).toBe(current)
    const renamed = playbackSourceChoices(lines, site.key, current, () => '备用片库')
    expect(renamed.list[0]).toEqual({ key: current, name: '备用片库' })
    expect(renamed.current).toBe(current)
    expect(site.name).toBe('catalogue.example.org')
  })

  it.each(['https://example.org/vod', 'example.org:8080/vod', '//example.org/vod', ''])(
    'hides an address or missing station name without a saved label (%s)', name => {
      const choices = playbackSourceChoices([{ source: { ...source, name }, lineName: 'main' }])
      expect(choices.list).toEqual([{ key: source.key, name: extra.customRouteImported }])
    })
})
