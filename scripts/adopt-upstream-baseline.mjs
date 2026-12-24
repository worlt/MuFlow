import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const baselinePath = resolve(root, 'resources/upstream-baseline.json')
const commitPattern = /^[a-f0-9]{40}$/i

function git(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

function isAncestor(older, newer) {
  return spawnSync('git', ['merge-base', '--is-ancestor', older, newer], { cwd: root, stdio: 'ignore' }).status === 0
}

function main() {
  const [candidate, ...extraArgs] = process.argv.slice(2)
  if (!candidate || extraArgs.length || !commitPattern.test(candidate)) {
    throw new Error('用法：npm run upstream:adopt -- <上游提交的 40 位 SHA>')
  }

  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'))
  const candidateCommit = git(['rev-parse', '--verify', `${candidate}^{commit}`])
  if (candidateCommit.toLowerCase() !== candidate.toLowerCase()) {
    throw new Error('提交 SHA 无效或不是完整的 40 位 SHA')
  }

  const upstreamRef = `refs/remotes/origin/${baseline.branch}`
  git(['rev-parse', '--verify', `${upstreamRef}^{commit}`])
  if (!isAncestor(baseline.adoptedCommit, candidateCommit)) {
    throw new Error('新基线必须位于当前已采纳基线之后')
  }
  if (!isAncestor(candidateCommit, upstreamRef)) {
    throw new Error(`提交不属于本地已保存的 origin/${baseline.branch} 历史`)
  }

  const updated = { ...baseline, adoptedCommit: candidateCommit }
  const temporaryPath = `${baselinePath}.tmp`
  writeFileSync(temporaryPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8')
  renameSync(temporaryPath, baselinePath)
  process.stdout.write(`已将上游基线更新为 ${candidateCommit}\n`)
}

try {
  main()
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
}
