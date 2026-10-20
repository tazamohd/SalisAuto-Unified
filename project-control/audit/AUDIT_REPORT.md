# Salis documentation audit and prioritized update plan

Audit date: **2026-10-06**, client timezone UTC+03:00. Repository: `tazamohd/SalisAuto-Unified`. Audited commit: **`a4a8fe3d0df15b4c4a42ab1024746c4bd65480fe`**.

The documentation is reproducible under its current generator, but it is **not consistently accurate about the running product or approved release scope**. Repair the generator and reconcile the MVP/release evidence before refreshing prose. A regeneration alone would reproduce several confirmed mistakes.

The complete backlog names **596 files individually**: 218 files with confirmed findings or downstream regeneration work, and 378 files requiring contextual review under the existing migration plan. It includes 11 proposed new files. Candidate review tasks are explicitly distinguished from proven defects; a file appearing in the backlog does not imply every statement in it is wrong.

> Note (added when exported): this is the report as first written. After PDFs, spreadsheets and Codex TOML instructions were added to the scan, the final totals became **2,123 scanned files** and **704 files in the plan** (230 confirmed/downstream, 474 contextual review; 24 P0 + 190 P1 + 202 P2 + 288 P3). See `CATEGORIZED_PLAN.md`.

## Deliverables

- [Complete file-by-file plan](FILE_UPDATE_PLAN.md): required changes, priority, owners, confidence and migration destinations.
- [Sortable update plan CSV](file-update-plan.csv) and [JSON](file-update-plan.json): one row per affected or review file, with dependencies and validation.
- [Documentation/instruction inventory](documentation-inventory.csv): every scanned document, hash, scope, classification and disposition, including retained material.
- [Evidence/configuration inventory](evidence-inventory.csv), [claim candidates](claim-candidates.csv), [broken-link candidates](broken-link-candidates.csv) and [duplicate dispositions](duplicate-dispositions.json).
- [Fresh test summary](test-summary.json), [runtime route comparison](validated-runtime-route-comparison.json), [baseline reference validation](baseline-validation.json), [database table inventory](database-tables.json) and [documentation check log](docs-check.log).

## 1. Scope and method

The scan enumerated **all 6,513 tracked repository paths** and read **2,020 documentation/instruction files** (16.1 MB), plus 65 evidence/configuration files. Documentation includes Markdown, text, supported HTML documentation, and Codex agent TOML instructions; generated site/application bundles, binary design assets and source code are distinguished from authored documentation.

The documentation inventory covers:

| Family | Files | Treatment |
| --- | ---: | --- |
| Numbered canonical `docs/` architecture | 204 | Check current authority, generated provenance and critical factual claims |
| Other `docs/` documents and HTML | 392 | Apply existing migration rules; review claimed-current facts |
| `project/` design and imported document inputs | 1,001 | Scan and preserve provenance; do not treat prototypes as runtime proof |
| `platform/` super-app strategy and instruction packs | 207 | Separate future/platform scope from workshop MVP |
| `tools/` documentation and prompt/spec packs | 88 | Check instruction scope, actual plans and references |
| `app/` guides and store metadata | 33 | Check development/current-state instructions; retain required store copies |
| `audits/` | 26 | Separate imported audit application and reports from product authority |
| `legacy/` | 22 | Scope to feature quarry/legacy runtime; no blanket application of workshop conventions |
| All other root, hidden instruction, site and project-control documents | 47 | Check entrypoints and repository-wide authority |

All text was scanned for classification, duplicate content, local links and candidate claims. Critical architecture, security, setup, baseline and release claims were then checked against actual code, manifests, CI, independently constructed Fastify routes, migrated PostgreSQL catalogs and focused current tests. The remaining per-file contextual reviews are listed rather than portrayed as completed semantic verification of every imported design specification or generic third-party prompt example.

The audit used an exported snapshot under `snapshot/` for the documentation checker because `tools/docs/check.mjs` calls the generator and can write files. It did not create a Git worktree. No tracked repository source, tests, lockfiles, baseline decisions or documentation were changed; final repository status is clean. Focused tests use the existing harness's disposable `salis_auto_test` database; the API smoke script creates local demo records in `salis_dev`.

## 2. Baselines used for comparison

**Architecture authority:** `docs/14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md`, `docs/00_DOCUMENT_CONTROL/SOURCE_OF_TRUTH_MAP.md`, accepted root-runtime resolution in `docs/unification/ARCHITECTURE_DECISIONS.md`, and the implementation under `app/`, `server/`, `packages/contract/`. Earlier OPEN decisions in the unification log are superseded by later accepted entries in that same file; they are not unresolved merely because a lexical scan sees OPEN.

