/** Normalised comparison: strip CR, strip the leading 4-digit number, then show
 *  the first real difference for a handful of pairs.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = process.argv[2]
const drizzle = path.join(REPO, 'server/drizzle')
const norm = (t) => t.replace(/\r\n/g, '\n').replace(/\b\d{4}_/g, 'NNNN_').replace(/\b\d{4}\b/g, 'NNNN').trim()

const read = (name, remote) =>
  remote
    ? execFileSync('git', ['show', `origin/main:server/drizzle/${name}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 })
    : fs.readFileSync(path.join(drizzle, name), 'utf8')

const remoteNames = execFileSync('git', ['ls-tree', '-r', '--name-only', 'origin/main', 'server/drizzle/'], {
  cwd: REPO,
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => f.endsWith('.sql'))
  .map((f) => path.basename(f))
const localNames = fs.readdirSync(drizzle).filter((f) => f.endsWith('.sql'))
const suffix = (n) => n.slice(5)

let identical = 0
const differing = []
for (const remote of remoteNames) {
  const local = localNames.find((n) => suffix(n) === suffix(remote))
  if (!local) continue
  const a = norm(read(local, false))
  const b = norm(read(remote, true))
  if (a === b) identical += 1
  else {
    const al = a.split('\n')
    const bl = b.split('\n')
    const at = al.findIndex((line, i) => line !== bl[i])
    differing.push({ local, remote, at, a: al[at], b: bl[at] })
  }
}
console.log(`suffix-matched pairs: ${identical + differing.length}, identical: ${identical}, differing: ${differing.length}`)
for (const d of differing.slice(0, 12)) {
  console.log(`\n  ${d.local}  vs  ${d.remote}`)
  console.log(`    line ${d.at + 1} local : ${String(d.a).slice(0, 120)}`)
  console.log(`    line ${d.at + 1} remote: ${String(d.b).slice(0, 120)}`)
}
