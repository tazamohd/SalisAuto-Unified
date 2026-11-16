// Lane 03 — RLS, table by table, derived statically from the migrations.
const fs = require('fs')
const path = require('path')
const M = require('./sql-model.json')
const T = Object.values(M.tables).sort((a, b) => a.name.localeCompare(b.name))
const out = []
const log = (...a) => out.push(a.join(' '))
const CTX = /app_(org|branch|user|scope|customer|supplier)\(\)|current_setting\('app\./
const ORG = /app_org\(\)|current_setting\('app\.org_id'/
const BARE = /(?<!SELECT\s)\bapp_\w+\(\)/i

const rows = []
for (const t of T) {
  const hasOrg = !!t.columns.org_id
  const pol = Object.entries(t.policies).map(([n, p]) => ({ n, ...p }))
  const perm = pol.filter((p) => p.kind === 'PERMISSIVE')
  const restr = pol.filter((p) => p.kind === 'RESTRICTIVE')
  const orgPred = perm.some((p) => ORG.test(p.using || '') || ORG.test(p.check || ''))
  const weak = []
  for (const p of perm) {
    const read = ['SELECT', 'UPDATE', 'DELETE', 'ALL'].includes(p.cmd)
    const write = ['INSERT', 'UPDATE', 'ALL'].includes(p.cmd)
    if (read && !CTX.test(p.using || '')) weak.push(`${p.n}(${p.cmd}) USING ${p.using === null ? 'omitted' : '(' + p.using + ')'}`)
    if (write && p.check !== null && !CTX.test(p.check)) weak.push(`${p.n}(${p.cmd}) WITH CHECK (${p.check})`)
    if (p.cmd === 'INSERT' && p.check === null) weak.push(`${p.n}(INSERT) no WITH CHECK`)
  }
  const bare = pol.filter((p) => BARE.test(p.using || '') || BARE.test(p.check || '')).map((p) => p.n)
  rows.push({
    table: t.name, retired: t.name.endsWith('_ns_retired'), hasOrg, orgNullable: hasOrg && !t.columns.org_id.notNull,
    hasBranch: !!t.columns.branch_id, enabled: !!t.rls.enabled, forced: !!t.rls.forced,
    enabledAt: t.rls.enabled, nPerm: perm.length, nRestr: restr.length, orgPred, weak, bare,
    names: pol.map((p) => p.n).sort().join(','),
    rBranch: !!t.policies.r_branch, rSelf: !!t.policies.r_self, rExternal: !!t.policies.r_external,
    createdAt: t.createdAt, viaLoop: (t.viaLoop || []).length > 0,
  })
}
const tenant = rows.filter((r) => r.hasOrg || r.table === 'organizations')
const live = rows.filter((r) => !r.retired)
log('tables total', rows.length, '| live', live.length, '| *_ns_retired', rows.length - live.length)
log('tenant tables (org_id column, plus organizations):', tenant.length, '| live', tenant.filter((r) => !r.retired).length)
log('RLS enabled:', rows.filter((r) => r.enabled).length, '| forced:', rows.filter((r) => r.forced).length, '| enabled-not-forced:', rows.filter((r) => r.enabled && !r.forced).map((r) => r.table).join(',') || 'none')
log('tenant tables without ENABLE+FORCE:', tenant.filter((r) => !(r.enabled && r.forced)).map((r) => r.table).join(',') || 'none')
log('tenant tables with zero policies:', tenant.filter((r) => r.nPerm + r.nRestr === 0).map((r) => r.table).join(',') || 'none')
log('tenant tables with no permissive policy keyed on app_org():', tenant.filter((r) => !r.orgPred).map((r) => r.table + '[' + r.names + ']').join(' ') || 'none')
log('tables with NO RLS:', rows.filter((r) => !r.enabled).map((r) => `${r.table}(org_id:${r.hasOrg ? 'yes' : 'no'} @${r.createdAt})`).join(' '))
log('RLS tables without org_id:', rows.filter((r) => r.enabled && !r.hasOrg).map((r) => r.table + '[' + r.names + ']').join(' '))
log('tenant tables where org_id is NULLABLE:', tenant.filter((r) => r.orgNullable).map((r) => r.table).join(',') || 'none')
log('RLS tables lacking r_self:', rows.filter((r) => r.enabled && !r.rSelf).map((r) => r.table).join(',') || 'none')
log('RLS tables lacking r_external:', rows.filter((r) => r.enabled && !r.rExternal).map((r) => r.table).join(',') || 'none')
log('RLS tables with branch_id but no r_branch:', rows.filter((r) => r.enabled && r.hasBranch && !r.rBranch).map((r) => r.table + '[' + r.names + ']').join(' ') || 'none')
log('RLS tenant tables with NO branch_id column:', rows.filter((r) => r.enabled && r.hasOrg && !r.hasBranch).map((r) => r.table).join(',') || 'none')
const weakT = rows.filter((r) => r.weak.length)
log('\npermissive policies without tenant context (' + weakT.length + ' tables):')
for (const r of weakT) log('  ', r.table, '→', r.weak.join(' ; '))
const bareT = rows.filter((r) => r.bare.length)
log('\npolicies still calling app_*() bare after the 0078/0086/0107 passes (' + bareT.length + ' tables, ' + bareT.reduce((n, r) => n + r.bare.length, 0) + ' policies):')
for (const r of bareT) {
  const t = M.tables[r.table]
  log('  ', r.table, '→', r.bare.map((n) => `${n}@${t.policies[n].alteredAt || t.policies[n].at}`).join(', '))
}
// policy-set shapes
const shapes = {}
for (const r of rows.filter((x) => x.enabled)) (shapes[r.names] = shapes[r.names] || []).push(r.table)
log('\npolicy-name sets across RLS tables:')
for (const [k, v] of Object.entries(shapes).sort((a, b) => b[1].length - a[1].length)) log('  ', String(v.length).padStart(3), k, v.length <= 6 ? '← ' + v.join(',') : '')
const pcount = rows.reduce((n, r) => n + r.nPerm + r.nRestr, 0)
log('\npolicies total', pcount, '| permissive', rows.reduce((n, r) => n + r.nPerm, 0), '| restrictive', rows.reduce((n, r) => n + r.nRestr, 0))
log('tables whose RLS comes only from a DO loop:', rows.filter((r) => r.enabled && r.viaLoop && /:(9\d|1\d\d|4\d\d)$/.test(String(r.enabledAt))).length)

// full table
const tsv = ['table\torg_id\tbranch_id\tenabled\tforced\tpermissive\trestrictive\torg-keyed\tr_branch\tr_self\tr_external\tpolicies\tenabledAt']
for (const r of rows) tsv.push([r.table, r.hasOrg ? (r.orgNullable ? 'nullable' : 'yes') : 'no', r.hasBranch ? 'yes' : 'no', r.enabled ? 'yes' : 'NO', r.forced ? 'yes' : 'NO', r.nPerm, r.nRestr, r.orgPred ? 'yes' : 'no', r.rBranch ? 'y' : '-', r.rSelf ? 'y' : '-', r.rExternal ? 'y' : '-', r.names, r.enabledAt || '-'].join('\t'))
fs.writeFileSync(path.join(__dirname, 'rls-by-table.tsv'), tsv.join('\n') + '\n')
fs.writeFileSync(path.join(__dirname, 'rls-summary.txt'), out.join('\n') + '\n')
console.log(out.join('\n'))