**Product/MVP authority:** Approved-labelled PRD `SA-REQ-PRD-001` and SRS `SA-REQ-SRS-001` in `docs/requirements/`, plus `project-control/REQUIREMENTS_BASELINE.json` and its human sign-off package. The JSON assigns all **93 FR-SYS identifiers** across **13 domain units**. This is an imported Phase-1 baseline, not a separate recently countersigned MVP acceptance decision. The owner countersignature and RC decision are **PENDING**. Existing Approved labels must be preserved as source history; they do not establish that later provider/native/scope changes were approved.

**Target material:** `platform/super-app/`, historical design bundles, imported SlClNe instructions and legacy quarry documents do not automatically extend the workshop MVP. Their intended architectural and product contributions need explicit linkage and owner decisions.

| Concern | Baseline/current documentation | Implementation and evidence | Required reconciliation |
| --- | --- | --- | --- |
| Canonical product | Workshop SPA/API/shared contract | React 18, Vite 6, Node 22 pin, Fastify 5, Drizzle, PostgreSQL 16 used in this environment | Remove competing current no-server and obsolete-stack descriptions |
| Developer database | PGlite default/fallback stated in several guides and ADR-002 | `DATABASE_URL` required; `db/client.ts` uses postgres-js; no PGlite dependency or fallback | Superseding ADR and executable setup correction |
| Session transport | ADR-005 says both tokens delivered via httpOnly cookies | Access token is bearer/in-memory; refresh defaults to body/localStorage, optional httpOnly refresh cookie | Separate actual access and refresh transports; qualify accepted intent |
| Payments/messaging | PRD requires Stripe and names Twilio | Current adapters are Moyasar and Unifonic; SMTP for email | Versioned provider substitution decision, or implementation work if the owner retains original requirements |
| ZATCA | PRD describes OAuth2 authentication | Fatoora client builds Basic authorization from CSID token/secret; configurable off/mock/live environments | Correct technical specification and separate provider/legal acceptance from mock test success |
| Phase-1 channels | PRD excludes native iOS/Android until Phase 2 | Capacitor/native/store artifacts and mobile work exist | Mark optional/Phase2 work or approve a scope amendment; do not infer release acceptance |
| Product completion | Baseline package says zero blockers | `BLOCKERS.json`: one BLK-013 encompassing four screens | Explicit owner inclusion/deferral and current readiness evidence |
| Super-app, insurance and loans | Wider repository includes future strategy and newer functionality | Code and documents exist in different scopes | Itemize which additions are MVP commitments, later phases or independent products |
| Retention/performance/compliance | Target durations and outcomes are stated | No production telemetry, counsel acceptance or complete retention-enforcement evidence established here | Separate targets from observed/implemented/approved status |

The four NO_BACKEND entries are **F-202 Emerging-Technologies**, **F-203 NextGen-Technologies**, **F-045 Quality-Control**, and **D-WorkflowBuilder**. F-045 is a separate screen from the implemented workshop QC workflow; its registry flag must not be generalized into a claim that workshop QC is absent. Whether these four screens belong in the MVP is a product decision, not a documentation inference.

## 3. Verification results

| Check executed during this audit | Outcome | What it establishes |
| --- | --- | --- |
| `node tools/docs/check.mjs` in exported snapshot | PASS; 565 Markdown documents, 3,165 internal links, 199 Mermaid blocks, 37/37 required documents | Existing generator consistency and the checker's defined scope; not semantic or runtime parity |
| Documentation extractor tests | 15 passed, zero failed/skipped | Current extractor tests pass; they do not catch D01/D02 |
| App RBAC, live-login component, finance-money, route-smoke | 3,142 passed in four files | Focused app behavior/dependencies; route smoke is not browser/live-API certification |
| Server auth, isolation, SOD, RBAC parity, ledger invariants | 98 passed in five files | Selected database-backed auth, tenancy and financial behavior |
| Server schema parity and Fatoora client | 18 passed in two files | Active schema parity and client behavior against test/mocked dependencies |
| Server refresh-cookie | 13 passed in one file | Optional refresh-cookie contract |
| Recheck of previously reported app failures | 80 passed in five files | Selected Arabic/source ratchets, route shells, finance report wiring and inventory screen failures are not reproduced at this HEAD |
| Existing `verify:api` script | 32 checks passed | Local real API: readiness, login, refresh, seeded reads, invoice issue/payment, workflow transitions and RBAC refusal |
| Fastify route registry comparison | 97 documented paths unregistered; at least 109 registered paths omitted | Generated API registry is semantically incorrect despite docs check PASS |
| Migrated PostgreSQL catalog | 181 active model tables plus 39 retained retired tables; 174 active + 39 retired RLS tables, all 213 FORCEd | Physical inventory differs from generator's accumulated SQL text inventory |

