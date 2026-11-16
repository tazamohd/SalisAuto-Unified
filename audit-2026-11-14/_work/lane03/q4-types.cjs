// Lane 03 — column type rules, FK/index health, constraints. Static, from sql-model.json.
const fs = require('fs')
const path = require('path')
const M = require('./sql-model.json')
const out = []
const log = (...a) => out.push(a.join(' '))
const live = Object.values(M.tables).filter((t) => !t.name.endsWith('_ns_retired')).sort((a, b) => a.name.localeCompare(b.name))
const retired = Object.values(M.tables).filter((t) => t.name.endsWith('_ns_retired'))
const cols = []
for (const t of live) for (const [c, d] of Object.entries(t.columns)) cols.push({ t: t.name, c, ...d })
log('live tables', live.length, 'columns', cols.length, '| retired tables', retired.length, 'columns', retired.reduce((n, t) => n + Object.keys(t.columns).length, 0))

// ---- type histogram
const hist = {}
for (const c of cols) { const k = c.type.replace(/\(\d+(,\d+)?\)/, '(n)'); hist[k] = (hist[k] || 0) + 1 }
log('\ntype histogram:', Object.entries(hist).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(', '))

// ---- money
const MONEY = /(halalas|amount|price|cost|total|balance|fee|salary|wage|paid|subtotal|revenue|payable|receivable|budget|deposit|refund|commission|premium|deductible|principal|instal|credit_limit)/i
const halalas = cols.filter((c) => /halalas/i.test(c.c))
log('\n*_halalas columns:', halalas.length, '| bigint:', halalas.filter((c) => c.type === 'bigint').length, '| other:', halalas.filter((c) => c.type !== 'bigint').map((c) => `${c.t}.${c.c}:${c.type}@${c.at}`).join(' ') || 'none')
log('*_halalas nullable:', halalas.filter((c) => !c.notNull).length, 'of', halalas.length)
const bigintNonHal = cols.filter((c) => c.type === 'bigint' && !/halalas/i.test(c.c))
log('bigint columns not named *_halalas (' + bigintNonHal.length + '):', bigintNonHal.map((c) => `${c.t}.${c.c}`).join(', '))
const fl = cols.filter((c) => /^(numeric|decimal|real|double|float|money)/.test(c.type))
log('\nnumeric/real/double/float/money columns (' + fl.length + '):')
for (const c of fl) log('  ', `${c.t}.${c.c}`, c.type, '@' + c.at, MONEY.test(c.c) ? '  <-- money-like name' : '')
const moneyNameNonBig = cols.filter((c) => MONEY.test(c.c) && !/halalas/i.test(c.c) && /^(integer|smallint|numeric|real|double|varchar|text)/.test(c.type) && !/_id$|_at$|_by$|_code$|_type$|_status$|_note|_reason|_method|_ref|_name|_label|_kind|_mode|_currency|_account|_terms?$|_bps$|_pct$|_percent|_count$|_days$|_number$|_qty$/.test(c.c))
log('\nmoney-like column names that are not bigint and not *_halalas (' + moneyNameNonBig.length + '):')
for (const c of moneyNameNonBig) log('  ', `${c.t}.${c.c}`, c.type, '@' + c.at)

// ---- timestamps
const ts = cols.filter((c) => /^timestamp/.test(c.type))
log('\ntimestamp columns:', ts.length, '| with time zone:', ts.filter((c) => /with time zone|timestamptz/.test(c.type)).length)
log('timestamp WITHOUT time zone:', ts.filter((c) => !/with time zone|timestamptz/.test(c.type)).map((c) => `${c.t}.${c.c}:${c.type} [${c.def.slice(0, 60)}]@${c.at}`).join(' | ') || 'none')
log('date columns:', cols.filter((c) => c.type === 'date').length, '| time columns:', cols.filter((c) => /^time\b/.test(c.type)).map((c) => `${c.t}.${c.c}:${c.type}`).join(', ') || 'none')
const atText = cols.filter((c) => /(_at|_on|_date|_time)$/.test(c.c) && !/^(timestamp|date|time)/.test(c.type))
log('columns named *_at/_on/_date/_time that are not timestamp/date (' + atText.length + '):', atText.map((c) => `${c.t}.${c.c}:${c.type}`).join(', '))

