// Lane 03 — Phase 6 index candidates: does any index have the column in its key (and where)?
const M = require('./sql-model.json')
const cand = { user_sessions: ['family_id'], audit_log: ['entity_id', 'actor_id'], vehicles: ['customer_id'], job_cards: ['customer_id', 'vehicle_id'], estimates: ['customer_id', 'vehicle_id', 'job_card_id'], invoices: ['customer_id', 'vehicle_id', 'job_card_id'], appointments: ['technician_id', 'customer_id', 'vehicle_id'] }
for (const [t, cs] of Object.entries(cand)) for (const c of cs) {
  const hit = Object.values(M.indexes).filter((i) => i.table === t && i.cols.some((x) => x.replace(/ .*$/, '') === c))
  const inc = Object.values(M.indexes).filter((i) => i.table === t && (i.include || []).includes(c))
  console.log(`${t}.${c}:`, hit.length ? hit.map((i) => `${i.name}(${i.cols.join(',')})@${i.at}`).join(' ; ') : 'NO KEY INDEX', inc.length ? `| INCLUDE-only in ${inc.map((i) => i.name).join(',')}` : '')
}
for (const t of ['audit_log', 'user_sessions', 'idempotency_keys', 'inventory_movements', 'invoice_lines', 'estimate_lines', 'customers', 'parts']) console.log('\n' + t + ':', Object.values(M.indexes).filter((i) => i.table === t).map((i) => `${i.unique ? 'U ' : ''}${i.name}(${i.cols.join(',')})${i.where ? ' WHERE…' : ''}`).join(' ; ') || 'none')
