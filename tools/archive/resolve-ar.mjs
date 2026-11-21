/** Resolve the two conflict hunks in ar-overrides.ts by keeping both sides
 *  (both are additive dictionary entries), then drop any key that ends up
 *  twice in the same literal — TypeScript rejects a duplicate property, and
 *  the remote's own hunks carry one.
 */
import fs from 'node:fs'

const file = process.argv[2]
const lines = fs.readFileSync(file, 'utf8').split('\n')
const out = []
let state = 'none'
let ours = []
let theirs = []
const flush = () => {
  if (state === 'conflict') {
    out.push(...ours, ...theirs)
  } else if (state === 'ours') {
    out.push(...ours)
  } else if (state === 'theirs') {
    out.push(...theirs)
  }
  ours = []
  theirs = []
}

for (const line of lines) {
  if (line.startsWith('<<<<<<<')) {
    state = 'conflict'
    continue
  }
  if (line.startsWith('=======')) {
    state = 'theirs'
    continue
  }
  if (line.startsWith('>>>>>>>')) {
    flush()
    state = 'none'
    continue
  }
  if (state === 'conflict') ours.push(line)
  else if (state === 'theirs') theirs.push(line)
  else out.push(line)
}
flush()

/* Deduplicate: a key already seen keeps its first occurrence, and the later
 * copy (with its value) is dropped. */
const seen = new Set()
const kept = []
const dropped = []
for (const line of out) {
  const m = line.match(/^\s{2}"((?:[^"\\]|\\.)*)"\s*:/)
  if (m) {
    const key = m[1]
    if (seen.has(key)) {
      dropped.push(key)
      continue
    }
    seen.add(key)
  }
  kept.push(line)
}

fs.writeFileSync(file, kept.join('\n'))
console.log('resolved ' + file)
console.log('duplicate keys dropped: ' + (dropped.length ? dropped.join(', ') : 'none'))