Total fresh Vitest validation: **3,351 passed, zero failed/skipped, 17 executed test files**. Counts come from the current runners' JSON files, not from parsed `it()` titles or describe-group totals. Full app/server suites, browser E2E/golden paths, device/store builds, external live-provider contracts and production operations were not rerun. Prior onboarding established build/typecheck readiness, but those earlier results are not new full-suite release certification.

The dated 2026-10-03 certification report remains historical evidence. It should not be edited to remove failures that genuinely occurred then. Add a new commit-scoped validation record for current results.

## 4. Confirmed findings and specific required changes

### D01 — P0: generated API surface includes nonexistent routes and misses real routes

`tools/docs/lib/extract-api.mjs` expands the history template for **every collection**. `server/src/routes/history.ts` actually calls `registerOne` for **jobs and estimates only**. `app.hasRoute` independently rejects **97 generated history endpoints**. Examples include `/api/v1/customers/:id/history` and `/api/v1/accounting/coa/:id/history`.

The extractor enumerates top-level `routes/*.ts` and `auth/routes.ts`, so real auth submodule/helper routes and collection variants are missed. The runtime comparison validated **109 omitted method/path pairs**, including `/api/v1/auth/2fa`, biometric credentials and other route families. The constructed instance exposes **at least 1,007 validated distinct routes** across GET/POST/PUT/PATCH/DELETE, excluding framework HEAD/OPTIONS. This is the current development configuration, not a guarantee of every feature-flagged deployment surface.

Fix the extractor, model and runtime-parity tests first. Regenerate API registry, endpoint references, requirements links, capability/domain docs and readiness/coverage totals afterward. The current 995/764/231 endpoint figures must not be reused as authoritative runtime coverage percentages. Evidence: `registry-routes-not-registered.json`, `validated-runtime-route-comparison.json`, `runtime-route-tree.txt` and `runtime.mts`.

### D02 — P0: final migrated schema and accumulated SQL-text evidence are conflated

The active TypeScript model correctly contains **181 tables**. The physical database contains **220** because migration `0064_retire_ns_overlap.sql` preserves **39 `*_ns_retired` tables**. This is intentional preservation, not missing active entities.

The security extractor reports **210 RLS/FORCE entries** and retains **36 old table names that no longer exist**. The actual catalog has **174 active RLS tables plus 39 retired RLS tables**, all FORCEd. All 172 model-identified tenant-scoped tables are represented as covered in the existing model; this audit does not establish an RLS bypass. It establishes inaccurate inventory semantics.

Likewise, the relationship registry says **190 declared relationship edges**, while PostgreSQL contains **250 active FK constraints plus 39 retired constraints**. Edge counts and constraint counts are not interchangeable, especially for composite keys. Reconcile SQL-only keys and final names, publish separate active/retired and edge/constraint measures, and validate coverage using the actual final schema. Do not replace 190 with 250 without correcting definitions.

Affected upstream files: security and relationship extractors, model, parity tests and checker. Downstream data/security/diagram/requirements/readiness files are individually enumerated in the plan.

### D03 — P0: baseline trace existence is overstated; owner scope acceptance is still pending

All 93 FR identifiers are assigned to domain units and all referenced capability IDs exist. However, two baseline test references do not exist:

- `server/tests/parts-auto-reorder.test.ts`, in `BL-PRD-5.9-INVENTORY`.
- `server/tests/customer-portal-feeds.test.ts`, in `BL-PRD-5.13-PORTALS`.

`decidePr15()` currently checks non-empty capability/role/test arrays and disposition labels, without checking referenced files or requirement-level acceptance. Its separate PENDING-owner caveat is appropriate and must remain. “Traced” currently means populated domain-level references, not complete requirement-level passing evidence.

Update `REQUIREMENTS_BASELINE.json`, its sign-off document, PR-15 validation and the source-of-truth map. Add a Phase1 MVP scope/acceptance document and an FR-by-FR acceptance matrix. Do not manufacture a countersignature or reinterpret proposed accepted gaps as an owner decision.

