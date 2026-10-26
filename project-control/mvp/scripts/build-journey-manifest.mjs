import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { JOURNEYS, PROVIDERS, OUT_OF_SCOPE } from '../lib/journeys.mjs';

/** Writes the three-journey MVP manifest, and refuses to write a lie.
 *
 *  Every reference in `lib/journeys.mjs` is resolved against the thing that
 *  owns it before a single byte is written: a screen against
 *  `MASTER_REGISTRY.json` and the scope ledger, an endpoint against
 *  `API_REGISTRY.json`, a permission module against `PERMISSION_REGISTRY.json`
 *  (and against the roles the step names), a table against
 *  `ENTITY_REGISTRY.json`, a test file against the tree, a golden path against
 *  `GOLDEN_PATHS.json`. A journey step that points at a screen nobody built is
 *  the one error this document exists to prevent, so it is a non-zero exit
 *  rather than a broken link a reader has to notice.
 *
 *  It also enforces the scope contract: every screen a step names must be
 *  MVP-scoped in `MVP_SCREEN_CLASSIFICATION.json`, nothing may be both on a
 *  journey and excluded, and every capability must be reached, excluded or
 *  reference-only. Run `build-capability-matrix.mjs` first.
 *
 *  What this file does NOT claim: that a step passes end to end, that a
 *  provider is configured, or that a test passes. Acceptance entries are the
 *  files that assert some part of the step; the run record is elsewhere.
 */

const ROOT = process.cwd();
const MVP = path.join(ROOT, 'project-control', 'mvp');
const read = (p) => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8'));

const registry = read('project-control/MASTER_REGISTRY.json');
const api = read('project-control/API_REGISTRY.json').endpoints;
const permissions = read('project-control/PERMISSION_REGISTRY.json');
const entities = read('project-control/ENTITY_REGISTRY.json').entities;
const goldenPaths = read('project-control/GOLDEN_PATHS.json').paths;
const classification = read('project-control/mvp/MVP_SCREEN_CLASSIFICATION.json');

const problems = [];
const fail = (message) => problems.push(message);

const screensById = new Map(registry.entries.map((e) => [e.screenId, e]));
const scopedById = new Map(classification.screens.map((s) => [s.screenId, s]));
const endpointKeys = new Set(api.map((e) => `${e.method} ${e.path}`));
const tables = new Set(entities.map((e) => e.table));
const moduleSet = new Set(permissions.modules);
const roles = new Set(permissions.roles);
const goldenNames = new Set(goldenPaths.map((p) => p.path));
const goldenIds = new Set(goldenPaths.map((p) => p.id));

const acceptanceExists = (entry) => {
  if (entry.includes('*')) {
    const dir = path.dirname(entry);
    const pattern = path.basename(entry).replace('*', '');
    if (!existsSync(path.join(ROOT, dir))) return false;
    return readdirSync(path.join(ROOT, dir)).some((name) => name.startsWith(pattern));
  }
  return existsSync(path.join(ROOT, entry));
};

const stepIds = new Set();
const seenScreens = new Map();

