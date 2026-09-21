# Engineering Documentation Index

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-IDX-001 |
| Type | Normative |
| Owner | 24 Documentation |
| Generated | No — should be, see §5 |
| Last verified | 2026-09-05 against `7d83317a` |

> **Scope.** This indexes the **engineering** documentation set required for
> release. The full 208-document library — project management, training,
> marketing, management plans — is indexed separately in
> [documentation-index.md](99_ARCHIVE/documentation-index.md) (archived; the live index is [00_DOCUMENT_CONTROL/DOCS_INDEX.md](00_DOCUMENT_CONTROL/DOCS_INDEX.md)). The two do not overlap and
> neither supersedes the other.

---

## 1. How to read the status column

| Status | Meaning |
|--------|---------|
| **Present** | The document exists at the required path and was verified against the source at the commit above |
| **Elsewhere** | The content exists under a different path; the required path does not resolve |
| **Partial** | Exists, but with a stated gap recorded inside it |
| **Missing** | Does not exist |

A **Present** row is not a claim that the content is complete — every document
carries its own "Known gaps" section. It is a claim that the document exists,
names its source of truth, and was checked.

---

## 2. P0 — required for release

| # | Required path | Status | Actual location | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | `README.md` | Present | [`../README.md`](../README.md) | Repository root |
| 2 | `docs/DOCS_INDEX.md` | Present | this document | |
| 3 | `docs/MASTER_ARCHITECTURE.md` | Present | [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md) | |
| 4 | `docs/API.md` | Elsewhere | [17_API_INTEGRATION/API_OVERVIEW.md](17_API_INTEGRATION/API_OVERVIEW.md) | Generated from the routers; the hand-written `api.md` is archived |
| 4b | OpenAPI specification | **Missing** | — | No spec is generated from the contract |
| 5 | `docs/DATABASE.md` | Present | [DATABASE.md](DATABASE.md) | RLS, invariants, migrations |
| 6 | `docs/DATA_MODEL.md` | Present | [DATA_MODEL.md](DATA_MODEL.md) | 68 tables; hand-maintained, will drift |
| 7 | `docs/SECURITY.md` | Elsewhere | [system/security/](system/security/security-architecture.md) | Four documents, no single entry point |
| 8 | `docs/DEVELOPER_GUIDE.md` | Elsewhere | [development.md](development.md) | |
| 9 | `docs/TESTING.md` | Elsewhere | [MASTER_TEST_STRATEGY.md](MASTER_TEST_STRATEGY.md), [system/testing-strategy.md](system/testing-strategy.md) | Two documents, not reconciled |
| 10 | `docs/DEPLOYMENT.md` | Present | [DEPLOYMENT.md](DEPLOYMENT.md) | Frontend only; API has no manifest |
| 11 | `docs/OPERATIONS.md` | Present | [OPERATIONS.md](OPERATIONS.md) | Config, startup, runbook |
| 12 | `docs/BACKUP_RESTORE.md` | Present | [BACKUP_RESTORE.md](BACKUP_RESTORE.md) | Entry point; no drill recorded |
| 13 | `docs/DISASTER_RECOVERY.md` | Present | [DISASTER_RECOVERY.md](DISASTER_RECOVERY.md) | Entry point; RTO undemonstrated |

---

## 3. P1

