/** For each local-only drizzle file, find the remote file whose body is
 *  identical (CR and the leading number normalised away). A match means the
 *  local file is a stale copy of a migration the remote already has.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = process.argv[2]
const drizzle = path.join(REPO, 'server/drizzle')
const norm = (t) => t.replace(/\r\n/g, '\n').replace(/\b\d{4}_/g, 'NNNN_').replace(/\b\d{4}\b/g, 'NNNN').trim()

const remoteNames = execFileSync('git', ['ls-tree', '-r', '--name-only', 'origin/main', 'server/drizzle/'], {
  cwd: REPO,
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => f.endsWith('.sql'))
  .map((f) => path.basename(f))
const localNames = fs.readdirSync(drizzle).filter((f) => f.endsWith('.sql'))
const suffix = (n) => n.slice(5)

const remoteByNorm = new Map()
for (const r of remoteNames) {
  const body = norm(execFileSync('git', ['show', `origin/main:server/drizzle/${r}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 }))
  remoteByNorm.set(body, r)
}
const remoteSuffixes = new Set(remoteNames.map(suffix))

console.log('local-only files: stale duplicate of a remote migration, or genuinely new?\n')
for (const l of localNames.filter((n) => !remoteSuffixes.has(suffix(n)))) {
  const body = norm(fs.readFileSync(path.join(drizzle, l), 'utf8'))
  const twin = remoteByNorm.get(body)
  console.log(`  ${l}`)
  console.log(`     ${twin ? `STALE DUPLICATE of remote ${twin}` : 'GENUINELY NEW'}`)
}
