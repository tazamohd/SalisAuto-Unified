// Lane 07: trace each contract transition table to server, app and the registry.
import fs from 'node:fs'
import path from 'node:path'

function walk(d, out = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (f.name === 'node_modules') continue
    const p = path.join(d, f.name)
    if (f.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(f.name)) out.push(p.split(path.sep).join('/'))
  }
  return out
}
const contract = walk('packages/contract/src')
const server = walk('server/src')
const app = walk('app/src')
const cache = new Map()
const txt = (f) => {
  if (!cache.has(f)) cache.set(f, fs.readFileSync(f, 'utf8'))
  return cache.get(f)
}
const names = []
for (const f of contract) {
  for (const m of txt(f).matchAll(/export const ([A-Z_]+TRANSITIONS)\b/g)) names.push([m[1], f])
}
const using = (files, n) => files.filter((f) => new RegExp('\\b' + n + '\\b').test(txt(f)))
const reg = JSON.parse(fs.readFileSync('project-control/STATE_MACHINE_REGISTRY.json', 'utf8'))
const regTxt = JSON.stringify(reg)
console.log('registry keys', Object.keys(reg), 'generatedAt', reg.generatedAt)
console.log('name | otherContractFiles | serverFiles | appFiles | inRegistry')
let noServer = 0
for (const [n, f] of names) {
  const c = using(contract, n).filter((x) => x !== f)
  const s = using(server, n)
  const a = using(app, n)
  if (s.length === 0 && !c.some((x) => /rules\//.test(x))) noServer++
  console.log(
    [
      n,
      c.length + ':' + c.map((x) => path.basename(x)).join(','),
      s.length + ':' + s.map((x) => path.basename(x)).slice(0, 4).join(','),
      a.length,
      regTxt.includes(n),
    ].join(' | '),
  )
}
console.log('tables', names.length, 'with no server ref and no rules ref', noServer)
for (const k of Object.keys(reg)) {
  if (Array.isArray(reg[k])) {
    console.log('registry array', k, reg[k].length)
    console.log(JSON.stringify(reg[k][0]).slice(0, 700))
  }
}
