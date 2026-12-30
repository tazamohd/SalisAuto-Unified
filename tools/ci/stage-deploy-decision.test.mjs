/** The stage deploy rule, against real git histories in a temp directory.
 *  Run: node --test tools/ci/stage-deploy-decision.test.mjs */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { decide, DEPLOY_PATHS } from './stage-deploy-decision.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const workflow = (name) => readFileSync(join(here, '../../.github/workflows', name), 'utf8')

function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), 'salis-stage-deploy-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'main')
  const commit = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), text)
    git('add', '-A')
    git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', path)
    return git('rev-parse', 'HEAD')
  }
  return { dir, commit }
}

test('an API change whose CI run was cancelled ships with the docs change after it', (t) => {
  const { dir, commit } = repo(t)
  const deployed = commit('server/a.ts', '1')
  commit('server/a.ts', '2')
  const docsOnly = commit('docs/a.md', 'x')
  assert.equal(decide(docsOnly, deployed, dir).deploy, true)
})

test('documents alone since the last deploy do not redeploy', (t) => {
  const { dir, commit } = repo(t)
  const deployed = commit('server/a.ts', '1')
  commit('docs/a.md', 'x')
  const tip = commit('docs/b.md', 'x')
  assert.equal(decide(tip, deployed, dir).deploy, false)
})

test('every deploy path triggers a deploy', (t) => {
  const { dir, commit } = repo(t)
  let previous = commit('README.md', 'x')
  for (const path of DEPLOY_PATHS) {
    const next = commit(path.endsWith('/') ? `${path}file` : path, 'x')
    assert.equal(decide(next, previous, dir).deploy, true, path)
    previous = next
  }
})

test('a late CI run for an older commit does not move stage backwards', (t) => {
  const { dir, commit } = repo(t)
  const older = commit('server/a.ts', '1')
  const deployed = commit('server/a.ts', '2')
  assert.equal(decide(older, deployed, dir).deploy, false)
  assert.equal(decide(deployed, deployed, dir).deploy, false)
})

test('no record, or a record git cannot find, deploys', (t) => {
  const { dir, commit } = repo(t)
  const tip = commit('docs/a.md', 'x')
  assert.equal(decide(tip, '', dir).deploy, true)
  assert.equal(decide(tip, undefined, dir).deploy, true)
  assert.equal(decide(tip, 'f'.repeat(40), dir).deploy, true)
})

test('an unknown commit to deploy is an error, not a decision', (t) => {
  const { dir, commit } = repo(t)
  const deployed = commit('server/a.ts', '1')
  assert.throws(() => decide('f'.repeat(40), deployed, dir), /not a commit/)
})

test('the command writes the job output the workflow reads', (t) => {
  const { dir, commit } = repo(t)
  const deployed = commit('server/a.ts', '1')
  const tip = commit('docs/a.md', 'x')
  const out = join(dir, 'output')
  const run = spawnSync(process.execPath, [join(here, 'stage-deploy-decision.mjs'), tip, deployed],
    { cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: out } })
  assert.equal(run.status, 0, run.stderr)
  assert.equal(readFileSync(out, 'utf8'), 'deploy=false\n')
})

test('everything deploy-api.yml ships to the host is a deploy path', () => {
  const shipped = workflow('deploy-api.yml').match(/git archive --format=tar "\$sha" \\\n([^|]+?)\s*\\\n/)?.[1].trim().split(/\s+/)
  assert.ok(shipped?.length, 'the git archive line was not found in deploy-api.yml')
  const watched = DEPLOY_PATHS.map((p) => p.replace(/\/$/, ''))
  assert.deepEqual(shipped.filter((p) => !watched.includes(p)), [])
})
