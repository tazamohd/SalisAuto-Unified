# Hermes task prompts — SalisAuto-Unified

Prepared 24 October 2026 from `outputs/project-review-2026-10-24/SalisAuto-improvement-review.md`.

This pack contains **14 remediation task prompts**, one per reported finding, plus **3 separate review-only tasks** for areas that the earlier audit could not finish. The findings are static review leads, not reproduced runtime failures. Hermes must revalidate them against the current checkout before changing anything.

These are prompts only. No Hermes session, implementation, deployment, endpoint call, migration, or scheduled automation was started by creating this file.

## How to use

For one task, paste the **mandatory prefix** followed by that task's prompt into Hermes. For the whole queue, paste the **coordinator prompt**, the mandatory prefix, and the task sections. Run one bounded task at a time; do not treat the whole queue as one giant edit.

Tasks with an owner/policy/migration-number prerequisite are deliberately not unconditional implementation instructions. If a prerequisite is absent, Hermes must return `needs_human` or `blocked` with the exact requested decision, not guess it.

## Coordinator prompt — paste when assigning the whole queue

```text
You are Hermes, working on SalisAuto-Unified. Execute the attached task queue as a careful implementer and reviewer, not as an autonomous production operator.

Repository default: C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified. If this session has an explicitly prepared task worktree, use that confirmed worktree instead; do not switch computers, change branches, or create/recreate worktrees to bypass a failure.

Read the mandatory prefix and current repository instructions. Start with a read-only preflight: confirm checkout identity, existing changes, installed tooling, safe validation environment, and task prerequisites. Do not print secrets or alter Git ownership configuration. If the checkout cannot be safely identified/accessed, stop.

Suggested queue:
1. T10: contract quality gates, to make the required contract commands available.
2. T07: complete frontend CI/check-only enforcement.
3. T09: resolve the broken backup-record command.
4. T11: consume shared workshop stage vocabulary.
5. T04, T06, T05: database fixes, only after separate migration numbers are assigned.
6. T14: resolve the government integration storage/instruction conflict with the owner.
7. T01: tenant-aware government availability after T14.
8. T02 and T03: obtain policy/ownership decisions, then implement only the approved design.
9. T13: truthful local-configured versus provider-verified payment status.
10. T08: deployment sequencing and recovery safeguards.
11. T12: classified backup evidence at the release boundary, after T09.
12. R01–R03: complete the three previously blocked reviews, without automatically implementing new findings.

This is a dependency-aware suggestion, not permission to ignore higher-risk unresolved policy decisions. T02, T03, and T14 can begin as decision preparation while other tasks proceed, but cannot implement an undecided policy. If a task is blocked, record the blocker. Independent tasks can proceed only if their own prerequisites and shared-file safety hold.

Keep task diffs and reports identifiable. Work serially by default. Do not run concurrent server tests against a shared database. Do not let agents concurrently edit AGENTS.md, the government register, migration journal/snapshots, package scripts, contracts, generated registry files, CI, or i18n catalogs. Do not delegate to additional paid tools or processes unless separately authorized.

For each task: verify the finding; make the smallest scoped change; add regression tests; run the required validation; review code/tests/docs using readable relevant repo skills; report done, blocked, or needs_human with exact files and command results. No commits, pushes, deployments, real provider calls, or live operational actions.

At the end, summarize each task's actual status, remaining decisions, migration allocations, all unsuccessful/unrun checks, and any unrelated existing failures. Never report the whole queue as done while prerequisite tasks or required validation remain unresolved.
```

## Mandatory prefix — prepend to every individual task