const journeys = JOURNEYS.map((journey) => {
  if (!/^GP-MVP-0[1-3]$/.test(journey.id)) fail(`journey id ${journey.id} is not a GP-MVP-0x id`);
  for (const role of journey.roles) if (!roles.has(role)) fail(`${journey.id}: role ${role} is not in PERMISSION_REGISTRY`);

  for (const golden of journey.goldenPaths) {
    if (!goldenNames.has(golden) && !goldenIds.has('e2e/' + golden + '.spec.ts')) {
      fail(`${journey.id}: golden path ${golden} is not in GOLDEN_PATHS.json`);
    }
  }

  let endpointTotal = 0;
  const journeyScreens = new Set();
  const steps = journey.steps.map((step) => {
    const key = `${journey.id}/${step.id}`;
    if (stepIds.has(step.id)) fail(`step id ${step.id} is used more than once`);
    stepIds.add(step.id);

    if (!step.screens.length) fail(`${key}: no screens`);
    if (!step.endpoints.length) fail(`${key}: no endpoints`);
    if (!step.acceptance.length) fail(`${key}: no acceptance entries`);
    if (!step.failureStates.length) fail(`${key}: no failure states`);

    for (const role of step.roles) if (!roles.has(role)) fail(`${key}: role ${role} is not in PERMISSION_REGISTRY`);

    for (const screenId of step.screens) {
      const screen = screensById.get(screenId);
      if (!screen) {
        fail(`${key}: screen ${screenId} is not in MASTER_REGISTRY.json`);
        continue;
      }
      const scoped = scopedById.get(screenId);
      if (!scoped) {
        fail(`${key}: screen ${screenId} is not in the scope ledger`);
        continue;
      }
      if (scoped.scopeClass !== 'MVP') fail(`${key}: screen ${screenId} is ${scoped.scopeClass}, not MVP`);
      if (!scoped.journeys.includes(journey.id)) fail(`${key}: the scope ledger does not tag screen ${screenId} with ${journey.id}`);
      journeyScreens.add(screenId);
    }

    for (const endpoint of step.endpoints) {
      if (!endpointKeys.has(endpoint)) fail(`${key}: endpoint ${endpoint} is not in API_REGISTRY.json`);
      endpointTotal += 1;
    }

    for (const moduleName of step.permissions) {
      if (!moduleSet.has(moduleName)) {
        fail(`${key}: permission module ${moduleName} is not in PERMISSION_REGISTRY`);
        continue;
      }
      const granted = Object.entries(permissions.matrix[moduleName] ?? {}).filter(([role, grant]) => step.roles.includes(role) && grant);
      if (!granted.length) fail(`${key}: no role named by the step holds any grant on ${moduleName}`);
    }

    for (const table of step.data) {
      if (!tables.has(table)) fail(`${key}: table ${table} is not in ENTITY_REGISTRY.json`);
    }

    for (const entry of step.acceptance) {
      if (!acceptanceExists(entry)) fail(`${key}: acceptance path ${entry} does not exist`);
    }

    for (const provider of step.providers) {
      if (!PROVIDERS[provider]) fail(`${key}: provider ${provider} is not described in PROVIDERS`);
    }

    return { ...step };
  });

  const capabilities = [...new Set([...journeyScreens].map((id) => scopedById.get(id)?.capability).filter(Boolean))].sort();
  const providers = [...new Set(steps.flatMap((s) => s.providers))].sort();

  return {
    id: journey.id,
    name: journey.name,
    intent: journey.intent,
    roles: journey.roles,
    goldenPaths: journey.goldenPaths,
    counts: {
      steps: steps.length,
      screens: journeyScreens.size,
      endpointCalls: endpointTotal,
      capabilities: capabilities.length,
    },
    capabilities,
    providers,
    screens: [...journeyScreens].sort(),
    steps,
  };
});

/* ── Out of scope ──────────────────────────────────────────────────────── */

const journeyScreens = new Set(journeys.flatMap((j) => j.screens));
const outOfScope = OUT_OF_SCOPE.map((entry) => {
  const screens = entry.screens ?? [];
  for (const screenId of screens) {
    if (!screensById.has(screenId)) fail(`${entry.id}: screen ${screenId} is not in MASTER_REGISTRY.json`);
    if (journeyScreens.has(screenId)) fail(`${entry.id}: screen ${screenId} is on a journey`);
  }
  if (!entry.reason) fail(`${entry.id}: no reason recorded`);
  if (screens.length) {
    const scopes = new Set(screens.map((id) => scopedById.get(id)?.scopeClass));
    if (scopes.has('MVP')) fail(`${entry.id}: contains an MVP-scoped screen`);
  }
  return {
    id: entry.id,
    what: entry.what,
    reason: entry.reason,
    disposition: entry.disposition,
    capability: entry.capability ?? null,
    screens,
    screenCount: screens.length,
  };
});

/* ── Totals ────────────────────────────────────────────────────────────── */

const totals = {
  journeys: journeys.length,
  steps: journeys.reduce((n, j) => n + j.counts.steps, 0),
  screensOnJourneys: journeyScreens.size,
  screenCalls: journeys.reduce((n, j) => n + j.counts.endpointCalls, 0),
  screensInScopeLedger: classification.totals.screens,
  endpointsInRegistry: classification.totals.endpoints,
  excludedScreens: outOfScope.reduce((n, x) => n + x.screenCount, 0),
};