### D04 — P0: current release/baseline registers contradict one another

`RELEASE_GATES.json` is **7 PASS / 0 FAIL / 7 UNCHECKABLE**, dated 2026-10-04. Its RB-01/RB-02 prose still quotes zero open blockers, while `BLOCKERS.json` has **one open HIGH BLK-013 covering four screens**. The requirements sign-off package also claims zero blocking gaps and quotes an older 14/0/0 run.

The scope/severity distinction matters: HIGH is outside the ratified P0/P1 mapping, so BLK-013 alone does not prove RB-01 or RB-02 should FAIL. The false zero-blocker evidence and overall release inference must nevertheless be corrected. Keep separate release-gate grades, product/MVP blockers and owner-approved exclusions.

The generated readiness document currently says **10/15**, whereas dated certification reports describe earlier 13/15 states. Both can be valid in their dated context. Refresh current registers via their owning tools and preserve historical snapshots. A 23/23 golden-path result dated 2026-09-26 does not establish that the current HEAD passes those paths.

### D05 — P0/P1: competing current architecture and onboarding documents are obsolete

The numbered master architecture still lists Zustand, 64 RLS tables, 52 collections, 131 explicit endpoints, 103/164 relationships, one transition table among eighteen lifecycles and roughly two-thirds fixture-backed screens. It says no FK ADR exists even though **ADR-009 is ACCEPTED**, and says metrics are not configured despite implemented metrics code. Some figures are subset claims, which the existing stale-total checker intentionally does not flag.

`docs/MASTER_ARCHITECTURE.md` says there is no server; `app/README.md` says real database/auth/API work is not yet built. Those statements conflict with the tested API. `MASTER_SRS.md` is a dated draft with obsolete selector/stack facts but is promoted as unusually trustworthy by agent instructions.

Rewrite current architecture and app entrypoint, preserve useful historic rationale, and replace competing current MASTER documents with explicit historical/canonical pointers. Fix `tools/docs/generators/architecture.mjs`: generated C4 material also contains hard-coded outdated stack facts.

### D06 — P0/P1: executable development guidance and auth ADRs disagree with runtime

Confirmed corrections include:

- Real PostgreSQL is required for backend/test work; `server/package.json` and `db/client.ts` provide no PGlite fallback. The frontend can still use mock fixtures without a server.
- `.nvmrc` pins Node22; current app dependency manifests use Vite6 and React18.
- `VITE_API_URL` selects the repository and live session mode. The deployment guide incorrectly describes `VITE_API_BASE_URL` as the selector; several other guides already warn correctly that it is dead. Review context before editing each mention.
- `server/scripts/set-demo-passwords.ts` and `db:seed:passwords` exist; `app/.env.example` incorrectly says no setup step can assign demo passwords.
- Access bearer tokens live in memory; refresh tokens default to response-body/localStorage, with an optional httpOnly refresh cookie. ADR-005 incorrectly describes both as cookies.
- `db:seed` is not idempotent against an already seeded database; onboarding reproduced this and uses an existence guard. Setup guides need an explicit safe first-seed rule.

Correct executable guides and write superseding/qualifying ADRs, preserving old accepted records as dated decisions. The complete plan names each guide candidate and distinguishes dead-variable warnings from erroneous commands.

### D07 — P0/P1: security and publishable claims exceed demonstrated controls

Six SOD pairs are **declared**; the security module lists unobservable supplier-payment approval, journal approval and payroll approval counterparts. The current security architecture and `VERIFIED_CLAIMS.md` describe six enforced pairs without that qualification. Green SOD tests verify actual implemented cases, not every declared pair.

ADR-012 says payroll posting writes no journal entry, but `server/src/routes/payroll.ts` now calls `postOnce` inside the posting flow. Its approval policy remains proposed and must not be decided by this audit. Some non-enforcement reasons in source comments still say HR/payroll do not exist; treat these as follow-up implementation-comment cleanup, not evidence that the approval control has shipped.

The marketing claims register also says every row carries organization and branch and offers unconditional signed/cleared invoice phrasing. Actual tables, optional provider modes and unimplemented counterpart controls do not support those universal statements. Its customer-signature-before-repair wording needs a specific enforcement test, not a reference to self-approval/QC rules. Revalidate approved public wording before publishing; code behavior, legal acceptance and provider activation are separate.

### D08 — P0/P1: implementation/provider/channel changes are not reconciled with Phase1 intent

