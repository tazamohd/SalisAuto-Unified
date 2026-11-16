// Lane 01: per-capability ladder, screens, endpoints, blockers. Read-only.
// Run from repo root: node audit-2026-11-14/_work/lane01/cap-stats.js
const fs = require('fs');
const rd = (f) => JSON.parse(fs.readFileSync('project-control/' + f, 'utf8'));
const M = rd('MASTER_REGISTRY.json');
const C = rd('CAPABILITY_REGISTRY.json');
const A = rd('API_REGISTRY.json');
const byId = new Map(M.entries.map((e) => [e.screenId, e]));
const mapped = new Map();
const rungs = ['IMPLEMENTED', 'DATA_BACKED', 'TESTED', 'VISUAL_VERIFIED', 'PRODUCTION_READY', 'BLOCKED', 'REFERENCE_ONLY'];
const rows = [];
let dup = 0;
for (const cap of C.capabilities) {
  const r = { cap: cap.id, screens: cap.screenCount, endpoints: cap.endpointCount, dataBackedScreens: cap.dataBackedScreens };
  for (const k of rungs) r[k] = 0;
  r.missingInMaster = [];
  r.loading = 0; r.error = 0; r.empty = 0; r.success = 0; r.blockers = new Set(); r.mockOnly = 0;
  for (const s of cap.screens) {
    if (mapped.has(s)) dup++;
    mapped.set(s, cap.id);
    const e = byId.get(s);
    if (!e) { r.missingInMaster.push(s); continue; }
    r[e.status] = (r[e.status] || 0) + 1;
    if (e.loadingState === 'DONE') r.loading++;
    if (e.errorState === 'DONE') r.error++;
    if (e.emptyState === 'DONE') r.empty++;
    if (e.successState === 'DONE') r.success++;
    for (const b of e.blockers || []) r.blockers.add(typeof b === 'string' ? b : JSON.stringify(b));
  }
  r.blockers = [...r.blockers].join(' ');
  r.missingInMaster = r.missingInMaster.join(' ');
  rows.push(r);
}
console.log('capabilities', C.capabilities.length, 'duplicate screen mappings', dup);
console.table(rows.map(({ cap, screens, endpoints, dataBackedScreens, IMPLEMENTED, DATA_BACKED, TESTED, PRODUCTION_READY, BLOCKED, REFERENCE_ONLY, loading, error, empty, success }) =>
  ({ cap, screens, endpoints, dataBackedScreens, IMPL: IMPLEMENTED, DB: DATA_BACKED, TESTED, PR: PRODUCTION_READY, BLK: BLOCKED, REF: REFERENCE_ONLY, loading, error, empty, success })));
for (const r of rows) if (r.blockers || r.missingInMaster) console.log(r.cap, 'blockers:', r.blockers, '| not in MASTER:', r.missingInMaster);
const unmapped = M.entries.filter((e) => !mapped.has(e.screenId));
console.log('MASTER entries not mapped to any capability:', unmapped.length);
for (const e of unmapped) console.log('  ', e.screenId, e.status, e.route, e.domain, e.category);
const tot = {}; for (const e of M.entries) tot[e.status] = (tot[e.status] || 0) + 1;
console.log('MASTER ladder totals', JSON.stringify(tot), 'entries', M.entries.length);
const sumEp = C.capabilities.reduce((a, c) => a + c.endpointCount, 0);
console.log('sum endpointCount', sumEp, 'API endpoints', A.endpoints.length, 'API totals', JSON.stringify(A.totals));
fs.writeFileSync('audit-2026-11-14/_work/lane01/cap-stats.json', JSON.stringify(rows, null, 1));
