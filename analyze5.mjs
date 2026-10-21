import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = process.argv[2]
const drizzle = path.join(REPO, 'server/drizzle')
const norm = (t) => t.replace(/\r\n/g, '\n').replace(/\b\d{4}_/g, 'NNNN_').replace(/\b\d{4}\b/g, 'NNNN').trim()

const localNames = fs.readdirSync(drizzle).filter((f) => f.endsWith('.sql'))
const seen = new Map()
console.log('--- local files that duplicate another local file ---')
for (const n of localNames) {
  const b = norm(fs.readFileSync(path.join(drizzle, n), 'utf8'))
  if (seen.has(b)) console.log('  ' + n + '  ==  ' + seen.get(b))
  else seen.set(b, n)
}

const remote = (name) =>
  execFileSync('git', ['show', 'origin/main:server/drizzle/' + name], {
    cwd: REPO,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  })
console.log('\n--- 0014_emerging_tech vs remote 0080_emerging_technologies ---')
const a = norm(fs.readFileSync(path.join(drizzle, '0014_emerging_tech.sql'), 'utf8')).split('\n')
const b = norm(remote('0080_emerging_technologies.sql')).split('\n')
console.log('  local lines: ' + a.length + ', remote lines: ' + b.length)
let shown = 0
for (let i = 0; i < Math.max(a.length, b.length) && shown < 6; i += 1) {
  if (a[i] !== b[i]) {
    console.log('  line ' + (i + 1) + ' local : ' + String(a[i]).slice(0, 110))
    console.log('  line ' + (i + 1) + ' remote: ' + String(b[i]).slice(0, 110))
    shown += 1
  }
}
