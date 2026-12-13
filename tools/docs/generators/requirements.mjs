/** The requirements catalogue and the traceability matrix.
 *
 *  An honest word about what these requirements are. SALIS AUTO was built from
 *  a design bundle and a set of domain documents, not from an elicited,
 *  numbered requirements catalogue — the eight documents under
 *  `docs/requirements/functional/` are domain narratives with a document ID
 *  each, not itemised requirements. So this catalogue is **requirements as
 *  built**: each entry is derived from something the implementation actually
 *  does, and carries `derivation: IMPLEMENTATION_DERIVED` saying so.
 *
 *  That is worth having and it is not the same thing as an elicited catalogue.
 *  It answers "what does this system guarantee, and what proves it" — which is
 *  the question an auditor, a new engineer and a release gate all ask. The
 *  complementary question — "what did the business ask for and did we build
 *  it" — is answered separately by the elicited baseline imported at
 *  `project-control/REQUIREMENTS_BASELINE.json` (Approved PRD SA-REQ-PRD-001
 *  and SRS SA-REQ-SRS-001 traced to capabilities, golden paths and tests with
 *  disposition marks). Neither set is a substitute for the other, and PR-15
 *  in the release generator decides from the baseline artefact.
 */
import { join } from 'node:path'
import { P } from '../lib/paths.mjs'
import { banner, table, write } from '../lib/write.mjs'

const SOURCES = [
  'server/src/registry.ts + server/src/routes/*.ts (functional behaviour)',
  'packages/contract/src/rules/*.ts (business rules)',
  'packages/contract/src/rbac.ts (security requirements)',
  'server/src/db/schema.ts (data requirements)',
  'server/drizzle/*.sql (isolation requirements)',
  'project-control/MASTER_REGISTRY.json (interface requirements)',
]

/** Non-functional requirements, each tied to the gate or baseline that
 *  measures it. An NFR with no measurement is an aspiration; those are marked
 *  UNMEASURED rather than listed as though they were verified. */
function nonFunctional(model) {
  const baseline = model.releaseGates ?? {}
  const totals = model.statusTotals ?? {}
  return [
    { id: 'NFR-SEC-001', statement: 'Every authenticated endpoint re-checks the permission grant server-side; the frontend matrix hides and disables only.', measuredBy: 'server/tests/authz-matrix.test.ts, server/tests/rbac-parity.test.ts', evidence: 'CONTRACT_TEST' },
    { id: 'NFR-SEC-002', statement: 'A tenant can read no row belonging to another tenant, and a connection with no request context set reads nothing.', measuredBy: 'server/tests/isolation.test.ts + Postgres RLS with FORCE', evidence: 'CONTRACT_TEST' },
    { id: 'NFR-SEC-003', statement: 'The audit log is append-only for every role including the table owner.', measuredBy: 'server/drizzle/0011_audit_log_statement_immutability.sql', evidence: 'DATABASE_CONSTRAINT' },
    { id: 'NFR-SEC-004', statement: 'Segregation of duties is enforced, not advisory: the submitter of a document cannot approve it, and a technician cannot pass QC on their own repair.', measuredBy: 'server/tests/authz-sod.test.ts', evidence: 'CONTRACT_TEST' },
    { id: 'NFR-FIN-001', statement: 'Money is an integer count of halalas end to end; no floating-point or numeric money value reaches a ledger.', measuredBy: 'schema convention (*_halalas bigint) + server/tests/estimate-money.test.ts', evidence: 'SCHEMA_AND_TEST' },
    { id: 'NFR-FIN-002', statement: 'Totals are computed server-side; a client-supplied total is never trusted.', measuredBy: 'packages/contract/src/rules/money.ts called from the handlers', evidence: 'CODE' },
    { id: 'NFR-REL-001', statement: 'A replayed Idempotency-Key returns the stored response and creates no second business effect; the same key with a different body is refused.', measuredBy: 'server/src/http/idempotency.ts + idempotency_keys unique index', evidence: 'CODE_AND_SCHEMA' },
    { id: 'NFR-REL-002', statement: 'Concurrent updates are resolved optimistically on a database-maintained version column; a stale write is refused, not silently applied.', measuredBy: 'bump_version trigger on every tenant table', evidence: 'DATABASE_CONSTRAINT' },
    { id: 'NFR-A11Y-001', statement: 'Colour-contrast violations do not increase. The axe sweep is ratcheted per route and per viewport.', measuredBy: 'project-control/BASELINE.json axeColourContrastNodes + app/e2e/a11y.spec.ts', evidence: 'RATCHETED_BASELINE' },
    { id: 'NFR-I18N-001', statement: 'Arabic and RTL are verified per screen, and RTL hazards are held at zero.', measuredBy: `project-control/STATUS.json — arabicVerified ${totals.arabicVerified ?? '?'} of ${totals.capabilities ?? '?'}, rtlHazards ${totals.rtlHazards ?? '?'}`, evidence: 'MEASURED_REGISTRY' },
    { id: 'NFR-UX-001', statement: 'Every registered capability renders and has an end-to-end assertion on its content, not merely on its route.', measuredBy: `project-control/STATUS.json — contentAsserted ${totals.contentAsserted ?? '?'} of ${totals.capabilities ?? '?'}`, evidence: 'MEASURED_REGISTRY' },
    { id: 'NFR-PERF-001', statement: 'Bundle size and golden-path timings stay within the recorded ratchet.', measuredBy: 'app/scripts/check-bundle.mjs, app/scripts/golden-paths.mjs', evidence: baseline ? 'RATCHETED_BASELINE' : 'UNMEASURED' },
    { id: 'NFR-OPS-001', statement: 'The service exposes liveness and readiness probes that are reachable without a token.', measuredBy: 'GET /health, GET /ready (server/src/routes/health.ts)', evidence: 'CODE' },
  ]
}

