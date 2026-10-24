import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MVP = path.join(ROOT, 'project-control', 'mvp');
const reg = JSON.parse(readFileSync(path.join(ROOT, 'project-control/MASTER_REGISTRY.json'), 'utf8'));
const entries = reg.entries;

// Speculative/future external capabilities — not MVP launch scope
const FUTURE_EXT = new Set([
  'F-213','F-211','F-212','F-210','F-208','F-209','F-207','F-206','F-205','F-204',
  'F-214','F-215','F-217','F-218','F-144','F-175','F-176','F-177',
  'D-Neural-Network-Prediction','D-Voice-Command-Interface','D-Voice-Commands',
  'F-036','F-050','F-220'
]);

function classify(e) {
  if (e.category === 'REFERENCE_ONLY') return { cls: 'POST-MVP', prio: 'P3', owner: 'design-system' };
  if (e.status === 'BLOCKED' || e.category === 'EXTERNAL_DEPENDENCY') {
    if (FUTURE_EXT.has(e.screenId)) return { cls: 'FUTURE', prio: 'P4', owner: 'none' };
    return { cls: 'EXTERNAL DEPENDENCY', prio: 'P1', owner: 'ops/integration' };
  }
  if (e.status === 'PRODUCTION_READY') return { cls: 'DONE', prio: 'P0', owner: 'product' };
  if (e.status === 'TESTED') return { cls: 'DONE', prio: 'P0', owner: 'product' };
  if (e.status === 'DATA_BACKED') return { cls: 'NEEDS OWNERSHIP FIX', prio: 'P1', owner: 'qa/domain' };
  if (e.status === 'IMPLEMENTED') {
    const contentOnly = (e.flags || []).includes('CONTENT_ONLY');
    if (contentOnly && (e.surface === 'auth' || e.module === 'ungated')) {
      return { cls: 'DONE', prio: 'P2', owner: 'product' };
    }
    return { cls: 'MVP GAP', prio: 'P1', owner: 'domain' };
  }
  return { cls: 'MVP GAP', prio: 'P2', owner: 'domain' };
}

const rows = entries.map((e) => {
  const c = classify(e);
  const evidence = [
    e.dataSource && e.dataSource.length ? 'dataSource:' + e.dataSource.slice(0, 3).join('|') : 'no-datasource',
    'status:' + e.status,
    'category:' + e.category,
    e.tests && e.tests.e2e ? 'e2e:true' : 'e2e:false',
    e.dataBacked ? 'dataBacked:true' : 'dataBacked:false'
  ].join('; ');
  return {
    screenId: e.screenId,
    capability: e.name || e.title || e.screenId,
    route: e.route || '',
    module: e.module || '',
    currentDomain: e.domain || '',
    repoStatus: e.status,
    dataBacked: e.dataBacked ? 'yes' : 'no',
    deliveryClassification: c.cls,
    mvpPriority: c.prio,
    ownershipTarget: c.owner,
    evidence,
    notes: (e.blockers || []).join('; ') || (e.flags || []).join('; ') || ''
  };
});

const counts = {};
for (const r of rows) counts[r.deliveryClassification] = (counts[r.deliveryClassification] || 0) + 1;

const esc = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/* -------------------------------------------------------------------------
 * Capability scope slices (GAP-005 / GAP-006 / GAP-007).
 *
 * CAPABILITY_REGISTRY.json attributes a screen to a capability by its
 * permission `module` (tools/docs/lib/model.mjs). Three consequences:
 *   - customer-app screens carry module `portalcustomer`  -> CAP-PORTALS,
 *     so CAP-CUSTOMERAPP reads 0 screens;
 *   - public-website and auth screens carry module `ungated` -> CAP-PLATFORM,
 *     so CAP-WEBSITE and CAP-IDENTITY read 0 screens and CAP-PLATFORM is
 *     inflated with 40 + 30 non-platform screens;
 *   - reference screens (REFERENCE_ONLY) also sit in CAP-PLATFORM.
 * The registry is generated and is not edited. The attribution below is the
 * matrix's explicit mapping, derived from the registries' own fields
 * (surface, category, module, dataSource), so it re-derives on every run.
 * ----------------------------------------------------------------------- */
