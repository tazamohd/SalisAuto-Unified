/** One-off analysis for the MM-11 merge: which local drizzle files are the
 *  same migration as a remote one under a different number, and which are new.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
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

const hash = (name, fromRemote) => {
  const buf = fromRemote
    ? execFileSync('git', ['show', `origin/main:server/drizzle/${name}`], { cwd: REPO, maxBuffer: 1 << 28 })
    : fs.readFileSync(path.join(drizzle, name))
  return createHash('sha256').update(buf).digest('hex').slice(0, 12)
}

const remoteByHash = new Map()
for (const name of remoteNames) remoteByHash.set(hash(name, true), name)

console.log('--- local files that are the SAME migration as a remote one (stale renumber) ---')
const stale = []
for (const name of localNames) {
  const h = hash(name, false)
  if (remoteByHash.has(h)) {
    stale.push([name, remoteByHash.get(h)])
    console.log(`  ${name}  ==  remote ${remoteByHash.get(h)}`)
  }
}

console.log('--- local files with no remote twin (genuinely new or renamed-away) ---')
const fresh = []
for (const name of localNames) {
  if (!remoteByHash.has(hash(name, false))) {
    fresh.push(name)
    console.log(`  ${name}`)
  }
}
console.log(`\nstale=${stale.length} fresh=${fresh.length} remote=${remoteNames.length} local=${localNames.length}`)