Stripe/Twilio requirements versus Moyasar/Unifonic adapters, Fatoora OAuth2 prose versus CSID Basic auth, native/store work versus Phase1 native exclusions, and four unfinished screens versus zero-blocker sign-off need controlled change records. Provider availability must be represented as implemented/mock/configured/live-verified independently.

The plan proposes `ADR_015_PROVIDER_SUBSTITUTION.md` and `MVP_SCOPE_AND_ACCEPTANCE.md`, plus controlled PRD/SRS amendments and owner action updates. If the owner keeps the original provider requirements, implementation work rather than prose replacement remains necessary. Future wallet/super-app material must be visibly TARGET/scoped and not counted as approved workshop MVP acceptance.

### D09 — P1: commercial/legal/NFR targets are presented more strongly than available evidence

PRD market/workshop counts, penalty assertions and outcome KPIs have no verified primary evidence established in the repository audit. The sign-off package repeats some assertions while separately listing unsourced market figures as a gap. Apply `RESEARCH_REQUIRED` and label projected targets rather than promoting them to observed facts.

Retention durations, RPO/RTO/availability/performance targets, hosting region and external/legal sufficiency need dated operational or owner/counsel evidence. Code inspection does not establish all stated retention policies are scheduled/enforced. Add an implementation-status retention document and keep `LEGAL_REVIEW_REQUIRED.md` and owner actions synchronized. This finding is about evidence and documentation, not a legal determination.

### D10 — P1: repository instructions send agents to stale authorities or empty plans

Both `.claude/agents/salis.md` and `.codex/agents/salis.toml` describe React19/68 tables/424 capabilities and claim broad `project-control/*.json`/MASTER-document ownership by `build-registry.mjs`. Actual ownership includes hand-authored baselines, sign-offs, risks and generated outputs from other tools.

`.codex/AGENTS.md` supplements a root `AGENTS.md` that does not exist. Imported SlClNe skills describe a single package and relative-only imports. `tools/opencode/AGENTS.md` points to `specs/001-remaining-portals/plan.md`, which is **byte-identical to its plan template**, including `[FEATURE]` and `[DATE]`. A populated spec exists, so the missing plan is a real instruction problem, not proof that the feature spec is absent.

Create concise root authority/setup instructions, update both client agent copies, correct imported skill assumptions and populate or clearly archive the empty plan. Keep separately scoped Next.js instructions for `sites/salisco-next/site/`; those do not govern the workshop SPA.

### D11 — P1: generated flags, parsed test counts and run evidence need separate meanings

The current docs checker inventories `.md`/`.json` under `docs/`, not HTML, root guides or hidden instructions. It verifies byte consistency, links and defined warning checks, not present-tense architecture truth. PASS is compatible with D01/D02 and register contradictions.

The test registry's 4,900 cases are static parsed titles, not an executed parameterized test total; the selected four app files alone execute 3,142 cases. Screen-content/tablet/Arabic flags are registry/tool evidence, not a new current browser run. `STATUS.json` has 435 registered screens, 302 dataBacked, four noBackend and 407 Arabic-verified, with product/reference/external denominators that need explicit scope.

Add commit/config/run provenance, validate reference existence, separate static linkage from behavioral coverage and distinguish missing vs failed vs skipped vs unrun. Stable ratchet baselines must not be reset or called factually wrong merely because their timestamps are old.

### D12 — P2/P3: duplicate authority and incomplete migration/classification remain

The repository already has an explicit migration map, but many `MOVE`/`KEEP` dispositions assume accuracy that is contradicted by current PGlite/setup facts. This audit expands that into per-file review work: **157 MOVE, nine MERGE, one SPLIT, six UPDATE, two pending REGENERATE, 16 ARCHIVE and 170 KEEP** dispositions among the inherited scanned documentation; one REGENERATE pointer is already marked done. These are policy-backlog counts, not verified stale-file counts.

Exact-content duplicates: **13 groups, 28 files**. Most are intentional iOS/Android/locale metadata or client skill companions. Do not delete them automatically. One group is the empty live-plan/template problem in D10. `project/2/prd.md` is approximately **99% character-similar** to the current PRD but has broken references; preserve it as imported design history, with a current-baseline pointer in its index.

Overlapping MASTER architecture/SRS/test/release documents and hand-maintained HTML diagrams need single current authorities, preserved rationale and inbound-link redirects. Add a repository-wide scoped documentation map, revalidate migration rules, and update the generated registry/index after reviewing each file. No broad deletion or relocation is authorized by a duplicate hash alone.

