<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/domains.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/CAPABILITY_REGISTRY.json
       - project-control/API_REGISTRY.json
       - project-control/ENTITY_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - project-control/BUSINESS_RULES.json
       - project-control/MASTER_REGISTRY.json
-->

# Domain — Approvals, governance and compliance

**Status:** GENERATED · **Capability:** CAP-GOVERNANCE · **Sources as of:** 2026-12-14

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 8 screens, 72 API endpoints and 0 entities, gated by the `approvals`, `audit`, `compliance`, `quality`, `safety` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `approvals:vax` `audit:vx` `compliance:vcedax` `quality:vcedax` `safety:vcedax` |
| superadmin | platform | unlimited | `approvals:vx` `audit:vx` `compliance:v` `quality:v` `safety:v` |
| manager | branch | SAR 50,000 | `approvals:vax` `audit:vx` `compliance:vce` `quality:vce` `safety:vce` |
| advisor | branch | SAR 5,000 | `approvals:va` |
| qc | branch | may not approve | `quality:vce` |
| parts | branch | SAR 10,000 | `approvals:va` |
| accountant | all | SAR 25,000 | `approvals:vax` `audit:vx` |
| hr | all | SAR 15,000 | `approvals:va` `safety:v` |
| procurement | all | SAR 20,000 | `approvals:vax` |
| test | all | unlimited | `approvals:vcedax` `audit:vcedax` `compliance:vcedax` `quality:vcedax` `safety:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/approvals` | approvals:v | explicit | — | 3 |
| GET | `/api/v1/approvals/lines` | approvals:? | generated | — | 2 |
| GET | `/api/v1/approvals/lines/:id` | approvals:? | generated | — | 2 |
| GET | `/api/v1/approvals/lines/:id/history` | approvals:v | explicit | — | 1 |
| GET | `/api/v1/approvals/lines/export` | approvals:? | generated | — | 2 |
| GET | `/api/v1/audit-log` | audit:v | explicit | — | 7 |
| GET | `/api/v1/audit-log/export` | audit:x | explicit | — | 1 |
| GET | `/api/v1/compliance/obligations` | compliance:? | generated | — | 2 |
| POST | `/api/v1/compliance/obligations` | compliance:? | generated | — | 2 |
| DELETE | `/api/v1/compliance/obligations/:id` | compliance:? | generated | — | 2 |
| GET | `/api/v1/compliance/obligations/:id` | compliance:? | generated | — | 2 |
| PATCH | `/api/v1/compliance/obligations/:id` | compliance:? | generated | — | 2 |
| GET | `/api/v1/compliance/obligations/:id/history` | compliance:v | explicit | — | 1 |
| POST | `/api/v1/compliance/obligations/bulk-delete` | compliance:? | generated | — | 2 |
| POST | `/api/v1/compliance/obligations/bulk-update` | compliance:? | generated | — | 2 |
| GET | `/api/v1/compliance/obligations/export` | compliance:? | generated | — | 2 |
| GET | `/api/v1/compliance/summary` | compliance:v | explicit | — | 1 |
| GET | `/api/v1/environment/waste-disposals` | compliance:? | generated | — | 2 |
| POST | `/api/v1/environment/waste-disposals` | compliance:? | generated | — | 2 |
| DELETE | `/api/v1/environment/waste-disposals/:id` | compliance:? | generated | — | 1 |
| GET | `/api/v1/environment/waste-disposals/:id` | compliance:? | generated | — | 1 |
| PATCH | `/api/v1/environment/waste-disposals/:id` | compliance:? | generated | — | 1 |
| GET | `/api/v1/environment/waste-disposals/:id/history` | compliance:v | explicit | — | 1 |
| POST | `/api/v1/environment/waste-disposals/bulk-delete` | compliance:? | generated | — | 1 |
| POST | `/api/v1/environment/waste-disposals/bulk-update` | compliance:? | generated | — | 1 |
| GET | `/api/v1/environment/waste-disposals/export` | compliance:? | generated | — | 1 |
| POST | `/api/v1/pdpl/consent-records` | compliance:c | explicit | — | 1 |
| GET | `/api/v1/pdpl/consent-register` | compliance:v | explicit | — | 1 |
| GET | `/api/v1/pdpl/requests` | compliance:v | explicit | — | 1 |
| PATCH | `/api/v1/pdpl/requests/:id` | compliance:e | explicit | — | 1 |
| GET | `/api/v1/pdpl/settings` | compliance:v | explicit | — | 1 |
| PATCH | `/api/v1/pdpl/settings` | compliance:c | explicit | — | 1 |
| GET | `/api/v1/quality/calibration/equipment` | quality:? | generated | — | 1 |
| POST | `/api/v1/quality/calibration/equipment` | quality:? | generated | — | 2 |
| DELETE | `/api/v1/quality/calibration/equipment/:id` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/equipment/:id` | quality:? | generated | — | 1 |
| PATCH | `/api/v1/quality/calibration/equipment/:id` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/equipment/:id/history` | quality:v | explicit | — | 1 |
| POST | `/api/v1/quality/calibration/equipment/bulk-delete` | quality:? | generated | — | 1 |
| POST | `/api/v1/quality/calibration/equipment/bulk-update` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/equipment/export` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/records` | quality:? | generated | — | 1 |
| POST | `/api/v1/quality/calibration/records` | quality:? | generated | — | 2 |
| DELETE | `/api/v1/quality/calibration/records/:id` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/records/:id` | quality:? | generated | — | 1 |
| PATCH | `/api/v1/quality/calibration/records/:id` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/records/:id/history` | quality:v | explicit | — | 1 |
| POST | `/api/v1/quality/calibration/records/bulk-delete` | quality:? | generated | — | 1 |
| POST | `/api/v1/quality/calibration/records/bulk-update` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/records/export` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/calibration/status` | quality:v | explicit | — | 1 |
| GET | `/api/v1/quality/nonconformities` | quality:? | generated | — | 1 |
| POST | `/api/v1/quality/nonconformities` | quality:? | generated | — | 2 |
| DELETE | `/api/v1/quality/nonconformities/:id` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/nonconformities/:id` | quality:? | generated | — | 1 |
| PATCH | `/api/v1/quality/nonconformities/:id` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/nonconformities/:id/history` | quality:v | explicit | — | 1 |
| POST | `/api/v1/quality/nonconformities/bulk-delete` | quality:? | generated | — | 1 |
| POST | `/api/v1/quality/nonconformities/bulk-update` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/nonconformities/export` | quality:? | generated | — | 1 |
| GET | `/api/v1/quality/summary` | quality:v | explicit | — | 1 |
| GET | `/api/v1/safety/incidents` | safety:? | generated | — | 2 |
| POST | `/api/v1/safety/incidents` | safety:? | generated | — | 2 |
| DELETE | `/api/v1/safety/incidents/:id` | safety:? | generated | — | 1 |
| GET | `/api/v1/safety/incidents/:id` | safety:? | generated | — | 1 |
| PATCH | `/api/v1/safety/incidents/:id` | safety:? | generated | — | 1 |
| GET | `/api/v1/safety/incidents/:id/history` | safety:v | explicit | — | 1 |
| POST | `/api/v1/safety/incidents/bulk-delete` | safety:? | generated | — | 1 |
| POST | `/api/v1/safety/incidents/bulk-update` | safety:? | generated | — | 1 |
| GET | `/api/v1/safety/incidents/export` | safety:? | generated | — | 1 |
| GET | `/api/v1/safety/summary` | safety:v | explicit | — | 1 |
| GET | `/api/v1/zatca/chain/verify` | audit:v | explicit | — | 1 |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | GUARD | `packages/contract/src/rules/approvals.ts` |
| BR-APPROVALS-checkQcIndependence | A technician cannot pass QC on a repair they performed. | GUARD | `packages/contract/src/rules/approvals.ts` |
| BR-APPROVALS-checkSelfApproval | The approver must not be the submitter — the first and most-broken SOD pair, and the one that lets a single person move money on their own say-so. | GUARD | `packages/contract/src/rules/approvals.ts` |
| BR-APPROVALS-SOD_PAIRS | The declared conflicting-duty pairs, exposed so a screen can explain one. | CONSTANT | `packages/contract/src/rules/approvals.ts` |

## Lifecycles

### `COMPLIANCE_OBLIGATION_TRANSITIONS` (compliance)

**Declared transition table** — 4 states, 8 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  open --> in_progress
  open --> met
  open --> waived
  in_progress --> open
  in_progress --> met
  in_progress --> waived
  met --> open
  waived --> open
```