// The gap between the journeys and the ledger is made of MVP screens the
// freeze keeps as supporting surfaces of frozen capabilities, plus FULL and
// REFERENCE screens. Say all three plainly, so "in scope" never reads as "all
// 441" and no supporting screen hides behind a total.
const ledgerByScope = classification.totals.byScopeClass;
const supporting = classification.screens
  .filter((s) => s.scopeClass === 'MVP' && !journeyScreens.has(s.screenId))
  .reduce((groups, s) => {
    const group = groups.find((g) => g.capability === s.capability);
    if (group) group.screens.push(s.screenId);
    else groups.push({ capability: s.capability, screens: [s.screenId] });
    return groups;
  }, [])
  .sort((a, b) => b.screens.length - a.screens.length);

totals.supportingMvpScreens = supporting.reduce((n, g) => n + g.screens.length, 0);
totals.notOnJourneys = {
  mvpScreensNotOnAJourney: totals.supportingMvpScreens,
  full: ledgerByScope.FULL ?? 0,
  reference: ledgerByScope.REFERENCE ?? 0,
};
if (totals.screensOnJourneys + totals.supportingMvpScreens !== (ledgerByScope.MVP ?? 0)) {
  fail(`journey screens (${totals.screensOnJourneys}) + supporting (${totals.supportingMvpScreens}) != MVP ledger (${ledgerByScope.MVP})`);
}

const manifest = {
  generatedAt: registry.generatedAt,
  source: 'project-control/mvp/lib/journeys.mjs, validated against MASTER_REGISTRY.json, API_REGISTRY.json, PERMISSION_REGISTRY.json, ENTITY_REGISTRY.json, GOLDEN_PATHS.json and MVP_SCREEN_CLASSIFICATION.json',
  note:
    'A scope manifest, not a certification. It says which screens, calls, roles and data a journey needs and which tests assert parts of it. It does not say any journey passed, that a provider is configured, or that a test is green.',
  totals,
  supportingScreens: supporting,
  journeys,
  providers: Object.entries(PROVIDERS).map(([id, p]) => ({ id, ...p })),
  outOfScope,
};

if (problems.length) {
  console.error('MVP journey manifest did not validate:');
  for (const problem of problems) console.error('  - ' + problem);
  process.exit(1);
}

