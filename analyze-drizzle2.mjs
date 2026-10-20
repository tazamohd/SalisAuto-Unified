/** Compare local drizzle files against remote ones by *name suffix* and by
 *  content with the leading number normalised away, to find renumbered twins.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = process.argv[2]
const drizzle = path.join(REPO, 'server/drizzle')

const remoteNames = execFileSync('git', ['ls-tree', '-r', '--name-only', 'origin/main', 'server/drizzle/'], {
  cwd: REPO,
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => f.endsWith('.sql'))
  .map((f) => path.basename(f))

const localNames = fs.readdirSync(drizzle).filter((f) => f.endsWith('.sql'))
const suffix = (n) => n.slice(5)

// Every local file whose descriptive name also exists on the remote, and how
// different the bodies are once the leading number is normalised away.
const norm = (text) => text.replace(/\b\d{4}_/g, 'NNNN_').replace(/\b\d{4}\b/g, 'NNNN')

const localBySuffix = new Map(localNames.map((n) => [suffix(n), n]))
const pairs = []
for (const remote of remoteNames) {
  const s = suffix(remote)
  const local = localBySuffix.get(s)
  if (!local) continue
  const localBody = norm(fs.readFileSync(path.join(drizzle, local), 'utf8'))
  const remoteBody = norm(execFileSync('git', ['show', `origin/main:server/drizzle/${remote}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 }))
  const same = localBody === remoteBody
  const localLines = localBody.split('\n').length
  const remoteLines = remoteBody.split('\n').length
  pairs.push({ local, remote, same, localLines, remoteLines })
}

console.log('suffix-matched pairs (local vs remote), same body = a renumbered twin:')
for (const p of pairs) {
  console.log(`  ${p.same ? 'IDENTICAL' : 'DIFFERS '}  ${p.local}  vs  ${p.remote}   (${p.localLines}/${p.remoteLines} lines)`)
}

const remoteSuffixes = new Set(remoteNames.map(suffix))
const localSuffixes = new Set(localNames.map(suffix))
const onlyLocal = localNames.filter((n) => !remoteSuffixes.has(suffix(n)))
const onlyRemote = remoteNames.filter((n) => !localSuffixes.has(suffix(n)))
console.log(`\nonly local (${onlyLocal.length}):`)
onlyLocal.forEach((n) => console.log('  ' + n))
console.log(`\nonly remote (${onlyRemote.length}):`)
onlyRemote.forEach((n) => console.log('  ' + n))
