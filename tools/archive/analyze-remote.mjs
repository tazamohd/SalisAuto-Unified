import { execFileSync } from 'node:child_process'

const REPO = process.argv[2]
const remote = (p) => execFileSync('git', ['show', `origin/main:${p}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 })

const files = execFileSync('git', ['ls-tree', '-r', '--name-only', 'origin/main', 'server/drizzle/'], { cwd: REPO, encoding: 'utf8' })
  .split('\n')
  .filter((f) => f.endsWith('.sql'))
  .map((f) => f.split('/').pop())
const journal = JSON.parse(remote('server/drizzle/meta/_journal.json')).entries
const tags = journal.map((e) => e.tag)

console.log('remote .sql files: ' + files.length + ', journal entries: ' + journal.length)
console.log('\nfiles with NO journal entry (orphans):')
files.filter((f) => !tags.includes(f.slice(0, -4))).forEach((f) => console.log('  ' + f))
console.log('\njournal entries with NO file:')
tags.filter((t) => !files.includes(t + '.sql')).forEach((t) => console.log('  ' + t))
console.log('\nduplicate numeric prefixes:')
const byPrefix = new Map()
for (const f of files) {
  const p = f.slice(0, 4)
  byPrefix.set(p, [...(byPrefix.get(p) ?? []), f])
}
for (const [p, list] of byPrefix) if (list.length > 1) console.log('  ' + p + ' -> ' + list.join(', '))
