import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { JOURNEYS, OUT_OF_SCOPE } from '../lib/journeys.mjs';

/** Builds the MVP capability matrix and the scope ledger.
 *
 *  Three questions are answered here, and each answer is a derivation rather
 *  than a declaration:
 *
 *  1. Which capability owns each screen and endpoint? The registry and this
 *     ledger both attribute a screen by its surface first, then its permission
 *     module, then its domain, and an endpoint by its path namespace where it
 *     owns one, otherwise by the module that guards it. The rule lives in
 *     `tools/docs/lib/model.mjs` (fixed by MVP-02 — before that it read the
 *     module alone, which left the customer app, the public website, the auth
 *     screens and the reference surfaces at zero and inflated CAP-PLATFORM by
 *     their count: GAP-005). This script re-derives the same mapping from the
 *     registry's own fields, so a drift in either side shows up here rather
 *     than in a reader's head. Do not reassign anything by resemblance — an
 *     endpoint belongs to the capability whose guard protects it.
 *
 *  2. What is in the MVP? Three coarse classes, deliberately vocabulary the
 *     owner can accept or reject in one word: MVP (on a frozen journey),
 *     FULL (in the full product, not this MVP) and REFERENCE (a reference-only
 *     surface). Payroll is FULL even though it is also POST_MVP; the fine
 *     classification is carried beside it so nothing is lost.
 *
 *  3. Does it reconcile? Screen and endpoint totals must equal the registries',
 *     every screen and endpoint must land in exactly one capability, and the
 *     four surface capabilities must equal their surfaces' screen counts. Any
 *     breach is a non-zero exit, not a footnote — a matrix that reports totals
 *     it cannot derive is the failure this script exists to prevent.
 *
 *  `MVP_SCREEN_CLASSIFICATION.json` is the machine-readable output; the CSV and
 *  Markdown files are views of it. The journey manifest and the app test read
 *  the JSON rather than re-parsing a CSV.
 */

const ROOT = process.cwd();
const MVP = path.join(ROOT, 'project-control', 'mvp');
const read = (p) => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8'));

const reg = read('project-control/MASTER_REGISTRY.json');
const entries = reg.entries;
const capReg = read('project-control/CAPABILITY_REGISTRY.json').capabilities;
const apiReg = read('project-control/API_REGISTRY.json').endpoints;

const problems = [];
const fail = (message) => problems.push(message);

/* ── 1. Attribution ────────────────────────────────────────────────────── */

// The four capabilities that are whole surfaces. The module on their screens
// belongs to whoever guards entry (portalcustomer for the customer app,
// ungated for the public site), so surface has to win before module does.
const SURFACE_CAPABILITY = new Map([
  ['auth', 'CAP-IDENTITY'],
  ['public', 'CAP-WEBSITE'],
  ['customer-app', 'CAP-CUSTOMERAPP'],
  ['reference', 'CAP-DESIGNSYSTEM'],
]);

// Module and domain owners, read straight from the capability registry's own
// definitions, so this file does not invent a second taxonomy.
const MODULE_CAPABILITY = new Map();
const DOMAIN_CAPABILITY = new Map();
for (const cap of capReg) {
  for (const moduleName of cap.modules ?? []) if (!MODULE_CAPABILITY.has(moduleName)) MODULE_CAPABILITY.set(moduleName, cap.id);
  for (const domain of cap.domains ?? []) if (!DOMAIN_CAPABILITY.has(domain)) DOMAIN_CAPABILITY.set(domain, cap.id);
}

function capabilityOfScreen(screen) {
  if (screen.surface && SURFACE_CAPABILITY.has(screen.surface)) return SURFACE_CAPABILITY.get(screen.surface);
  if (screen.module && screen.module !== 'ungated') {
    const byModule = MODULE_CAPABILITY.get(screen.module);
    if (byModule) return byModule;
  }
  if (screen.domain) return DOMAIN_CAPABILITY.get(screen.domain) ?? null;
  return null;
}

