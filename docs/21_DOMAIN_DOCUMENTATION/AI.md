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

# Domain — AI and automation

**Status:** GENERATED · **Capability:** CAP-AI · **Sources as of:** 2026-12-09

## Purpose and scope

This domain serves the objective **OBJ-THROUGHPUT** (Increase workshop throughput). It comprises 22 screens, 51 API endpoints and 1 entities, gated by the `ai`, `aiadmin` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `ai:vcedax` `aiadmin:vcedax` |
| superadmin | platform | unlimited | `ai:vcedax` `aiadmin:vcedax` |
| manager | branch | SAR 50,000 | `ai:vce` |
| advisor | branch | SAR 5,000 | `ai:v` |
| accountant | all | SAR 25,000 | `ai:v` |
| test | all | unlimited | `ai:vcedax` `aiadmin:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `conversations` | 14 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `conversations` | `org_id` | `organizations` | mandatory | FK |
| `conversations` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/agents` | ai:? | generated | — | 2 |
| GET | `/api/v1/ai/agents/:id` | ai:? | generated | — | 2 |
| GET | `/api/v1/ai/agents/:id/history` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/agents/export` | ai:? | generated | — | 2 |
| POST | `/api/v1/ai/assistant/actions/:id/confirm` | ai:v | explicit | yes | 2 |
| POST | `/api/v1/ai/assistant/actions/:id/reject` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/assistant/threads` | ai:v | explicit | — | 4 |
| POST | `/api/v1/ai/assistant/threads` | ai:v | explicit | — | 5 |
| GET | `/api/v1/ai/assistant/threads/:id` | ai:v | explicit | — | 4 |
| POST | `/api/v1/ai/assistant/threads/:id/messages` | ai:v | explicit | yes | 3 |
| GET | `/api/v1/ai/automation/rules` | aiadmin:v | explicit | — | 2 |
| POST | `/api/v1/ai/automation/rules` | aiadmin:c | explicit | — | 2 |
| DELETE | `/api/v1/ai/automation/rules/:id` | aiadmin:d | explicit | — | 2 |
| PATCH | `/api/v1/ai/automation/rules/:id` | aiadmin:e | explicit | — | 2 |
| POST | `/api/v1/ai/automation/rules/:id/test` | aiadmin:e | explicit | — | 1 |
| GET | `/api/v1/ai/automation/runs` | aiadmin:v | explicit | — | 1 |
| GET | `/api/v1/ai/conversations` | ai:? | generated | — | 2 |
| GET | `/api/v1/ai/conversations/:id` | ai:? | generated | — | 2 |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/conversations/export` | ai:? | generated | — | 2 |
| POST | `/api/v1/ai/explain` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/outputs` | aiadmin:v | explicit | — | 2 |
| GET | `/api/v1/ai/reports/usage-summary` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/settings` | ai:v | explicit | — | 1 |
| PUT | `/api/v1/ai/settings` | aiadmin:e | explicit | — | 4 |
| GET | `/api/v1/ai/templates` | ai:v | explicit | — | 3 |
| POST | `/api/v1/ai/templates` | aiadmin:c | explicit | — | 3 |
| GET | `/api/v1/emerging-technologies` | ai:? | generated | — | 1 |
| GET | `/api/v1/emerging-technologies/:id` | ai:? | generated | — | 1 |
| GET | `/api/v1/emerging-technologies/:id/history` | ai:v | explicit | — | **0** |
| GET | `/api/v1/emerging-technologies/export` | ai:? | generated | — | 1 |
| GET | `/api/v1/next-gen-technologies` | ai:? | generated | — | 1 |
| GET | `/api/v1/next-gen-technologies/:id` | ai:? | generated | — | 1 |
| GET | `/api/v1/next-gen-technologies/:id/history` | ai:v | explicit | — | **0** |
| GET | `/api/v1/next-gen-technologies/export` | ai:? | generated | — | 1 |
| GET | `/api/v1/workflow-builder` | aiadmin:? | generated | — | 5 |
| POST | `/api/v1/workflow-builder` | aiadmin:? | generated | — | 5 |
| GET | `/api/v1/workflow-builder/:id` | aiadmin:? | generated | — | 2 |
| PATCH | `/api/v1/workflow-builder/:id` | aiadmin:? | generated | — | 2 |
| GET | `/api/v1/workflow-builder/:id/history` | aiadmin:v | explicit | — | **0** |
| POST | `/api/v1/workflow-builder/bulk-update` | aiadmin:? | generated | — | **0** |
| GET | `/api/v1/workflow-builder/export` | aiadmin:? | generated | — | 2 |
| GET | `/api/v1/workflow-definitions` | ai:? | generated | — | 2 |
| POST | `/api/v1/workflow-definitions` | ai:? | generated | — | 2 |
| DELETE | `/api/v1/workflow-definitions/:id` | ai:? | generated | — | 1 |
| GET | `/api/v1/workflow-definitions/:id` | ai:? | generated | — | 1 |
| PATCH | `/api/v1/workflow-definitions/:id` | ai:? | generated | — | 1 |
| GET | `/api/v1/workflow-definitions/:id/history` | ai:v | explicit | — | **0** |
| POST | `/api/v1/workflow-definitions/bulk-delete` | ai:? | generated | — | **0** |
| POST | `/api/v1/workflow-definitions/bulk-update` | ai:? | generated | — | **0** |
| GET | `/api/v1/workflow-definitions/export` | ai:? | generated | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `WORKFLOW_TRANSITIONS` (workflow)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> active
  draft --> archived
  active --> draft
  active --> archived
```

