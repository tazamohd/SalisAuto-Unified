/** Architecture, C4, system design and state-machine documentation.
 *
 *  The distinction this section has to hold is current versus target.
 *  Describing an intended architecture in the present tense is the single most
 *  common way an architecture document becomes a liability: a reader plans
 *  against a component that does not exist. Everything here is CURRENT unless
 *  a line says otherwise, and where a target differs it is labelled TARGET and
 *  kept in its own section.
 */
import { join } from 'node:path'
import { P } from '../lib/paths.mjs'
import { banner, mermaid, mid, mlabel, table, write } from '../lib/write.mjs'

export function generateArchitecture(model) {
  const c4 = join(P.docs, '15_C4_ARCHITECTURE_DIAGRAMS')
  const uml = join(P.docs, '12_UML_BPMN_MODELS')

  const domains = [...new Set(model.api.map((e) => e.domain))].sort()

  write(
    join(c4, 'C4_MODEL.md'),
    [
      banner('architecture.mjs', ['server/src/app.ts', 'server/src/registry.ts', 'app/src/data/repository.ts', 'server/drizzle/*.sql']),
      '# C4 model',
      '',
      `**Status:** GENERATED · **Sources as of:** ${model.generatedAt} · **Scope:** CURRENT implementation`,
      '',
      'Everything on these diagrams exists in the repository today. Nothing planned is drawn.',
      '',
      '## Level 1 — System context',
      '',
      mermaid(`flowchart TB
  subgraph people[People]
    staff["Workshop staff<br/>advisor, technician, QC,<br/>parts, accountant, HR, manager"]
    owner["Owner / branch manager"]
    customer["Customer"]
    supplier["Supplier"]
  end
  salis["<b>SALIS AUTO</b><br/>Multi-tenant workshop management<br/>React SPA + Fastify API + PostgreSQL"]
  subgraph external[External systems]
    obd["OBD / diagnostic bridge<br/>server/src/integrations/obd.ts"]
    zatca["ZATCA e-invoicing<br/>XML generation — ADR-008"]
  end
  staff --> salis
  owner --> salis
  customer --> salis
  supplier --> salis
  salis --> obd
  salis --> zatca`),
      '',
      '## Level 2 — Containers',
      '',
      mermaid(`flowchart TB
  browser["Web browser / Capacitor shell<br/>iOS + Android"]
  spa["<b>SPA</b><br/>React 18 + Vite + React Router<br/>TanStack Query, Zustand<br/>app/"]
  api["<b>API</b><br/>Fastify 5 on Node<br/>${model.api.length} endpoints under /api/v1<br/>server/"]
  contract["<b>Shared contract</b><br/>Zod entities, RBAC matrix,<br/>business rules<br/>packages/contract/"]
  db[("<b>PostgreSQL</b><br/>${model.entities.length} tables<br/>Row-level security on ${model.security.coverage.rlsEnabled}<br/>Drizzle ORM")]
  browser --> spa
  spa -->|"HTTPS, Bearer token"| api
  spa -.->|"types, RBAC, rules"| contract
  api -.->|"types, RBAC, rules"| contract
  api -->|"SQL with SET LOCAL app.*"| db`),
      '',
      'The contract package is the load-bearing piece. Both sides read the same permission matrix and the same rule functions, and `server/tests/rbac-parity.test.ts` asserts the two copies are identical rather than merely similar. Frontend RBAC hides and disables; the server decides.',
      '',
      '## Level 3 — Components inside the API',
      '',
      mermaid(`flowchart TB
  subgraph edge[Edge]
    helmet["helmet — security headers"]
    rl["rate limit"]
    authn["authn onRequest hook<br/>authenticated by default"]
  end
  subgraph routing[Routing]
    generic["collections.ts<br/>${model.api.filter((e) => e.kind === 'GENERATED').length} generated routes<br/>from registry.ts"]
    explicit["${model.api.filter((e) => e.kind === 'EXPLICIT').length} explicit routes<br/>estimates, invoices, procurement,<br/>HR, insurance, loans, OBD, auth"]
  end
  subgraph guards[Guards]
    perms["security/permissions.ts<br/>module + action"]
    approvals["security/approvals.ts<br/>authority and ceiling"]
    sod["security/sod.ts<br/>segregation of duties"]
    idem["http/idempotency.ts"]
  end
  subgraph data[Data]
    tenant["db/tenant.ts<br/>SET LOCAL app.org_id / branch_id / user_id / scope"]
    drizzle["Drizzle queries"]
    rls[("RLS policies<br/>p_tenant permissive<br/>r_branch, r_own restrictive")]
    audit["audit/audit.ts<br/>append-only"]
  end
  helmet --> rl --> authn --> generic
  authn --> explicit
  generic --> perms
  explicit --> perms --> approvals --> sod --> idem --> tenant --> drizzle --> rls
  drizzle --> audit`),
      '',
      '## Dynamic view — an estimate approved by a customer over OTP',
      '',
      mermaid(`sequenceDiagram
  participant SA as Service advisor
  participant SPA as SPA
  participant API as API
  participant R as Rules (contract)
  participant DB as PostgreSQL
  participant C as Customer
  SA->>SPA: build estimate, add lines
  SPA->>API: POST /api/v1/estimates
  API->>R: computeInvoiceTotals(lines)
  R-->>API: subtotal, VAT at 1500bps, total (halalas)
  API->>DB: INSERT estimate + lines in one transaction
  API-->>SPA: 201 with server-computed totals
  SA->>SPA: request customer approval
  C->>SPA: sign (drawn or typed), then confirm the code sent to the phone
  SPA->>API: POST /api/v1/estimates/:id/request-approval-otp
  API->>DB: INSERT otp_challenges
  API-->>C: OTP delivered by the configured transport
  C->>API: POST /api/v1/estimates/:id/verify-approval-otp
  API->>DB: UPDATE otp_challenges SET verified_at (nothing on the estimate yet)
  C->>API: POST /api/v1/estimates/:id/customer-sign (signature + verified challenge)
  API->>DB: INSERT approval_evidence (the signature, append-only)
  API->>DB: UPDATE estimates SET customer_signed_at (status unchanged: not the shop's approval)
  API->>DB: INSERT audit_log (append-only)
  API-->>SPA: 200`),
      '',
      '## Domains served by the API',
      '',
      table(
        ['Domain', 'Endpoints', 'Capability'],
        domains.map((d) => [d, model.api.filter((e) => e.domain === d).length, model.capabilities.find((c) => c.modules.includes(d) || (c.domains ?? []).includes(d))?.id ?? '—']),
      ),
      '',
    ].join('\n'),
  )

  // ── State machines ──────────────────────────────────────────────────────
  const declared = model.stateMachines.filter((m) => m.transitionsDeclared)
  const setOnly = model.stateMachines.filter((m) => !m.transitionsDeclared)
  /* Each key is a lifecycle that declares states but no transition table, and
   * each value is the reviewed finding for it. A key here is a claim that the
   * status itself moves no money and no stock — release gate L-03 rests on
   * every state-set-only lifecycle having one, so an entry is added only after
   * reading where the status is written, and the reason says what was read.
   * A lifecycle with no entry prints as UNASSESSED below, which is the honest
   * answer until someone looks; it is never the way to make the gate quiet. */
  const NO_MONEY_OR_STOCK = {
    'ai.pendingActionStatus': 'an automation action’s outcome (pending/confirmed/rejected/failed) — no money or stock changes with it',
    'crm-loyalty.automationRunStatus': 'an automation run’s outcome, including mock/audience states — no money or stock changes with it',
    'crm-loyalty.reminderStatus': 'a reminder’s delivery state — no money or stock changes with it',
    'crm-loyalty.chatThreadStatus': 'a support thread being open or closed — no money or stock changes with it',
    'document-template.templateStatus': 'a template catalogue state (draft/active/archived) — no money or stock changes with it',
    'document-verification.documentVerificationStatus': 'the outcome of one document check (unverified/verified/failed) — a result the next check recalculates, not a lifecycle',
    'emerging.emergingTechStatus': 'a maturity label (Production/Beta/Pilot/Research) on an org-level technology-adoption catalogue entry — no money or stock changes with it',
    'emerging.nextGenStatus': 'a roadmap entry’s standing (In Progress/Planned/Research) — no money or stock changes with it',
    'franchise.franchiseStatus': 'a franchise directory state — no money or stock changes with it',
    'gatePass.gatePassStatus': 'a pass being issued or spent, one way and once: `gate-pass.service.ts` refuses a second use. The money control sits on *issuing* the pass — `checkGatePassRelease` holds the car until the job card’s invoice is issued and paid, or the partner is on account within its credit limit — not on this status',
    'insurance.insuranceFaultStatus': 'a fault assessment on a claim, not the claim lifecycle — no money moves with the assessment itself',
    'insurance.insuranceLiabilityStatus': 'a liability assessment on a claim — no money moves with the assessment itself',
    'insurance.insuranceCoverageStatus': 'a coverage assessment on a claim — no money moves with the assessment itself',
    'integration-center.integrationStatus': 'computed by `integrationStatusFor` from the adapter, the stored credentials and the health probe — nothing transitions; it is recalculated on every read',
    'job-timer.jobPauseStatus': 'a pause’s approval standing, written in three places in `job-timer.service.ts`: `pauseTimer` opens it at `pending` or `auto` depending on whether the reason needs approval, and `approvePause`/`rejectPause` settle it, each refusing a pause that is no longer `pending` and each writing at the row’s version. Settling it recomputes the timer, because `sumCountedPauseMinutes` counts only `auto` and `approved` pauses, so a rejected pause’s minutes count as work. Those minutes reach `netMinutes`, which is read only by `technician-leaderboard` and `expected-duration` — a leaderboard and an ETA estimate. No invoice, payroll or stock path reads it, so the decision moves no money and no stock',
    'oem-subscription.oemSubscriptionStatus': 'a diagnostic subscription’s standing — no money or stock changes with it',
    'retention.retentionRunStatus': 'a retention run’s own standing, and it moves fail-safe rather than once: `src/retention/service.ts` inserts the run as `failed` before any work begins, then updates it to `completed` with a `finishedAt` when the run finishes. A run that is still executing, and a run whose process died half way, both read `failed` — the second with no `finishedAt` — deliberately, so a crash never leaves a run claiming success with zero totals. The run anonymises and archives records under the retention policy; it moves no money and no stock',
    'time-clock.timeClockLocationStatus': 'computed at punch time from the geofence (inside/outside) and recorded on that punch — nothing transitions afterwards',
    'time-clock.timeClockApprovalStatus': 'a supervisor’s decision on an out-of-fence punch. `decideLocationApproval` refuses a decision on a punch that needs none, refuses a second decision, and refuses the puncher deciding their own; no code under `server/src/modules/payroll` reads the punch, so the decision changes no paid hours',
    'towing.towProviderStatus': 'a provider directory flag (active/inactive) — the tow-request lifecycle is declared separately',
    'towing.towTruckStatus': 'a truck availability flag — no money or stock changes with it',
    'vin.vinCheckDigitStatus': 'a computed validation result (valid/invalid/not_applicable) — nothing transitions; it is recalculated',
    'workflow.workflowRunStatus': 'an approval chain’s own standing (running → approved/rejected), settled only by `src/workflow/runner.ts`, which refuses to settle a chain that is already settled. Clearing the chain authorises a money mover; the money moves on that action’s own route, under its own guards',
    'workflow-definition.workflowDefinitionStatus': 'a display label on a Workflow Builder canvas document — its collection definition records that nothing executes a row there, and the runner’s lifecycle is `workflowRunStatus`',
    'workshop-ops.serviceBayStatus': 'a bay availability flag (active/blocked) — capacity, not stock',
    'workshop-ops.vehicleChecklistStatus': 'a checklist’s task state (in_progress/completed) — no money or stock changes with it',
    'workshop-ops.tyreSetStatus': 'a tyre set’s location state (fitted/stored/disposed) — a flag, not a quantity movement',
    'workshop-ops.storageSlotStatus': 'a storage slot’s state (active/closed) — capacity, not stock',
    'workshop-ops.loanerStatus': 'a loaner car’s fleet state — a car is an asset, not stock',
    'workshop-tool.toolWritableStatus': 'the writable subset of a tool’s availability states (available/maintenance/retired) — no money or stock changes with it',
  }

  const smDoc = [
    banner('architecture.mjs', ['packages/contract/src/entities/*.ts', 'packages/contract/src/rules/*.ts']),
    '# State machines',
    '',
    `**Status:** GENERATED · **Sources as of:** ${model.generatedAt}`,
    '',
    '## What is and is not declared',
    '',
    setOnly.length === 0
      ? `All ${model.stateMachines.length} lifecycles in the contract declare a machine-readable transition table. A move a table does not list is refused — by \`checkLifecycleTransition\` in the generic collection router, or by the same tables in the bespoke transition routes — so every diagram below is a guarantee the code makes, not a picture of what a handler happens to check.`
      : `${model.stateMachines.length} lifecycles exist in the contract. **${declared.length} declares a machine-readable transition table**; the other ${setOnly.length} declare a set of states with no table of legal moves.`,
    '',
    setOnly.length === 0
      ? ''
      : 'That distinction matters more than it looks. Where a transition table exists, an illegal move is refused by a single guard that every caller goes through. Where only a state enum exists, the legal moves are whatever the route handlers happen to check — which may be complete, may be partial, and cannot be verified by reading one file. Drawing a confident diagram for those would assert a guarantee the code does not make, so this document shows their states and names what actually guards them.',
    '',
  ]

  for (const machine of declared) {
    const lines = ['stateDiagram-v2']
    for (const t of machine.transitions) if (t.to) lines.push(`  ${mid(t.from)} --> ${mid(t.to)}`)
    for (const t of machine.terminal) lines.push(`  ${mid(t)} --> [*]`)
    const emptyMoves = machine.transitions.length === 0
    smDoc.push(
      `## ${machine.entity} — \`${machine.name}\``,
      '',
      `**DECLARED TRANSITION TABLE** · \`${machine.evidence}\` · ${machine.states.length} states, ${machine.transitions.filter((t) => t.to).length} legal transitions`,
      '',
      machine.statement ?? '',
      '',
      mermaid(lines.join('\n')),
      '',
      emptyMoves
        ? 'No legal moves: the lifecycle is fixed — every state is terminal, and the table declares that nothing may relabel a row after creation.'
        : table(['From', 'To'], machine.transitions.map((t) => [`\`${t.from}\``, t.to ? `\`${t.to}\`` : '_terminal_'])),
      '',
      `Terminal states: ${machine.terminal.map((t) => `\`${t}\``).join(', ') || 'none'}. Enforced by \`checkLifecycleTransition\` (\`packages/contract/src/rules/lifecycles.ts\`) and the routes and writers that own this lifecycle's writes.`,
      '',
    )
  }

  if (setOnly.length) {
    smDoc.push('## Lifecycles with states but no declared transition table', '')
    smDoc.push(
      'Each lifecycle is classified below only where it has been reviewed; an unclassified lifecycle remains unassessed and must not be counted as a PR-14 closure.',
      '',
    )
    for (const machine of setOnly) {
      const guards = model.rules.filter((r) => r.domain === machine.entity || (r.statement ?? '').toLowerCase().includes(machine.entity.toLowerCase()))
      const verdict = NO_MONEY_OR_STOCK[`${machine.entity}.${machine.name}`]
      smDoc.push(
        `### ${machine.entity} — \`${machine.name}\``,
        '',
        `**STATE SET ONLY** · \`${machine.evidence}\``,
        '',
        `States: ${machine.states.map((s) => `\`${s}\``).join(' · ')}`,
        '',
        verdict
          ? `Money or stock: no — ${verdict}.`
          : 'Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.',
        '',
        guards.length
          ? `Guarded by: ${guards.map((g) => `\`${g.name}\` (${g.enforcedIn})`).join(', ')}.`
          : 'No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.',
        '',
      )
    }
  }
  write(join(uml, 'STATE_MACHINES.md'), smDoc.join('\n'))

  // ── Database design ─────────────────────────────────────────────────────
  const migrations = model.security.evidence
  write(
    join(P.docs, '18_DATABASE', 'DATABASE_DESIGN.md'),
    [
      banner('architecture.mjs', ['server/src/db/schema/', 'server/drizzle/*.sql']),
      '# Database design',
      '',
      `**Status:** GENERATED · **Sources as of:** ${model.generatedAt}`,
      '',
      `PostgreSQL, accessed through Drizzle ORM. ${model.entities.length} tables, ${model.entities.reduce((s, e) => s + e.columns.length, 0)} columns, ${migrations.length} migrations.`,
      '',
      '## Migrations',
      '',
      table(['Migration', 'Adds'], migrations.map((f) => [`\`${f}\``, describeMigration(f)])),
      '',
      '## Structural guarantees',
      '',
      table(
        ['Guarantee', 'Mechanism', 'Coverage'],
        [
          ['Tenant isolation', 'RLS policy `p_tenant` on `org_id`, PERMISSIVE', `${model.security.coverage.rlsEnabled} tables`],
          ['Branch narrowing', 'RLS policy `r_branch`, RESTRICTIVE so it is AND-ed', `${model.security.coverage.rlsEnabled} tables`],
          ['Row ownership', 'RLS policy `r_own` for the own/self/assigned scopes', `${model.security.policies.filter((p) => p.name === 'r_own').length} tables`],
          ['Owner cannot bypass', '`FORCE ROW LEVEL SECURITY`', `${model.security.coverage.forced} tables`],
          ['Optimistic concurrency', '`bump_version` BEFORE UPDATE trigger', 'every table in the tenant array'],
          ['Audit immutability', 'Trigger raising `insufficient_privilege` on UPDATE/DELETE', '`audit_log`'],
          ['Idempotency', 'Unique index on `(org_id, key, endpoint)` + stored response', '`idempotency_keys`'],
          ['Soft delete', '`deleted_at`, filtered by the generic router', `${model.entities.filter((e) => e.softDelete).length} tables`],
          ['Money integrity', '`bigint` halalas, never `numeric`', `${model.entities.filter((e) => e.moneyColumns.length).length} tables carry money`],
        ],
      ),
      '',
      '## Referential integrity — read this before drawing conclusions from an ERD',
      '',
      `Only **${model.relationships.declaredCount} of ${model.relationships.relationships.length}** relationships are backed by a database foreign key, and those are almost entirely \`org_id\`. The remaining ${model.relationships.inferredCount} are \`*_id\` columns with no constraint. Integrity for those is the application's job, and there is no cascade.`,
      '',
      'The practical consequences: an orphaned reference is possible and will not be refused by the database; deleting a parent does not clean up children (though deletes are soft anyway); and a join that assumes a row exists needs to handle its absence.',
      '',
      '## Indexes',
      '',
      table(
        ['Table', 'Index', 'Unique', 'Columns'],
        model.entities.flatMap((e) => e.indexes.map((i) => [`\`${e.table}\``, `\`${i.name}\``, i.unique ? 'yes' : 'no', i.columns.join(', ')])),
      ),
      '',
    ].join('\n'),
  )

  return { c4: 4, stateMachines: model.stateMachines.length }
}