const capReg = JSON.parse(readFileSync(path.join(ROOT, 'project-control/CAPABILITY_REGISTRY.json'), 'utf8')).capabilities;
const apiReg = JSON.parse(readFileSync(path.join(ROOT, 'project-control/API_REGISTRY.json'), 'utf8')).endpoints;
const registryCapOfScreen = new Map();
for (const c of capReg) for (const id of c.screens) registryCapOfScreen.set(id, c.id);

// Website screens that call the public acquisition endpoints (grep: public/leads, public/garages in app/src/screens/public).
const WEBSITE_ENTRY = new Set(['D-PublicPortal.FindGarage', 'D-PublicPortal.RequestDemo', 'D-PublicPortal.BookDemo', 'D-PublicPortal.Contact']);
// Customer-app screens on the individual -> garage journey (home, garage, booking, tracking, orders, notifications, profile).
const CUSTOMERAPP_JOURNEY = new Set(['Home', 'Garage', 'Appointments', 'ServiceTracking', 'Orders', 'Notifications', 'Profile'].map((n) => 'D-CustomerApp.' + n));
// CAP-HR: payroll and HR-administration screens; everything else non-blocked is the Minimum Mechanics slice.
const HR_PAYROLL = new Set(['D-HRPayroll', 'F-140', 'F-141']);
const HR_ADMIN = new Set(['D-Departments', 'F-135', 'F-136', 'F-142', 'F-143']);

function sliceScreen(e) {
  const reg = registryCapOfScreen.get(e.screenId);
  if (reg === 'CAP-PLATFORM') {
    if (e.surface === 'public') return WEBSITE_ENTRY.has(e.screenId)
      ? ['CAP-WEBSITE', 'ACQUISITION_ENTRY', 'MVP_REQUIRED'] : ['CAP-WEBSITE', 'MARKETING_CONTENT', 'NOT_FROZEN'];
    if (e.surface === 'auth') return ['CAP-IDENTITY', 'AUTH', 'MVP_REQUIRED'];
    if (e.category === 'REFERENCE_ONLY') return ['CAP-PLATFORM', 'REFERENCE', 'REFERENCE_ONLY'];
    if (e.category === 'EXTERNAL_DEPENDENCY') return ['CAP-PLATFORM', 'EXTERNAL', 'EXTERNAL_DEPENDENCY'];
    return ['CAP-PLATFORM', 'CORE', 'MVP_REQUIRED'];
  }
  if (reg === 'CAP-PORTALS' && e.surface === 'customer-app') {
    return CUSTOMERAPP_JOURNEY.has(e.screenId)
      ? ['CAP-CUSTOMERAPP', 'JOURNEY', 'MVP_REQUIRED'] : ['CAP-CUSTOMERAPP', 'ADJACENT', 'NOT_FROZEN'];
  }
  if (reg === 'CAP-HR') {
    if (e.category === 'EXTERNAL_DEPENDENCY') return ['CAP-HR', 'EXTERNAL', 'EXTERNAL_DEPENDENCY'];
    if (HR_PAYROLL.has(e.screenId)) return ['CAP-HR', 'PAYROLL', 'POST_MVP'];
    if (HR_ADMIN.has(e.screenId)) return ['CAP-HR', 'HR_ADMIN', 'NOT_FROZEN'];
    return ['CAP-HR', 'MINIMUM_MECHANICS', 'MVP_REQUIRED'];
  }
  return [reg ?? 'UNMAPPED', 'ALL', 'UNSPLIT'];
}