// Endpoints: the guard module decides, except where a surface owns the path
// namespace outright. `/api/v1/customer-app/*` exists only for the customer
// app; `/api/v1/public/garages` and `/api/v1/public/leads` are the two
// endpoints the public site itself calls (app/src/screens/public/*.tsx). The
// rest are not reassigned — an endpoint belongs to the capability that guards
// it, which is why CAP-PORTALS keeps the portal-guarded routes even though a
// customer-app screen reads some of them.
function capabilityOfEndpoint(endpoint) {
  if (endpoint.path.startsWith('/api/v1/customer-app/')) return 'CAP-CUSTOMERAPP';
  if (endpoint.path === '/api/v1/public/garages' || endpoint.path === '/api/v1/public/leads') return 'CAP-WEBSITE';
  /* The identity plane is not a permission module. There is no `auth` entry in
   * the 39-module `moduleId` enum the server enforces, so CAP-IDENTITY owns a
   * *domain* and is attributed by it, exactly as `tools/docs/lib/model.mjs`
   * does — the two sides must read the same rule or the reconciliation below
   * reports a drift that is really a mismatch of definitions. */
  if (endpoint.domain === 'auth') return DOMAIN_CAPABILITY.get('auth') ?? null;
  return MODULE_CAPABILITY.get(endpoint.domain) ?? null;
}

/* ── 2. Delivery classification (unchanged from the freeze) ────────────── */

