# Expanded categories for the Salis documentation backlog

All **704 files** from the audit plan are put into **14 categories** and **100 subcategories**. Each file has exactly one primary subject and one subcategory; problem and action tags may overlap.

**Totals:** 704 files = 24 P0 + 190 P1 + 202 P2 + 288 P3. Confirmed and downstream work: 230 files; contextual review: 474. Existing files: 693; proposed new: 11.

## 1. Primary subject categories

| ID | Category | Files | Repair task |
| --- | --- | ---: | --- |
| 01 | MVP scope, requirements and acceptance | 29 | DOC-03 — MVP scope and acceptance |
| 02 | Architecture, diagrams and decisions | 95 | DOC-04 — Architecture and decisions |
| 03 | API contracts and external integrations | 54 | DOC-05 — APIs and integrations |
| 04 | Database, relationships and integrity | 16 | DOC-06 — Database and integrity |
| 05 | Security, authentication and privacy | 18 | DOC-07 — Security and privacy |
| 06 | Testing, release readiness and evidence | 24 | DOC-16 — Testing and release evidence |
| 07 | Development setup, deployment and operations | 33 | DOC-08 — Setup and operations |
| 08 | UI/UX, Arabic, accessibility and mobile | 13 | DOC-09 — UI, Arabic and accessibility |
| 09 | Agent instructions and repository entrypoints | 21 | DOC-10 — Agent instructions |
| 10 | Commercial, marketing and legal claims | 62 | DOC-11 — Commercial and legal claims |
| 11 | Project governance, ownership and delivery | 69 | DOC-12 — Governance and delivery |
| 12 | Documentation governance, migration and history | 51 | DOC-13 — Documentation migration |
| 13 | User guides, training and published resources | 184 | DOC-14 — Guides and training |
| 14 | Business domains, processes and workflows | 35 | DOC-15 — Business workflows |
| | **Total** | **704** | |

## 2. Problem categories (finding tags)

A tag on a contextual-review file is a reason to inspect it, not proof the defect exists there. A tag on a generated output marks an upstream dependency.

| Finding | Problem category |
| --- | --- |
| D01 | Incorrect generated API inventory |
| D02 | Incorrect final-schema/security inventory |
| D03 | Incomplete requirements/acceptance evidence |
| D04 | Conflicting or stale release evidence |
| D05 | Outdated architecture and product status |
| D06 | Incorrect setup or runtime guidance |
| D07 | Overstated security controls |
| D08 | Unreconciled MVP/provider/channel scope |
| D09 | Unsupported commercial/legal/NFR claims |
| D10 | Stale or incomplete agent instructions |
| D11 | Verification and coverage semantics |
| D12 | Duplicate authority or unclear document lifecycle |
| D13 | Broken references |

## 3. Action tags

Repair generator/model · Strengthen verification · Add/update verification · Regenerate derived output · Rebuild exported output · Create missing document/check · Reconcile owner/sign-off record · Reconcile requirements baseline · Repair references · Synchronize companions · Merge overlapping authority · Preserve/archive historical context · Classify historical/exported material · Review in context · Rewrite current guidance · Correct factual statements · Clarify scope · Update current document · Reconcile evidence or instructions

## 4. Evidence tiers

- **Confirmed finding:** directly supported by the audit.
- **Derived-output follow-up:** regenerate and review after the generator or owner evidence is corrected; do not hand-edit.
- **Contextual review:** inspect before deciding to retain, rewrite, merge, move or archive.
- Proposed acceptance/ADR documents are drafts, not owner approvals.

## 5. Recommended workstreams

| Workstream | Main subjects | Sequence |
| --- | --- | --- |
| Evidence/tooling repair | API, database, security extraction; release/test semantics | Fix upstream semantics and add parity checks before regeneration |
| MVP and owner decisions | Requirements, provider choices, Phase 1 channels, acceptance/sign-off | Record proposed versus accepted decisions and valid test references |
| Current engineering guidance | Architecture, auth, setup, operations and agent instructions | Correct current facts and supersede conflicting historical decisions |
| Generated/published views | API/data/domain catalogs, diagrams, training HTML | Regenerate from reviewed source and verify exports; rebuilding does not publish |
| Inherited-document cleanup | Historical imports, duplicates, migration and broken references | Review individually, preserve rationale/provenance and repair inbound links |

