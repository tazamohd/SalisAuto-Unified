# Compliance Calendar

| | |
|---|---|
| **Audience** | Operations, finance, HR, tech lead, legal, founder |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_regulatory_registrations_ksa.md](02_regulatory_registrations_ksa.md), [01_entity_and_governance_setup.md](01_entity_and_governance_setup.md), [../13_Performance_Monitoring_and_Analysis/02_weekly_and_monthly_reporting.md](../13_Performance_Monitoring_and_Analysis/02_weekly_and_monthly_reporting.md), <../../Lettered_Project_Structure/E Legal and Regulatory Setup/> |

## Summary

This document puts every recurring regulatory deadline and compliance touchpoint on one calendar so that nothing slips. It is owned jointly by Operations and Finance and cross-links to the security, public-affairs, treasury, Saudization and pre-IPO plans. Owners named here are functions, not individuals, so the calendar survives staff changes.

## Monthly recurring

| Deadline | Activity | Owner |
|---|---|---|
| Within 10 business days of month end | Internal financial close | Finance |
| 15th | Accounts-receivable ageing review | Finance |
| 25th | VAT return prepared by the external accountant and submitted | Finance and accountant |
| Last business day | Monthly investor update | Founder |
| Last business day | Saudization tier check | Operations and HR |
| Last business day | Customer NPS snapshot | Customer Success |
| 1st, 5th, 7th | Invoice run, dunning, AR review (operations rhythm) | Finance |

## Quarterly recurring

| Timing | Activity | Owner |
|---|---|---|
| Quarter end + 5 business days | Board pack delivered | Operations and founder |
| Quarter end + 10 business days | Internal quarterly business review | Founder and leads |
| Quarter end + 14 business days | Customer Advisory Board session | Founder and Customer Success |
| Each quarter | Risk register refresh | Founder and leads |
| Each quarter | Scenario library refresh | Founder and leads |
| Each quarter | Moat analysis refresh | Founder |
| Each quarter | Competitor intelligence refresh | Founder and GTM |
| Each quarter | Phishing simulation | Operations and engineering |
| Each quarter | Backup restore drill | DevOps |
| Each quarter | Access review | DevOps and leads |
| Each quarter | Vendor performance review | Operations |
| Each quarter | SaaS-sprawl audit | Operations |

## Annual recurring (Saudi fiscal alignment)

| Month | Activity | Owner |
|---|---|---|
| December | Annual offsite preparation; year-end all-hands; annual Zakat calculation begins | Founder, leads, finance |
| January | Founder's annual letter drafted; annual report assembled; D&O insurance renewal review; annual pen-test scheduled | Founder, operations, tech lead |
| February | Annual report published; Zakat filing; press year-in-review; regulator annual compliance statement; customer annual update | Founder, finance, marketing, tech lead and legal, CS |
| March | External audit kickoff (Year 2+); people engagement survey | Finance, HR |
| April | Cap-table reconciliation; brand audit; vendor review | Founder and finance, marketing, operations |
| May | Policy review pass for all standing policies; trademark renewal check | Operations and legal |
| June | Mid-year strategic review; security training refresh; ESG report (Year 2+) | Founder and leads, operations, tech lead |
| July | Insurance renewal cycle starts | Operations |
| August | Annual customer satisfaction survey | Customer Success |
| September | Pre-IPO workstream status review (Year 3+); full Nitaqat status review | CFO, HR |
| October | Board strategic offsite | Founder and board |
| November | Pre-offsite reflection cycle; annual contract review of top customers and vendors | All leads, legal and operations |

## ZATCA calendar

| Timing | Activity | Owner |
|---|---|---|
| Daily, automatic | B2B invoice clearance | System |
| Daily, automatic, batched within 24 h | B2C invoice reporting | System |
| Daily | Reconciliation report reviewed | Finance |
| Weekly | Certificate-expiry alerts triaged | Tech lead |
| Monthly | Clearance success-rate review (target at least 99.5%) | Tech lead and founder |
| Quarterly | ZATCA developer-programme engagement | Public affairs |
| Annual | Compliance attestation by external advisor | Tech lead and legal |
| Ad hoc | Phase 3 specification to engineering response | Tech lead and founder |

Invoice archives are retained for the regulatory period even after a customer leaves (the win-back playbook cites ten years; the fact sheet cites a five-year archival feature; the longer period governs retention policy `[to confirm]`).

## PDPL calendar

| Timing | Activity | Owner |
|---|---|---|
| Continuous | Data-subject request response within the 30-day statutory limit | CS and legal |
| Quarterly | Sub-processor list review; vendor PDPL audit | Legal, tech lead, operations |
| Annual | PDPL training refresh for all staff; data inventory refresh | All staff; tech lead and legal |
| Ad hoc | Breach notification to SDAIA within 72 hours | Founder, tech lead, legal |

The incident-response spine behind the breach clock: detection 0 to 1 h, containment 1 to 4 h, investigation 4 to 24 h, notification within 72 h, recovery and post-mortem after 72 h.

## Saudization, ICV and public affairs

| Calendar | Timing | Activity |
|---|---|---|
| Nitaqat | Monthly | Tier tracking |
| Nitaqat | Quarterly | Hiring-pipeline review for Saudization |
| Nitaqat | Annual and ad hoc | Full status review; threshold-crossing events (for example crossing 50 staff) |
| ICV | Annual | Score recalculation and procurement reporting; tender-specific documentation ad hoc |
| Public affairs | Weekly | Scan of programme calls and regulator releases |
| Public affairs | Monthly | Stakeholder map refresh |
| Public affairs | Quarterly | Regulator relationship review |
| Public affairs | Annual | Vision 2030 alignment refresh; approved-vendor and SME-programme renewals |

## Drill calendar

| Timing | Drill | Owner |
|---|---|---|
| Quarterly | Backup restore; one tabletop runbook | DevOps; tech lead and founder |
| Semi-annual | Customer-communications drill | CS and marketing |
| Annual | Region-failover tabletop; crisis-communications tabletop (Tier-1 scenario); press Q&A drill; ransomware tabletop | DevOps and tech lead; founder and comms; founder and PR partner; tech lead and operations |

## How the calendar is run

1. The calendar lives in the shared operations workspace with owners and due dates; each entry links to the plan that defines the activity.
2. Operations reviews upcoming items in the weekly operations stand-up.
3. Missed or late items are logged in the risk register and reviewed at the quarterly business review.
4. New obligations (a new regulator, a new market such as UAE) are added by legal when the entry package is approved.

## Open items

- Confirm the invoice-archive retention period used in policy (five years in the product fact sheet, ten years in the win-back playbook) `[to confirm]`.
- Add UAE (FTA e-invoicing, 5% VAT, 9% corporate tax, WPS) and Bahrain (10% VAT, LMRA) entries once those entities exist.
