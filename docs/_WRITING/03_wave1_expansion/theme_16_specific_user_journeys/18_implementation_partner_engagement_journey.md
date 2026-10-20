# Implementation Partner Engagement Journey for Enterprise Customer Go-Live

## Executive Summary

An Implementation Partner (IP) is a professional-services firm that delivers enterprise SLIS-GMS implementations on SalisAuto's behalf — typically a 6-18 month engagement covering discovery, configuration, integration, data migration, training and hypercare. For a large fleet operator or a national chain, the IP is the customer's daily contact during the project; the IP's quality directly determines customer satisfaction. This document maps the SalisAuto IP engagement journey through one enterprise go-live: pre-sales involvement, contracting, project setup, discovery & design, build, test, cutover, hypercare, handover to support, and the lessons-learned cycle that feeds back to the partner program.

## Table of Contents

1. The Implementation Partner Role
2. Pre-Sales and Statement of Work
3. Project Setup
4. Discovery and Design
5. Build, Test and Cutover
6. Hypercare and Steady-State Handover
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Implementation Partner Role

The IP differs from a reseller (`17_reseller_onboarding_journey.md`) in scope:

- Reseller sells the license.
- Implementation Partner delivers the implementation.

A given firm can be both, but the roles are tracked separately because the skills, contracts and economics differ. IPs are paid by the customer (with SalisAuto's involvement on pricing guidance) for services; they do not earn license commission.

### IP profile

- 20-200 person professional-services firm.
- Practice areas: ERP / DMS / automotive vertical software.
- Methodology: defined SDLC; typically a hybrid of waterfall (discovery → design → build) and agile (build sprints).
- Geographic presence aligned to customer (KSA-based for KSA customers; PDPL implications).

### SalisAuto's role

- Validate IP capability before recommending to a customer.
- Provide reference implementation methodology and templates.
- Provide the Solutions Architecture support to the IP and customer.
- Govern the project (steering committee).
- Take ownership of the platform / product side of issues.

## 2. Pre-Sales and Statement of Work

### Pre-sales involvement

- SalisAuto sales identifies need for IP at discovery; introduces options based on segment and geography.
- Customer chooses IP (SalisAuto does not insist; if they have a preferred IP, we enable).
- IP joins late-stage sales meetings; sizes the work; submits draft Statement of Work (SoW).

### Sizing

A SLIS-GMS enterprise implementation typically:

- Discovery: 4-6 weeks.
- Design: 4-8 weeks.
- Build: 8-16 weeks.
- Test: 4-8 weeks.
- Cutover: 1-2 weeks.
- Hypercare: 4-8 weeks.
- Total: 6-12 months, sometimes longer for complex chains.
- Effort: 800-3000 person-days depending on complexity.

### SoW essentials

- Scope (locations, modules, integrations).
- Deliverables and acceptance.
- Assumptions and dependencies.
- Roles and responsibilities (RACI).
- Schedule with phase gates.
- Pricing (fixed or time-and-materials).
- Change-control process.
- Risk register.

### Tri-party governance

Customer + IP + SalisAuto define a governance model:

- Steering committee (monthly): exec sponsor each side.
- Program leads (weekly): customer PMO, IP PM, SalisAuto Customer Success Architect.
- Working teams (daily): functional and technical.

## 3. Project Setup

### Kick-off

A 2-day on-site kickoff:

- Day 1: customer needs and outcomes; project plan; governance.
- Day 2: technical architecture; integration map; data sources; risks.

### Environment provisioning

SalisAuto provides:

- Dev environment.
- Test environment.
- UAT environment.
- Pre-prod environment.
- Production (provisioned later).

The IP populates with configuration; data migration test runs in test/UAT.

### Tooling

- Shared project tracker (Jira / Linear).
- Shared documentation space (Confluence / Notion).
- Communication channel (Teams / Slack).
- Shared design figures.
- Risk register (live).

### Team

| Role | Customer | IP | SalisAuto |
|---|---|---|---|
| Exec sponsor | 1 | 1 | 1 |
| PM | 1 | 1 (lead) | 1 (CSA) |
| Solutions architect | - | 1 | 1 |
| Functional lead per module | 1-3 | 1-3 | 0-1 (advisory) |
| Technical / integration | 1 | 2-4 | 0-1 (advisory) |
| Trainer | - | 1-2 | 0-1 (TtT) |
| Change manager | 1 | 1 | - |

## 4. Discovery and Design

### Discovery

Discovery workshops by domain:

- Customer & vehicle data model.
- Operations: RTO lifecycle, bay scheduling, parts.
- Finance: invoicing, ZATCA, payments.
- HR & technicians: skills, time tracking.
- Telematics / fleet (if applicable).
- Reporting & analytics.

For each, current-state and future-state map; gap analysis; configuration decisions; integration touch-points.

### Design

A design package per module:

- Configuration design.
- Customisation needs (and SalisAuto's review).
- Integration sequence diagrams.
- Data migration strategy.
- Testing strategy.
- Training strategy.
- Cutover plan outline.

### SalisAuto review gates

The IP's design is reviewed by SalisAuto's Customer Success Architect at gate-meetings:

- Architecture review: do we support this? Better way?
- Integration review: are APIs being used correctly? Forward-compatible?
- Data migration review: schema mapped right? Quality acceptance?

Approval recorded; off-piste designs raised.

```
   Discovery  -- 4-6 wk
        |
        v
   Design    -- 4-8 wk
        |
        v
   Build     -- 8-16 wk (sprints of 2 weeks)
        |
        v
   Test      -- 4-8 wk
        |
        v
   Cutover  -- 1-2 wk
        |
        v
   Hypercare -- 4-8 wk
```

## 5. Build, Test and Cutover

### Build

- Configuration in dev environment, sprint demos every 2 weeks.
- Customer participates in demos; signs off on visible artefacts.
- Integration code written; CI/CD pipeline established.
- Data migration scripts iterated against test data.
- Training materials drafted.

### Test

- System integration testing (IP-owned).
- UAT (customer-owned, IP supports).
- Performance test (load model; SalisAuto provides reference).
- Cutover rehearsal — minimum 2 dry runs.

### Cutover

Cutover is the most-risky phase. Plan:

- T-30 days: cutover playbook finalised; freeze on customisation.
- T-14: final UAT sign-off.
- T-7: data freeze on legacy.
- T-3: dry-run final.
- T-1: data extracted from legacy.
- T0 (typically Thursday evening for Friday weekend recovery in KSA): cutover starts. Migration runs. Verification.
- T+1 (Friday): smoke tests; staff training refresh.
- T+2 (Saturday): light operations.
- T+3 (Sunday — first business day): full production.

### Cutover war room

- 24/7 staffed for 72 hours.
- Customer ops lead, IP PM, SalisAuto CSA, SalisAuto on-call SRE.
- Shared dashboard; incident log live.
- Pre-defined rollback criteria.

## 6. Hypercare and Steady-State Handover

### Hypercare

- 4-8 weeks of elevated support post-go-live.
- IP onsite at least the first 2 weeks.
- Daily standup customer + IP + SalisAuto.
- Issue triage SLA tighter than steady state.
- Adoption metrics tracked daily (logins, RTOs created, etc.).

### Exit criteria

- Adoption ≥ planned threshold.
- Open critical issues = 0.
- Open high issues ≤ 5.
- Customer signs hypercare exit.
- Handover document to steady-state support.

### Handover to support

- SalisAuto Customer Support takes over.
- IP remains available for change-request work (paid).
- IP-built artefacts (configuration, integrations, training material) are documented and SalisAuto-accessible.

### Project closure

- Lessons learned workshop.
- Customer NPS captured.
- IP performance scored (SalisAuto's IP scorecard).
- Case study drafted (with customer consent).
- Final invoice.

```
   Go-live  ->  Hypercare (4-8 wk)  ->  Handover to Support
                       |
                  Adoption tracked
                  Daily standup
                  Issues prioritised
```

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — National chain go-live.** A 28-workshop national chain engages an IP for a 10-month implementation. SalisAuto CSA paired with IP PM. Phased rollout: 4 pilot workshops in months 5-6, remaining 24 in months 7-10. Hypercare carried separately per wave. NPS at month 12 from chain leadership: 67. The IP wins a follow-on for the next 12 workshops the chain acquired.

**Use case 2 — Cutover war-room success.** A 12-bay fleet workshop's cutover hit a data-mapping issue 6 hours in (legacy data quality worse than test sample). War-room decision: extend the window 12 hours and clean data inline. Customer ops informed. Cutover finished Sunday 02:00 instead of Saturday 18:00. First business day ran smoothly. Rollback not needed.

**Use case 3 — IP underperformance corrected.** During build phase, IP's velocity slipped. Steering committee escalated. Root cause: a senior consultant rolled off the IP team without backfill. SalisAuto agreed to backfill with a senior SC for 4 weeks; IP added staff. Schedule slipped 3 weeks; customer informed early; trust preserved.

### Related topics

- `17_reseller_onboarding_journey.md` — Reseller channel.
- `19_integrator_journey.md` — Integrator deep technical work.
- `20_compliance_officer_audit_journey.md` — Compliance touchpoints during go-live.
- `theme_14_process_excellence/17_kpi_dashboard_design.md` — Adoption metrics during hypercare.

### Sources

- PMI PMBOK and Disciplined Agile.
- *Implementing Lean Software Development* (Poppendieck).
- SalisAuto Implementation Methodology v2.
- ITIL (handover to support practices).

### Audiences

- Customer Success Architects
- Partner / IP management
- Sales (deal qualification)
- Engineering (integration support)
- Customer executive sponsors