## 6. How files are assigned (classification rules)

**Exact files first:** requirements baseline, sign-off, MASTER_SRS, PRD, SRS → 01; `VERIFIED_CLAIMS.md`, `LEGAL_REVIEW_REQUIRED.md` → 10; `.agents/`, `.claude/`, `.codex/`, `tools/opencode/`, `AGENTS.md`, `README.md`, `app/README.md` → 09; `project/` → 12; `platform/` → 02; `sites/salisauto/resources/` → 13; other `sites/` → 09; `audits/` → 12; `.github/` → 06; `tools/docs/` by extractor (API → 03, security → 05, relationships → 04, release → 06, architecture → 02, tests → 06, other → 12).

**Numbered `docs/` sections:**

| Section | Category | Subcategory |
| --- | --- | --- |
| `00_DOCUMENT_CONTROL` | 12 | Authority, index and document lifecycle |
| `01_EXECUTIVE_STRATEGY` | 10 | Strategy and positioning |
| `02_MARKET_BUSINESS_RESEARCH` | 10 | Market research and sourcing |
| `03_PRINCE2_GOVERNANCE` | 11 | Owner decisions and project controls |
| `04_PROJECT_MANAGEMENT` | 11 | Status, risk and ownership |
| `05_PLANNING` | 11 | Roadmaps and dependencies |
| `06_AGILE_DELIVERY` | 11 | Delivery rules and definition of done |
| `07_BUSINESS_ANALYSIS` | 14 | Capabilities and business rules |
| `08_PRODUCT` | 01 | MVP inclusion and exclusions |
| `09_SYSTEM_ANALYSIS` | 01 | Requirement traceability and acceptance |
| `10_SCENARIOS_USE_CASES` | 14 | User journeys and use cases |
| `11_PROCESS_FLOW_MODELS` | 14 | Business and system processes |
| `12_UML_BPMN_MODELS` | 02 | Lifecycle and behavior models |
| `13_DATA_MODELING` | 04 | Entity and relationship catalogs |
| `14_SOLUTION_ARCHITECTURE` | 02 | Current and target architecture |
| `15_C4_ARCHITECTURE_DIAGRAMS` | 02 | C4 views |
| `16_SYSTEM_DESIGN` | 02 | Cross-cutting implementation design |
| `17_API_INTEGRATION` | 03 | API references and provider contracts |
| `18_DATABASE` | 04 | Physical schema and persistence |
| `19_SECURITY` | 05 | Authorization, isolation and security controls |
| `20_UI_UX_EXPERIENCE` | 08 | Screen states, Arabic and design system |
| `21_DOMAIN_DOCUMENTATION` | 14 | Per-domain documentation |
| `22_PORTALS_CHANNELS` | 08 | Portals and mobile channels |
| `23_BUSINESS_OPERATIONS` | 14 | Business operating procedures |
| `24_COMMERCIAL_FINANCIAL` | 10 | Pricing, forecasts and commercial assumptions |
| `25_SALES_MARKETING_CUSTOMER_SUCCESS` | 10 | Sales and customer-success claims |
| `26_LEGAL_COMPLIANCE` | 10 | Legal and regulatory evidence |
| `27_TESTING_VALIDATION` | 06 | Test strategy and coverage |
| `28_ITIL_SERVICE_MANAGEMENT` | 07 | Service operation and incident management |
| `29_OPERATIONS_DEVOPS` | 07 | Environment and operational runbooks |
| `30_RELEASE_CERTIFICATION` | 06 | Release certification and dated evidence |
| `31_ARCHITECTURE_DECISIONS` | 02 | Decision records and supersession |
| `32_METRICS_KPI_REPORTING` | 10 | Metrics definitions and outcome evidence |
| `33_MASTER_DIAGRAM_LIBRARY` | 02 | Versioned architecture and process diagrams |

