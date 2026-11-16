import { readFileSync, writeFileSync } from 'node:fs'
const lines = readFileSync('printRoutes.txt','utf8').split(/\r?\n/).filter(Boolean)
const stack = []; const out = []
for (const line of lines) {
  const m = /^((?:│   |    )*)(?:├── |└── )(.*?)(?: \(([A-Z, ]+)\))?$/.exec(line)
  if (!m) { console.error('UNPARSED', line); continue }
  const depth = m[1].length / 4
  stack.length = depth
  const prefix = depth ? stack[depth-1] : ''
  const full = prefix + m[2]
  stack[depth] = full
  if (m[3]) for (const meth of m[3].split(',').map(s=>s.trim())) if (meth !== 'HEAD') out.push(meth+' '+full)
}
out.sort(); writeFileSync('runtime-routes.txt', out.join('\n')+'\n')
const byM = {}; for (const r of out) { const k=r.split(' ')[0]; byM[k]=(byM[k]||0)+1 }
console.log('total (excl HEAD):', out.length, byM, 'unique', new Set(out).size)