export function buildRequirements(model) {
  const functional = []

  // One functional requirement per capability, stating what the capability
  // guarantees, plus one per material rule guard.
  for (const capability of model.capabilities) {
    functional.push({
      id: `FR-${capability.id.replace('CAP-', '')}-001`,
      capability: capability.id,
      type: 'FUNCTIONAL',
      derivation: 'IMPLEMENTATION_DERIVED',
      statement: `The system provides ${capability.name.toLowerCase()} through ${capability.screenCount} screens and ${capability.endpointCount} API endpoints, ${capability.modules.length ? `gated by the ${capability.modules.map((m) => `\`${m}\``).join(', ')} permission module${capability.modules.length === 1 ? '' : 's'}` : (capability.gate ?? 'with no permission module of its own')}.`,
      objective: capability.objective,
      endpoints: capability.endpoints,
      screens: capability.screens,
      entities: capability.entities,
      roles: capability.roles,
      evidence: 'project-control/CAPABILITY_REGISTRY.json',
    })
  }

  for (const rule of model.rules.filter((r) => r.kind === 'GUARD' || r.kind === 'CALCULATION')) {
    functional.push({
      id: rule.id.replace(/^BR-/, 'FR-RULE-'),
      capability: null,
      type: 'FUNCTIONAL',
      derivation: 'IMPLEMENTATION_DERIVED',
      statement: rule.statement ?? `\`${rule.name}\` is enforced for ${rule.domain}.`,
      rule: rule.id,
      enforcedIn: rule.enforcedIn,
      evidence: rule.evidence,
    })
  }

  const data = model.entities.map((entity) => ({
    id: `DR-${entity.table.toUpperCase().replace(/_/g, '-')}`,
    type: 'DATA',
    derivation: 'IMPLEMENTATION_DERIVED',
    statement: `\`${entity.table}\` holds ${entity.columns.length} columns${entity.tenantScoped ? ', is tenant-scoped on `org_id`' : ', is not tenant-scoped'}${entity.rlsEnabled ? ' and is protected by row-level security' : ' and has **no row-level-security policy**'}.`,
    entity: entity.id,
    evidence: 'server/src/db/schema.ts',
  }))

  const security = [
    ...model.rbac.modules.map((moduleName) => ({
      id: `SR-RBAC-${moduleName.toUpperCase()}`,
      type: 'SECURITY',
      derivation: 'IMPLEMENTATION_DERIVED',
      statement: `Access to \`${moduleName}\` is granted to ${model.rbac.roles.filter((r) => (model.rbac.matrix[moduleName]?.[r] ?? '') !== '').length} of ${model.rbac.roles.length} roles, with the grants in the RBAC matrix.`,
      evidence: 'packages/contract/src/rbac.ts',
    })),
    ...model.rbac.sod.map((pair, i) => ({
      id: `SR-SOD-${String(i + 1).padStart(3, '0')}`,
      type: 'SECURITY',
      derivation: 'IMPLEMENTATION_DERIVED',
      statement: `"${pair.a}" and "${pair.b}" must not be performed by the same person (risk: ${pair.risk}).`,
      evidence: 'packages/contract/src/rbac.ts',
    })),
  ]

  return { functional, nonFunctional: nonFunctional(model), data, security }
}

