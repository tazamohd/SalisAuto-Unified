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

**Status:** GENERATED · **Capability:** CAP-AI · **Sources as of:** 2026-10-03

## Purpose and scope

This domain serves the objective **OBJ-THROUGHPUT** (Increase workshop throughput). It comprises 24 screens, 54 API endpoints and 1 entities, gated by the `ai`, `aiadmin` permission modules.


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
| GET | `/api/v1/ai/agents` | ai:v | generated | — | 1 |
| GET | `/api/v1/ai/agents/:id` | ai:v | generated | — | **0** |
| GET | `/api/v1/ai/agents/:id/history` | ai:v | explicit | — | **0** |
| GET | `/api/v1/ai/agents/export` | ai:x | generated | — | **0** |
| POST | `/api/v1/ai/assistant/actions/:id/confirm` | ai:v | explicit | — | 1 |
| POST | `/api/v1/ai/assistant/actions/:id/reject` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/assistant/threads` | ai:v | explicit | — | 1 |
| POST | `/api/v1/ai/assistant/threads` | ai:v | explicit | — | 2 |
| GET | `/api/v1/ai/assistant/threads/:id` | ai:v | explicit | — | 2 |
| POST | `/api/v1/ai/assistant/threads/:id/messages` | ai:v | explicit | — | 2 |
| GET | `/api/v1/ai/automation/rules` | aiadmin:v | explicit | — | 1 |
| POST | `/api/v1/ai/automation/rules` | aiadmin:c | explicit | — | 1 |
| DELETE | `/api/v1/ai/automation/rules/:id` | aiadmin:d | explicit | — | 1 |
| PATCH | `/api/v1/ai/automation/rules/:id` | aiadmin:e | explicit | — | 1 |
| POST | `/api/v1/ai/automation/rules/:id/test` | aiadmin:e | explicit | — | 1 |
| GET | `/api/v1/ai/automation/runs` | aiadmin:v | explicit | — | 1 |
| GET | `/api/v1/ai/conversations` | ai:v | generated | — | 1 |
| GET | `/api/v1/ai/conversations/:id` | ai:v | generated | — | **0** |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v | explicit | — | **0** |
| GET | `/api/v1/ai/conversations/export` | ai:x | generated | — | **0** |
| POST | `/api/v1/ai/explain` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/outputs` | aiadmin:v | explicit | — | 2 |
| GET | `/api/v1/ai/price-optimizer` | ai:v | generated | — | 1 |
| POST | `/api/v1/ai/price-optimizer` | ai:c | generated | — | 1 |
| DELETE | `/api/v1/ai/price-optimizer/:id` | ai:d | generated | — | **0** |
| GET | `/api/v1/ai/price-optimizer/:id` | ai:v | generated | — | **0** |
| PATCH | `/api/v1/ai/price-optimizer/:id` | ai:e | generated | — | **0** |
| GET | `/api/v1/ai/price-optimizer/:id/history` | ai:v | explicit | — | **0** |
| POST | `/api/v1/ai/price-optimizer/bulk-delete` | ai:d | generated | — | **0** |
| POST | `/api/v1/ai/price-optimizer/bulk-update` | ai:e | generated | — | **0** |
| GET | `/api/v1/ai/price-optimizer/export` | ai:x | generated | — | **0** |
| GET | `/api/v1/ai/reports/usage-summary` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/settings` | ai:v | explicit | — | 1 |
| PUT | `/api/v1/ai/settings` | aiadmin:e | explicit | — | 3 |
| GET | `/api/v1/ai/templates` | ai:v | explicit | — | 1 |
| POST | `/api/v1/ai/templates` | aiadmin:c | explicit | — | 2 |
| GET | `/api/v1/emerging/next-gen` | ai:v | generated | — | 1 |
| POST | `/api/v1/emerging/next-gen` | ai:c | generated | — | 1 |
| DELETE | `/api/v1/emerging/next-gen/:id` | ai:d | generated | — | **0** |
| GET | `/api/v1/emerging/next-gen/:id` | ai:v | generated | — | **0** |
| PATCH | `/api/v1/emerging/next-gen/:id` | ai:e | generated | — | **0** |
| GET | `/api/v1/emerging/next-gen/:id/history` | ai:v | explicit | — | **0** |
| POST | `/api/v1/emerging/next-gen/bulk-delete` | ai:d | generated | — | **0** |
| POST | `/api/v1/emerging/next-gen/bulk-update` | ai:e | generated | — | **0** |
| GET | `/api/v1/emerging/next-gen/export` | ai:x | generated | — | **0** |
| GET | `/api/v1/emerging/technologies` | ai:v | generated | — | 1 |
| POST | `/api/v1/emerging/technologies` | ai:c | generated | — | 1 |
| DELETE | `/api/v1/emerging/technologies/:id` | ai:d | generated | — | **0** |
| GET | `/api/v1/emerging/technologies/:id` | ai:v | generated | — | **0** |
| PATCH | `/api/v1/emerging/technologies/:id` | ai:e | generated | — | **0** |
| GET | `/api/v1/emerging/technologies/:id/history` | ai:v | explicit | — | **0** |
| POST | `/api/v1/emerging/technologies/bulk-delete` | ai:d | generated | — | **0** |
| POST | `/api/v1/emerging/technologies/bulk-update` | ai:e | generated | — | **0** |
| GET | `/api/v1/emerging/technologies/export` | ai:x | generated | — | **0** |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `pendingActionStatus` (ai)

**State set only** — states: `pending`, `confirmed`, `rejected`, `failed`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AgentDashboard | `/agent-dashboard` | app | yes | yes | yes | yes | verified | yes |
| D-AgentRegistry | `/agent-registry` | app | yes | yes | yes | yes | verified | yes |
| D-AI-Automation | `/ai-automation` | app | yes | yes | yes | yes | verified | yes |
| D-AIAnalytics | `/aianalytics` | app | yes | yes | yes | yes | verified | yes |
| D-AIAssistant | `/aiassistant` | app | yes | yes | yes | yes | verified | yes |
| D-AutomationRules | `/automation-rules` | app | yes | yes | yes | yes | verified | yes |
| D-ConversationHistory | `/conversation-history` | app | yes | yes | yes | yes | verified | yes |
| D-KnowledgeBase | `/knowledge-base` | app | yes | yes | yes | yes | verified | yes |
| D-ML-Fraud-Detection | `/ml-fraud-detection` | app | **mock** | — | — | — | verified | yes |
| D-ModelSettings | `/model-settings` | app | yes | yes | yes | yes | verified | yes |
| D-Neural-Network-Prediction | `/neural-network-prediction` | app | **mock** | — | — | — | verified | yes |
| D-PromptLibrary | `/prompt-library` | app | yes | yes | yes | yes | verified | yes |
| D-Voice-Command-Interface | `/voice-command-interface` | app | **mock** | — | — | yes | verified | yes |
| D-Voice-Commands | `/voice-commands` | app | **mock** | — | — | yes | verified | yes |
| D-WorkflowBuilder | `/workflow-builder` | app | yes | yes | yes | yes | verified | yes |
| F-067 | `/intelligent-price-optimizer` | app | yes | yes | yes | yes | verified | yes |
| F-202 | `/emerging-technologies` | app | yes | yes | yes | yes | verified | yes |
| F-203 | `/next-gen-technologies` | app | yes | yes | yes | yes | verified | yes |
| F-204 | `/io-t-dashboard` | app | **mock** | — | — | — | verified | yes |
| F-205 | `/edge-computing` | app | **mock** | — | — | — | verified | yes |
| F-206 | `/digital-twin-viewer` | app | **mock** | — | — | — | verified | yes |
| F-212 | `/smart-contracts` | app | **mock** | — | — | — | verified | yes |
| F-213 | `/quantum-computing` | app | **mock** | — | — | — | verified | yes |
| F-214 | `/sustainable-energy-monitoring` | app | **mock** | — | — | — | verified | yes |

## Known gaps in this domain

- **10 of 24 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **27 of 54 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **1 lifecycle (`pendingActionStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **1 of 2 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **10 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/ai.ts`, `server/src/routes/ai-reports.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
