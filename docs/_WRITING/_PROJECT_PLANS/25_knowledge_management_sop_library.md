# 25 — Knowledge Management & SOP Library

## 1. Principles

1. Write it down once, link to it forever.
2. Owners are named; orphan documents are deleted.
3. Searchability over taxonomy purity.
4. Decisions are documented as decisions, not as notes.
5. Process exists to enable; if a process slows the right answer, the process changes.

## 2. Knowledge architecture

```
Workspace (Notion / Confluence)
  ├── 01_Company                 (mission, values, OKRs, plans index)
  ├── 02_Product                 (specs, ADRs, telemetry, glossary)
  ├── 03_Engineering             (runbooks, on-call, infrastructure)
  ├── 04_Sales                   (battlecards, playbooks, pricing)
  ├── 05_Marketing               (campaigns, calendar, brand)
  ├── 06_Customer Success        (playbooks, health, training)
  ├── 07_Operations              (SOPs, RACI, vendor master)
  ├── 08_Finance                 (close, AR/AP, tax, treasury)
  ├── 09_People                  (handbook, policies, onboarding)
  ├── 10_Legal & Compliance      (policies, contracts, register)
  ├── 11_Field Manuals           (Arabic/English customer-facing)
  └── 99_Archive                 (versioned, time-stamped)
```

## 3. Document types

- **Plan.** Strategic intent + tactics + KPIs (this entire `_PROJECT_PLANS/` set).
- **Spec / PRD.** Product features with acceptance criteria.
- **ADR.** Architecture Decision Record — chosen, alternative, rationale, status.
- **SOP.** Standard Operating Procedure — repeatable task with steps and owners.
- **Runbook.** On-call action for a specific alert or scenario.
- **Playbook.** Sales / CS / marketing motion with sequenced steps.
- **Policy.** Rule + scope + owner + review cadence.
- **Reference.** Domain knowledge — taxonomies, glossaries.
- **Note.** Meeting / decision capture; promoted to higher type if it survives 30 days of use.

## 4. SOP library

Each SOP follows a template:
- Purpose
- Trigger
- Owner
- Inputs
- Steps (numbered)
- Outputs
- Linked references
- Last reviewed / next review
- Change log

Initial SOP set (50+ at launch):

**Sales & Marketing**
- Inbound lead handling
- Outbound prospecting sequence
- Demo prep
- Pricing exception approval
- Contract send via DocuSign
- Welcome email + WhatsApp
- Press inquiry

**Customer Success**
- Onboarding day 0 / day 1 / week 1 / day 30
- Health score recalibration
- Renewal play (T-90 to T-7)
- Expansion play
- Cancellation play

**Finance**
- Monthly close
- Bank reconciliation
- AR follow-up
- AP approval
- VAT preparation
- ZATCA reconciliation
- Annual Zakat preparation
- Expense report approval

**Engineering & Ops**
- Deploy to staging
- Deploy to production
- Hotfix
- Rollback
- ZATCA failure runbook
- Database restore drill
- Incident declaration (Sev-1)
- Postmortem authoring

**People**
- Hire requisition
- Offer letter generation
- Onboarding day 1
- Equipment ordering
- Probation review
- Offboarding

**Compliance**
- PDPL subject access request
- PDPL data erasure request
- Data classification review
- Vendor risk assessment
- Penetration-test cycle
- Annual access review

**Operations**
- Vendor onboarding
- Renewal review
- Procurement > SAR 50K approval
- Travel approval
- Office incident

## 5. Decision logs

A single workspace page per decision:
- Title (verb-first)
- Date
- Decider
- Context (1 paragraph)
- Options considered
- Decision
- Consequences (intended + risks)
- Status (proposed / decided / superseded)

Cross-linked from any plan or spec that depends on the decision.

## 6. Meeting hygiene

- Every recurring meeting has a doc with agenda + last-time decisions + open items
- Every meeting ends with: decisions, action items (owner + date), next-step doc references
- Quarterly cull: any meeting without decisions for 6 weeks is reviewed

## 7. Ownership and lifecycle

- Every document has an owner field
- Owners are notified at the document's review date
- 90 days past review = soft-archive prompt
- Soft-archived 30 days = move to 99_Archive

## 8. Search and findability

- Workspace-wide search
- Required tags: type, owner, status, last-reviewed
- Internal taxonomy of topics maintained by Ops
- "Front door" pages per team

## 9. Permissions

- Default open within company
- Restricted: HR (compensation, performance), Legal (active matters), Security (incident details), Finance (account credentials, banking)
- Anything customer-data-touching follows PDPL
- External sharing: link with expiry + watermark

## 10. Internal AI use policy

- LLM-assisted drafting permitted with disclosure
- LLM-generated text reviewed by a human before publishing
- No customer PII pasted into external LLMs (only into approved internal endpoints)
- No source code with secrets pasted into external LLMs
- Logs retained for audit

## 11. External knowledge surfaces

- Public help center (plan 14)
- Public API reference
- Public ZATCA / VAT guides
- Public-facing changelog (M+15)

## 12. KPIs

| KPI | Target |
|---|---|
| % SOPs with named owner + review date | 100% |
| % SOPs reviewed within cadence | >= 90% |
| Search-resolution rate (employees find what they need) | >= 80% per survey |
| Decision-log adoption | >= 1 per material decision |
| Archive purity (soft-archived docs cleaned) | 100% quarterly |
| Onboarding time-to-productivity | < 30 days (knowledge gap is a top cause if longer) |
