import fs from 'node:fs'
const RE = /^\s*"((?:[^"\\]|\\.)+)":\s*"((?:[^"\\]|\\.)*)"/gm
const EASTERN = /[٠-٩۰-۹]/
const files = ['src/data/generated/ar.ts', 'src/data/ar-supplement.ts', 'src/data/ar-overrides-1.ts', 'src/data/ar-overrides-2.ts', 'src/data/ar-overrides-3.ts', 'src/data/chrome-pairs.ts']
const d = {}
let eastern = 0
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  const hits = []
  for (const m of s.matchAll(RE)) { d[m[1]] = m[2]; if (EASTERN.test(m[2])) hits.push(m[1] + ' => ' + m[2]) }
  eastern += hits.length
  console.log(`${f}: entries with Arabic-Indic digits ${hits.length}${hits.length ? '  e.g. ' + hits.slice(0, 3).map((h) => h.slice(0, 100)).join(' || ') : ''}`)
}
console.log('total entries with Arabic-Indic digits:', eastern)
const frag = Object.keys(d).filter((k) => /^\s|\s$|^(and|or|of|to|the|a|an|for|with|by|in|on|at|from)\b/i.test(k) && k.split(' ').length < 8)
console.log('fragment-like keys (leading/trailing space or starting with a function word, <8 words):', frag.length)
console.log('  ' + frag.slice(0, 40).map((k) => JSON.stringify(k)).join(', '))
const empty = Object.entries(d).filter(([, v]) => v.trim() === '')
console.log('empty translations:', empty.length, empty.map((e) => JSON.stringify(e[0])).join(', '))
const dev = Object.keys(d).filter((k) => /\b(this build|live API|fixture build|connect the API|no API configured|demo build)\b/i.test(k))
console.log('keys with engineering wording shown to users (this build / live API / fixture build / no API configured):', dev.length)
