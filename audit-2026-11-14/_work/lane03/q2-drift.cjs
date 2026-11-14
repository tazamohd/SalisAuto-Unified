// Lane 03 — drift between the migrations (sql-model.json) and the Drizzle model
// (schema-current.json, serialised from server/src/db/schema.ts by dump-schema.mts).
const fs = require('fs')
const path = require('path')
const M = require('./sql-model.json')
const D = require('./schema-current.json')
const out = []
const log = (...a) => out.push(a.join(' '))

const dz = {}
for (const t of Object.values(D.tables)) dz[t.name] = t
const sqlNames = Object.keys(M.tables)
const dzNames = Object.keys(dz)
log('SQL tables', sqlNames.length, '| Drizzle tables', dzNames.length)
const onlySql = sqlNames.filter((n) => !dz[n]).sort()
const onlyDz = dzNames.filter((n) => !M.tables[n]).sort()
log('only in SQL:', onlySql.length, '(of which *_ns_retired:', onlySql.filter((n) => n.endsWith('_ns_retired')).length + ')')
log('  not retired:', onlySql.filter((n) => !n.endsWith('_ns_retired')).join(', ') || '-')
log('only in Drizzle:', onlyDz.length, onlyDz.join(', ') || '-')

const nt = (t) =>
  t.toLowerCase().replace(/"/g, '').replace(/timestamp with time zone/g, 'timestamptz').replace(/character varying/g, 'varchar').replace(/\binteger\b/g, 'int4').replace(/\bint\b/g, 'int4').replace(/\bbigint\b/g, 'int8').replace(/\bboolean\b/g, 'bool').replace(/double precision/g, 'float8').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').trim()

let colMissDz = [], colMissSql = [], typeDiff = [], nullDiff = [], defDiff = []
let shared = 0, sharedCols = 0
for (const n of sqlNames) {
  if (!dz[n]) continue
  shared++
  const s = M.tables[n], d = dz[n]
  for (const [c, sc] of Object.entries(s.columns)) {
    const dc = d.columns[c]
    if (!dc) { colMissDz.push(`${n}.${c} (${sc.at})`); continue }
    sharedCols++
    if (nt(sc.type) !== nt(dc.type)) typeDiff.push(`${n}.${c}: sql=${sc.type} drizzle=${dc.type} (${sc.at})`)
    if (!!sc.notNull !== !!dc.notNull) nullDiff.push(`${n}.${c}: sql notNull=${!!sc.notNull} drizzle notNull=${!!dc.notNull} (${sc.at})`)
    if (!!sc.hasDefault !== (dc.default !== undefined)) defDiff.push(`${n}.${c}: sql default=${sc.default ?? '-'} drizzle default=${dc.default ?? '-'} (${sc.at})`)
  }
  for (const c of Object.keys(d.columns)) if (!s.columns[c]) colMissSql.push(`${n}.${c}`)
}
log('\nshared tables', shared, 'shared columns', sharedCols)
log('columns in SQL not in Drizzle:', colMissDz.length); colMissDz.forEach((x) => log('  ', x))
log('columns in Drizzle not in SQL:', colMissSql.length); colMissSql.forEach((x) => log('  ', x))
log('type differences:', typeDiff.length); typeDiff.forEach((x) => log('  ', x))
log('nullability differences:', nullDiff.length); nullDiff.forEach((x) => log('  ', x))
log('default presence differences:', defDiff.length); defDiff.forEach((x) => log('  ', x))

// ---- indexes
const dzIdx = {}
for (const t of Object.values(dz)) for (const ix of Object.values(t.indexes || {})) dzIdx[ix.name] = { ...ix, table: t.name }
const dzUq = {}
for (const t of Object.values(dz)) for (const u of Object.values(t.uniqueConstraints || {})) dzUq[u.name] = { ...u, table: t.name }
const live = (tn) => !tn.endsWith('_ns_retired')
const sqlIdx = Object.values(M.indexes).filter((i) => live(i.table))
const sqlUq = []
for (const t of Object.values(M.tables)) if (live(t.name)) for (const [k, c] of Object.entries(t.constraints)) if (c.type === 'u') sqlUq.push({ name: k, table: t.name, ...c })
log('\nSQL indexes on live tables', sqlIdx.length, '| Drizzle indexes', Object.keys(dzIdx).length, '| SQL unique constraints', sqlUq.length, '| Drizzle unique constraints', Object.keys(dzUq).length)
const idxOnlySql = sqlIdx.filter((i) => !dzIdx[i.name] && !dzUq[i.name])
log('indexes in SQL, absent from Drizzle (by name):', idxOnlySql.length)
for (const i of idxOnlySql) log('  ', i.unique ? 'UNIQUE' : 'plain ', i.name, 'ON', i.table, '(' + i.cols.join(', ') + ')', i.where ? 'WHERE ' + i.where : '', '@' + i.at)
const sqlIdxNames = new Set([...sqlIdx.map((i) => i.name), ...sqlUq.map((u) => u.name)])
const idxOnlyDz = Object.values(dzIdx).filter((i) => !sqlIdxNames.has(i.name))
log('indexes in Drizzle, absent from SQL (by name):', idxOnlyDz.length)
for (const i of idxOnlyDz) log('  ', i.isUnique ? 'UNIQUE' : 'plain ', i.name, 'ON', i.table, '(' + i.columns.map((c) => c.expression).join(', ') + ')', i.where ? 'WHERE ' + i.where : '')
const uqOnlySql = sqlUq.filter((u) => !dzUq[u.name] && !dzIdx[u.name])
log('unique constraints in SQL, absent from Drizzle:', uqOnlySql.length); uqOnlySql.forEach((u) => log('  ', u.name, 'ON', u.table, '(' + u.cols.join(',') + ') @' + u.at))
const uqOnlyDz = Object.values(dzUq).filter((u) => !sqlIdxNames.has(u.name))
log('unique constraints in Drizzle, absent from SQL:', uqOnlyDz.length); uqOnlyDz.forEach((u) => log('  ', u.name, 'ON', u.table, '(' + u.columns.join(',') + ')'))
// shape differences on shared names
let shape = []
for (const i of sqlIdx) {
  const d = dzIdx[i.name]
  if (!d) continue
  const dc = d.columns.map((c) => c.expression.replace(/"/g, '')).join(',')
  const sc = i.cols.map((c) => c.replace(/\s+(asc|desc)(\s+nulls\s+(first|last))?$/i, '')).join(',')
  const diffs = []
  if (d.table !== i.table) diffs.push(`table sql=${i.table} dz=${d.table}`)
  if (dc !== sc) diffs.push(`cols sql=(${sc}) dz=(${dc})`)
  if (!!d.isUnique !== !!i.unique) diffs.push(`unique sql=${i.unique} dz=${d.isUnique}`)
  if (!!d.where !== !!i.where) diffs.push(`where sql=${i.where ?? '-'} dz=${d.where ?? '-'}`)
  if ((i.include || []).length && !(d.with && Object.keys(d.with).length)) diffs.push(`INCLUDE (${i.include.join(',')}) only in sql`)
  if (diffs.length) shape.push(`${i.name}: ${diffs.join('; ')} @${i.at}`)
}
log('shared-name indexes whose shape differs:', shape.length); shape.forEach((x) => log('  ', x))

// ---- foreign keys
const dzFk = {}
for (const t of Object.values(dz)) for (const f of Object.values(t.foreignKeys || {})) dzFk[t.name + '|' + f.name] = f
const sqlFk = {}
for (const t of Object.values(M.tables)) if (live(t.name)) for (const [k, c] of Object.entries(t.constraints)) if (c.type === 'f') sqlFk[t.name + '|' + k] = c
log('\nSQL FKs on live tables', Object.keys(sqlFk).length, '| Drizzle FKs', Object.keys(dzFk).length)
const sig = (tbl, cols, rt, rc) => `${tbl}(${cols.join(',')})->${rt}(${rc.join(',')})`
const dzSig = new Map(Object.entries(dzFk).map(([k, f]) => [sig(f.tableFrom, f.columnsFrom, f.tableTo, f.columnsTo), k]))
const sqlSig = new Map(Object.entries(sqlFk).map(([k, f]) => [sig(k.split('|')[0], f.cols, f.refTable, f.refCols), k]))
const fkOnlySql = [...sqlSig.keys()].filter((s) => !dzSig.has(s))
const fkOnlyDz = [...dzSig.keys()].filter((s) => !sqlSig.has(s))
log('FKs in SQL, absent from Drizzle (by shape):', fkOnlySql.length); fkOnlySql.forEach((s) => log('  ', s, sqlSig.get(s).split('|')[1], '@' + sqlFk[sqlSig.get(s)].at))
log('FKs in Drizzle, absent from SQL (by shape):', fkOnlyDz.length); fkOnlyDz.forEach((s) => log('  ', s, dzSig.get(s).split('|')[1]))
let od = []
for (const [s, k] of sqlSig) { const d = dzFk[dzSig.get(s)]; if (d && (d.onDelete || 'no action') !== sqlFk[k].onDelete) od.push(`${s}: sql=${sqlFk[k].onDelete} dz=${d.onDelete} @${sqlFk[k].at}`) }
log('FK ON DELETE differences:', od.length); od.forEach((x) => log('  ', x))

// ---- checks
const dzCk = {}
for (const t of Object.values(dz)) for (const c of Object.values(t.checkConstraints || {})) dzCk[t.name + '|' + c.name] = c
const sqlCk = {}
for (const t of Object.values(M.tables)) if (live(t.name)) for (const [k, c] of Object.entries(t.constraints)) if (c.type === 'c') sqlCk[t.name + '|' + k] = c
log('\nSQL CHECKs on live tables', Object.keys(sqlCk).length, '| Drizzle CHECKs', Object.keys(dzCk).length)
const ckOnlyDz = Object.keys(dzCk).filter((k) => !sqlCk[k])
log('CHECKs in Drizzle, absent from SQL:', ckOnlyDz.length); ckOnlyDz.forEach((k) => log('  ', k, dzCk[k].value))
log('CHECKs in SQL, absent from Drizzle:', Object.keys(sqlCk).filter((k) => !dzCk[k]).length, '(expected: schema.ts does not model most hand-written CHECKs; list in drift.txt tail)')
log('Drizzle isRLSEnabled true on', Object.values(dz).filter((t) => t.isRLSEnabled).length, 'tables; Drizzle policies modelled:', Object.values(dz).reduce((n, t) => n + Object.keys(t.policies || {}).length, 0))
log('\n--- SQL-only CHECK names ---')
Object.keys(sqlCk).filter((k) => !dzCk[k]).forEach((k) => log('  ', k, '@' + sqlCk[k].at))
fs.writeFileSync(path.join(__dirname, 'drift.txt'), out.join('\n') + '\n')
console.log(out.slice(0, out.findIndex((l) => l.startsWith('\n--- SQL-only CHECK'))).join('\n'))