**Other `docs/` folders:** `requirements` → 01; `developer` → 07; `enablement`, `training`, `user-documentation`, `customer`, `knowledge-base` → 13; `marketing`, `research`, `legal` → 10; `management`, `departments`, `project-management` → 11; `testing` → 06; `brand-kit` → 08; `mermaid`/`visualizations` and `system` are split by topic (data → 04, security → 05, integration → 03, operations → 07, other → 02).

## 7. Named files by category

The full per-file list (704 rows) is in `categorized-update-plan.csv/json` in the Codex workspace. These are the entries named explicitly in the audit:

### 01. MVP scope, requirements and acceptance (29 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P0 | `docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` | Approved requirements and scope sign-off | UPDATE SIGN-OFF PACKAGE |
| P0 | `docs/requirements/prd.md` | Approved requirements and scope sign-off | CONTROLLED AMENDMENT |
| P0 | `docs/requirements/srs.md` | Approved requirements and scope sign-off | CONTROLLED AMENDMENT |
| P0 | `project-control/REQUIREMENTS_BASELINE.json` | Approved requirements and scope sign-off | RECONCILE BASELINE |
| P1 | `docs/MASTER_SRS.md` | Approved requirements and scope sign-off | RECONCILE THEN ARCHIVE/POINTER |
| P2 | `project/2/prd.md` | Approved requirements and scope sign-off | LABEL HISTORICAL COPY |
| P0 | `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` (proposed) | MVP inclusion and exclusions | CREATE |
| P0 | `docs/09_SYSTEM_ANALYSIS/MVP_ACCEPTANCE_MATRIX.md` (proposed) | Requirement traceability and acceptance | CREATE |

### 02. Architecture, diagrams and decisions (95 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P0 | `docs/14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md` | Current and target architecture | REWRITE CURRENT FACTS |
| P2 | `platform/super-app/README.md` | Future super-app scope and product boundaries | CLARIFY TARGET PRODUCT BOUNDARY |
| P1 | `tools/docs/generators/architecture.mjs` | Generated architecture sources | FIX GENERATED ARCHITECTURE SOURCE |
| P1 | `docs/MASTER_ARCHITECTURE.md` | Overlapping architecture and lifecycle authorities | MERGE THEN POINTER |

### 03. API contracts and external integrations (54 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P0 | `tools/docs/lib/extract-api.mjs` | API extractor and runtime parity | FIX GENERATOR |
| P0 | `docs/31_ARCHITECTURE_DECISIONS/ADR_015_PROVIDER_SUBSTITUTION.md` (proposed) | Provider substitution decision | CREATE |

### 04. Database, relationships and integrity (16 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md` | Foreign-key decision and implementation progress | APPEND IMPLEMENTATION STATUS |
| P0 | `tools/docs/lib/extract-relationships.mjs` | Relationship extractor and constraint semantics | FIX GENERATOR |

### 05. Security, authentication and privacy (18 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P1 | `docs/16_SYSTEM_DESIGN/AUTH_TOKEN_TRANSPORT.md` (proposed) | Access and refresh-token transport | CREATE |
| P0 | `docs/19_SECURITY/SECURITY_ARCHITECTURE.md` | Authorization, isolation and security controls | CORRECT SECURITY CLAIMS |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_010_PLATFORM_TABLES_OUTSIDE_TENANT_RLS.md` | Security decisions and implementation progress | APPEND IMPLEMENTATION STATUS |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_014_TOKEN_TRANSPORT.md` (proposed) | Security decisions and implementation progress | CREATE |
| P0 | `tools/docs/lib/extract-security.mjs` | Security extractor and migrated-state parity | FIX GENERATOR |