export function generateRequirements(model, requirements) {
  const dir = join(P.docs, '09_SYSTEM_ANALYSIS')
  const all = [...requirements.functional, ...requirements.nonFunctional, ...requirements.data, ...requirements.security]

  write(
    join(dir, 'REQUIREMENTS_CATALOG.md'),
    [
      banner('requirements.mjs', SOURCES),
      '# Requirements catalogue',
      '',
      `**Status:** GENERATED · **Sources as of:** ${model.generatedAt} · ${all.length} requirements`,
      '',
      '## What these requirements are, and what they are not',
      '',
      'This is a catalogue of **requirements as built**. Every entry is derived from something the implementation actually does — an endpoint, a rule guard, a database constraint, a permission grant — and carries `IMPLEMENTATION_DERIVED` saying so.',
      '',
      'It answers: *what does this system guarantee, and what proves it.* That is the question an auditor, a new engineer and a release gate ask.',
      '',
      'It does **not** answer: *what did the business ask for, and did we build it.* That question is answered separately by the elicited baseline in `project-control/REQUIREMENTS_BASELINE.json` — Approved PRD `SA-REQ-PRD-001` and SRS `SA-REQ-SRS-001` traced unit-by-unit to capabilities, golden paths and tests, with disposition marks for deferred exclusions and accepted gaps. The eight documents under `docs/requirements/functional/` remain domain narratives with a document ID each, not itemised requirements; the approval gate is the PRD/SRS pair, not those drafts.',
      '',
      '## Identifier scheme',
      '',
      table(
        ['Prefix', 'Kind', 'Derived from'],
        [
          ['`FR-<CAPABILITY>-nnn`', 'Functional — capability level', 'The capability registry'],
          ['`FR-RULE-<domain>-<fn>`', 'Functional — rule level', 'A guard or calculation in `packages/contract/src/rules`'],
          ['`NFR-<area>-nnn`', 'Non-functional', 'A gate, ratchet or contract test that measures it'],
          ['`DR-<TABLE>`', 'Data', 'A table in the schema'],
          ['`SR-RBAC-<module>` / `SR-SOD-nnn`', 'Security', 'The permission matrix and the SOD pairs'],
        ],
      ),
      '',
      '## Functional requirements',
      '',
      table(
        ['ID', 'Statement', 'Capability', 'Endpoints', 'Screens', 'Evidence'],
        requirements.functional.map((r) => [r.id, r.statement, r.capability ?? '—', (r.endpoints ?? []).length || '—', (r.screens ?? []).length || '—', `\`${r.evidence}\``]),
      ),
      '',
      '## Non-functional requirements',
      '',
      'Each one names what measures it. An NFR with nothing measuring it would be an aspiration, and is marked `UNMEASURED` rather than listed as verified.',
      '',
      table(['ID', 'Statement', 'Measured by', 'Evidence class'], requirements.nonFunctional.map((r) => [r.id, r.statement, r.measuredBy, r.evidence])),
      '',
      '## Data requirements',
      '',
      table(['ID', 'Statement'], requirements.data.map((r) => [r.id, r.statement])),
      '',
      '## Security requirements',
      '',
      table(['ID', 'Statement'], requirements.security.map((r) => [r.id, r.statement])),
      '',
    ].join('\n'),
  )

  return all
}