### D13 — P2: confirmed broken references outside the current docs checker

The broader scanner found 57 candidates in nine files. **47 missing-file links are confirmed across four files**:

| File | Broken references | Required change |
| --- | ---: | --- |
| `audits/README.md` | 14 | Replace absent source-repository document links with valid current equivalents or explicitly record unavailable imports |
| `project/2/prd.md` | 30 | Preserve historical copy and provide canonical PRD pointer; do not invent the missing local document hierarchy |
| `sites/salisco-next/design/HANDOFF.md` | 2 | Use `../site` and `../site/README.md` |
| `tools/opencode/specs/001-remaining-portals/checklists/requirements.md` | 1 | Use `../spec.md` |

The other ten hits are generic prompt/tutorial/regex examples rather than established product navigation defects. They remain candidates; no fake defects were created to inflate the count. The checker should extend scope or a separate scoped link check should cover real repository instructions and entrypoints.

## 5. Prioritized execution sequence

Priorities below describe the documentation program, not the existing product defect severity mapping.

| Priority | Files | Work package | Completion evidence |
| --- | ---: | --- | --- |
| P0 | 24 | Repair API/security extraction and PR-15 reference validation; reconcile current release evidence and MVP/provider decisions; correct current architecture/setup/security claims | Runtime and final-schema parity tests; valid acceptance references; truthful current registers; explicit pending owner decisions |
| P1 | 179 | Regenerate affected outputs, refresh scoped current evidence, supersede wrong auth/dev ADRs, repair root/agent guidance | Reviewed generated diff; fresh commit-scoped evidence; executable setup; no competing current authority |
| P2 | 105 | Review targeted inherited claims, duplicate companions, subproject boundaries, broken links and migration rules | Contextual review recorded for each named file; redirect/source ownership and live links |
| P3 | 288 | Complete remaining inherited documentation migration reviews | Per-file keep/move/merge/archive outcome, preserved historical provenance and repaired inbound links |

Dependencies and owner gates:

1. Fix **D01/D02 generator semantics** and corresponding tests. Changing generated Markdown first is wasted work and would be overwritten.
2. Validate **D03 baseline references** and produce FR/NFR-level acceptance records. Keep business requirement approval distinct from implementation coverage.
3. Reconcile **D04 release evidence** and **D08 owner scope/provider choices**. Independent technical/docs work can proceed while owner decisions remain pending; no agent may accept RC scope on the owner's behalf.
4. Regenerate and review all named downstream outputs. Correct authored architecture/security/setup facts and add superseding ADRs.
5. Resolve duplicates/classification/links and complete the inherited migration review. Directory-only targets in the existing migration map require selecting a collision-free survivor filename during review, before any move; the plan does not pretend that unresolved naming is already decided.

The CSV/JSON names every file, including all generated downstream outputs and review-only documents, with required changes and confidence. Missing proposed documents are named exactly. Existing historical evidence is retained rather than rewritten to match today's results.

## 6. Acceptance criteria for the documentation update program

- Every documented API method/path is registered in the selected runtime configuration, and every registered path is represented or explicitly excluded with a reason. Feature flags and framework HEAD/OPTIONS are handled consistently.
- Active versus retired tables, final RLS/FORCE coverage and FK edge/constraint counts reconcile to migrated PostgreSQL evidence; no accumulation of obsolete renamed names.
- Every MVP requirement has an explicit scope/disposition and valid acceptance evidence; absent files and unrun tests cannot satisfy a verification claim.
- Current readiness, blockers and release-gate inputs refer to the same commit/scope/configuration; pending owner acceptance stays pending until actually decided.
- Current architecture, auth transport, database/runtime setup and provider documentation agree with code; intended departures are marked TARGET or captured as pending amendments.
- One current authority exists per subject. Generated documents name their owner/generator; historical documents and imported prototypes do not issue active implementation instructions.
- All confirmed repository navigation links resolve. Required companion/store copies remain intact and synchronized.
- Final checks preserve their underlying exit status and explicit executed/failed/skipped/unrun counts. Passing generation alone is not reported as product or legal certification.

## 7. Remaining uncertainty

The focused current tests and API smoke succeeded. They do not resolve full-suite/browser/device/provider/production acceptance. Owner approval, commercial claims, legal sufficiency, hosting commitments, retained-table handling policy and exact MVP dispositions cannot be established by a repository scan alone. Each is a named action in the plan rather than an assumed approval or a fabricated completion claim.