### 06. Testing, release readiness and evidence (24 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P1 | `.github/workflows/ci.yml` | CI checks and audit enforcement | PLAN CHECK INTEGRATION |
| P0 | `tools/docs/tests/matching.test.mjs` | Documentation-tooling regression tests | EXTEND EXISTING TESTS |
| P0 | `tools/docs/tests/runtime-parity.test.mjs` (proposed) | Documentation-tooling regression tests | CREATE |
| P0 | `tools/docs/generators/release.mjs` | Readiness criteria and validation semantics | FIX READINESS DECISIONS |
| P1 | `docs/30_RELEASE_CERTIFICATION/CURRENT_VALIDATION_SUMMARY.md` (proposed) | Release certification and dated evidence | CREATE |
| P0 | `project-control/RELEASE_GATES.json` | Run evidence, gate results and test registries | REPLACE CURRENT EVIDENCE BY OWNER RUN |
| P1 | `project-control/FINDINGS.json` | Run evidence, gate results and test registries | RECONCILE REGISTER |
| P1 | `project-control/GOLDEN_PATHS.json` | Run evidence, gate results and test registries | REFRESH DATED EVIDENCE |
| P1 | `project-control/TEST_STATUS.json` | Run evidence, gate results and test registries | REBUILD VIA OWNER TOOL |

### 07. Development setup, deployment and operations (33 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P0 | `docs/developer/local-development.md` | Developer onboarding and troubleshooting | REWRITE SETUP |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_013_DEVELOPMENT_DATABASE.md` (proposed) | Development-database decision | CREATE |
| P0 | `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` | Environment and operational runbooks | CORRECT EXECUTABLE SETUP |
| P1 | `docs/29_OPERATIONS_DEVOPS/DATA_RETENTION_IMPLEMENTATION.md` (proposed) | Environment and operational runbooks | CREATE |
| P1 | `app/.env.example` | Executable local setup and runtime pins | CORRECT COMMENT |

### 08. UI/UX, Arabic, accessibility and mobile (13 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P1 | `docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md` | Portals and mobile channels | RECONCILE MVP AND EVIDENCE |
| P2 | `project-control/BASELINE.json` | UX ratchets and historical measurements | PRESERVE RATCHETS; CLARIFY EVIDENCE |

### 09. Agent instructions and repository entrypoints (21 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P0 | `app/README.md` | Agent conventions and entrypoints | UPDATE ENTRYPOINT |
| P1 | `.claude/agents/salis-db-guard.md` | Agent conventions and entrypoints | UPDATE AGENT INSTRUCTIONS |
| P1 | `.claude/agents/salis-gate-keeper.md` | Agent conventions and entrypoints | UPDATE AGENT INSTRUCTIONS |
| P1 | `.claude/agents/salis.md` | Agent conventions and entrypoints | UPDATE AGENT INSTRUCTIONS |
| P1 | `.codex/AGENTS.md` | Agent conventions and entrypoints | CORRECT INSTRUCTION POINTERS |
| P1 | `.codex/agents/salis-db-guard.toml` | Agent conventions and entrypoints | SYNC INSTRUCTION COMPANION |
| P1 | `.codex/agents/salis-gate-keeper.toml` | Agent conventions and entrypoints | SYNC INSTRUCTION COMPANION |
| P1 | `.codex/agents/salis.toml` | Agent conventions and entrypoints | SYNC INSTRUCTION COMPANION |
| P1 | `AGENTS.md` (proposed) | Agent conventions and entrypoints | CREATE |
| P1 | `README.md` | Agent conventions and entrypoints | CLARIFY ENTRYPOINT |
| P1 | `tools/opencode/AGENTS.md` | Agent conventions and entrypoints | CORRECT PLAN POINTER |
| P2 | `.agents/skills/SlClNe/SKILL.md` | Agent conventions and entrypoints | REGENERATE/ARCHIVE IMPORTED SKILL |
| P2 | `.claude/agents/salis-sprint-runner.md` | Agent conventions and entrypoints | REVIEW SPRINT INSTRUCTIONS |
| P2 | `.claude/ecc-tools.json` | Agent conventions and entrypoints | REFRESH REPOSITORY METADATA |
| P2 | `.claude/skills/SlClNe/SKILL.md` | Agent conventions and entrypoints | SYNC COMPANION |
| P2 | `.codex/agents/salis-sprint-runner.toml` | Agent conventions and entrypoints | SYNC INSTRUCTION COMPANION |
| P1 | `tools/opencode/specs/001-remaining-portals/plan.md` | Feature specifications and agent plan scaffolds | REPLACE EMPTY TEMPLATE |
| P2 | `tools/opencode/specs/001-remaining-portals/checklists/requirements.md` | Feature specifications and agent plan scaffolds | FIX LINK |
| P2 | `sites/salisco-next/design/HANDOFF.md` | Marketing-site handoff and scoped instructions | FIX LINKS |