```text
You are Hermes. Perform only the single SalisAuto-Unified task appended below.

Repository: C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified, or the explicitly confirmed task worktree supplied by the orchestrator. Do not switch branches/computers or recreate worktrees.

Before editing:
- Read AGENTS.md, any existing AGENTS.override.md, and applicable nested instructions. A missing override is not an instruction to create one.
- Inspect Git status/diff and the current task files plus neighboring implementations. Preserve existing user/agent changes. Do not modify Git safe.directory or configuration to bypass dubious ownership; report it.
- Read the original review finding as a lead and revalidate it against current source. Line references may have moved. If already fixed or disproven, explain with evidence; do not create unnecessary changes.
- Use relevant readable repository review guidance: clean-code-guard for production changes, docs-guard for technical docs, and test-guard if available for tests. These do not replace real tooling. If guidance cannot be read, record the limitation rather than pretending it ran.

Non-negotiable project rules:
- app/, server/, and packages/contract/ are independent npm packages. There is no root workspace. Run commands from the appropriate package.
- Add/extend the shared Zod contract first when behavior/payload changes, then server routes, then the screen. Keep shared exports, route registration, and i18n edits minimal.
- Server routes use requirePermission(...). Tenant tables require RLS and access through withTenant(). Preserve authorization and transaction boundaries; do not flag intentional public auth/health routes without context.
- Migrations are handwritten, append-only follow-ups. Do not rewrite migrations already applied. Use ONLY the exact migration number/range explicitly allocated to this task by the orchestrator. None is allocated by this pack. Ask for allocation before writing migration SQL/journal files. Inspect the actual current tip rather than assuming 0122 is still latest. After SQL and journal changes, run npm run db:snapshot, then npm run check-migrations from server/; inspect generated changes for scope and correctness.
- No dependency additions, installs, npm exec/npx auto-downloads, or invented root workspace. Do not edit project-control/BASELINE.json. Do not read, print, or modify .env* or secrets; only variable NAMES may be added to .env.example if necessary.
- Do not run git add, git commit, git push, deployments, live restores, live database corrections, or production migrations. Leave scoped changes in the working tree.
- Frontend: token-only blue/orange hues; no hex literals; logical CSS; English and Arabic for every user-visible string and aria-label; status icon/text alongside color. No TODO/FIXME/lorem/fake production data/stub success/coming-soon placeholders. Register new screens like their neighbors, then run npm run registry. Prefer no new screens for these tasks.
- Never contact real government/payment endpoints, infer undocumented provider fields/signatures, or fabricate verified/success results. Stop at our types/ports, local state, and tests. Government/authority implementations belong under server/src/gov/ and must reuse existing ports.
- Before government/regulated work, read docs/gov-access/REGISTER.md. Current instructions say to reuse gov_integrations, while the review reports that existing docs/code use integrations/integration_events. Do not choose between these silently: T14/owner approval must resolve the conflict before affected storage implementation. Never create a duplicate store to satisfy a name.
- For every government dependency found/touched, including incidental discoveries, update REGISTER.md with authority, exact stop-point source, port, open-question document, and searched reuse consumers/tasks/screens. If none are found, add the required checked/none-found line. Keep this minimal, serialize shared-register edits, and preserve existing entries. Unresolved details belong in docs/gov-access/<name>.md as open questions, not TODO comments.
- Unconfigured authority integrations fail explicitly as GovAccessNotConfigured with localized messaging. Preserve manual/official provenance. Provider/test servers exist only inside test files; never create persistent mock providers.

Validation:
- Use only an explicitly identified disposable test PostgreSQL database. Do not infer that a configured database is disposable, reset a developer/production DB, or inspect secrets to find one. If safe connectivity/authorization is missing, stop database execution and report the prerequisite.
- From app/: npm run gates && npm run typecheck && npm test.
- From server/: npm run typecheck && npm test.
- From packages/contract/: npm run typecheck && npm test.
- Check package availability and prerequisites first. T10 addresses historically missing contract scripts. Never substitute a pass for missing scripts or unreachable PostgreSQL.
- Add/run the task-specific checks below as well. Record each command, exit code, and concise actual output. If an && chain stops, list later checks as not run.
- Gate generators can write tracked files; inspect their diff and retain only scoped/necessary generated changes. Do not overwrite others' changes or regenerate forbidden BASELINE.
- Fix failures caused by this task without weakening checks. Stop and report unrelated failures or out-of-scope prerequisites; do not expand the task to make unrelated code green. No skipped/weakened tests, raised timeouts/coverage reductions just to get green, or invented success claims.

Final report:
Outcome: done | blocked | needs_human
Finding confirmed/disproved/already fixed, with evidence.
Files changed and why; source, tests, docs, generated outputs separately.
Commands run with exit codes/results; commands not run with reasons.
Policy/ownership/migration prerequisites and unresolved risks.
Government register updates/reuse findings, or checked-none-found result.
Anything not verified, including live providers, database behavior, CI, deploys, visual/RTL behavior, and branch protection as applicable.

Do not implement unrelated cleanup or follow-up findings. Return those as separately scoped recommendations.
```

---

## T01 — Make government adapter selection and availability tenant-aware

**Finding:** 1. **Priority:** high before real authority adapters. **Prerequisite:** T14/owner resolution of the integration-store conflict. A new migration, if genuinely necessary, requires an allocated number.

```text
Task T01: Make government document/identity adapter availability and selection consistent with tenant-scoped integration state.

Read first:
- docs/gov-access/REGISTER.md and docs/gov-access/integration-center.md
- server/src/gov/adapters/registry.ts
- server/src/gov/ports/identity-verifier.ts and document-verifier.ts
- server/src/routes/document-verification.ts and erasure-requests.ts
- server/src/integrations/center/service.ts and existing scoped integration lookup
- packages/contract/src/entities/integration-center.ts

Review lead: registry.ts:31–68,85–117 selects global adapters; document-verification.ts:115–126 and erasure-requests.ts:282–291 advertise official availability from global registration, while contract entries are tenant-scoped.

Scope:
1. Reproduce the configuration/availability mismatch in tests with a local injected adapter, never a real provider.
2. Reuse the approved existing integration state store. Thread caller organization/context through official availability and adapter dispatch, using existing permissions and tenant access helpers.
3. Centralize the eligibility check so availability and execution cannot disagree. Eligibility must follow current approved status semantics; do not invent new provider readiness rules.
4. Fail closed for missing, disabled, unconfigured, unhealthy, or otherwise ineligible integration state as appropriate to the approved existing model. Preserve GovAccessNotConfigured/localized handling and manual-source behavior.
5. Protect execution as well as the UI availability endpoint; a direct request must not bypass eligibility.
6. Update the government register and relevant open-question docs with exact stop points and reuse consumers.

Acceptance/tests:
- Tenant A configured and tenant B unconfigured receive different official availability despite the same globally registered test adapter.
- A B request cannot dispatch using A's configuration; assert adapter invocation/context rather than only response text.
- Missing adapter, missing tenant config, and ineligible states fail explicitly; no manual fallback disguised as official success.
- Authorized manual verification remains labeled manual, and permission denial remains enforced.
- Reuse existing ports/store; no real endpoints, new credential store, or provider implementation.

Non-goals: enabling a real adapter, provider onboarding, changing erasure policy, repairing driver ownership, or building a generic plugin framework.
Run mandatory validation and relevant document/identity route tests. Live provider behavior remains unverified.
```

