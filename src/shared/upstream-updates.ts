import { extra } from '../copy.extra'
import type { UpstreamUpdateResult } from './api'
import upstreamBaselineJson from '../../resources/upstream-baseline.json'

export interface UpstreamBaseline {
  repository: string
  branch: string
  adoptedCommit: string
}

export interface UpstreamResponse {
  status?: number
  url: string | URL
  text: string
}

export interface UpstreamRequestOptions {
  headers: Record<string, string>
  timeoutMs: number
}

type FetchComparison = (url: string, options: UpstreamRequestOptions) => Promise<UpstreamResponse>

const API_ORIGIN = 'https://api.github.com'
export const UPSTREAM_RESPONSE_LIMIT = 2 * 1024 * 1024
const upstreamBaseline: UpstreamBaseline = upstreamBaselineJson

export function upstreamCompareUrl(baseline: UpstreamBaseline = upstreamBaseline): string {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(baseline.repository) ||
      !/^[A-Za-z0-9_.\/-]{1,100}$/.test(baseline.branch) || baseline.branch.split('/').some(part => !part || part === '.' || part === '..') ||
      !/^[a-f0-9]{40}$/i.test(baseline.adoptedCommit)) {
    throw new Error(extra.upstreamUpdateFailed)
  }
  return `https://github.com/${baseline.repository}/compare/${baseline.adoptedCommit}...${encodeURIComponent(baseline.branch)}`
}

export function createUpstreamChecker(fetchComparison: FetchComparison, baseline: UpstreamBaseline = upstreamBaseline): () => Promise<UpstreamUpdateResult> {
  let flight: Promise<UpstreamUpdateResult> | undefined

  const check = async (): Promise<UpstreamUpdateResult> => {
    const compareUrl = upstreamCompareUrl(baseline)
    const url = `${API_ORIGIN}/repos/${baseline.repository}/compare/${baseline.adoptedCommit}...${encodeURIComponent(baseline.branch)}?per_page=1`
    const response = await fetchComparison(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'MuFlow',
      },
      timeoutMs: 8_500,
    })
    let responseOrigin: string
    try { responseOrigin = new URL(response.url).origin }
    catch { throw new Error(extra.upstreamUpdateFailed) }
    if (response.status === undefined || response.status < 200 || response.status >= 300 ||
        responseOrigin !== API_ORIGIN || new TextEncoder().encode(response.text).byteLength > UPSTREAM_RESPONSE_LIMIT) {
      throw new Error(extra.upstreamUpdateFailed)
    }
    const parsed: unknown = JSON.parse(response.text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(extra.upstreamUpdateFailed)
    const { status, ahead_by: aheadBy, behind_by: behindBy } = parsed as Record<string, unknown>
    if (typeof aheadBy !== 'number' || !Number.isSafeInteger(aheadBy) || aheadBy < 0 ||
        typeof behindBy !== 'number' || !Number.isSafeInteger(behindBy) || behindBy < 0) {
      throw new Error(extra.upstreamUpdateFailed)
    }
    if (status === 'identical' && aheadBy === 0 && behindBy === 0) {
      return { status: 'current', adoptedCommit: baseline.adoptedCommit, compareUrl }
    }
    if (status === 'ahead' && aheadBy > 0 && behindBy === 0) {
      return { status: 'available', adoptedCommit: baseline.adoptedCommit, aheadBy, compareUrl }
    }
    if ((status === 'behind' && aheadBy === 0 && behindBy > 0) ||
        (status === 'diverged' && aheadBy > 0 && behindBy > 0)) {
      return { status: 'history-changed', adoptedCommit: baseline.adoptedCommit, aheadBy, behindBy, compareUrl }
    }
    throw new Error(extra.upstreamUpdateFailed)
  }

  return () => flight ??= check().catch(() => {
    throw new Error(extra.upstreamUpdateFailed)
  }).finally(() => { flight = undefined })
}