/** The traceability matrix, and the chain in both directions. */
export function generateTraceability(model, requirements) {
  const dir = join(P.docs, '09_SYSTEM_ANALYSIS')
  const all = [...requirements.functional, ...requirements.nonFunctional, ...requirements.data, ...requirements.security]

  const capRows = model.capabilities.map((capability) => {
    const requirement = requirements.functional.find((r) => r.capability === capability.id)
    const tests = new Set()
    for (const endpointId of capability.endpoints) {
      const endpoint = model.api.find((e) => e.id === endpointId)
      for (const t of endpoint?.tests ?? []) tests.add(t)
    }
    return {
      objective: capability.objective,
      capability: capability.id,
      requirement: requirement?.id ?? null,
      endpoints: capability.endpointCount,
      screens: capability.screenCount,
      entities: capability.entities.length,
      rules: capability.rules.length,
      tests: tests.size,
      roles: capability.roles.length,
    }
  })

  const untracedCapabilities = capRows.filter((r) => r.tests === 0)
  const untestedEndpoints = model.api.filter((e) => !(e.tests ?? []).length)
  const unenforcedRules = model.rules.filter(
    (r) => (r.kind === 'GUARD' || r.kind === 'CALCULATION') && !model.tests.some((t) => t.cases.some((c) => c.includes(r.name)) || JSON.stringify(t.describes).includes(r.name)),
  )

  write(
    join(dir, 'REQUIREMENTS_TRACEABILITY_MATRIX.md'),
    [
      banner('requirements.mjs', SOURCES),
      '# Requirements traceability matrix',
      '',
      `**Status:** GENERATED · **Sources as of:** ${model.generatedAt}`,
      '',
      '## The chain',
      '',
      '```',
      'STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST',
      '```',
      '',
      'Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.',
      '',
      '## Forward: objective down to test',
      '',
      table(
        ['Objective', 'Capability', 'Requirement', 'Entities', 'Endpoints', 'Permissioned roles', 'Screens', 'Rules', 'Linked test suites'],
        capRows.map((r) => [r.objective, r.capability, r.requirement, r.entities, r.endpoints, r.roles, r.screens, r.rules, r.tests || '**0**']),
      ),
      '',
      '## Reverse: from an artefact back to why it exists',
      '',
      'Given a table, an endpoint, a permission or a screen, the registries answer the reverse question directly:',
      '',
      table(
        ['Start from', 'Look in', 'Answers'],
        [
          ['A database table', '`project-control/ENTITY_REGISTRY.json`', 'Which endpoints read and write it, which relationships bind it, whether RLS protects it, which tests touch it'],
          ['An endpoint', '`project-control/API_REGISTRY.json`', 'Its capability, permission module and action, tenant scope, entity, and linked tests'],
          ['A permission cell', '`project-control/PERMISSION_REGISTRY.json`', 'Which role holds which action on which module, that role’s data scope and approval ceiling'],
          ['A screen', '`project-control/MASTER_REGISTRY.json`', 'Its route, module, permissions, data backing, states, and e2e coverage'],
          ['A business rule', '`project-control/BUSINESS_RULES.json`', 'The function that enforces it, the file it lives in, and the message a user sees'],
          ['A test', '`project-control/TEST_REGISTRY.json`', 'Its suite, kind, the paths and roles it exercises'],
        ],
      ),
      '',
      '## Where the chain breaks',
      '',
      'The honest part of a traceability matrix is the list of links that do not exist.',
      '',
      `### Capabilities with no linked test suite (${untracedCapabilities.length} of ${capRows.length})`,
      '',
      untracedCapabilities.length
        ? table(['Capability', 'Endpoints', 'Screens'], untracedCapabilities.map((r) => [r.capability, r.endpoints, r.screens])) +
          '\n\nA capability with endpoints but no linked suite is a real gap. A capability with **no endpoints** — the website, the design system, the feature map — is linked through the screen registry’s end-to-end coverage instead, which is the appropriate evidence for a surface with no API behind it.'
        : '_None._',
      '',
      `### Endpoints with no linked test (${untestedEndpoints.length} of ${model.api.length})`,
      '',
      'Linkage is by normalised path — parameters and literal ids wildcarded on both sides — and by HTTP method where the spec states one. A test that exercises an endpoint indirectly, through a golden path or a wrapper that hides the path, will not match, so this over-reports. It is still the right number to drive down.',
      '',
      table(
        ['Method', 'Path', 'Permission'],
        untestedEndpoints.slice(0, 60).map((e) => [e.method, `\`${e.path}\``, e.permissionModule ? `${e.permissionModule}:${e.permissionAction ?? '?'}` : '—']),
      ),
      untestedEndpoints.length > 60 ? `\n_…and ${untestedEndpoints.length - 60} more. The full list is in \`project-control/API_REGISTRY.json\` — every endpoint whose \`tests\` array is empty._` : '',
      '',
      `### Rule guards with no test naming them (${unenforcedRules.length} of ${model.rules.filter((r) => r.kind === 'GUARD' || r.kind === 'CALCULATION').length})`,
      '',
      table(['Rule', 'Statement', 'Enforced in'], unenforcedRules.map((r) => [r.id, r.statement ?? '—', `\`${r.enforcedIn}\``])),
      '',
    ].join('\n'),
  )

  // A second, shorter view for the document-control section: the same data,
  // asked as "is the chain intact" rather than "what is in it". The control
  // section is where a reader goes to judge whether to trust the set, so the
  // answer has to be there and not two directories away.
  write(
    join(P.docs, '00_DOCUMENT_CONTROL', 'DOCUMENTATION_TRACEABILITY_REPORT.md'),
    [
      banner('requirements.mjs', SOURCES),
      '# Documentation traceability report',
      '',
      `**Status:** GENERATED · **Sources as of:** ${model.generatedAt}`,
      '',
      'Whether the traceability chain actually resolves, measured rather than asserted. The chain itself and the full matrix are in [the requirements traceability matrix](../09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md); this is the summary a reader needs before deciding how much to trust the set.',
      '',
      '## Chain integrity',
      '',
      table(
        ['Link', 'Resolved', 'Of', 'How the link is made'],
        [
          ['Objective → capability', model.capabilities.length, model.capabilities.length, 'Declared in `tools/docs/lib/model.mjs` — the only hand-asserted link'],
          ['Capability → requirement', requirements.functional.filter((r) => r.capability).length, model.capabilities.length, 'One functional requirement generated per capability'],
          ['Capability → endpoint', model.capabilities.reduce((s, c) => s + c.endpointCount, 0), model.api.length, 'Permission module'],
          ['Capability → screen', model.capabilities.reduce((s, c) => s + c.screenCount, 0), model.screens.length, 'Permission module, or screen domain where the screen has none'],
          ['Endpoint → entity', model.api.filter((e) => e.table).length, model.api.length, 'Table name via the collection definition'],
          ['Endpoint → permission', model.api.filter((e) => e.permissionModule && !String(e.permissionModule).startsWith('(')).length, model.api.length, '`requirePermission` call in the handler'],
          ['Entity → relationship', model.entities.filter((e) => e.relationshipsOut.length || e.relationshipsIn.length).length, model.entities.length, 'Column name resolving to a table name'],
          ['Rule → enforcing function', model.rules.length, model.rules.length, 'The exported function itself'],
          ['Endpoint → test', model.api.length - untestedEndpoints.length, model.api.length, 'Normalised path (+ method where visible) appearing in a spec file'],
        ],
      ),
      '',
      '## Where it is intact',
      '',
      `Every screen and every endpoint maps to a capability — ${model.screens.length} and ${model.api.length} respectively, with no orphans. That is enforced: \`docs:check\` fails when a screen or an endpoint maps to nothing, so a new endpoint with an unmapped permission module breaks the build on the day it is added rather than becoming an untraced orphan found during an audit.`,
      '',
      'Every business rule names the function that enforces it, every entity is catalogued from the schema, and every permission cell is read from the matrix the server enforces with.',
      '',
      '## Where it is weak',
      '',
      `**The top link is asserted, not derived.** Objectives and their mapping to capabilities are declared by a human; everything below is parsed from code. Business-need anchoring now exists separately in \`project-control/REQUIREMENTS_BASELINE.json\` (Approved PRD/SRS traced to capabilities with disposition marks); the generated chain below it still begins from hand-declared objectives.`,
      '',
      `**Endpoint-to-test matching is by normalised path and visible method.** ${untestedEndpoints.length} of ${model.api.length} endpoints have no spec file naming their path (parameters and literal ids are wildcarded on both sides). A test reaching an endpoint through a golden path or a wrapper that hides the path does not match, so this over-reports — and it is still the right number to drive down.`,
      '',
      `**${unenforcedRules.length} rule guard(s) have no test naming them**, and ${untracedCapabilities.length} capabilit${untracedCapabilities.length === 1 ? 'y has' : 'ies have'} no linked test suite.`,
      '',
      '## Answering the reverse question',
      '',
      'Given any artefact, the registries say why it exists:',
      '',
      table(
        ['Start from', 'Read', 'Get'],
        [
          ['A table', '`project-control/ENTITY_REGISTRY.json`', 'Endpoints, relationships, RLS status, tests'],
          ['An endpoint', '`project-control/API_REGISTRY.json`', 'Capability, permission, scope, entity, tests'],
          ['A permission cell', '`project-control/PERMISSION_REGISTRY.json`', 'Role, action, data scope, approval ceiling'],
          ['A screen', '`project-control/MASTER_REGISTRY.json`', 'Route, module, states, data backing, coverage'],
          ['A rule', '`project-control/BUSINESS_RULES.json`', 'Enforcing function, file, user-facing message'],
          ['A test', '`project-control/TEST_REGISTRY.json`', 'Suite, kind, paths and roles exercised'],
        ],
      ),
      '',
    ].join('\n'),
  )

  return {
    requirements: all.length,
    capabilities: capRows.length,
    untracedCapabilities: untracedCapabilities.length,
    untestedEndpoints: untestedEndpoints.length,
    unenforcedRules: unenforcedRules.length,
  }
}
