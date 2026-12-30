#!/usr/bin/env node
/**
 * Does this green commit on `main` need a stage deploy?
 *
 * Called by `.github/workflows/deploy-api-stage.yml`. It compares the commit CI
 * just passed with the last commit an automatic stage deploy put on the host,
 * NOT with the commit's own parent. CI on `main` cancels a run when a newer
 * push arrives, so a merge that changed the API can lose its CI run to a merge
 * that changed only documents. Looking at the newest merge alone then says
 * "nothing to deploy" and the API change is left behind until some later merge
 * happens to touch the API.
 *
 * Every doubt resolves to a deploy: a redundant deploy is harmless, a skipped
 * one is not. It answers "no" in exactly two cases, both proved from git:
 *   - nothing in DEPLOY_PATHS differs from what was last deployed;
 *   - what was last deployed already contains this commit (an older CI run that
 *     finished late), so deploying it would move stage backwards.
 *
 * Usage: node tools/ci/stage-deploy-decision.mjs <commit> [<last deployed commit>]
 * Prints the reason, and writes `deploy=true|false` to $GITHUB_OUTPUT when set.
 * Needs full history (`fetch-depth: 0`).
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** What the image builds and the stack are made of: the paths deploy-api.yml
 *  ships to the host, plus the two workflows that do the deploying. */
export const DEPLOY_PATHS = [
  'server/',
  'packages/contract/',
  'app/',
  'Dockerfile',
  'nginx.conf',
  'deploy/stack/',
  'deploy/edge/',
  '.dockerignore',
  '.github/workflows/deploy-api.yml',
  '.github/workflows/deploy-api-stage.yml',
]

export function decide(commit, deployed, cwd = process.cwd()) {
  const git = (...args) => spawnSync('git', args, { cwd, encoding: 'utf8' }).status
  if (git('cat-file', '-e', `${commit}^{commit}`) !== 0) {
    throw new Error(`${commit} is not a commit in this checkout`)
  }
  if (!deployed) {
    return { deploy: true, reason: 'No earlier automatic stage deploy is recorded; deploying.' }
  }
  if (git('cat-file', '-e', `${deployed}^{commit}`) !== 0) {
    return { deploy: true, reason: `The last deployed commit ${deployed} is not in this history; deploying to be safe.` }
  }
  if (git('merge-base', '--is-ancestor', commit, deployed) === 0) {
    return { deploy: false, reason: `Stage was last deployed from ${deployed}, which already contains ${commit}.` }
  }
  // 0 = no change, 1 = change, anything else = git could not tell. Only a
  // definite 0 may skip.
  const diff = git('diff', '--quiet', deployed, commit, '--', ...DEPLOY_PATHS)
  if (diff === 0) {
    return { deploy: false, reason: `No API-relevant change since the last deployed commit ${deployed}.` }
  }
  return {
    deploy: true,
    reason: diff === 1
      ? `API-relevant changes since the last deployed commit ${deployed}; deploying.`
      : `git could not compare with ${deployed}; deploying to be safe.`,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [commit, deployed] = process.argv.slice(2)
  if (!commit) {
    console.error('usage: stage-deploy-decision.mjs <commit> [<last deployed commit>]')
    process.exit(2)
  }
  const { deploy, reason } = decide(commit, deployed)
  console.log(reason)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `deploy=${deploy}\n`)
}