// ---- standard columns
const std = ['id', 'org_id', 'branch_id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'version']
for (const s of std) { const miss = live.filter((t) => !t.columns[s]); log(`tables without ${s}: ${miss.length}`, miss.length <= 40 ? '→ ' + miss.map((t) => t.name).join(',') : '') }
const pkTypes = {}
for (const t of live) { const k = t.columns.id ? t.columns.id.type : 'no id'; pkTypes[k] = (pkTypes[k] || 0) + 1 }
log('id column types:', JSON.stringify(pkTypes))
log('tables with no primary key:', live.filter((t) => !Object.values(t.constraints).some((c) => c.type === 'p')).map((t) => t.name).join(',') || 'none')
log('composite primary keys:', live.filter((t) => Object.values(t.constraints).some((c) => c.type === 'p' && c.cols.length > 1)).map((t) => t.name + '(' + Object.values(t.constraints).find((c) => c.type === 'p').cols.join(',') + ')').join(' ') || 'none')

// ---- version / bump trigger
const noBump = live.filter((t) => t.columns.version && !Object.values(t.triggers).some((g) => g.fn === 'bump_version'))
log('\ntables with version column but no bump_version trigger (' + noBump.length + '):', noBump.map((t) => t.name).join(', '))
const noUpd = live.filter((t) => t.columns.updated_at && !t.columns.version)
log('tables with updated_at but no version:', noUpd.map((t) => t.name).join(',') || 'none')

// ---- FKs
const fks = []
for (const t of live) for (const [n, c] of Object.entries(t.constraints)) if (c.type === 'f') fks.push({ t: t.name, n, ...c })
log('\nFKs on live tables:', fks.length)
const od = {}
for (const f of fks) od[f.onDelete] = (od[f.onDelete] || 0) + 1
log('ON DELETE:', JSON.stringify(od))
log('CASCADE FKs:'); fks.filter((f) => f.onDelete === 'cascade').forEach((f) => log('  ', `${f.t}(${f.cols.join(',')}) -> ${f.refTable}(${f.refCols.join(',')})`, f.n, '@' + f.at))
log('SET NULL FKs:'); fks.filter((f) => /set null/.test(f.onDelete)).forEach((f) => log('  ', `${f.t}(${f.cols.join(',')}) -> ${f.refTable}(${f.refCols.join(',')})`, f.n, '@' + f.at))
log('NO ACTION FKs:', fks.filter((f) => f.onDelete === 'no action').map((f) => `${f.t}.${f.cols.join('+')}→${f.refTable}@${f.at}`).join(' | ') || 'none')
const toOrg = fks.filter((f) => f.refTable === 'organizations')
const tenantFk = fks.filter((f) => f.refTable !== 'organizations' && M.tables[f.refTable] && M.tables[f.refTable].columns.org_id && M.tables[f.t].columns.org_id)
const composite = tenantFk.filter((f) => f.cols.includes('org_id'))
const single = tenantFk.filter((f) => !f.cols.includes('org_id'))
log('FKs → organizations:', toOrg.length, '| tenant→tenant:', tenantFk.length, '| composite (carry org_id):', composite.length, '| single-column:', single.length, '| other (to non-tenant tables):', fks.length - toOrg.length - tenantFk.length)
const sByT = {}
for (const f of single) (sByT[f.t] = sByT[f.t] || []).push(`${f.cols[0]}→${f.refTable}@${f.at.replace(/_[a-z0-9_]+:/, ':')}`)
log('single-column tenant→tenant FKs by child table (' + Object.keys(sByT).length + ' tables):')
for (const [k, v] of Object.entries(sByT).sort()) log('  ', k, '(' + v.length + '):', v.join(', '))
const perMig = {}
for (const f of single) { const m = f.at.slice(0, 4); perMig[m] = (perMig[m] || 0) + 1 }
log('single-column tenant→tenant FKs by migration:', Object.entries(perMig).sort().map(([k, v]) => `${k}:${v}`).join(' '))
const nv = fks.filter((f) => f.notValid)
log('NOT VALID FKs:', nv.length, '| validated later:', nv.filter((f) => f.validatedAt).length, '| by migration:', JSON.stringify(nv.reduce((a, f) => ((a[f.at.slice(0, 4)] = (a[f.at.slice(0, 4)] || 0) + 1), a), {})))
const nvc = []
for (const t of live) for (const [n, c] of Object.entries(t.constraints)) if (c.type === 'c' && c.notValid) nvc.push(`${t.name}.${n}@${c.at}`)
log('NOT VALID CHECKs:', nvc.length, nvc.join(', '))

// FK without covering index
const idxByTable = {}
for (const i of Object.values(M.indexes)) (idxByTable[i.table] = idxByTable[i.table] || []).push(i.cols.map((c) => c.replace(/\s+(asc|desc).*$/i, '')))
for (const t of live) for (const c of Object.values(t.constraints)) if (c.type === 'p' || c.type === 'u') (idxByTable[t.name] = idxByTable[t.name] || []).push(c.cols)
const covered = (f) => (idxByTable[f.t] || []).some((ic) => { const pre = ic.slice(0, f.cols.length); return f.cols.every((c) => pre.includes(c)) })
// weaker: a single-column FK whose column appears right after org_id in an index
const coveredOrg = (f) => f.cols.length === 1 && (idxByTable[f.t] || []).some((ic) => ic[0] === 'org_id' && ic[1] === f.cols[0])
const unc = fks.filter((f) => !(f.cols.length === 1 && f.cols[0] === 'org_id') && !covered(f) && !coveredOrg(f))
log('\nFK column sets with no index whose leading columns cover them (org_id→organizations FKs excluded):', unc.length, 'of', fks.filter((f) => !(f.cols.length === 1 && f.cols[0] === 'org_id')).length)
for (const f of unc) log('  ', `${f.t}(${f.cols.join(',')}) -> ${f.refTable}`, f.onDelete, '@' + f.at)
const orgNoIdx = live.filter((t) => t.columns.org_id && !(idxByTable[t.name] || []).some((ic) => ic[0] === 'org_id'))
log('tenant tables with NO index led by org_id (' + orgNoIdx.length + '):', orgNoIdx.map((t) => t.name).join(', '))

// *_id columns without FK
const fkCols = new Set()
for (const f of fks) for (const c of f.cols) fkCols.add(f.t + '.' + c)
const idNoFk = cols.filter((c) => /_id$/.test(c.c) && !['org_id'].includes(c.c) && !fkCols.has(c.t + '.' + c.c))
log('\n*_id columns with no FK constraint:', idNoFk.length, 'of', cols.filter((c) => /_id$/.test(c.c) && c.c !== 'org_id').length)
const byName = {}
for (const c of idNoFk) byName[c.c] = (byName[c.c] || 0) + 1
log('  by column name:', Object.entries(byName).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(', '))
const spine = ['customers', 'vehicles', 'job_cards', 'estimates', 'estimate_lines', 'invoices', 'invoice_lines', 'payments', 'receipts', 'appointments', 'parts', 'inventory_movements', 'purchase_orders', 'purchase_order_lines', 'journal_entries', 'journal_lines', 'credit_notes', 'debit_notes', 'supplier_bills', 'account_payments', 'users', 'user_sessions', 'technicians', 'employees', 'payroll_lines', 'payroll_runs']
log('  on the spine tables:'); for (const s of spine) { const l = idNoFk.filter((c) => c.t === s).map((c) => c.c); if (l.length) log('    ', s + ':', l.join(', ')) }
fs.writeFileSync(path.join(__dirname, 'id-columns-without-fk.txt'), idNoFk.map((c) => `${c.t}.${c.c}\t${c.type}\t${c.notNull ? 'NOT NULL' : 'nullable'}\t${c.at}`).join('\n') + '\n')

// ---- nullability heuristics
const nn = cols.filter((c) => !c.notNull && /^(status|stage|state|kind|type|created_at|updated_at|version|currency|code)$/.test(c.c))
log('\nnullable status/stage/state/kind/type/code/created_at/updated_at/version columns (' + nn.length + '):', nn.map((c) => `${c.t}.${c.c}`).join(', '))
const orgNull = cols.filter((c) => c.c === 'org_id' && !c.notNull)
log('nullable org_id:', orgNull.map((c) => `${c.t}@${c.at}`).join(', ') || 'none')

// ---- uniqueness heuristics: human-facing code/number columns with no unique index naming them
const uqCols = new Set()
for (const i of Object.values(M.indexes)) if (i.unique) for (const c of i.cols) uqCols.add(i.table + '.' + c.replace(/^lower\(|\)$/g, ''))
for (const t of live) for (const c of Object.values(t.constraints)) if (c.type === 'u' || c.type === 'p') for (const x of c.cols) uqCols.add(t.name + '.' + x)
const codeCols = cols.filter((c) => /^(code|number|doc_number|invoice_number|sku|plate|vin|email|phone|slug|key|token|token_hash|external_id|odoo_external_id|reference)$/.test(c.c))
log('\ncode/number/sku/vin/plate/email/slug/key/token columns:', codeCols.length, '| in no unique index/constraint:', codeCols.filter((c) => !uqCols.has(c.t + '.' + c.c)).length)
log('  ', codeCols.filter((c) => !uqCols.has(c.t + '.' + c.c)).map((c) => `${c.t}.${c.c}`).join(', '))

// ---- indexes
const idx = Object.values(M.indexes).filter((i) => !i.table.endsWith('_ns_retired'))
log('\nindexes on live tables:', idx.length, '| unique', idx.filter((i) => i.unique).length, '| partial', idx.filter((i) => i.where).length, '| methods', JSON.stringify(idx.reduce((a, i) => ((a[i.method] = (a[i.method] || 0) + 1), a), {})), '| INCLUDE', idx.filter((i) => i.include).length)
// redundant: index A whose column list is a strict prefix of index B on the same table, both non-partial (or same predicate), A not unique
const red = []
for (const a of idx) for (const b of idx) {
  if (a === b || a.table !== b.table || a.unique) continue
  if ((a.where || '') !== (b.where || '')) continue
  if (a.method !== b.method) continue
  if (a.cols.length <= b.cols.length && a.cols.every((c, k) => b.cols[k] === c) && (a.cols.length < b.cols.length || a.name < b.name)) red.push(`${a.table}: ${a.name}(${a.cols.join(',')}) ⊆ ${b.name}(${b.cols.join(',')})${a.where ? ' WHERE ' + a.where : ''}`)
}
log('indexes whose columns are a prefix of (or equal to) another index on the same table, same predicate (' + red.length + '):')
red.forEach((r) => log('  ', r))
const perT = {}
for (const i of idx) perT[i.table] = (perT[i.table] || 0) + 1
log('most-indexed tables:', Object.entries(perT).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${k}=${v}`).join(', '))
log('live tables with no secondary index at all:', live.filter((t) => !perT[t.name]).map((t) => t.name).join(', ') || 'none')

// ---- triggers / functions
const trg = []
for (const t of live) for (const [n, g] of Object.entries(t.triggers)) trg.push({ t: t.name, n, ...g })
log('\ntriggers on live tables:', trg.length, '| by function:', Object.entries(trg.reduce((a, g) => ((a[g.fn] = (a[g.fn] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(', '))
log('functions:', Object.keys(M.functions).length, '| SECURITY DEFINER:', Object.entries(M.functions).filter(([, f]) => f.securityDefiner).map(([k, f]) => `${k}(search_path ${f.searchPath ? 'set' : 'NOT SET'})@${f.at}`).join(', '))
log('all functions:', Object.keys(M.functions).sort().join(', '))
const chk = []
for (const t of live) for (const [n, c] of Object.entries(t.constraints)) if (c.type === 'c') chk.push({ t: t.name, n, ...c })
log('\nCHECKs on live tables:', chk.length, '| EXCLUDE constraints:', live.flatMap((t) => Object.entries(t.constraints).filter(([, c]) => c.type === 'x').map(([n]) => t.name + '.' + n)).join(', '))
fs.writeFileSync(path.join(__dirname, 'types-summary.txt'), out.join('\n') + '\n')
console.log(out.join('\n'))