function describeMigration(file) {
  const map = {
    '0000_init': 'Initial schema',
    '0000_lonely_black_widow': 'Initial schema (drizzle-kit generated)',
    '0001_rls': 'Row-level security, version trigger, audit immutability',
    '0002_own_scope_tech': 'Own-scope policy for technicians',
    '0003_transfer_pair_branches': 'Branch pairing for inventory transfers',
    '0004_crm_fleet_feedback': 'CRM, fleet and customer feedback',
    '0005_bank_statements_saved_reports': 'Bank statements and saved reports',
    '0006_obd_dtc_readings': 'OBD diagnostic trouble code readings',
    '0007_insurance': 'Insurance policies and claims',
    '0008_loans': 'Loan contracts and repayments',
    '0009_hr': 'HR, payroll, timesheets, leave',
    '0010_procurement': 'Requisitions and purchase orders',
    '0011_audit_log_statement_immutability': 'Audit log append-only enforcement',
    '0012_snapshot_realign': 'Drizzle snapshot realignment',
    '0013_users_acting_role': 'Acting-role support for role switching',
    '0014_customer_id_link': 'Customer link giving the `self` scope something to narrow by',
  }
  const key = file.replace('server/drizzle/', '').replace('.sql', '')
  return map[key] ?? '—'
}