## T02 — Resolve and implement the approved identity-evidence policy for erasure

**Finding:** 2. **Priority:** high. **Prerequisites:** explicit product/counsel policy; migration allocation if schema changes; T01 if official availability is involved.

```text
Task T02: Prevent an undefined manual identity-evidence standard from silently serving as approval for irreversible erasure.

Read first:
- server/src/gov/adapters/manual-identity-verifier.ts
- server/src/gov/ports/identity-verifier.ts
- server/src/routes/erasure-requests.ts and relevant contract/screen/tests
- docs/gov-access/identity-verification.md and REGISTER.md

Review lead: manual-identity-verifier.ts:40–67 accepts any nonblank note; erasure-requests.ts:498–504,580–600 lets its recorded verification satisfy an execution prerequisite; identity-verification.md:42–59 leaves evidence, waiting period, and independent approval undecided.

Decision phase, before behavior/schema changes:
- Confirm the complete authorization/execution flow; do not claim unauthorized deletion from this lead alone.
- Prepare a concise decision request in the existing identity open-question document: permitted evidence/reference format, whether manual verification may authorize execution, independent-approver requirements, retention/access rules, and whether a waiting period is required.
- Use already approved decisions if present. Otherwise return needs_human and request those exact decisions. Do not invent a legal standard, time period, evidence collection requirement, or silently disable an existing workflow.

Implementation phase, only after explicit policy approval:
- Implement exactly the chosen policy, contract first, then server, then localized screen behavior if needed.
- Keep verification provenance and actor/time attribution; restrict evidence access and avoid logging identifiers/documents unnecessarily.
- Enforce the approved execution prerequisites server-side in the appropriate transactional boundary. Prevent a direct execution call from relying on an insufficient note or stale verification.
- If policy requires independent approval, enforce actual actor separation; if policy disallows manual execution, make that denial explicit and localized.
- Preserve tenant/RBAC checks and existing valid erasure behavior not changed by the approved policy.

Acceptance/tests:
- Empty/arbitrary notes alone cannot satisfy requirements beyond what the approved policy permits.
- Required evidence/approval/waiting-period conditions are tested for missing, invalid, valid, and boundary cases, using a controlled clock when necessary.
- Same-actor approval is rejected if separation is required; cross-tenant evidence cannot be used.
- Tests never erase live data or contact authorities; all execution fixtures are disposable.
- Government docs/register state the approved policy and remaining authority questions without claiming official verification.

If migration needed, stop for its number before authoring it. Run mandatory validation. A decision document alone is needs_human, not completed enforcement.
```

## T03 — Unify driver-document verification and expiry ownership

**Finding:** 3. **Priority:** high before an official driver adapter. **Prerequisites:** approved canonical ownership and mapping policy; migration allocation if needed.

```text
Task T03: Make driver verification, licence/iqama identifiers, and expiry refer to the same canonical driver.

Read first:
- server/src/routes/document-verification.ts, especially the driver subject resolution
- driver/customer schema, routes, shared contracts, consuming screens and expiry sweep logic
- docs/gov-access/vehicle-driver-documents.md:100–119 and REGISTER.md
- current related migrations/tests

Review lead: document-verification.ts:195–200 resolves driver-document subjectId against customers, while driver expiry uses a separate drivers master that need not identify the same person.

Scope:
1. Trace current ownership/provenance end to end and identify all consumers and existing records' mapping requirements, without accessing live personal data.
2. Confirm the intended canonical owner with existing approved design or the owner. If undecided, propose a minimal mapping/backfill strategy and return needs_human; do not assume every customer is a driver or match by name.
3. After approval, change contracts first and update storage/route/screen consumers minimally. Keep vehicle-document behavior unchanged.
4. For a migration/backfill, use only approved deterministic links. Preserve verification evidence/history. Reject/report ambiguous or unmappable records; never fabricate identifiers, reassign evidence by guess, or silently mark legacy documents verified.
5. Enforce tenant and subject consistency across reads/writes and expiry lookup.
6. Update register/open-question docs and reuse consumers.

Acceptance/tests:
- Distinct customer and driver fixtures cannot cross-attach verification or expiry.
- Valid explicit mappings preserve the correct person's provenance.
- Ambiguous, absent, foreign-tenant, and stale mappings fail/report clearly according to the approved policy.
- Verification identifier, owner, and expiry resolve consistently in consuming routes/screens.
- Vehicle ownership flows and manual/official distinctions remain intact.

Non-goals: implementing an official provider or broad customer/driver redesign. Request migration allocation before SQL. Run mandatory validation and focused verification/driver/expiry tests.
```

## T04 — Replace sales-target RLS context calls with scalar subqueries

**Finding:** 4. **Priority:** high for the database gate. **Prerequisite:** reserved migration number.

