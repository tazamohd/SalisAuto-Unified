/** Union-merge ar-overrides.ts with git's own merge-file, then drop a key that
 *  appears twice — keeping the first occurrence *with its value lines* — so
 *  TypeScript sees no duplicate property and no orphan value.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const REPO = process.argv[2]
const REL = 'app/src/data/ar-overrides.ts'
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ar-union-'))
const base = path.join(tmp, 'base.ts')
const ours = path.join(tmp, 'ours.ts')
const theirs = path.join(tmp, 'theirs.ts')
const out = path.join(tmp, 'out.ts')

const mergeBase = execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: REPO, encoding: 'utf8' }).trim()
fs.writeFileSync(base, execFileSync('git', ['show', `${mergeBase}:${REL}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 }))
fs.writeFileSync(ours, execFileSync('git', ['show', `HEAD:${REL}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 }))
fs.writeFileSync(theirs, execFileSync('git', ['show', `origin/main:${REL}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 }))

execFileSync('git', ['merge-file', '--union', '-p', ours, base, theirs], { cwd: REPO, stdio: ['ignore', fs.openSync(out, 'w'), 'inherit'] })

/* Dedupe by key, dropping the whole entry (key line plus its continuation
 *  lines) when the key was already seen. */
const lines = fs.readFileSync(out, 'utf8').split('\n')
const kept = []
const seen = new Set()
const dropped = []
for (let i = 0; i < lines.length; i += 1) {
  const m = lines[i].match(/^(\s{2})"((?:[^"\\]|\\.)*)"\s*:/)
  if (!m) {
    kept.push(lines[i])
    continue
  }
  const key = m[2]
  if (seen.has(key)) {
    dropped.push(key)
    /* Skip the entry's continuation lines: they belong to this key. */
    let j = i + 1
    while (j < lines.length && /^\s{4}/.test(lines[j]) && !/^\s{2}"/.test(lines[j])) {
      j += 1
    }
    i = j - 1
    continue
  }
  seen.add(key)
  kept.push(lines[i])
}

fs.writeFileSync(path.join(REPO, REL), kept.join('\n'))
console.log('union-merged ' + REL)
console.log('keys: ' + seen.size + ', duplicates dropped: ' + (dropped.length ? dropped.join(' | ') : 'none'))
