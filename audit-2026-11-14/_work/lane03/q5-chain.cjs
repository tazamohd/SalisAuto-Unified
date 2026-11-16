// Lane 03 — journal / file / snapshot chain integrity, independent of check-migrations.mjs.
const fs = require('fs')
const path = require('path')
const DR = path.resolve(__dirname, '..', '..', '..', 'server', 'drizzle')
const META = path.join(DR, 'meta')
const j = JSON.parse(fs.readFileSync(path.join(META, '_journal.json'), 'utf8'))
const e = j.entries
const files = fs.readdirSync(DR).filter((f) => f.endsWith('.sql')).sort()
console.log('journal version', j.version, 'dialect', j.dialect, '| entries', e.length, '| .sql files', files.length)
console.log('idx contiguous from 0:', e.every((x, i) => x.idx === i), '| tag prefix == idx:', e.every((x, i) => x.tag.slice(0, 4) === String(i).padStart(4, '0')))
const tags = new Set(e.map((x) => x.tag))
console.log('files without journal entry:', files.filter((f) => !tags.has(f.slice(0, -4))).join(',') || 'none')
console.log('journal entries without file:', e.filter((x) => !files.includes(x.tag + '.sql')).map((x) => x.tag).join(',') || 'none')
const dupNum = files.map((f) => f.slice(0, 4)).filter((n, i, a) => a.indexOf(n) !== i)
console.log('duplicate numbers:', dupNum.join(',') || 'none', '| duplicate tags:', e.length - tags.size)
console.log('versions:', JSON.stringify(e.reduce((a, x) => ((a[x.version] = (a[x.version] || 0) + 1), a), {})), '| breakpoints false:', e.filter((x) => !x.breakpoints).length)
const nonMono = []
for (let i = 1; i < e.length; i++) if (e[i].when <= e[i - 1].when) nonMono.push(`${e[i - 1].tag}(${e[i - 1].when}) >= ${e[i].tag}(${e[i].when})`)
console.log('`when` strictly increasing:', nonMono.length === 0, nonMono.join(' ; '))
console.log('first/last when:', new Date(e[0].when).toISOString(), new Date(e.at(-1).when).toISOString(), '| entries dated after 2026-11-14:', e.filter((x) => x.when > Date.parse('2026-11-14T23:59:59Z')).map((x) => x.tag + '=' + new Date(x.when).toISOString()).join(', ') || 'none')
console.log('last 12 whens:'); for (const x of e.slice(-12)) console.log('  ', x.tag, new Date(x.when).toISOString())
const round = e.filter((x) => x.when % 100000 === 0).length
console.log('entries whose `when` is a round 100 s value (hand-written):', round)
const snaps = fs.readdirSync(META).filter((f) => /^\d{4}_snapshot\.json$/.test(f)).sort()
console.log('snapshots:', snaps.length, '| tip snapshot present:', snaps.includes(String(e.length - 1).padStart(4, '0') + '_snapshot.json'), '| newest:', snaps.at(-1))
const have = snaps.map((s) => Number(s.slice(0, 4)))
const missing = []
for (let i = 0; i < e.length; i++) if (!have.includes(i)) missing.push(i)
const ranges = []
for (let i = 0; i < missing.length; i++) { let k = i; while (missing[k + 1] === missing[k] + 1) k++; ranges.push(missing[i] === missing[k] ? `${missing[i]}` : `${missing[i]}-${missing[k]}`); i = k }
console.log('migrations without a snapshot:', missing.length, '→', ranges.join(', '))
const meta = snaps.map((s) => { const o = JSON.parse(fs.readFileSync(path.join(META, s), 'utf8')); return { s, id: o.id, prevId: o.prevId, tables: Object.keys(o.tables).length, version: o.version } })
const ids = new Map(meta.map((m) => [m.id, m.s]))
for (const m of meta) { const p = ids.get(m.prevId); if (!p && m.prevId !== '00000000-0000-0000-0000-000000000000') console.log('  UNRESOLVED prevId:', m.s, '→', m.prevId) }
const parents = {}
for (const m of meta) (parents[m.prevId] = parents[m.prevId] || []).push(m.s)
console.log('shared parents:', Object.entries(parents).filter(([, v]) => v.length > 1).map(([k, v]) => k + ':' + v.join('+')).join(' ') || 'none', '| duplicate ids:', meta.length - ids.size)
const childOf = new Set(meta.map((m) => m.prevId))
console.log('snapshots nobody descends from (leaves):', meta.filter((m) => !childOf.has(m.id)).map((m) => m.s).join(', '))
console.log('chain order check (prev is the previous file):', meta.slice(1).filter((m, i) => ids.get(m.prevId) !== meta[i].s).map((m) => `${m.s}←${ids.get(m.prevId) || '?'}`).join(', ') || 'all linear')
console.log('table counts per snapshot:', meta.map((m) => `${m.s.slice(0, 4)}:${m.tables}`).join(' '))
// would `generate` write a migration? compare schema-current.json with the newest snapshot
const cur = JSON.parse(fs.readFileSync(path.join(__dirname, 'schema-current.json'), 'utf8'))
const tip = JSON.parse(fs.readFileSync(path.join(META, snaps.at(-1)), 'utf8'))
const strip = (o) => JSON.stringify({ ...o, id: 0, prevId: 0 })
console.log('schema.ts serialisation identical to newest snapshot (' + snaps.at(-1) + '):', strip(cur) === strip(tip))
if (strip(cur) !== strip(tip)) {
  for (const k of new Set([...Object.keys(cur.tables), ...Object.keys(tip.tables)])) {
    const a = JSON.stringify(cur.tables[k]), b = JSON.stringify(tip.tables[k])
    if (a !== b) {
      console.log('  differs:', k)
      for (const sect of ['columns', 'indexes', 'foreignKeys', 'uniqueConstraints', 'checkConstraints', 'compositePrimaryKeys']) {
        const ca = (cur.tables[k] || {})[sect] || {}, cb = (tip.tables[k] || {})[sect] || {}
        for (const n of new Set([...Object.keys(ca), ...Object.keys(cb)])) if (JSON.stringify(ca[n]) !== JSON.stringify(cb[n])) console.log('    ', sect, n, !cb[n] ? 'ONLY IN schema.ts' : !ca[n] ? 'ONLY IN snapshot' : 'changed')
      }
    }
  }
}
