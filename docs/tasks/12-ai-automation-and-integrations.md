# 12 — AI, automation & integrations

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

AI and voice capabilities, automation, device/OEM/agent status, integration vocabulary and provider evidence.

**16 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [LIVE-D05](12-ai-automation-and-integrations.md#live-d05) | P1 | Live-looking diagnostic and agent status conflicts with unavailable integrations |
| [LIVE-D06](12-ai-automation-and-integrations.md#live-d06) | P2 | Expired OEM license shown active |
| [API-011](12-ai-automation-and-integrations.md#api-011) | P1 | AI assistant |
| [API-012](12-ai-automation-and-integrations.md#api-012) | P1 | Prompt library |
| [API-013](12-ai-automation-and-integrations.md#api-013) | P1 | Model settings |
| [API-014](12-ai-automation-and-integrations.md#api-014) | P1 | Automation rules |
| [API-015](12-ai-automation-and-integrations.md#api-015) | P1 | AI automation |
| [API-016](12-ai-automation-and-integrations.md#api-016) | P1 | Damage assessment |
| [API-017](12-ai-automation-and-integrations.md#api-017) | P1 | Fraud assessment |
| [API-018](12-ai-automation-and-integrations.md#api-018) | P1 | Neural prediction |
| [API-019](12-ai-automation-and-integrations.md#api-019) | P1 | Voice commands |
| [API-020](12-ai-automation-and-integrations.md#api-020) | P1 | Voice interface |
| [API-027](12-ai-automation-and-integrations.md#api-027) | P2 | Integration status and 15-provider catalog |
| [API-042](12-ai-automation-and-integrations.md#api-042) | P2 | AI usage aggregation |
| [UNF-010](12-ai-automation-and-integrations.md#unf-010) | P1 | Establish provider evidence ledger and commercial-registry test coverage |
| [SAL-D3](12-ai-automation-and-integrations.md#sal-d3) | P1 | Define integration status vocabulary |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T17](02-engineering-ci-and-test-foundations.md#rem-t17) | 02 — Engineering, CI & test foundations |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |

## Full original task cards

### LIVE-D05

**Live-looking diagnostic and agent status conflicts with unavailable integrations**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18; SAL-PARITY; REM-T05; SAL-D3
- Source: LIVE §D05; FOCUSED SAL-10

- /obddiagnostics displays two streaming devices and readings, while also saying device commands are not exposed by API.
- /oemintegrations displays connected OEMs and active licenses.
- /agent-dashboard shows four active agents and 3,422 completed tasks; /agent-registry lists deployed agents and success rates.
- /system-integrations says live connection status cannot be determined in this build; /aiassistant cannot operate without API.
- Expected: prominently label these as demonstration readings/statuses and distinguish them from verified live connectivity.
- Priority: P1 for misleading operational status. These observations do not prove any device or agent is actually connected.

Acceptance: Label unverified OBD/OEM/agent readings and statuses as demo; live connected/streaming/deployed claims require real source evidence and truthful failure states. Focused SAL-10: No unqualified cross-page contradiction; fixture mode reports health unknown; live connected counts require current server evidence; licensed/configured counts are explicitly distinct.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>



### Source finding SAL-10 — Integration connection counts contradict (Medium)

- **Evidence/source:** `app/src/screens/admin/OEMIntegrations.tsx` counts configured `oemTools` as connected; `app/src/screens/crm/tasks-agents.tsx` counts live/sandbox integrations; `app/src/screens/admin/SystemIntegrations.tsx` requires live server health evidence. These are different datasets and semantics.
- **Fix:** Resolve D3. Prefer a shared Integration Center status model for runtime health. If licence configuration remains separate, rename counts to “licensed/configured” and show runtime health as “unknown” without API evidence. Never infer connected from active licence.
- **Files:** The three files above and their integration status types/data sources.
- **Owner/dependencies:** Integrations engineer; Product and Backend.
- **Acceptance:** No unqualified cross-page contradiction; fixture mode reports health unknown; live connected counts require current server evidence; licensed/configured counts are explicitly distinct.
- **Regression:** `SAL-10-licensed-is-not-connected` and `SAL-10-integration-health-uses-one-runtime-source`.

Regression lane mapping from source §9:

| SAL-10 | `SAL-10-licensed-is-not-connected`; `SAL-10-integration-health-uses-one-runtime-source` | Yes | Health evidence only | Status selector unit tests |

</details>

### LIVE-D06

**Expired OEM license shown active**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D06

- /oemintegrations: Nissan / Infiniti license expires **2026-11-02**, but displays active/connected on **2026-11-11**.
- Expected: expired or explicitly historical/demo state.
- Priority: P2.

Acceptance: Derive license status using expiry date with agreed timezone/date boundary; test before/on/after expiry and distinguish historical demo dates.

- [ ] Evidence and closure disposition recorded.

### API-011

**AI assistant**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /aiassistant. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-012

**Prompt library**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /prompt-library. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-013

**Model settings**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /model-settings. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-014

**Automation rules**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /automation-rules. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-015

**AI automation**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /ai-automation. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-016

**Damage assessment**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /smart-damage-assessment. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-017

**Fraud assessment**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /ml-fraud-detection. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-018

**Neural prediction**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /neural-network-prediction. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-019

**Voice commands**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /voice-commands. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-020

**Voice interface**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /voice-command-interface. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-027

**Integration status and 15-provider catalog**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /system-integrations; /integrations. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-042

**AI usage aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /aianalytics. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### UNF-010

**Establish provider evidence ledger and commercial-registry test coverage**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T18; REM-T17
- Source: UNFINISHED §3.1, 3.2, 3.3, 3.4, 3.5, 3.6 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Inventory actual registered adapters/ports and production evidence for each in-scope provider. Test commercial-registry configured behavior where supported and explicit GovAccessNotConfigured refusal otherwise. Separate readiness, legal approval and credential availability; create provider-specific child tasks only for authorized integrations.

- [ ] Evidence and closure disposition recorded.

### SAL-D3

**Define integration status vocabulary**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Decision / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-D3

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Approve explicit licensed/configured, sandbox, runtime connected and health unknown meanings; identify shared health source and freshness. Active licenses must not imply runtime connectivity.

- [ ] Evidence and closure disposition recorded.

