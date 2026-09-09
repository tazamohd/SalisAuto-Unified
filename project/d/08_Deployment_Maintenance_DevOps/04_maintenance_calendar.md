# Maintenance Calendar

| | |
|---|---|
| **Audience** | DevOps, engineering leads, support, compliance officer, finance |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_deployment_runbook.md](02_deployment_runbook.md) · [03_observability_and_incident_response.md](03_observability_and_incident_response.md) · [../09_Security_Compliance_and_Governance/02_saudi_compliance_matrix.md](../09_Security_Compliance_and_Governance/02_saudi_compliance_matrix.md) · [../10_Customer_Support_and_Experience/01_support_model_and_tiers.md](../10_Customer_Support_and_Experience/01_support_model_and_tiers.md) |

## Summary

This calendar lists the recurring operational, security, compliance, and release activities that keep SALIS AUTO healthy, with cadence, owner, and evidence produced. It merges the platform health rituals from the operations runbooks, the compliance calendar for Saudi obligations, and the Saudi seasonal periods that change support and release behaviour.

## Daily

| Activity | Owner | Evidence |
|---|---|---|
| Review uptime probes, error rate, latency dashboard | On-call engineer | Dashboard check logged |
| Confirm nightly backup completed and size is plausible | DevOps | Backup log |
| Review Sev-1 and Sev-2 queue; ZATCA clearance backlog under 1 hour | Support tier 3, on-call | Ticket system |
| Check slow-query report and connection counts | DevOps | Query report |

## Weekly

| Activity | Owner | Evidence |
|---|---|---|
| Staging refresh with PDPL-cleansed snapshot | DevOps | Refresh log |
| Dependency and vulnerability report review (npm audit, Trivy) | Tech Lead | Triage notes |
| Ticket-tag summary to Product (voice of customer) | Support lead | Weekly summary |
| Founder cash and KPI dashboard (Mondays) | Finance | Dashboard |
| Game day or resilience exercise (target cadence) | DevOps | Exercise notes |

## Every two to four weeks

| Activity | Owner | Evidence |
|---|---|---|
| Minor release (two weeks); major release train (four weeks) | Release manager | Release notes in Arabic and English |
| Sprint review and retrospective | Product | Retro actions |
| Pre-release performance regression check (k6) | QA | Report |

## Monthly

| Activity | Owner | Evidence |
|---|---|---|
| GOSI contributions by the 10th | HR and finance | Payment receipt |
| Monthly VAT return preparation (where monthly filing applies; quarterly otherwise) | External accountant | Filing receipt |
| P&L close within 10 business days | Finance | Management accounts |
| Investor update (post-seed) | Founder | Update sent |
| Monthly backup archive rotation (3-year retention) | DevOps | Archive log |
| Customer-health portfolio review | Head of Customer Success | Review notes |
| Audit-mirror environment refresh (last full month) | DevOps | Refresh log |

## Quarterly

| Activity | Owner | Evidence |
|---|---|---|
| VAT returns (January, April, July, October) | External accountant | ZATCA filing |
| Full backup restore drill on the first Monday of the quarter, timed against RTO | DevOps | Drill report |
| Access review of roles, service accounts, and vendor access | Security officer | Review sign-off |
| Phishing simulation and policy acknowledgement | Security officer, HR | Completion rates |
| Internal compliance audit and review to leadership | Compliance officer | Audit report |
| SDAIA reports 04, 05, 06, 08, 10 refreshed | Tech Lead, Product | Filed reports |
| Roadmap re-scoring against the decision rubric | Product | Roadmap update |
| Strategic review and risk-register refresh | Founder | Minutes |
| Prune obsolete tests; triage failures older than two weeks | QA | Backlog update |
| Quarterly business reviews for upper-tier customers | CSMs | QBR decks |

## Annual

| Activity | Owner | Evidence |
|---|---|---|
| Zakat return (March) | External advisor | Filing |
| Annual penetration test by a Saudi-licensed firm | Security officer | Report and remediation plan |
| Annual external financial audit (from Year 2) and security review | Finance, Tech Lead | Audit opinions |
| ISO 27001 milestones (gap assessment, stage 1, stage 2 per plan) | Compliance officer | Audit evidence |
| All 11 SDAIA reports refreshed (October to November) with external attestation from Year 2 | Tech Lead, Legal | Filed reports |
| Security awareness training for all staff; biannual role-specific sessions | HR, Security officer | Completion records |
| Vendor risk reviews (PDPL questionnaire, attestation, DPA) | Legal, Tech Lead | Vendor register |
| Certificate and domain renewal checks (ZATCA certificates with T-30, T-7, T-1 alerts; domains at T-90, T-60, T-30) | DevOps | Renewal log |
| Policy review pass, D&O and insurance renewals, cap-table reconciliation | Operations | Governance calendar |
| Re-baseline strategic plan and refresh supporting plans | Founder | Updated plans |
| Certification refresh for customer academy content on major releases | Training lead | Updated modules |

## Saudi seasonal adjustments

| Period | Adjustment |
|---|---|
| Ramadan | 36-hour work week for staff in KSA; support hours shift; avoid major releases in the final ten nights; customer traffic patterns change |
| Hajj season | Reduced staff availability for pilgrims; freeze heightened-risk releases; extended support cover for fleet customers |
| Saudi National Day | Public holiday; on-call only |
| Year end | ZATCA and VAT crunch; support macros for certificate renewal and invoicing; no billing or ZATCA releases in the last two weeks of December |
| Friday | Weekly rest day; maintenance window 02:00 to 04:00 KSA |

## Retention checkpoints

| Record | Retention |
|---|---|
| ZATCA and financial records | 10 years |
| Contracts | 10 years post-termination |
| HR records | 7 years post-termination |
| Login history | 2 years |
| System events and centralised logs | 1 year |
| General correspondence | 3 years |

## Open items

- Confirm the VAT filing frequency (monthly in the compliance plan, quarterly in the localisation brief) `[to confirm]` with the external accountant.
- Confirm whether game days run weekly or quarterly at present `[to confirm]`.