```text
Task T04: Fix the current sales_targets policies so tenant-context helpers are statement-level scalar subqueries without changing authorization semantics.

Read first:
- server/drizzle/0122_sales_targets.sql and any later policy replacements
- server/tests/rls-initplan.test.ts
- server/src/db/schema.ts, sales-target routes/tests
- latest RLS migration style, migration journal, and check/snapshot scripts

Review lead: 0122_sales_targets.sql:51–73 uses bare app_scope()/app_org()/app_branch() while rls-initplan.test.ts:27–46 rejects them. This failure was predicted statically, not reproduced.

Scope:
- Verify deployed-policy construction from the migration chain using a disposable test database.
- Add one allocated append-only migration replacing only affected sales_targets policies with equivalent scalar-subquery expressions, including every USING/WITH CHECK and all context helpers present.
- Preserve roles, table ownership, RLS enable/force settings, branch/org/platform semantics, and NULL behavior. Do not make access broader to pass a test.
- Update journal and snapshot using the required process; do not rewrite 0122 or an applied historical snapshot.

Acceptance/tests:
- The all-policy initplan check passes at the new tip.
- CRUD tenant-isolation tests preserve platform/org/branch and denied cross-tenant behavior under the non-owner application role.
- Migration applies once on the disposable fixture and existing rows are preserved.
- No unrelated policy or schema changes; no claimed benchmark improvement without measuring it.

Run server npm run db:snapshot then npm run check-migrations after SQL/journal changes, mandatory validation, and focused RLS/sales-target tests. Without an allocated number or safe PostgreSQL, report blocked; do not choose a number or claim runtime verification.
```

## T05 — Enforce repair-consent chronology at the database boundary

**Finding:** 5. **Priority:** important. **Prerequisite:** reserved migration number and an approved legacy-row handling policy if invalid fixtures/data are discovered.

```text
Task T05: Strengthen repair-case consent constraints to match the existing documented OTP prerequisite.

Read first:
- server/drizzle/0120_repair_authorization.sql and later constraint changes
- server/src/db/schema.ts and server/src/routes/repair-cases.ts
- repair-case contract and PostgreSQL tests
- applicable government/consent open-question docs and REGISTER.md

Review lead: 0120_repair_authorization.sql:200–209 requires OTP presence but not chronology; repair-cases.ts:544–555 normally records consent afterward.

Scope:
- Confirm the actual table/constraint and intended equality/boundary semantics from current approved design.
- Add an allocated follow-up migration requiring each present consent timestamp to be >= otp_verified_at, while explicitly preserving the requirement for non-null OTP and existing identity/attribution checks.
- Account for SQL three-valued logic: a NULL comparison alone must not allow present consent without OTP.
- Audit valid/invalid row handling using test fixtures or approved non-sensitive aggregate validation. Do not invent historical timestamps or silently clear/fix consent evidence. If existing invalid rows would block validation, report and request an approved remediation plan.
- Preserve normal route behavior unless a demonstrated task-related discrepancy requires the smallest fix.

Acceptance/direct-DB tests:
- No consent/no OTP remains allowed if the existing lifecycle permits it.
- Present consent with missing OTP is rejected.
- Each consent before OTP is rejected; equal/later values are accepted.
- Test share and use consent separately and together, plus required attribution fields.
- Valid existing rows and tenant/RBAC route behavior remain unchanged.

Update applicable government register/docs, use handwritten SQL/journal plus snapshot/check-migrations, and run mandatory/focused PostgreSQL tests. Do not contact providers or modify real consent records.
```

## T06 — Enforce complete tool-decision attribution

**Finding:** 6. **Priority:** important. **Prerequisite:** reserved migration number; approved resolution if actor deletion/cancellation semantics conflict.

```text
Task T06: Make workshop tool-request decision state enforce the intended actor-and-time invariant in PostgreSQL.

Read first:
- server/drizzle/0117_tool_requests_and_service.sql and later constraints
- server/src/db/schema.ts, actor foreign keys, user deletion/erasure behavior
- server/src/routes/workshop-tools.ts and contract/status definitions
- server/tests/workshop-tool-requests.test.ts and related tests

Review lead: 0117_tool_requests_and_service.sql:103–115 permits non-pending decisions with decided_at but no decided_by; workshop-tools.ts:592–600 supplies both on its normal path.

Scope:
- Verify every actual lifecycle status, including cancellations and automated transitions. Inspect actor FK ON DELETE behavior before adding NOT NULL requirements to avoid breaking approved erasure or user deletion semantics.
- If the documented attribution invariant conflicts with an approved lifecycle or deletion policy, stop and request that specific design decision rather than inventing a system actor or anonymous historical decider.
- Once semantics are confirmed, add an allocated follow-up CHECK: pending requires both decision fields null; every decided status requires both present, or implement only the explicitly approved alternative that preserves accountability.
- Do not fabricate missing actor IDs/timestamps or silently repair legacy decisions. Report any migration validation prerequisite.

Acceptance/direct-DB tests:
- Valid pending and each valid decided status are accepted.
- Pending with either decision field populated is rejected under the approved invariant.
- Decided with missing actor, missing time, or both missing is rejected.
- Approved deletion/cancellation behavior is tested without weakening audit attribution.
- Route decisions still record the actual authenticated actor and server time; tenant/RBAC tests remain intact.

Keep changes to this table's integrity and focused consumers/tests. Follow migration/snapshot/check rules and mandatory validation; use only disposable data.
```