### `NONCONFORMITY_TRANSITIONS` (compliance)

**Declared transition table** — 5 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  raised --> investigating
  investigating --> action
  action --> verified
  action --> investigating
  verified --> closed
  verified --> action
```

### `WASTE_DISPOSAL_TRANSITIONS` (compliance)

**Declared transition table** — 4 states, 3 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending_collection --> collected
  pending_collection --> cancelled
  collected --> confirmed
```

### `SAFETY_INCIDENT_TRANSITIONS` (compliance)

**Declared transition table** — 4 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  reported --> investigating
  investigating --> actions
  actions --> closed
  actions --> investigating
```

### `CALIBRATION_EQUIPMENT_TRANSITIONS` (compliance)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> out_of_service
  active --> retired
  out_of_service --> active
  out_of_service --> retired
```

### `ZATCA_UNIT_STATUS_TRANSITIONS` (zatca-admin)

**Declared transition table** — 5 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  csr_generated --> compliance_issued
  csr_generated --> revoked
  compliance_issued --> compliance_checked
  compliance_issued --> revoked
  compliance_checked --> active
  compliance_checked --> revoked
  active --> revoked
```

### `ZATCA_SUBMISSION_STATUS_TRANSITIONS` (zatca-admin)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> done
  pending --> rejected
```


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-ApprovalInbox | `/approval-inbox` | app | data-backed | yes | yes | yes | verified | yes |
| D-AuditLog | `/audit-log` | app | data-backed | yes | yes | yes | verified | yes |
| F-182 | `/compliance-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-186 | `/safety-incidents` | app | data-backed | yes | yes | yes | verified | yes |
| F-187 | `/environmental-compliance` | app | data-backed | yes | yes | yes | verified | yes |
| F-188 | `/iso-quality-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-189 | `/equipment-calibration` | app | data-backed | yes | yes | yes | verified | yes |
| F-239 | `/privacy-requests` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

_None identified by the generated checks. That is not the same as none existing — the checks look for absent tests, absent states, unguarded lifecycles and unenforced integrity, and cannot see a rule that was never written down._

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/approvals.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/audit-log.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/approvals.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
