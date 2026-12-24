import { describe, expect, it, vi } from 'vitest'
import { extra } from '../src/copy.extra'
import { createUpstreamChecker, upstreamCompareUrl, UPSTREAM_RESPONSE_LIMIT } from '../src/shared/upstream-updates'
import { checkUpstreamUpdate } from '../src/main/upstream-updates'
import { getText } from '../src/main/playback/network'
import { initialUserState, parseUserState, reduceUser } from '../src/shared/user-state'

vi.mock('../src/main/playback/network', () => ({ getText: vi.fn() }))

const baseline = { repository: '7788dev/PandaTv', branch: 'master', adoptedCommit: '1'.repeat(40) }
const apiUrl = `https://api.github.com/repos/${baseline.repository}/compare/${baseline.adoptedCommit}...master?per_page=1`
const response = (value: unknown) => ({ status: 200, url: apiUrl, text: JSON.stringify(value) })

describe('shared upstream tracking', () => {
  it('enables both automatic checks by default and migrates existing saved user data', () => {
    const state = initialUserState()
    expect(state.settings.appUpdateAutoCheck).toBe(true)
    expect(state.settings.upstreamUpdateAutoCheck).toBe(true)
    const migrated = parseUserState(JSON.stringify({ ...state, settings: { upstreamUpdateAutoCheck: false } }))
    expect(migrated.settings.appUpdateAutoCheck).toBe(true)
    expect(migrated.settings.upstreamUpdateAutoCheck).toBe(true)
    const optedIn = reduceUser(state, { type: 'settings', patch: { upstreamUpdateAutoCheck: true } })
    expect(parseUserState(JSON.stringify(optedIn)).settings.upstreamUpdateAutoCheck).toBe(true)
    const optedOut = reduceUser(state, { type: 'settings', patch: { appUpdateAutoCheck: false, upstreamUpdateAutoCheck: false } })
    expect(parseUserState(JSON.stringify(optedOut)).settings).toMatchObject({
      appUpdateAutoCheck: false,
      upstreamUpdateAutoCheck: false,
    })
  })

  it('starts requests only when called and shares concurrent checks', async () => {
    const fetchComparison = vi.fn().mockResolvedValue(response({ status: 'identical', ahead_by: 0, behind_by: 0 }))
    const check = createUpstreamChecker(fetchComparison, baseline)
    expect(fetchComparison).not.toHaveBeenCalled()
    const first = check()
    expect(check()).toBe(first)
    await expect(first).resolves.toEqual({ status: 'current', adoptedCommit: baseline.adoptedCommit, compareUrl: upstreamCompareUrl(baseline) })
    expect(fetchComparison).toHaveBeenCalledTimes(1)
    await check()
    expect(fetchComparison).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['ahead', 3, 0, 'available'],
    ['behind', 0, 2, 'history-changed'],
    ['diverged', 3, 2, 'history-changed'],
  ])('handles %s history', async (status, aheadBy, behindBy, expected) => {
    const check = createUpstreamChecker(vi.fn().mockResolvedValue(response({ status, ahead_by: aheadBy, behind_by: behindBy })), baseline)
    await expect(check()).resolves.toMatchObject({ status: expected, adoptedCommit: baseline.adoptedCommit })
  })

  it.each([
    null,
    [],
    { status: 'ahead', ahead_by: -1, behind_by: 0 },
    { status: 'ahead', ahead_by: 1.5, behind_by: 0 },
    { status: 'ahead', ahead_by: 1 },
    { status: 'identical', ahead_by: 1, behind_by: 0 },
    { status: 'unknown', ahead_by: 0, behind_by: 0 },
  ])('rejects malformed comparison data %j', async value => {
    await expect(createUpstreamChecker(vi.fn().mockResolvedValue(response(value)), baseline)()).rejects.toThrow(extra.upstreamUpdateFailed)
  })

  it.each([
    { status: 403 },
    { status: undefined },
    { url: 'https://example.com/comparison' },
    { url: 'invalid-url' },
    { text: '{' },
    { text: ' '.repeat(UPSTREAM_RESPONSE_LIMIT + 1) },
  ])('rejects invalid upstream responses', async override => {
    const fetchComparison = vi.fn().mockResolvedValue({ ...response({ status: 'identical', ahead_by: 0, behind_by: 0 }), ...override })
    await expect(createUpstreamChecker(fetchComparison, baseline)()).rejects.toThrow(extra.upstreamUpdateFailed)
  })

  it('allows retry after a request fails', async () => {
    const fetchComparison = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(response({ status: 'identical', ahead_by: 0, behind_by: 0 }))
    const check = createUpstreamChecker(fetchComparison, baseline)
    await expect(check()).rejects.toThrow(extra.upstreamUpdateFailed)
    await expect(check()).resolves.toHaveProperty('status', 'current')
  })

  it('rejects invalid baseline data before requesting it', async () => {
    const fetchComparison = vi.fn()
    await expect(createUpstreamChecker(fetchComparison, { ...baseline, repository: 'https://example.com' })()).rejects.toThrow(extra.upstreamUpdateFailed)
    await expect(createUpstreamChecker(fetchComparison, { ...baseline, branch: '../settings' })()).rejects.toThrow(extra.upstreamUpdateFailed)
    await expect(createUpstreamChecker(fetchComparison, { ...baseline, branch: 'feature//broken' })()).rejects.toThrow(extra.upstreamUpdateFailed)
    expect(fetchComparison).not.toHaveBeenCalled()
  })
})

describe('desktop upstream adapter', () => {
  it('uses the bounded main-process network transport and saved baseline', async () => {
    vi.mocked(getText).mockResolvedValue({ status: 200, url: new URL(apiUrl), text: JSON.stringify({ status: 'identical', ahead_by: 0, behind_by: 0 }) })
    await expect(checkUpstreamUpdate()).resolves.toHaveProperty('status', 'current')
    expect(getText).toHaveBeenCalledWith(
      expect.stringMatching(/^https:\/\/api\.github\.com\/repos\/7788dev\/PandaTv\/compare\/[a-f0-9]{40}\.\.\.master\?per_page=1$/),
      expect.objectContaining({ followRedirects: false, timeoutMs: 8500, signal: expect.any(AbortSignal) }),
      UPSTREAM_RESPONSE_LIMIT,
    )
  })
})
