# Closure Checklist and Handover

| | |
|---|---|
| **Audience** | Project managers, engineering leads, customer success, finance, incoming teams |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_lessons_learned.md](01_lessons_learned.md) · [../02_Project_Management_and_Strategy/01_project_management_methodology.md](../02_Project_Management_and_Strategy/01_project_management_methodology.md) · [../08_Deployment_Maintenance_DevOps/02_deployment_runbook.md](../08_Deployment_Maintenance_DevOps/02_deployment_runbook.md) · [../04_Investor_and_Legal_Documents/02_corporate_governance_manual_summary.md](../04_Investor_and_Legal_Documents/02_corporate_governance_manual_summary.md) |

## Summary

This document is the standard for closing a project phase, a major release, a customer implementation, or an engineering handoff at SALIS AUTO. It defines the closure report structure, the handover package, the checklists each function signs, and the failure modes observed in past handoffs that the checklist is designed to prevent. It applies equally to internal programmes and to customer go-lives.

## When closure applies

| Event | Closure owner | Report |
|---|---|---|
| Major release (four-week train or numbered version) | Release manager | Release closure note |
| Programme phase (for example MVP, public beta, GA, country entry) | Product manager | Phase closure report |
| Customer implementation (mid-size 4 to 6 weeks; enterprise 8 to 10 months) | Implementation lead | Go-live closure and handover to CSM |
| Engineering handoff between teams or vendors | Tech Lead | Handoff document |
| Post-launch programme closure | Founder and PMO | Full closure report |

## Closure report structure

1. **Objectives and outcomes.** Targets versus actuals in a table (the post-launch report used MRR, uptime, CSAT, adoption, support response, retention, revenue, CAC, CLTV, margin, ROI).
2. **Scope delivered and scope deferred.** With reasons and destination (backlog, icebox, killed).
3. **Achievements.** Named and evidenced.
4. **Lessons learned.** Added to the lessons register.
5. **Risk register update.** Categories and levels; residual risks with owners.
6. **Financial close.** Budget versus actual; outstanding invoices; contract obligations.
7. **Compliance status.** ZATCA, PDPL, SDAIA reports, audits due.
8. **Handover.** Who owns what from the closure date.
9. **Sign-offs.** Functional owners and the sponsor.

## Handover package (engineering)

- [ ] All work merged to `main` through reviewed pull requests; no uncommitted or local-only deliverables
- [ ] Repository access verified for the receiving team with correct scopes for PRs and CI
- [ ] Every deliverable has a remote; no single-machine copies
- [ ] README per service; ADRs for non-trivial decisions; runbook per alert; changelog per release
- [ ] Environment variable names documented; secrets rotated where any exposure is suspected; no values in docs
- [ ] Migration state documented (versioned SQL applied; drift reconciled)
- [ ] Test suite green with coverage report; known flaky tests listed
- [ ] Open bugs log transferred with severities and owners
- [ ] Monitoring, alert routing, and on-call rotation transferred
- [ ] Backup and restore verified with a timed drill
- [ ] Architecture and data-model documents updated in the handbook

## Handover package (customer go-live)

- [ ] Activation criteria met for the persona path
- [ ] ZATCA certificate enrolled; first cleared invoice on record
- [ ] Users, roles, and branch access configured; admin passwords changed from seeded defaults
- [ ] Data migration reconciled (customers, vehicles, parts, open balances) with sign-off
- [ ] Integrations verified (payments, SMS, WhatsApp, email, accounting export)
- [ ] Training completed per role; certification status recorded
- [ ] Support channels and SLA explained; CSM assigned; health score initialised
- [ ] Day-30, 60, and 90 reviews scheduled
- [ ] Reference consent captured or declined

## Functional sign-off checklist

| Function | Confirms |
|---|---|
| Product | Scope, metrics, kill criteria recorded; roadmap updated |
| Engineering | Handover package complete; technical debt logged with ADR references |
| QA | Release gates passed; bug log transferred |
| Security and compliance | Audit evidence archived; retention obligations noted; SDAIA reports filed where applicable |
| Customer success | Customers informed; support macros updated; health scores set |
| Finance | Budget closed; invoices issued; contract obligations tracked |
| Legal | Contracts archived in the contract system; IP assignments confirmed |
| Founder or sponsor | Final approval; lessons reviewed |

## Records to archive

| Record | Where | Retention |
|---|---|---|
| Closure report and sign-offs | Handbook section 13 and the governance archive | Permanent |
| Contracts and SLAs | Contract lifecycle system | 10 years post-termination |
| ZATCA and financial evidence | Finance archive | 10 years |
| Test reports and audit evidence | QA and compliance repositories | Per policy |
| Superseded documents | `99_Archive` with a one-line replacement note | Until purged by policy |

## Failure modes this checklist prevents

Drawn from the five engineering handoffs and the 2026 folder reviews:

- 150+ modified files left uncommitted on a branch at handoff.
- Access tokens lacking the scopes needed to open pull requests or push CI.
- A verified audit system (154 of 154 modules checked) whose dashboard and scripts were never committed.
- A local-only repository with no remote and high data-loss risk.
- Large files (six 379 MB exports, a 576 MB archive) and clutter directories obscuring real content; "duplicates" that differed on full diff.
- Seeded credentials left unchanged after go-live.
- Documentation organised by file type rather than topic, making it unfindable.

## Programme closure snapshot (reference)

The post-launch closure report exceeded most launch targets (MRR $120K versus $100K; uptime 99.7%; CSAT 88%; adoption 75%; retention 90% at three months) and recorded three lessons: invest in role-based training, expand early beta, and plan infrastructure scalability from the outset. Its risk register used Decision Autonomy, Data Sensitivity, and Impact Scope to rate the platform low-to-medium overall, and it established the quarterly compliance audit and the 5% weekly AI-recommendation review that remain in force.

## Open items

- Template files for the closure report and handover package in the shared drive `[to confirm]`.
- Confirm that the two historically uncommitted deliverables (audit dashboard, local-only repository) have since been secured `[to confirm]`.