writeFileSync(path.join(MVP, 'MVP_JOURNEY_MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');

/* ── Markdown view ─────────────────────────────────────────────────────── */

const md = [];
md.push('# MVP journey manifest');
md.push('');
md.push(`Generated: ${manifest.generatedAt} from \`project-control/mvp/lib/journeys.mjs\`, validated against the screen, API, permission and entity registries. Machine-readable twin: \`MVP_JOURNEY_MANIFEST.json\`.`);
md.push('');
md.push('**This is a scope manifest, not a certification.** It records which screens, calls, roles, tables, failure states and provider boundaries a journey needs, and which checked-in tests assert parts of it. It does not claim that any journey has been run end to end, that a provider is configured, or that a test passes.');
md.push('');
md.push('## Totals');
md.push('');
md.push('| Measure | Count |');
md.push('|---|---:|');
md.push(`| Journeys | ${totals.journeys} |`);
md.push(`| Steps | ${totals.steps} |`);
md.push(`| Screens named by a step | ${totals.screensOnJourneys} |`);
md.push(`| Endpoint calls named by a step | ${totals.screenCalls} |`);
md.push(`| Screens in the scope ledger | ${totals.screensInScopeLedger} |`);
md.push(`| Endpoints in the API registry | ${totals.endpointsInRegistry} |`);
md.push(`| MVP screens not named by a step | ${totals.notOnJourneys.mvpScreensNotOnAJourney} |`);md.push(`| FULL screens (in the product, not this MVP) | ${totals.notOnJourneys.full} |`);
md.push(`| REFERENCE screens | ${totals.notOnJourneys.reference} |`);
md.push(`| Screens in an explicit exclusion | ${totals.excludedScreens} |`);
md.push('');

for (const journey of journeys) {
  md.push(`## ${journey.id} — ${journey.name}`);
  md.push('');
  md.push(journey.intent);
  md.push('');
  md.push(`**Roles:** ${journey.roles.join(', ')} · **Screens:** ${journey.counts.screens} · **Steps:** ${journey.counts.steps} · **Capabilities:** ${journey.capabilities.join(', ')}`);
  md.push('');
  md.push(`**Supporting golden paths (measured elsewhere, not re-run here):** ${journey.goldenPaths.join(', ')}`);
  md.push('');
  md.push('| Step | Screens | Roles | Calls | Failure states | Acceptance checks |');
  md.push('|---|---|---|---|---|---|');
  for (const step of journey.steps) {
    md.push(
      `| ${step.id} — ${step.name} | ${step.screens.join('<br/>')} | ${step.roles.join(', ')} | ${step.endpoints.map((e) => '`' + e + '`').join('<br/>')} | ${step.failureStates.length} | ${step.acceptance.map((a) => '`' + a + '`').join('<br/>')} |`,
    );
  }
  md.push('');
  md.push('**What can go wrong, step by step.**');
  md.push('');
  for (const step of journey.steps) {
    md.push(`- **${step.id} — ${step.name}**`);
    for (const failure of step.failureStates) md.push(`  - ${failure}`);
  }
  md.push('');
  md.push('**Data written.** ' + [...new Set(journey.steps.flatMap((s) => s.data))].map((t) => '`' + t + '`').join(', '));
  md.push('');
}

md.push('## MVP screens not named by a journey step');
md.push('');
md.push(
  `The freeze keeps a capability whole, so the ${totals.supportingMvpScreens} screens below are MVP because their capability is frozen, not because a step above names them. They are listed here by capability so the difference between "on a journey" and "in the MVP" is visible rather than implied.`,
);
md.push('');
md.push('| Capability | Supporting MVP screens | Count |');
md.push('|---|---|---:|');
for (const group of manifest.supportingScreens) md.push(`| ${group.capability} | ${group.screens.join(', ')} | ${group.screens.length} |`);
md.push('');
md.push('## Provider boundaries');
md.push('');
md.push('Every row is the repository record, not a live test. None of these was exercised in this task.');
md.push('');
md.push('| Provider | Code default | Alternative | Status | Boundary | Evidence |');
md.push('|---|---|---|---|---|---|');
for (const p of manifest.providers) {
  md.push(`| ${p.name} | \`${p.codeDefault}\` | ${p.alternative} | ${p.status} (${p.externalId}) | ${p.boundary} | ${p.evidence} |`);
}
md.push('');
md.push('## Out of scope, kept in the backlog');
md.push('');
md.push('Nothing here is deleted or hidden: each entry stays visible in the full backlog with its disposition.');
md.push('');
md.push('| Exclusion | What | Disposition | Screens | Reason |');
md.push('|---|---|---|---:|---|');
for (const x of outOfScope) md.push(`| ${x.id} | ${x.what} | ${x.disposition} | ${x.screenCount} | ${x.reason} |`);
md.push('');
md.push('## What is still needed');
md.push('');
md.push('1. The owner records a scope decision on this manifest (accept / request changes) — `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §9.');
md.push('2. Each journey is run on a staging environment with real persisted data, in Arabic and English, desktop and mobile; the record goes in the golden-path report, not here.');
md.push('3. Provider access (ZATCA, Moyasar, Unifonic) or an explicit decision to certify without it; `docs/gov-access/REGISTER.md` carries the rows.');
md.push('');
writeFileSync(path.join(MVP, 'MVP_JOURNEY_MANIFEST.md'), md.join('\n') + '\n');

console.log(
  JSON.stringify(
    {
      journeys: journeys.map((j) => ({ id: j.id, steps: j.counts.steps, screens: j.counts.screens, calls: j.counts.endpointCalls })),
      totals,
      providers: manifest.providers.length,
      excluded: outOfScope.map((x) => x.id),
    },
    null,
    2,
  ),
);
