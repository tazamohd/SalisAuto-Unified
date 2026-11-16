import fs from 'node:fs'
const txt = fs.readFileSync('docs/gov-access/REGISTER.md','utf8')
const lines = txt.split('\n')
const rows = lines.map((l,i)=>({l,i:i+1})).filter(x=>/^\| G-\d+/.test(x.l))
const pathRe = /(?:server|app|docs|packages|project-control|deploy|tools)\/[A-Za-z0-9_\-./\[\]]+\.(?:tsx|ts|md|sql|json|mjs|sh|yml)/g
console.log('G rows:', rows.length)
for (const r of rows) {
  const cells = r.l.split('|').map(s=>s.trim())
  const ref = cells[1], auth = cells[2].slice(0,70), status = cells[8]?.slice(0,90)
  const paths = [...new Set((r.l.match(pathRe)||[]))]
  const missing = paths.filter(p=>!fs.existsSync(p))
  const planned = /PLANNED/.test(cells[4]+cells[5]+cells[6])
  console.log(`${ref} L${r.i} | ${auth} | status: ${status} | paths ${paths.length} missing ${missing.length}${planned?' | has PLANNED':''}`)
  for (const m of missing) console.log('    MISSING', m)
}
const all = [...new Set(txt.match(pathRe)||[])]
const miss = all.filter(p=>!fs.existsSync(p))
console.log('\nALL path mentions', all.length, 'missing', miss.length)
for (const m of miss) console.log('  MISSING', m)
const govdocs = [...new Set(txt.match(/docs\/gov-access\/[a-z0-9\-]+\.md/g)||[])]
console.log('\ngov-access docs cited', govdocs.length, 'missing:', govdocs.filter(p=>!fs.existsSync(p)))
const present = fs.readdirSync('docs/gov-access').filter(f=>f!=='REGISTER.md').map(f=>'docs/gov-access/'+f)
console.log('present but never cited:', present.filter(p=>!govdocs.includes(p)))