## T07 — Enforce complete frontend gates and coverage in CI

**Finding:** 7. **Priority:** high. **Prerequisite:** T10 if the CI task includes contract validation; no branch-protection account changes authorized.

```text
Task T07: Make CI execute the promised frontend quality controls and reject generated-file drift without silently repairing it.

Read first:
- app/package.json, app/vitest.config.ts
- .github/workflows/ci.yml
- app/scripts/build-registry.mjs and expand-smoke-assertions.mjs
- check-i18n, check-a11y, check-permissions-policy and existing generator tests
- current required-check/release documentation

Review lead: ci.yml:52–53 runs ordinary tests without coverage; explicit steps at :46–135 omit expand-assertions, check-i18n, check-a11y, and check-permissions from app/package.json's mandatory gates.

Scope:
1. Compare current gate scripts to actual CI jobs; confirm which controls already run elsewhere before adding duplicates.
2. Execute coverage with existing thresholds enforced; do not lower floors or broaden exclusions to get green. Publish summaries using existing workflow/artifact conventions.
3. Ensure the full mandatory frontend gate set runs. Add a real check-only mode to generators that lack one: stale output => nonzero, current output => zero, with no writes. Keep existing developer generation mode functional.
4. Check-only comparison must preserve the registry's existing CRLF/date/idempotence semantics; do not create calendar-only failures. Check-only assertion expansion must detect missing assertions rather than print them and return success.
5. Structure CI/package commands minimally so controls cannot drift silently. Correct inaccurate workflow/docs claims.
6. Document required job names for the owner to set in branch protection; do not modify remote protection or repository settings yourself.

Acceptance/tests:
- Fixtures show current output passes, stale/missing output fails, and files remain byte-identical during check-only runs.
- Representative generator tests cover CRLF and unchanged date stamps where relevant.
- CI visibly invokes coverage and all previously omitted controls, with genuine failures propagated.
- No skipped/weakened tests, lowered thresholds, auto-fixed PR source, or BASELINE changes.

Run mandatory validation, npm run coverage in app/, generator regression tests, and available workflow validation without installing tools. Hosted CI/branch-protection results must remain explicitly unverified until actually observed.
```

## T08 — Build deployment candidates before database migration

**Finding:** 8. **Priority:** high before rollout. **Prerequisite:** approved deployment compatibility/recovery policy where not already defined.

```text
Task T08: Reorder staging deployment so a failed candidate build cannot advance the database schema, and define the remaining migration/rollout recovery boundary.

Read first:
- deploy/staging/deploy.sh, docker-compose.yml, README.md
- .github/workflows/deploy-api-staging.yml
- server/Dockerfile, docker-entrypoint.sh, scripts/deploy-migrate.ts
- current pre-migration backup, RLS verification, healthcheck, serialization, and image rollback behavior

Review lead: deploy.sh:56–67 migrates before docker compose up -d --build at :70, after the workflow replaces staged source.

Scope:
- Trace all migration entry points, including container entrypoint, so reordering does not create duplicate migrations or bypass guards.
- Build and locally validate/tag the candidate before any database migration. Ensure rollout uses that exact candidate rather than rebuilding after migration.
- Preserve guarded backup/RLS checks, deploy serialization, readiness/HTTPS checks, and known-good image tracking.
- Document/test compatibility expectations for old code on the new schema. If an existing policy is absent, request owner approval; do not invent automatic destructive down-migrations or imply image rollback reverses schema changes.
- Add bounded local script tests with command fakes/traces, not a live staging deployment. Keep tests in test files and follow existing tooling.

Acceptance/tests:
- Candidate build failure never invokes migration or changes the running image.
- Migration failure never rolls out the candidate.
- Success follows build/validation -> guarded migration -> rollout -> health verification in the intended order.
- Post-migration rollout/health failure uses the approved image/recovery procedure and explicitly reports schema recovery limits.
- No lost preflight backup, serialization, or RLS verification safeguards.

Non-goals: SSH deployment, publishing images, running production/staging migrations, real restores, or redesigning all infrastructure. Run mandatory validation and local script/syntax tests with installed tools; report any unavailable shell/container checks truthfully.
```

## T09 — Resolve the missing backup-record script target

**Finding:** 9. **Priority:** important; small first fix. **Prerequisite:** confirmed intended supported backup-record workflow.

```text
Task T09: Resolve the advertised ops:record-backup command whose target may be missing.

Read first:
- server/package.json
- server/scripts/record-backup-run.ts if it now exists
- server/scripts/backup-restore-drill.ts
- operational runbooks, record schema/validators, and all references to ops:record-backup or record-backup-run.ts

Review lead: server/package.json:24 points to scripts/record-backup-run.ts, which the earlier reviewer did not find. Reconfirm current filesystem/source before changing anything.

Scope:
- Determine whether this is a stale alias or an intended recorder with a documented schema/real caller.
- If confirmed stale/unsupported, remove only the alias and correct references to supported operations without pretending another command has equivalent behavior.
- If a recorder is genuinely required and its record contract is already approved, implement the smallest tested recorder using existing tooling; validate inputs and write only honestly observed/provided evidence. If intended evidence semantics are missing, return needs_human rather than generating a fake passing backup record.
- Add a lightweight regression check for file-based entry points in the relevant package scripts, using a proper bounded list/parser or existing helper. Do not misclassify executable/package commands as paths or invent a generic shell parser.

Acceptance/tests:
- No advertised file-target command references a missing script within the covered scope.
- Documentation and actual supported command agree.
- Recorder, if implemented, rejects incomplete/invalid evidence and never fabricates successful backup/restore events or credentials.
- Tests write only temporary fixtures, not project-control's real assurance record or backup storage.

Non-goals: running backups/restores, changing RB-12 policy, scheduling jobs, or installing tooling. Run mandatory validation and focused script-target/recorder tests.
```