| # | Required path | Status | Actual location | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | `docs/INTEGRATIONS.md` | Elsewhere | [system/integration/](system/integration/third-party-services.md) | Payment gateway, ZATCA, third-party — no entry point |
| 2 | `docs/DESIGN_SYSTEM.md` | Elsewhere | [components.md](components.md), [brand-guidelines.md](brand-guidelines.md), [knowledge-base/reference/design-system.md](knowledge-base/reference/design-system.md) | Three documents, no entry point |
| 3 | `docs/MOBILE_RESPONSIVE.md` | Present | [MOBILE_RESPONSIVE.md](MOBILE_RESPONSIVE.md) | Tablet band has no automated coverage |
| 4 | `docs/I18N_RTL.md` | Present | [I18N_RTL.md](I18N_RTL.md) | Both static gates documented |
| 5 | `docs/ARABIC_GLOSSARY.md` | **Missing** | — | Terms split between [`project/handoff/GLOSSARY.md`](../project/handoff/GLOSSARY.md) and [enablement/glossary.md](enablement/glossary.md), unreconciled |
| 6 | `docs/OBSERVABILITY.md` | Present | [OBSERVABILITY.md](OBSERVABILITY.md) | Logs and health only; no metrics, tracing or alerting |
| 7 | `docs/ERROR_HANDLING.md` | Present | [ERROR_HANDLING.md](ERROR_HANDLING.md) | Full taxonomy |
| 8 | `docs/NOTIFICATIONS.md` | Present | [NOTIFICATIONS.md](NOTIFICATIONS.md) | No messaging provider exists |
| 9 | `docs/FILES_STORAGE.md` | Present | [FILES_STORAGE.md](FILES_STORAGE.md) | No upload or object storage exists |
| 10 | `docs/AI_GOVERNANCE.md` | Present | [AI_GOVERNANCE.md](AI_GOVERNANCE.md) | No inference exists; constraints recorded ahead of the work |
| 11 | `docs/STATE_MACHINES.md` | Present | [STATE_MACHINES.md](STATE_MACHINES.md) | Only job stage has a declared transition table |
| 12 | `docs/ADR/*` | **Missing** | — | No architecture decision records exist anywhere |
| 13 | `docs/domains/*` | Partial | [domains.md](domains.md), [departments/](departments/workshop-operations.md) | Single file plus department docs; not the per-domain structure required |

---

## 4. Live and generated documents

Never mix live state into a normative document unless it is generated.

| Document | Generated | Source |
|----------|-----------|--------|
| Scope registry | Yes | `app/scripts/build-registry.mjs` → `project-control/MASTER_REGISTRY.json` |
| Status | Yes | `project-control/STATUS.json` |
| Blockers | Yes | `project-control/BLOCKERS.json` |
| Dependencies | Yes | `project-control/DEPENDENCIES.json` |
| Ownership | Yes | `project-control/OWNERSHIP.json` |
| Test status | Yes | `project-control/TEST_STATUS.json` |
| Security headers | Yes | `app/scripts/gen-headers.mjs` → `vercel.json` |
| [MASTER_GAP_REPORT.md](MASTER_GAP_REPORT.md) | No | Hand-maintained |
| [MASTER_SCOPE_REGISTRY.md](MASTER_SCOPE_REGISTRY.md) | No | Hand-maintained — a hand-written count that disagrees with the generated registry is wrong by definition |

---

## 5. Documentation automation — not built

The release plan requires a documentation registry and two npm scripts. None of
the three exists:

| Artifact | Status |
|----------|--------|
| `project-control/DOCUMENTATION_REGISTRY.json` | **Missing** |
| `npm run docs:generate` | **Missing** |
| `npm run docs:check` | **Missing** |

`docs:check` is meant to fail on: dirty generated docs, broken internal links,
missing P0 documents, stale generated timestamps, hardcoded capability totals
in normative documents, API docs drifting from the contract, RBAC docs drifting
from permissions, undocumented business rules, missing owners, and a VERIFIED
document whose source has changed.

Until it exists, **every status in this index is a point-in-time human
assertion, not a checked fact** — including the freshness of this index itself.
These three artifacts are JSON and JavaScript, outside the documentation lane's
Markdown-only remit, and need to be requested from the owning agent.

---

## 6. Highest-value documentation work remaining

In priority order, by what each unblocks rather than by effort:

1. **`docs:check`** — turns every row above from an assertion into a gate.
   Nothing else in this list stays true without it.
2. **Generated OpenAPI** — the API document is the one most likely to drift and
   the one clients depend on most.
3. **Generated `DATA_MODEL.md`** — 68 tables cannot be kept accurate by hand.
4. **ADR directory** — the codebase contains many decisions defended in code
   comments (RESTRICTIVE RLS policies, statement-level audit triggers, 404 for
   cross-tenant reads, refusing transports). Those arguments are currently
   recoverable only by reading source.
5. **Entry points for SECURITY, TESTING, INTEGRATIONS and DESIGN_SYSTEM** —
   the content exists; the required paths do not resolve.
6. **`ARABIC_GLOSSARY.md`** — reconcile the two competing glossaries.
7. **Per-domain documents** — purpose, actors, entities, lifecycle, rules,
   permissions, API, notifications, audit events, reports, golden paths,
   exceptions.