### `pendingActionStatus` (ai)

**State set only** — states: `pending`, `confirmed`, `rejected`, `failed`. No transition table is declared; legal moves are whatever the route handlers check.

### `emergingTechStatus` (emerging)

**State set only** — states: `Production`, `Beta`, `Pilot`, `Research`. No transition table is declared; legal moves are whatever the route handlers check.

### `nextGenStatus` (emerging)

**State set only** — states: `In Progress`, `Planned`, `Research`. No transition table is declared; legal moves are whatever the route handlers check.

### `integrationStatus` (integration-center)

**State set only** — states: `not_connected`, `needs_credentials`, `sandbox`, `live`. No transition table is declared; legal moves are whatever the route handlers check.

### `workflowDefinitionStatus` (workflow-definition)

**State set only** — states: `Draft`, `Active`, `Archived`. No transition table is declared; legal moves are whatever the route handlers check.

### `workflowRunStatus` (workflow)

**State set only** — states: `running`, `approved`, `rejected`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AgentDashboard | `/agent-dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| D-AgentRegistry | `/agent-registry` | app | data-backed | yes | yes | yes | verified | yes |
| D-AI-Automation | `/ai-automation` | app | data-backed | yes | yes | yes | verified | yes |
| D-AIAnalytics | `/aianalytics` | app | data-backed | yes | yes | yes | verified | yes |
| D-AIAssistant | `/aiassistant` | app | data-backed | yes | yes | yes | verified | yes |
| D-AutomationRules | `/automation-rules` | app | data-backed | yes | yes | yes | verified | yes |
| D-ConversationHistory | `/conversation-history` | app | data-backed | yes | yes | yes | verified | yes |
| D-KnowledgeBase | `/knowledge-base` | app | data-backed | yes | yes | yes | verified | yes |
| D-ML-Fraud-Detection | `/ml-fraud-detection` | app | external dependency | — | — | yes | verified | yes |
| D-ModelSettings | `/model-settings` | app | data-backed | yes | yes | yes | verified | yes |
| D-Neural-Network-Prediction | `/neural-network-prediction` | app | external dependency | — | — | yes | verified | yes |
| D-PromptLibrary | `/prompt-library` | app | data-backed | yes | yes | yes | verified | yes |
| D-Voice-Command-Interface | `/voice-command-interface` | app | external dependency | — | — | yes | verified | yes |
| D-Voice-Commands | `/voice-commands` | app | external dependency | — | — | yes | verified | yes |
| D-WorkflowBuilder | `/workflow-builder` | app | data-backed | yes | yes | yes | verified | yes |
| F-202 | `/emerging-technologies` | app | data-backed | yes | yes | yes | verified | yes |
| F-203 | `/next-gen-technologies` | app | data-backed | yes | yes | yes | verified | yes |
| F-204 | `/io-t-dashboard` | app | external dependency | — | — | — | verified | yes |
| F-205 | `/edge-computing` | app | external dependency | — | — | — | verified | yes |
| F-206 | `/digital-twin-viewer` | app | external dependency | — | — | — | verified | yes |
| F-209 | `/ar-overlay` | app | external dependency | — | — | — | verified | yes |
| F-213 | `/quantum-computing` | app | external dependency | — | — | — | verified | yes |

## Known gaps in this domain

- **7 of 51 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **6 lifecycles (`pendingActionStatus`, `emergingTechStatus`, `nextGenStatus`, `integrationStatus`, `workflowDefinitionStatus`, `workflowRunStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **1 of 2 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **9 of 22 screens declare no error state**, and 9 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/ai.ts`, `server/src/routes/ai-reports.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
