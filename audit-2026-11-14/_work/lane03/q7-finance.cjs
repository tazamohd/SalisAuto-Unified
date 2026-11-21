// Lane 03 — what the database itself guarantees on the ledger / finance tables.
const M = require('./sql-model.json')
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['chart_of_accounts', 'account_groups', 'account_journals', 'company_accounting_settings', 'journal_sequences', 'journal_entries', 'journal_lines', 'journal_entry_payment_state', 'journal_line_reconcile_state', 'partners', 'payment_terms', 'payment_term_lines', 'account_taxes', 'account_tax_groups', 'payment_method_lines', 'account_payments', 'journal_line_partial_reconciles', 'payments', 'receipts', 'daily_closes', 'document_sequences', 'bank_statements']
for (const n of want) {
  const t = M.tables[n]
  if (!t) { console.log('\n##', n, 'ABSENT'); continue }
  console.log(`\n## ${n}  (created ${t.createdAt}; ${Object.keys(t.columns).length} cols; RLS ${t.rls.enabled ? 'on' : 'OFF'}/${t.rls.forced ? 'forced' : 'NOT forced'}; policies ${Object.keys(t.policies).join(',')})`)
  const money = Object.entries(t.columns).filter(([c]) => /halalas|amount|qty|quantity|rate|bps/.test(c)).map(([c, d]) => `${c}:${d.type}${d.notNull ? '' : '?'}`)
  if (money.length) console.log('  money/qty cols:', money.join(', '))
  const ts = Object.entries(t.columns).filter(([, d]) => /^(timestamp|date)/.test(d.type) ).map(([c, d]) => `${c}:${d.type.replace('timestamp with time zone', 'tstz')}`)
  console.log('  time cols:', ts.join(', '))
  for (const [k, c] of Object.entries(t.constraints)) {
    if (c.type === 'c') console.log('  CHECK', k, '::', c.expr.slice(0, 230), '@' + c.at)
    if (c.type === 'f' && !(c.cols.length === 1 && c.cols[0] === 'org_id')) console.log('  FK   ', k, `(${c.cols.join(',')})→${c.refTable}(${c.refCols.join(',')})`, c.onDelete, c.notValid ? 'NOT VALID' : '', '@' + c.at)
    if (c.type === 'u' || c.type === 'x') console.log('  UQ/EX', k, c.cols ? c.cols.join(',') : c.expr.slice(0, 120), '@' + c.at)
  }
  for (const i of Object.values(M.indexes).filter((i) => i.table === n)) console.log('  ' + (i.unique ? 'UNIQUE' : 'index '), i.name, `(${i.cols.join(',')})`, i.where ? 'WHERE ' + i.where : '', '@' + i.at)
  for (const [k, g] of Object.entries(t.triggers)) console.log('  TRIG ', k, g.constraint ? 'CONSTRAINT' : '', g.timing, g.level, g.deferred ? 'DEFERRED' : '', '→', g.fn, '@' + g.at)
}