function sliceEndpoint(ep) {
  if (ep.path.startsWith('/api/v1/customer-app/')) {
    // insurance, marketplace and wallet serve the ADJACENT (not-frozen) screens.
    return /^\/api\/v1\/customer-app\/(insurance|marketplace|wallet)/.test(ep.path)
      ? ['CAP-CUSTOMERAPP', 'ADJACENT', 'NOT_FROZEN'] : ['CAP-CUSTOMERAPP', 'JOURNEY', 'MVP_REQUIRED'];
  }
  if (ep.path === '/api/v1/public/garages' || ep.path === '/api/v1/public/leads') return ['CAP-WEBSITE', 'ACQUISITION_ENTRY', 'MVP_REQUIRED'];
  if (ep.capability === 'CAP-PLATFORM') return ['CAP-PLATFORM', 'CORE', 'MVP_REQUIRED'];
  if (ep.capability === 'CAP-HR') {
    if (ep.path.startsWith('/api/v1/payroll/')) return ['CAP-HR', 'PAYROLL', 'POST_MVP'];
    const mechanics = ['technicians', 'timeclock'].includes(ep.domain)
      || ep.path.startsWith('/api/v1/timesheets') || ep.path.startsWith('/api/v1/hr/reports/')
      || ep.path === '/api/v1/reports/technician-leaderboard';
    return mechanics ? ['CAP-HR', 'MINIMUM_MECHANICS', 'MVP_REQUIRED'] : ['CAP-HR', 'HR_ADMIN', 'NOT_FROZEN'];
  }
  return [ep.capability, 'ALL', 'UNSPLIT'];
}

const sliceTable = new Map(); // "cap|slice" -> {cap,slice,scope,screens,dataBacked,endpoints}
const slot = (cap, slice, scope) => {
  const k = cap + '|' + slice;
  if (!sliceTable.has(k)) sliceTable.set(k, { capability: cap, slice, scope, screens: 0, dataBacked: 0, endpoints: 0 });
  return sliceTable.get(k);
};
const sliceRows = [];
for (const e of entries) {
  const [cap, slice, scope] = sliceScreen(e);
  const t = slot(cap, slice, scope);
  t.screens += 1;
  if (e.dataBacked) t.dataBacked += 1;
  if (slice !== 'ALL') sliceRows.push({ screenId: e.screenId, registryCapability: registryCapOfScreen.get(e.screenId), capability: cap, slice, scope, surface: e.surface, repoStatus: e.repoStatus ?? e.status, dataBacked: e.dataBacked ? 'yes' : 'no' });
}
for (const ep of apiReg) { const [cap, slice, scope] = sliceEndpoint(ep); slot(cap, slice, scope).endpoints += 1; }
const sliceSummary = [...sliceTable.values()].sort((a, b) => a.capability.localeCompare(b.capability) || a.slice.localeCompare(b.slice));
const sliceHeader = 'screenId,registryCapability,capability,slice,scope,surface,repoStatus,dataBacked';
writeFileSync(
  path.join(MVP, 'MVP_CAPABILITY_SCOPE_SLICES.csv'),
  [sliceHeader, ...sliceRows.map((r) => [r.screenId, r.registryCapability, r.capability, r.slice, r.scope, r.surface, r.repoStatus, r.dataBacked].map(esc).join(','))].join('\n') + '\n',
);

const header = 'screenId,capability,route,module,currentDomain,repoStatus,dataBacked,deliveryClassification,mvpPriority,ownershipTarget,evidence,notes';
const csv = [
  header,
  ...rows.map((r) =>
    [
      r.screenId, r.capability, r.route, r.module, r.currentDomain, r.repoStatus,
      r.dataBacked, r.deliveryClassification, r.mvpPriority, r.ownershipTarget,
      r.evidence, r.notes
    ].map(esc).join(',')
  )
].join('\n');

writeFileSync(path.join(MVP, 'MVP_CAPABILITY_MATRIX.csv'), csv + '\n');
writeFileSync(
  path.join(MVP, 'MVP_CAPABILITY_MATRIX_COUNTS.json'),
  JSON.stringify(
    {
      total: rows.length,
      counts,
      generatedAt: reg.generatedAt,
      capabilitySlices: sliceSummary,
      source: 'project-control/MASTER_REGISTRY.json (app/scripts/build-registry.mjs)',
      classificationRule: {
        'PRODUCTION_READY/TESTED': 'DONE',
        'DATA_BACKED': 'NEEDS OWNERSHIP FIX (wired, not at TESTED rung)',
        'IMPLEMENTED+CONTENT_ONLY+auth/ungated': 'DONE (content by design)',
        'IMPLEMENTED+CONTENT_ONLY other': 'MVP GAP',
        'REFERENCE_ONLY': 'POST-MVP',
        'EXTERNAL_DEPENDENCY MVP-relevant': 'EXTERNAL DEPENDENCY',
        'EXTERNAL_DEPENDENCY speculative tech': 'FUTURE'
      }
    },
    null,
    2
  ) + '\n'
);

