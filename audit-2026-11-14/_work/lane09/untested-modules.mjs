import fs from 'node:fs'
import path from 'node:path'
const root = 'C:/Users/Salisco/OneDrive/Desktop/SalisAuto-Unified/server'
const walk = (d, o = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', 'var'].includes(e.name)) continue
    const p = path.join(d, e.name)
    e.isDirectory() ? walk(p, o) : /\.ts$/.test(e.name) && o.push(p)
  }
  return o
}
const rel = (f) => path.relative(root, f).split(path.sep).join('/')
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const src = walk(root + '/src')
const corpus =
  walk(root + '/tests').map((f) => fs.readFileSync(f, 'utf8')).join('\n') +
  walk(root + '/scripts').map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const miss = []
for (const f of src) {
  const r = rel(f)
  const base = r.replace(/^src\//, '').replace(/\.ts$/, '')
  const b = path.basename(base)
  const rx = new RegExp('[\'"/]' + esc(base) + '(\\.js)?[\'"]|/' + esc(b) + '(\\.js)?[\'"]')
  if (!rx.test(corpus)) miss.push(r)
}
console.log('src modules', src.length, 'not imported by any test or script by path:', miss.length)
console.log(miss.join('\n'))