// Speculative/future external capabilities — not MVP launch scope
const FUTURE_EXT = new Set([
  'F-213', 'F-211', 'F-212', 'F-210', 'F-208', 'F-209', 'F-207', 'F-206', 'F-205', 'F-204',
  'F-214', 'F-215', 'F-217', 'F-218', 'F-144', 'F-175', 'F-176', 'F-177',
  'D-Neural-Network-Prediction', 'D-Voice-Command-Interface', 'D-Voice-Commands',
  'F-036', 'F-050', 'F-220',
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

/* ── 3. Scope slices (GAP-005 / GAP-006 / GAP-007) ─────────────────────── */

// Screens that perform a step of a frozen journey, and the two scope splits
// that are a product decision rather than a derivation.
const CUSTOMERAPP_JOURNEY = new Set(['Home', 'Garage', 'Appointments', 'ServiceTracking', 'Orders', 'Notifications', 'Profile'].map((n) => 'D-CustomerApp.' + n));
const WEBSITE_ENTRY = new Set(['D-PublicPortal.FindGarage', 'D-PublicPortal.RequestDemo', 'D-PublicPortal.BookDemo', 'D-PublicPortal.Contact']);
const HR_PAYROLL = new Set(['D-HRPayroll', 'F-140', 'F-141']);
const HR_ADMIN = new Set(['D-Departments', 'F-135', 'F-136', 'F-142', 'F-143']);

const journeyOfScreen = new Map();
for (const journey of JOURNEYS) {
  for (const step of journey.steps) {
    for (const screenId of step.screens) {
      if (!journeyOfScreen.has(screenId)) journeyOfScreen.set(screenId, []);
      const list = journeyOfScreen.get(screenId);
      if (!list.includes(journey.id)) list.push(journey.id);
    }
  }
}

// A capability is on a journey when one of its screens performs a step of one.
// The unsplit remainder of such a capability is MVP_REQUIRED, which is the
// freeze's own judgement ("frozen whole, less the listed exclusions"); only the
// capabilities named by no journey are held out. Computed before the slice
// function so a capability's scope never depends on its own classification.
const journeyCapabilities = new Set();
for (const e of entries) {
  if (!journeyOfScreen.has(e.screenId)) continue;
  const capability = capabilityOfScreen(e);
  if (capability) journeyCapabilities.add(capability);
}

function sliceScreen(e, capability) {
  // The native build surfaces are their own decision (PRD §4.2, PENDING), not
  // part of a journey: they are the same screens wrapped for the stores, and
  // `CAP-PORTALS` is on a journey, so without this they would inherit MVP.
  if (e.surface === 'native') return ['NATIVE', 'NOT_FROZEN'];
  // A screen waiting on a provider, or on a technology that does not exist yet,
  // is not MVP whatever capability owns it. Checked before the capability
  // branches so an external screen cannot inherit MVP from a frozen capability.
  if (FUTURE_EXT.has(e.screenId)) return ['FUTURE', 'FUTURE'];
  if (e.category === 'EXTERNAL_DEPENDENCY') return ['EXTERNAL', 'EXTERNAL_DEPENDENCY'];
  if (capability === 'CAP-CUSTOMERAPP') {
    return CUSTOMERAPP_JOURNEY.has(e.screenId)
      ? ['JOURNEY', 'MVP_REQUIRED']
      : ['ADJACENT', 'NOT_FROZEN'];
  }
  if (capability === 'CAP-WEBSITE') {
    return WEBSITE_ENTRY.has(e.screenId) ? ['ACQUISITION_ENTRY', 'MVP_REQUIRED'] : ['MARKETING_CONTENT', 'NOT_FROZEN'];
  }
  if (capability === 'CAP-IDENTITY') return ['AUTH', 'MVP_REQUIRED'];
  if (capability === 'CAP-DESIGNSYSTEM') return ['REFERENCE', 'REFERENCE_ONLY'];
  if (capability === 'CAP-HR') {
    if (HR_PAYROLL.has(e.screenId)) return ['PAYROLL', 'POST_MVP'];
    if (HR_ADMIN.has(e.screenId)) return ['HR_ADMIN', 'NOT_FROZEN'];
    return ['MINIMUM_MECHANICS', 'MVP_REQUIRED'];
  }
  if (capability === 'CAP-PLATFORM') {
    // Tenancy, RBAC and administration are the security floor every journey
    // runs on, so the core is MVP even though no journey step is a platform
    // screen.
    return ['CORE', 'MVP_REQUIRED'];
  }
  return ['ALL', journeyCapabilities.has(capability) ? 'MVP_REQUIRED' : 'NOT_FROZEN'];
}

const SCOPE_OF_SLICE = {
  MVP_REQUIRED: 'MVP',
  REFERENCE_ONLY: 'REFERENCE',
};

function scopeClass(sliceScope) {
  return SCOPE_OF_SLICE[sliceScope] ?? 'FULL';
}

/* ── Rows ──────────────────────────────────────────────────────────────── */

const rows = entries.map((e) => {
  const c = classify(e);
  const capability = capabilityOfScreen(e);
  if (!capability) fail(`screen ${e.screenId} maps to no capability`);
  const [slice, sliceScope] = sliceScreen(e, capability);
  const evidence = [
    e.dataSource && e.dataSource.length ? 'dataSource:' + e.dataSource.slice(0, 3).join('|') : 'no-datasource',
    'status:' + e.status,
    'category:' + e.category,
    e.tests && e.tests.e2e ? 'e2e:true' : 'e2e:false',
    e.dataBacked ? 'dataBacked:true' : 'dataBacked:false',
  ].join('; ');
  return {
    screenId: e.screenId,
    capability,
    route: e.route || '',
    module: e.module || '',
    surface: e.surface || '',
    currentDomain: e.domain || '',
    repoStatus: e.status,
    dataBacked: e.dataBacked ? 'yes' : 'no',
    deliveryClassification: c.cls,
    mvpPriority: c.prio,
    ownershipTarget: c.owner,
    accountabilityDomain: e.domain || '',
    accountabilityOwner: e.owner || '',
    slice,
    sliceScope,
    scopeClass: scopeClass(sliceScope),
    journeys: journeyOfScreen.get(e.screenId) ?? [],
    evidence,
    notes: (e.blockers || []).join('; ') || (e.flags || []).join('; ') || '',
  };
});

/* ── Slice table ───────────────────────────────────────────────────────── */

const sliceTable = new Map();
const slot = (capability, slice, scope) => {
  const key = capability + '|' + slice;
  if (!sliceTable.has(key)) sliceTable.set(key, { capability, slice, scope, screens: 0, dataBacked: 0, endpoints: 0 });
  return sliceTable.get(key);
};
for (const r of rows) {
  const t = slot(r.capability, r.slice, r.sliceScope);
  t.screens += 1;
  if (r.dataBacked === 'yes') t.dataBacked += 1;
}
for (const ep of apiReg) {
  const capability = capabilityOfEndpoint(ep);
  if (!capability) {
    fail(`endpoint ${ep.method} ${ep.path} maps to no capability`);
    continue;
  }
  const capsule = capReg.find((c) => c.id === capability);
  let slice = 'ALL';
  let scope = 'UNSPLIT';
  if (capability === 'CAP-CUSTOMERAPP') {
    const adjacent = /^\/api\/v1\/customer-app\/(insurance|marketplace|wallet)/.test(ep.path);
    slice = adjacent ? 'ADJACENT' : 'JOURNEY';
    scope = adjacent ? 'NOT_FROZEN' : 'MVP_REQUIRED';
  } else if (capability === 'CAP-WEBSITE') {
    slice = 'ACQUISITION_ENTRY';
    scope = 'MVP_REQUIRED';
  } else if (capability === 'CAP-IDENTITY') {
    slice = 'AUTH';
    scope = 'MVP_REQUIRED';
  } else if (capability === 'CAP-DESIGNSYSTEM') {
    slice = 'REFERENCE';
    scope = 'REFERENCE_ONLY';
  } else if (capability === 'CAP-HR') {
    if (ep.path.startsWith('/api/v1/payroll/')) {
      slice = 'PAYROLL';
      scope = 'POST_MVP';
    } else {
      const mechanics =
        ['technicians', 'timeclock'].includes(ep.domain) ||
        ep.path.startsWith('/api/v1/timesheets') ||
        ep.path.startsWith('/api/v1/hr/reports/') ||
        ep.path === '/api/v1/reports/technician-leaderboard';
      slice = mechanics ? 'MINIMUM_MECHANICS' : 'HR_ADMIN';
      scope = mechanics ? 'MVP_REQUIRED' : 'NOT_FROZEN';
    }
  } else if (capability === 'CAP-PLATFORM') {
    slice = 'CORE';
    scope = 'MVP_REQUIRED';
  } else {
    scope = journeyCapabilities.has(capability) ? 'MVP_REQUIRED' : 'NOT_FROZEN';
  }
  if (!capsule) fail(`capability ${capability} is not in CAPABILITY_REGISTRY.json`);
  slot(capability, slice, scope).endpoints += 1;
}

const sliceSummary = [...sliceTable.values()].sort(
  (a, b) => a.capability.localeCompare(b.capability) || a.slice.localeCompare(b.slice),
);

/* ── Reconciliation ────────────────────────────────────────────────────── */

const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
const sliceScreens = sum(sliceSummary, 'screens');
const sliceEndpoints = sum(sliceSummary, 'endpoints');
if (sliceScreens !== entries.length) fail(`slice screens ${sliceScreens} != registry screens ${entries.length}`);
if (sliceEndpoints !== apiReg.length) fail(`slice endpoints ${sliceEndpoints} != registry endpoints ${apiReg.length}`);

const surfaceTotals = {};
for (const e of entries) surfaceTotals[e.surface] = (surfaceTotals[e.surface] || 0) + 1;

const surfaceReconciliation = [...SURFACE_CAPABILITY.entries()].map(([surface, capability]) => {
  const screens = surfaceTotals[surface] || 0;
  const attributed = rows.filter((r) => r.capability === capability).length;
  if (screens !== attributed) fail(`surface ${surface} has ${screens} screens but ${capability} owns ${attributed}`);
  return { surface, capability, screens, attributed, ok: screens === attributed };
});

// Every screen on a frozen journey must be MVP-scoped. A journey step that
// points at a FULL or REFERENCE screen is a scope contradiction.
for (const [screenId, journeys] of journeyOfScreen) {
  const row = rows.find((r) => r.screenId === screenId);
  if (!row) {
    fail(`journey screen ${screenId} is not in MASTER_REGISTRY.json`);
    continue;
  }
  if (row.scopeClass !== 'MVP') fail(`journey screen ${screenId} (${journeys.join(',')}) is classified ${row.scopeClass}`);
}

// Nothing may be excluded and journeyed at once.
for (const exclusion of OUT_OF_SCOPE) {
  for (const screenId of exclusion.screens ?? []) {
    if (!entries.some((e) => e.screenId === screenId)) fail(`out-of-scope screen ${screenId} is not in MASTER_REGISTRY.json`);
    if (journeyOfScreen.has(screenId)) fail(`screen ${screenId} is both out of scope (${exclusion.id}) and on a journey`);
  }
}

// Every capability must be reached by a journey, named as out of scope, or be
// reference-only by construction, so no capability can leave the freeze by
// being forgotten.
const reachedCapabilities = new Set(rows.filter((r) => r.journeys.length).map((r) => r.capability));
const excludedCapabilities = new Set(OUT_OF_SCOPE.filter((x) => x.capability).map((x) => x.capability));
for (const cap of capReg) {
  const screens = rows.filter((r) => r.capability === cap.id);
  const referenceOnly = screens.length > 0 && screens.every((r) => r.scopeClass === 'REFERENCE');
  if (!reachedCapabilities.has(cap.id) && !excludedCapabilities.has(cap.id) && !referenceOnly) {
    fail(`capability ${cap.id} is neither on a journey nor in OUT_OF_SCOPE`);
  }
}

const totals = {};
for (const r of rows) totals[r.deliveryClassification] = (totals[r.deliveryClassification] || 0) + 1;
const scopeTotals = {};
for (const r of rows) scopeTotals[r.scopeClass] = (scopeTotals[r.scopeClass] || 0) + 1;
const capabilityTotals = {};
for (const r of rows) capabilityTotals[r.capability] = (capabilityTotals[r.capability] || 0) + 1;

/* ── Write ─────────────────────────────────────────────────────────────── */

const esc = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

const header =
  'screenId,capability,route,module,surface,currentDomain,repoStatus,dataBacked,deliveryClassification,mvpPriority,scopeClass,slice,sliceScope,journeys,accountabilityDomain,accountabilityOwner,evidence,notes';
const csv = [
  header,
  ...rows.map((r) =>
    [
      r.screenId, r.capability, r.route, r.module, r.surface, r.currentDomain, r.repoStatus, r.dataBacked,
      r.deliveryClassification, r.mvpPriority, r.scopeClass, r.slice, r.sliceScope, r.journeys.join('|'),
      r.accountabilityDomain, r.accountabilityOwner, r.evidence, r.notes,
    ]
      .map(esc)
      .join(','),
  ),
].join('\n');
writeFileSync(path.join(MVP, 'MVP_CAPABILITY_MATRIX.csv'), csv + '\n');

const sliceHeader = 'screenId,registryCapability,capability,slice,scope,scopeClass,surface,repoStatus,dataBacked,journeys';
const sliceRows = rows.map((r) => ({
  screenId: r.screenId,
  registryCapability: capReg.find((c) => c.screens.includes(r.screenId))?.id ?? 'UNMAPPED',
  capability: r.capability,
  slice: r.slice,
  scope: r.sliceScope,
  scopeClass: r.scopeClass,
  surface: r.surface,
  repoStatus: r.repoStatus,
  dataBacked: r.dataBacked,
  journeys: r.journeys.join('|'),
}));
writeFileSync(
  path.join(MVP, 'MVP_CAPABILITY_SCOPE_SLICES.csv'),
  [sliceHeader, ...sliceRows.map((r) => [r.screenId, r.registryCapability, r.capability, r.slice, r.scope, r.scopeClass, r.surface, r.repoStatus, r.dataBacked, r.journeys].map(esc).join(','))].join('\n') + '\n',
);

const classification = {
  generatedAt: reg.generatedAt,
  source: 'project-control/MASTER_REGISTRY.json + CAPABILITY_REGISTRY.json + API_REGISTRY.json',
  rule: {
    screenAttribution: 'surface, then permission module, then domain',
    endpointAttribution: 'own path namespace (/api/v1/customer-app/*, /api/v1/public/garages, /api/v1/public/leads), then the identity domain (auth), otherwise the guard module',
    scopeClass: {
      MVP: 'slice scope MVP_REQUIRED — a step of a frozen journey',
      FULL: 'in the full product, not this MVP (includes POST_MVP, NOT_FROZEN, FUTURE and EXTERNAL DEPENDENCY)',
      REFERENCE: 'reference-only surface',
    },
  },
  totals: {
    screens: rows.length,
    endpoints: apiReg.length,
    byDeliveryClass: totals,
    byScopeClass: scopeTotals,
    byCapability: capabilityTotals,
    bySurface: surfaceTotals,
  },
  reconciliation: {
    screens: { total: entries.length, attributed: sliceScreens, ok: sliceScreens === entries.length },
    endpoints: { total: apiReg.length, attributed: sliceEndpoints, ok: sliceEndpoints === apiReg.length },
    surfaces: surfaceReconciliation,
    journeys: JOURNEYS.map((j) => ({
      id: j.id,
      screens: new Set(rows.filter((r) => r.journeys.includes(j.id)).map((r) => r.screenId)).size,
      endpoints: j.steps.reduce((n, s) => n + s.endpoints.length, 0),
      capabilities: [...new Set(rows.filter((r) => r.journeys.includes(j.id)).map((r) => r.capability))].sort(),
    })),
  },
  screens: rows.map((r) => ({
    screenId: r.screenId,
    capability: r.capability,
    surface: r.surface,
    module: r.module,
    route: r.route,
    domain: r.currentDomain,
    accountAbilityOwner: r.accountabilityOwner,
    repoStatus: r.repoStatus,
    dataBacked: r.dataBacked === 'yes',
    deliveryClassification: r.deliveryClassification,
    scopeClass: r.scopeClass,
    slice: r.slice,
    sliceScope: r.sliceScope,
    journeys: r.journeys,
  })),
};

if (problems.length) {
  console.error('MVP scope matrix did not reconcile:');
  for (const problem of problems) console.error('  - ' + problem);
  process.exit(1);
}

writeFileSync(path.join(MVP, 'MVP_SCREEN_CLASSIFICATION.json'), JSON.stringify(classification, null, 2) + '\n');

const counts = {
  total: rows.length,
  counts: totals,
  scopeClasses: scopeTotals,
  generatedAt: reg.generatedAt,
  capabilitySlices: sliceSummary,
  reconciliation: classification.reconciliation,
  source: 'project-control/MASTER_REGISTRY.json (app/scripts/build-registry.mjs)',
  classificationRule: {
    'PRODUCTION_READY/TESTED': 'DONE',
    'DATA_BACKED': 'NEEDS OWNERSHIP FIX (wired, not at TESTED rung)',
    'IMPLEMENTED+CONTENT_ONLY+auth/ungated': 'DONE (content by design)',
    'IMPLEMENTED+CONTENT_ONLY other': 'MVP GAP',
    'REFERENCE_ONLY': 'POST-MVP',
    'EXTERNAL_DEPENDENCY MVP-relevant': 'EXTERNAL DEPENDENCY',
    'EXTERNAL_DEPENDENCY speculative tech': 'FUTURE',
  },
};
writeFileSync(path.join(MVP, 'MVP_CAPABILITY_MATRIX_COUNTS.json'), JSON.stringify(counts, null, 2) + '\n');

/* Markdown view */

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
  const n = totals[k] || 0;
  md.push(`| ${k} | ${n} | ${((n / rows.length) * 100).toFixed(1)}% |`);
}
md.push(`| **TOTAL** | **${rows.length}** | 100% |`);
md.push('');
md.push('## Scope classes');
md.push('');
md.push('The three words the owner is asked to accept. `MVP` is a step of a frozen journey; `FULL` is in the product but not this MVP (POST_MVP, NOT_FROZEN, FUTURE and EXTERNAL DEPENDENCY all sit here, with the fine class kept beside it); `REFERENCE` is a reference-only surface.');
md.push('');
md.push('| Scope class | Screens | Share |');
md.push('|---|---:|---:|');
for (const k of ['MVP', 'FULL', 'REFERENCE']) {
  const n = scopeTotals[k] || 0;
  md.push(`| ${k} | ${n} | ${((n / rows.length) * 100).toFixed(1)}% |`);
}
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
md.push('Full per-row data: `MVP_SCREEN_CLASSIFICATION.json` (machine-readable) and `MVP_CAPABILITY_MATRIX.csv` (view).');
md.push('');
md.push('## Capability scope slices (GAP-005, GAP-006, GAP-007)');
md.push('');
md.push(
  'Screens are attributed by surface, then permission module, then domain; endpoints by their own path namespace where they have one, then by the identity domain (`auth`, which owns no permission module), otherwise by the guard module. The same rule was fixed in the registry generator (`tools/docs/lib/model.mjs`) by MVP-02, so `CAPABILITY_REGISTRY.json` and this table now agree capability by capability — before the fix, `CAP-CUSTOMERAPP` and `CAP-WEBSITE` read zero there and 98 screens sat in `CAP-PLATFORM`. The test `app/tests/mvp-scope-reconciliation.test.ts` asserts the agreement, not just this table.',
);
md.push('');
md.push('| Capability | Slice | Scope | Scope class | Screens | Data-backed | Endpoints |');
md.push('|---|---|---|---|---:|---:|---:|');
for (const t of sliceSummary) {
  md.push(`| ${t.capability} | ${t.slice} | ${t.scope} | ${scopeClass(t.scope)} | ${t.screens} | ${t.dataBacked} | ${t.endpoints} |`);
}
md.push('');
md.push('## Reconciliation');
md.push('');
md.push(`Screens: ${sliceScreens} of ${entries.length} attributed. Endpoints: ${sliceEndpoints} of ${apiReg.length}. Both are asserted by \`app/tests/mvp-scope-reconciliation.test.ts\`; a screen or endpoint that maps nowhere fails this script before it writes.`);
md.push('');
md.push('| Surface | Screens | Capability | Attributed |');
md.push('|---|---:|---|---:|');
for (const s of surfaceReconciliation) md.push(`| ${s.surface} | ${s.screens} | ${s.capability} | ${s.attributed} |`);
md.push('');
writeFileSync(path.join(MVP, 'MVP_CAPABILITY_MATRIX.md'), md.join('\n') + '\n');

console.log(JSON.stringify({ total: rows.length, counts: totals, scopeClasses: scopeTotals, endpoints: apiReg.length, slices: sliceSummary.length }, null, 2));