// Markdown summary
const md = [];
md.push('# MVP Capability Matrix');
md.push('');
md.push('Generated: ' + reg.generatedAt + ' from `project-control/MASTER_REGISTRY.json` (generator: `app/scripts/build-registry.mjs`).');
md.push('');
md.push('## Totals');
md.push('');
md.push('| Classification | Count | Share |');
md.push('|---|---:|---:|');
const order = ['DONE', 'NEEDS OWNERSHIP FIX', 'MVP GAP', 'EXTERNAL DEPENDENCY', 'POST-MVP', 'FUTURE'];
for (const k of order) {
  const n = counts[k] || 0;
  md.push(`| ${k} | ${n} | ${((n / rows.length) * 100).toFixed(1)}% |`);
}
md.push(`| **TOTAL** | **${rows.length}** | 100% |`);
md.push('');
md.push('Registry status rungs (source of truth, not reclassified silently):');
md.push('');
const byStatus = {};
for (const e of entries) byStatus[e.status] = (byStatus[e.status] || 0) + 1;
md.push('| Registry status | Count | MVP class mapping |');
md.push('|---|---:|---|');
md.push(`| PRODUCTION_READY | ${byStatus.PRODUCTION_READY || 0} | DONE |`);
md.push(`| TESTED | ${byStatus.TESTED || 0} | DONE |`);
md.push(`| DATA_BACKED | ${byStatus.DATA_BACKED || 0} | NEEDS OWNERSHIP FIX |`);
md.push(`| IMPLEMENTED | ${byStatus.IMPLEMENTED || 0} | DONE (auth content) or MVP GAP |`);
md.push(`| BLOCKED | ${byStatus.BLOCKED || 0} | EXTERNAL DEPENDENCY or FUTURE |`);
md.push(`| REFERENCE_ONLY | ${byStatus.REFERENCE_ONLY || 0} | POST-MVP |`);
md.push('');
md.push('Full per-row data: `MVP_CAPABILITY_MATRIX.csv`.');
md.push('');
md.push('## Capability scope slices (GAP-005, GAP-006, GAP-007)');
md.push('');
md.push('The per-screen classification above is unchanged. The registry attributes a screen to a capability by permission module, which leaves `CAP-CUSTOMERAPP` and `CAP-WEBSITE` empty and files the public-website and auth screens (module `ungated`) under `CAP-PLATFORM`. The table below is the explicit mapping: it re-derives `CAP-*` from surface, category and module, then splits the three capabilities whose scope was unclear. Per-screen detail: `MVP_CAPABILITY_SCOPE_SLICES.csv`. Rules: `project-control/mvp/scripts/build-capability-matrix.mjs`.');
md.push('');
md.push('| Capability | Slice | Scope | Screens | Data-backed | Endpoints |');
md.push('|---|---|---|---:|---:|---:|');
for (const t of sliceSummary) if (t.slice !== 'ALL') md.push(`| ${t.capability} | ${t.slice} | ${t.scope} | ${t.screens} | ${t.dataBacked} | ${t.endpoints} |`);
md.push('');
md.push('Capabilities with no explicit slice (`slice = ALL`) keep their registry attribution and the per-screen classification; they are listed in `MVP_CAPABILITY_MATRIX_COUNTS.json` under `capabilitySlices`.');
md.push('');
writeFileSync(path.join(MVP, 'MVP_CAPABILITY_MATRIX.md'), md.join('\n') + '\n');

console.log(JSON.stringify({ total: rows.length, counts, byStatus }, null, 2));