## T10 — Add executable contract typecheck and test gates without dependencies

**Finding:** 10. **Priority:** bootstrap prerequisite. **Prerequisite:** already installed compatible tooling; stop if none can support package-local commands without new dependencies.

```text
Task T10: Make packages/contract's required npm run typecheck and npm test commands real and add first-party boundary tests.

Read first:
- packages/contract/package.json, tsconfig.json, src/index.ts, entities, and pure rules
- app/server package scripts and installed local TypeScript/Vitest versions
- existing Vitest aliases/configurations and CI package setup

Review lead: packages/contract/package.json has no scripts despite AGENTS.md requiring both commands; the earlier reviewer found no first-party package tests.

Scope:
- Reconfirm absence and determine a supported package-local invocation using compatible tooling already installed in the repo. Do not add dependencies, install packages, rely on global binaries, create a root workspace, or let npx/npm exec download anything.
- Add explicit typecheck/test scripts and the smallest config needed to run from packages/contract itself, including a documented prerequisite if reusing a sibling's existing tool binary.
- Make missing prerequisite tooling fail clearly rather than pass. Verify this arrangement matches the packages installed in CI; do not assume a sibling node_modules exists in a contract-only job.
- Add first-party tests covering representative strict request schemas, unknown-key rejection, cross-field refinements, null/empty/one/many and numeric boundaries where relevant, enum exports, and pure rules actually consumed by app/server. Derive expected behavior from source/spec, not guessed domain rules.
- Wire the package command into the relevant CI path with minimal shared workflow edits coordinated with T07.

Acceptance/tests:
- Both commands run successfully from packages/contract with the declared installed-tool prerequisites.
- Test collection actually includes the new files; no passWithNoTests or equivalent success escape.
- Deliberately invalid fixtures are rejected and approved boundary-valid fixtures accepted.
- Current app/server imports and Zod compatibility remain unchanged.
- No dependency/lockfile/workspace change, no weakening contract schemas just to satisfy tests.

Run mandatory validation after bootstrapping. If no dependency-free compatible execution path exists, return blocked with the exact required tooling decision. Do not silently violate the no-dependency rule.
```

## T11 — Replace copied workshop stage vocabulary with shared contract exports

**Finding:** 11. **Priority:** important. **Prerequisite:** T10 recommended for reliable contract tests.

```text
Task T11: Remove duplicated workshop job-stage knowledge from the frontend while preserving current approved UI behavior.

Read first:
- app/src/screens/workshop/stages.ts and every consumer
- packages/contract/src/entities/jobCard.ts and exports
- app/tsconfig.json, vite.config.ts, vitest.config.ts and existing stage/rule tests

Review lead: stages.ts:3–8,19–33 deliberately mirrors contract stage literals even though @contract is available; jobCard.ts:31–54 is authoritative.

Scope:
- Revalidate whether this mirror is intentional for any still-valid browser/bundle limitation. Compare actual sets/transition semantics before replacing it; report a behavior mismatch separately rather than silently changing workflows.
- Import authoritative stage values/types and applicable transition rules from the existing contract export. If necessary, expose a minimal browser-safe module using the established export pattern; do not add a second source of truth.
- Keep localized frontend labels/order/presentation as presentation data keyed by authoritative stage types. Preserve English/Arabic and accessible status treatment.
- Update only focused imports/consumers/tests; no broad workshop refactor or new screen.

Acceptance/tests:
- No independently maintained copy of the same stage literals/transitions remains in this focused path.
- Tests verify stage coverage and approved transition agreement with the contract, including unknown/invalid transitions.
- Current UI ordering/labels and route behavior remain unchanged unless a separately approved mismatch is corrected.
- Vite and Vitest aliases both resolve the source; avoid introducing server-only modules into the client bundle.

Run mandatory validation, focused stage tests, and app npm run build to verify browser/bundling compatibility. Do not deploy the build or edit BASELINE.
```

## T12 — Enforce classified restoration evidence at the release boundary

**Finding:** 12. **Priority:** high before production release. **Prerequisites:** approved evidence/source classification and identified release boundary; T09 if its recorder is used.