### 10. Commercial, marketing and legal claims (62 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P0 | `VERIFIED_CLAIMS.md` | Approved public claims and owner/counsel decisions | RESTRICT APPROVED CLAIMS |
| P1 | `LEGAL_REVIEW_REQUIRED.md` | Approved public claims and owner/counsel decisions | RECONCILE OPEN ITEMS |

### 11. Project governance, ownership and delivery (69 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P0 | `project-control/BLOCKERS.json` | Blockers, dependencies, risks and delivery status | RECONCILE SCOPE |
| P1 | `project-control/RISK_REGISTER.json` | Blockers, dependencies, risks and delivery status | REVIEW REGISTER |
| P1 | `project-control/STATUS.json` | Blockers, dependencies, risks and delivery status | REFRESH VIA OWNER TOOL |
| P2 | `project-control/DEPENDENCIES.json` | Blockers, dependencies, risks and delivery status | REVIEW REGISTER |
| P0 | `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` | Owner decisions and project controls | ADD EXPLICIT OWNER DECISIONS |

### 12. Documentation governance, migration and history (51 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P1 | `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_REGISTRY.json` | Authority, index and document lifecycle | REGENERATE INVENTORY |
| P1 | `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_STANDARDS.md` | Authority, index and document lifecycle | EXTEND SCOPE RULES |
| P1 | `docs/00_DOCUMENT_CONTROL/SOURCE_OF_TRUTH_MAP.md` | Authority, index and document lifecycle | CORRECT AUTHORITIES |
| P2 | `docs/00_DOCUMENT_CONTROL/REPOSITORY_DOCUMENTATION_MAP.md` (proposed) | Authority, index and document lifecycle | CREATE |
| P0 | `tools/docs/check.mjs` | Generator ownership, inventory and quality checks | EXPAND VALIDATION |
| P0 | `tools/docs/lib/model.mjs` | Generator ownership, inventory and quality checks | CORRECT MODEL |
| P1 | `tools/docs/generators/control.mjs` | Generator ownership, inventory and quality checks | EXPAND INVENTORY AND STATUS |
| P1 | `tools/docs/lib/staleness.mjs` | Generator ownership, inventory and quality checks | REFINE EVIDENCE FRESHNESS |
| P2 | `tools/docs/lib/migration.mjs` | Generator ownership, inventory and quality checks | REVALIDATE DISPOSITIONS |
| P2 | `audits/README.md` | Imported audit material and missing source references | FIX 14 DEAD LINKS AND SCOPE |
| P2 | `project/handoff/README.md` | Imported design snapshots and duplicate baselines | SCOPE HISTORICAL DESIGN HANDOFF |
| P1 | `app/scripts/build-registry.mjs` | Repository documentation maintenance | CORRECT EVIDENCE LABELS |

### 13. User guides, training and published resources (184 files)

_No individually named entries; all rows are rule-derived (review or regeneration)._

### 14. Business domains, processes and workflows (35 files)

| Priority | File | Subcategory | Action |
| --- | --- | --- | --- |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_012_PAYROLL_POSTING_APPROVAL.md` | Payroll approval and ledger policy | UPDATE STATUS WITHOUT DECIDING |
