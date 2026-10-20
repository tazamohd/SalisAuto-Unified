# Microsoft Subscription Utilization Plan - 2026-10-07

Purpose: use the user's Microsoft subscription to reduce SALIS delivery cost, improve coordination, and move heavy work out of the main Codex lane.

## Current Constraint

Exact Microsoft license is not verified in this repo session. Do not assume whether it is Microsoft 365 Personal, Family, Premium, Business Basic, Business Standard, Business Premium, Copilot Pro/Premium, or Azure/Visual Studio credit until the account/subscriptions page is checked by the user or a Microsoft connector is connected.

## First Check

Ask the user to verify:

```text
Microsoft account type:
Plan name:
Is the user the subscription owner:
Copilot label shown at bottom of Microsoft 365 home:
OneDrive storage available:
Outlook mailbox/calendar available:
Teams available:
SharePoint available:
Azure subscription/credit available:
Copilot Studio/agents available:
```

## Best Use Cases For SALIS

### 1. OneDrive / SharePoint Evidence Vault

Use for:
- release evidence snapshots
- PDFs, screenshots, videos, test reports
- legal/commercial workpacks
- pilot onboarding documents

Command/prompt handoff:

```text
Create a SALIS MVP Evidence Vault folder structure in OneDrive/SharePoint:
00_Control
01_Release_Gates
02_Test_Reports
03_Golden_Paths
04_Security_RLS_RBAC
05_Provider_Evidence
06_Legal_Commercial
07_Pilot_Onboarding
08_Media_Screenshots
Keep raw secrets out of files. Link evidence back into project-control.
```

Model options:
- Fast: `gpt-6-luna` for folder/index drafting.
- Strong: `gpt-6.1-sol` for evidence taxonomy and traceability.

### 2. Outlook Calendar And Reminders

Use for:
- Riyadh daily execution board
- 2-hour blocker follow-ups
- legal/vendor review reminders
- weekly go/no-go reviews

Command/prompt handoff:

```text
Create recurring SALIS MVP calendar blocks:
Daily 09:00 Riyadh - Execution board
Daily 13:00 Riyadh - Blocker/file conflict check
Daily 18:00 Riyadh - Evidence closeout
Sunday/Wednesday 17:00 Riyadh - Business/legal/vendor review
Thursday 16:00 Riyadh - Go/no-go risk review
```

Model options:
- Fast: `gpt-6-luna` for schedule text.
- Strong: `gpt-6.1-sol` for dependency-aware agenda.

### 3. Teams / Loop / Planner Work Board

Use for:
- sprint 0-9 visible board
- assigned agent packets
- human approvals
- blocked/external owner tracking

Command/prompt handoff:

```text
Convert project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md into a Microsoft Planner/Loop board with columns:
Ready
Running
Needs Review
Blocked External
Evidence Attached
Done
Each card must include owner, files, commands, model options, evidence, and next trigger.
```

Model options:
- Fast: `gpt-6-luna` for card extraction.
- Strong: `gpt-6.1-sol` for dependency ordering.

### 4. Microsoft 365 Copilot In Office Apps

Use for:
- Word: legal/commercial drafts, SOPs, support scripts
- Excel: blocker registers, cost/provider matrices, sprint burn-down
- PowerPoint: pilot/readiness deck
- Outlook: stakeholder updates and vendor emails

Important:
- For personal/family subscriptions, Microsoft says Copilot capabilities in Microsoft 365 apps depend on license and only the subscription owner may have full app Copilot.
- For business/work accounts, check the Copilot license label in Microsoft 365 home.

Model options:
- Fast: Microsoft Copilot for drafting first pass inside Office docs.
- Strong: Codex/Claude `gpt-6.1-sol` or `gpt-6-astra` for security/release correctness before claims.

### 5. Azure Credits / Azure Free Account

Use for:
- throwaway PostgreSQL test DB for RB-11/server-suite evidence
- staging proof-of-concept
- object storage test
- monitoring/logging POC

Guardrails:
- Set budget alerts and spending caps before creating resources.
- Do not put production secrets in trial resources.
- Use Azure only for isolated evidence/proof until production architecture is approved.

Model options:
- Fast: `gpt-6-luna` for cost/resource checklist.
- Strong: `gpt-6.1-sol` or `gpt-6-astra` for secure Azure DB/staging design.

### 6. Copilot Studio / Agents If Included

Use for:
- support triage assistant
- onboarding checklist assistant
- provider setup intake assistant
- internal SOP Q&A over approved docs

Guardrails:
- Do not connect it to secrets or raw customer data until PDPL/security review.
- Keep it grounded only on approved SharePoint/OneDrive evidence folders.

Model options:
- Fast: Microsoft Copilot/Copilot Studio for internal workflow prototypes.
- Strong: `gpt-6-astra` for privacy/security review.

## Immediate Next Tasks

### MS-01 - Verify Subscription

OWNER: User + `A11 Provider Intake`
FILES: this file, `project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`
PROMPT:
```text
Check Microsoft account subscriptions and report plan name, owner status, Copilot availability, OneDrive storage, Teams/SharePoint availability, Azure subscription/credit, and Copilot Studio access. Do not share passwords or secrets.
```
MODELS:
- Fast: `gpt-6-luna` for checklist.
- Strong: `gpt-6.1-sol` for mapping plan to SALIS delivery.

### MS-02 - Build Evidence Vault

OWNER: `A01 Evidence Control`
PROMPT:
```text
Create or propose SALIS MVP Evidence Vault folder structure in OneDrive/SharePoint and map each project-control evidence artifact to a folder and link field.
```
MODELS:
- Fast: `gpt-6-luna`
- Strong: `gpt-6.1-sol`

### MS-03 - Calendar And Board Automation

OWNER: `A00 Program Conductor`
PROMPT:
```text
Convert the SALIS daily cadence and sprint 0-9 task queue into Outlook/Planner/Loop entries. Every recurring block must have owner, agenda, required artifact, and next trigger.
```
MODELS:
- Fast: `gpt-6-luna`
- Strong: `gpt-6.1-sol`

### MS-04 - Azure RB-11 Test Environment Option

OWNER: `A03-RB11-db`, `A06 DevOps`
PROMPT:
```text
If Azure credit/subscription is available, design the lowest-cost isolated PostgreSQL test environment for SALIS server-suite evidence. Include owner/app roles, RLS enforcement, teardown, budget alert, and exact commands. Do not deploy until approved.
```
MODELS:
- Fast: `gpt-6-luna`
- Strong: `gpt-6.1-sol` or `gpt-6-astra`