```text
Task T12: Make required backup-restoration assurance a genuine release signal without running destructive drills in PR CI.

Read first:
- docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md
- project-control/release-gates.mjs and existing RB-12 tests
- project-control/BACKUP_RESTORE_DRILL.json (non-secret evidence fields only)
- .github/workflows/ci.yml and actual release/deploy gate definitions
- existing recorder/restore drill evidence contracts

Review lead: the runbook requires a production or production-restored-staging drill every 30 days; CI seeded drills prove tooling, but ci.yml:732–736 is report-only and :772–779 omits RB-12 enforcement. A free-form local label alone does not prove source classification.

Scope:
1. Locate the actual production release boundary and current approval process; do not arbitrarily block all developer/PR CI on production evidence.
2. Confirm approved source/environment/evidence trust semantics. If absent, propose choices and return needs_human before claiming an environment is production-restored.
3. Extend the evidence validator/record contract minimally with the approved classification and provenance. Do not invent signatures or a fake trusted issuer.
4. Make the required release check fail for absent, stale, failed, malformed, ineligible-source, or otherwise invalid RB-12 evidence. Keep seeded CI drill results visibly distinct from production-restorability assurance.
5. Preserve other release gates and document required protected check/job names; remote account/protection changes remain owner actions.

Acceptance/tests with fixtures and controlled clock:
- Missing/failed/malformed/stale evidence fails at the release boundary.
- The approved exact cadence boundary, future timestamps/clock anomalies, and eligible/ineligible source classifications are tested according to the existing policy.
- A seeded fixture cannot masquerade as production-restored assurance.
- Valid approved evidence passes without lowering unrelated gates.
- Tests never overwrite the live evidence JSON or manufacture a current successful drill.

Non-goals: running any production/staging restore, creating recurring automation, accessing backup credentials, editing remote release settings, or modifying BASELINE. Document required human operational actions instead. Run mandatory validation and focused release-gate tests; actual restore success/protection is unverified until separately authorized and observed.
```

## T13 — Represent configured payments separately from verified live readiness

**Finding:** 13. **Priority:** important before claiming live readiness. **Prerequisite:** approved status semantics if existing contract offers no truthful state.

```text
Task T13: Stop presenting local Moyasar configuration/prefix inspection as provider-verified live readiness.

Read first:
- server/src/integrations/center/adapters.ts and port.ts
- server/src/integrations/payments.ts and Integration Center service/routes
- packages/contract/src/entities/integration-center.ts
- status persistence/consumers, UI translations, tests, and relevant register/open-question docs

Review lead: adapters.ts:164–187 returns ok/live from local configuration; :52–57 accepts an unrecognized key prefix as a live assertion, while port.ts:23–29 says checks do not contact providers. The contract describes live-mode health validation.

Scope:
- Trace the current meanings of configured, sandbox, live, unhealthy, and available across contract/storage/UI/checkout before changing status.
- Use an existing truthful non-verified state if its documented semantics fit; otherwise propose and obtain approval for a minimal configured-but-unverified state. Contract first, then server, then localized UI.
- Local configuration or unknown key prefix must never prove credentials are valid/reachable. A prefix can only support a documented local inference, not provider verification.
- Preserve explicit mock/sandbox labeling and current legitimate checkout behavior; do not disable payments or change authorization based on an invented readiness policy.
- If status schema/persistence changes require a migration, request its allocated number and define backward compatibility without guessing historical verification evidence.
- Update payment/integration docs/register to identify the exact local boundary and open question for any provider-approved validation mechanism.

Acceptance/tests:
- Missing, sandbox/mock, locally configured, malformed/unrecognized local inputs, and independently verified states (if currently supported) have honest, distinct behavior.
- Local test config alone cannot produce a provider-verified readiness claim.
- Existing mocked payment tests still label mock responses and do not invent transactions.
- English/Arabic status messages accurately distinguish configuration from verified readiness.
- No real payment call, credential probe, guessed endpoint, charge, or new provider validation integration.

Run mandatory validation and focused Integration Center/payment tests. Real provider reachability and credential validity remain explicitly unverified.
```

## T14 — Resolve the government integration storage/instructions conflict

**Finding:** 14. **Priority:** prerequisite for affected authority work. **Prerequisite:** explicit repository-owner decision before changing mandatory instructions or choosing storage semantics.

```text
Task T14: Reconcile conflicting guidance about the canonical government integration configuration/status store without creating new infrastructure.

Read first:
- AGENTS.md and any overrides
- docs/gov-access/REGISTER.md
- docs/gov-access/integration-center.md
- docs/gov-access/mojaz-inspection-records.md, najm-accident-reports.md, taqdeer-damage-estimates.md, and related authority docs
- Integration Center schema/migrations/contracts/current code solely to verify the factual store/port names

Review lead: REGISTER.md:10 and integration-center.md:90–101 direct reuse of integrations/integration_events; several authority docs still cite an absent gov_integrations/GV-01 prerequisite, and AGENTS.md explicitly requires gov_integrations reuse.

Decision phase:
- Verify which stores and ports actually exist and list exact conflicting statements with current file/line citations.
- Prepare an owner decision: canonical current store, whether gov_integrations is obsolete terminology or a still-required design, and which instruction/document corrections are authorized.
- Do not override AGENTS.md, create a new table, or declare integrations the canonical government store without owner approval. If no approval is available, return needs_human with the proposed minimal wording and factual evidence.

Documentation phase, after approval:
- Update only approved instruction/document passages to use one consistent terminology and distinguish completed infrastructure from genuinely open prerequisites.
- Preserve authority-specific unknown endpoints, credentials, consent, signing and onboarding questions; do not convert uncertainty into implementation claims.
- Update the register with exact boundary files/ports and searched reuse consumers/tasks/screens; reflect tenant-aware adapter gating as a separate requirement unless actually completed.
- Verify referenced symbols/files and links against current source. No code, migration, dependency, provider endpoint, or store creation in this task.

Acceptance:
- Current instructions, register, and scoped open-question docs no longer tell agents to choose conflicting stores or wait for a superseded table.
- All claimed existing ports/tables/files are verified; unresolved facts remain explicit questions.
- Owner approval and scope of instruction changes are recorded in the final report, not invented.

Run mandatory checks where available and docs validation; no runtime implementation is claimed. If only the decision request is complete, outcome is needs_human.
```

