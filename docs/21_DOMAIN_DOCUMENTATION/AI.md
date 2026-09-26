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

**Status:** GENERATED · **Capability:** CAP-AI · **Sources as of:** 2026-09-26

## Purpose and scope

This domain serves the objective **OBJ-THROUGHPUT** (Increase workshop throughput). It comprises 19 screens, 42 API endpoints and 1 entities, gated by the `ai`, `aiadmin` permission modules.


## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `conversations` | 16 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `conversations` | `org_id` | `organizations` | mandatory | FK |
| `conversations` | `branch_id` | `branches` | optional | **convention only** |
| `conversations` | `user_id` | `users` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/agents` | ai:v | generated | — | 1 |
| GET | `/api/v1/ai/agents/:id` | ai:v | generated | — | **0** |
| GET | `/api/v1/ai/agents/:id/history` | ai:v | explicit | — | **0** |
| GET | `/api/v1/ai/agents/export` | ai:x | generated | — | **0** |
| GET | `/api/v1/ai/automation/rules` | aiadmin:v | generated | — | 1 |
| POST | `/api/v1/ai/automation/rules` | aiadmin:c | generated | — | 1 |
| DELETE | `/api/v1/ai/automation/rules/:id` | aiadmin:d | generated | — | **0** |
| GET | `/api/v1/ai/automation/rules/:id` | aiadmin:v | generated | — | **0** |
| PATCH | `/api/v1/ai/automation/rules/:id` | aiadmin:e | generated | — | **0** |
| GET | `/api/v1/ai/automation/rules/:id/history` | aiadmin:v | explicit | — | **0** |
| POST | `/api/v1/ai/automation/rules/bulk-delete` | aiadmin:d | generated | — | **0** |
| POST | `/api/v1/ai/automation/rules/bulk-update` | aiadmin:e | generated | — | **0** |
| GET | `/api/v1/ai/automation/rules/export` | aiadmin:x | generated | — | **0** |
| GET | `/api/v1/ai/automation/runs` | aiadmin:v | generated | — | 1 |
| GET | `/api/v1/ai/automation/runs/:id` | aiadmin:v | generated | — | **0** |
| GET | `/api/v1/ai/automation/runs/:id/history` | aiadmin:v | explicit | — | **0** |
| GET | `/api/v1/ai/automation/runs/export` | aiadmin:x | generated | — | **0** |
| GET | `/api/v1/ai/automation/summary` | ai:v | explicit | — | 1 |
| POST | `/api/v1/ai/chat` | ai:c | explicit | — | 1 |
| GET | `/api/v1/ai/conversations` | ai:v | generated | — | 1 |
| GET | `/api/v1/ai/conversations/:id` | ai:v | generated | — | **0** |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v | explicit | — | **0** |
| GET | `/api/v1/ai/conversations/:id/messages` | ai:v | explicit | — | **0** |
| GET | `/api/v1/ai/conversations/export` | ai:x | generated | — | **0** |
| GET | `/api/v1/ai/damage/jobs/:id` | ai:v | explicit | — | **0** |
| POST | `/api/v1/ai/damage/jobs/:id/assess` | ai:c | explicit | — | **0** |
| GET | `/api/v1/ai/fraud/review` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/model-settings` | aiadmin:v | explicit | — | 1 |
| PUT | `/api/v1/ai/model-settings` | aiadmin:e | explicit | — | 1 |
| GET | `/api/v1/ai/prompts` | ai:v | generated | — | 1 |
| POST | `/api/v1/ai/prompts` | ai:c | generated | — | 1 |
| DELETE | `/api/v1/ai/prompts/:id` | ai:d | generated | — | **0** |
| GET | `/api/v1/ai/prompts/:id` | ai:v | generated | — | **0** |
| PATCH | `/api/v1/ai/prompts/:id` | ai:e | generated | — | **0** |
| GET | `/api/v1/ai/prompts/:id/history` | ai:v | explicit | — | **0** |
| POST | `/api/v1/ai/prompts/bulk-delete` | ai:d | generated | — | **0** |
| POST | `/api/v1/ai/prompts/bulk-update` | ai:e | generated | — | **0** |
| GET | `/api/v1/ai/prompts/export` | ai:x | generated | — | **0** |
| GET | `/api/v1/ai/reports/usage-summary` | ai:v | explicit | — | 1 |
| GET | `/api/v1/ai/service-advisor/vehicles/:id` | ai:v | explicit | — | **0** |
| POST | `/api/v1/ai/service-advisor/vehicles/:id/recommend` | ai:c | explicit | — | **0** |
| GET | `/api/v1/ai/status` | ai:v | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `AI_PROMPT_TRANSITIONS` (ai)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> published
  draft --> archived
  published --> archived
```

### `AUTOMATION_RULE_TRANSITIONS` (ai)

**Declared transition table** — 4 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> enabled
  draft --> archived
  enabled --> disabled
  disabled --> enabled
  disabled --> archived
```

### `automationRunStatus` (ai)

**State set only** — states: `succeeded`, `failed`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AgentDashboard | `/agent-dashboard` | app | yes | yes | yes | yes | verified | yes |
| D-AgentRegistry | `/agent-registry` | app | yes | yes | yes | yes | verified | yes |
| D-AI-Automation | `/ai-automation` | app | yes | yes | yes | yes | verified | yes |
| D-AI-Chatbot | `/ai-chatbot` | app | yes | yes | — | yes | verified | yes |
| D-AI-Chatbot-Assistant | `/ai-chatbot-assistant` | app | yes | yes | — | yes | verified | yes |
| D-AI-Service-Advisor | `/ai-service-advisor` | app | yes | yes | yes | yes | verified | yes |
| D-AIAnalytics | `/aianalytics` | app | yes | yes | yes | yes | verified | yes |
| D-AIAssistant | `/aiassistant` | app | yes | yes | — | — | verified | yes |
| D-AutomationRules | `/automation-rules` | app | yes | yes | yes | yes | verified | yes |
| D-ConversationHistory | `/conversation-history` | app | yes | yes | yes | yes | verified | yes |
| D-KnowledgeBase | `/knowledge-base` | app | yes | yes | yes | yes | verified | yes |
| D-ML-Fraud-Detection | `/ml-fraud-detection` | app | yes | yes | yes | yes | verified | yes |
| D-ModelSettings | `/model-settings` | app | yes | yes | yes | — | verified | yes |
| D-Neural-Network-Prediction | `/neural-network-prediction` | app | **mock** | — | — | yes | verified | yes |
| D-PromptLibrary | `/prompt-library` | app | yes | yes | yes | yes | verified | yes |
| D-Smart-Damage-Assessment | `/smart-damage-assessment` | app | yes | yes | yes | yes | verified | yes |
| D-Voice-Command-Interface | `/voice-command-interface` | app | yes | yes | yes | — | verified | yes |
| D-Voice-Commands | `/voice-commands` | app | yes | yes | yes | yes | verified | yes |
| D-WorkflowBuilder | `/workflow-builder` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **1 of 19 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **28 of 42 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **1 lifecycle (`automationRunStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **2 of 3 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **1 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/ai.ts`, `server/src/routes/ai-reports.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