---

## Additional tasks — complete the previously blocked reviews

These **are not extra confirmed defects**. They are read-only review assignments needed because the earlier device failure prevented those areas from being inspected. Paste the mandatory prefix, then the task below, but observe its read-only exception: do not run generators, tests that mutate a database, or edit the government register/source. Record government register recommendations in the review artifact for a later authorized edit.

### R01 — Architecture and business-logic review

```text
Task R01 — READ-ONLY: Review architecture and business-logic correctness in server/src and app/src.

Confirm device/checkout access first. Sample representative complete workflows and trace request validation, permission/tenant boundaries, transactions, mutation consistency, error propagation, duplicated business rules, costly queries, module boundaries, and long mixed-concern functions. Follow clean-code-guard's structured review checklist when readable.

Do not edit code, fix findings, invoke generators, start provider/test servers, run database mutations, install tools, contact endpoints, or change Git configuration. Use read-only static inspection; any runtime validation requires separately established safe authorization.

Return up to 8 substantive, nonduplicative findings with severity, exact current file:line/quote, reachable behavior, impact, concrete fix, confidence, and reproduction/test suggestion. Distinguish confirmed defects from hypotheses. Include sampled files, genuinely supported strengths, checklist coverage, and unverified areas. Do not invent quality scores or claim every source file audited.

Cross-reference T01–T14 to avoid reporting existing tasks as newly discovered defects. Report unrelated new findings as separate proposals only. If source access fails, outcome blocked with the exact error; no architectural clearance.
```

### R02 — Security and tenant-isolation review

```text
Task R02 — READ-ONLY: Review real authorization and tenant-isolation boundaries.

Read AGENTS and the government register, then inspect representative complete paths: authentication/session, permission checks, withTenant transactions/context, RLS policies under application roles, cross-tenant identifiers, uploads/downloads, sensitive-data handling, and erasure execution. Inspect caller/registration context before declaring a missing guard. Deliberate public health/auth endpoints are not defects solely because they lack requirePermission.

Do not read/print secrets, test against live tenants, execute exploit requests, contact providers, mutate databases, change Git settings, or edit files. Static findings must demonstrate the reachable path and missing protection, not rely on grep counts alone.

Return up to 8 evidence-backed findings with exact current file:line/quote, attack/precondition model, existing mitigations, impact, severity/confidence, concrete fix, and safe regression-test proposal. Separate future adapter risks already covered by T01 from established current vulnerabilities. Report areas not inspected or not validated; absence of findings is not a security certification.

Cross-reference prior tasks to avoid duplicates. Capture government dependency/register update recommendations in the review output, not an unapproved repository edit. Source/permission blockers => blocked, never clean.
```

### R03 — Frontend UX, Arabic/RTL, accessibility, and client-state review

```text
Task R03 — READ-ONLY: Review the current frontend's usability/accessibility and data-state behavior.

Inspect representative screens across shells and complete workflows: navigation/registration, permission-aware actions, loading/error/empty/success states, forms/validation, query invalidation, offline/error handling, keyboard/focus behavior, semantic labels, Arabic/English strings, RTL/logical CSS, token usage, and bundle-sensitive imports.

Use the application's existing safe local preview/browser only if actually available and authorized without live side effects. If unavailable, perform static source review and explicitly mark visual/interaction/contrast/RTL behavior unverified. Do not manufacture screenshots or judge appearance from source alone. Do not edit source, generate registry files, start services, install tools, or submit real forms/provider requests.

Return up to 8 concrete, evidence-backed findings with current file:line/quote or genuinely observed UI behavior, affected workflow/language, impact, severity/confidence, and fix plus regression-test suggestion. Prioritize functional UX/accessibility over subjective redesign. Keep translated labels and blue/orange tokens consistent with project rules; do not recommend forbidden colors.

Cross-reference T07, T11, and T13 to avoid duplicate findings. Include sampled screens, supported positives, and all unverified behavior. Source access failure => blocked; no full-UI clearance.
```

## Task handoff checklist

Before giving an implementation task to Hermes, supply any missing prerequisites:

- Confirmed checkout/worktree and preserved-change boundaries.
- A disposable, explicitly authorized PostgreSQL test environment when needed; communicate through a secure setup process, not pasted credentials in the prompt.
- Exact per-task migration allocation for T04/T05/T06 and any other task requiring SQL changes.
- Owner-approved storage decision for T14/T01.
- Product/counsel evidence policy for T02.
- Canonical driver ownership and unambiguous mapping policy for T03.
- Approved payment-readiness semantics for T13 if new status is required.
- Approved release/evidence classification and compatibility/recovery policies for T12/T08 where absent.

A safe Hermes response identifies these blockers early rather than filling them with guesses. A completed task includes actual validation results, not merely a diff or a claim that checks should pass.
