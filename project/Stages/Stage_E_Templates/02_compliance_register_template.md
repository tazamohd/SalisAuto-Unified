# Compliance Register Template

| | |
|---|---|
| **Audience** | Operations lead, compliance officer, tech lead, finance lead, external counsel; enterprise sales engineers answering questionnaires |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_entity_setup_checklist.md`, `../Stage_I_Templates/02_sop_template.md`, `/c/docs/_WRITING/_PROJECT_PLANS/95_saudi_compliance_calendar.md`, `/c/docs/_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md` |

## Summary
The compliance register lists every regulator and obligation the company must meet, who owns it, how often it recurs, what evidence proves it, and its current status. It is the document a buyer's compliance committee, a DPO, or an auditor asks for, and it drives the monthly and annual calendar. The worked example is the SALIS AUTO register covering the Saudi regulator map: ZATCA, PDPL/SDAIA, NCA-ECC, Nitaqat and GOSI, SAMA, MoCI, and others.

## Purpose and when to use
Build it in Stage E and review it quarterly. Add a row whenever a new integration, market, or customer tier introduces an obligation (for example, SAMA once embedded payments mature, or UAE and Bahrain equivalents at Year 3 entry). Enterprise and government questionnaires routinely run 200 to 400 line items; the register is the source for the answers.

## Fill-in structure

| Field | Meaning |
|---|---|
| ID | Sequential reference (C-001...) |
| Regulator or law | Body and instrument |
| Obligation | What must be done, in one sentence |
| Applies to | Company, product, or both |
| Owner | Named role |
| Cadence | Per event, monthly, quarterly, annual |
| Evidence | Document, log, certificate, or report that proves compliance |
| Product control | Where the platform enforces it (if applicable) |
| Status | Compliant, in progress, gap, not yet applicable |
| Next review | Date |

Group rows by regulator. Keep a change log at the bottom.

## SALIS AUTO worked example

### ZATCA (Zakat, Tax and Customs Authority)
| ID | Obligation | Owner | Cadence | Evidence | Product control | Status |
|---|---|---|---|---|---|---|
| C-001 | Phase 2 (Fatoorah) e-invoicing: B2B invoices cleared in real time, B2C reported within 24 hours | Tech Lead, Finance | Per invoice; daily reconciliation report | Clearance logs; daily reconciliation | Cryptographic stamp, UUID, TLV QR with 5 tags, invoice archive | Compliant (live) |
| C-002 | VAT 15% calculation and monthly return by the 25th via external accountant | Finance | Monthly | Filed return | Auto VAT calculation; 15-digit TRN validation | Compliant |
| C-003 | Zakat 2.5% annual filing (February) | Finance | Annual | Filed return | Zakat utilities | Compliant |
| C-004 | 10-year retention of financial records | Finance, Tech Lead | Continuous | Archive policy; backup tiers | Invoice archival | Compliant |
| C-005 | Phase 3 readiness | Tech Lead | Per regulator wave | Conformance suite results | `[to confirm]` | In progress |

### PDPL and SDAIA
| ID | Obligation | Owner | Cadence | Evidence | Product control | Status |
|---|---|---|---|---|---|---|
| C-010 | Data controller notifications and records of processing | Operations, Legal | Annual and per new processing | Register of processing | Tenant isolation by `garageId` at storage, API, session, and DB layers | In progress `[to confirm]` |
| C-011 | Data subject rights handling (access, correction, deletion) | Head of CS | Per request | Request log | Customer portal self-service | In progress |
| C-012 | Data residency in-Kingdom for personal data | Tech Lead | Continuous | Hosting contracts | Regional hosting | `[to confirm]` |
| C-013 | AI ethics alignment to SDAIA principles | Product, Tech Lead | Per AI feature | AI Governance framework v2.0.0; impact assessment | Human-in-the-loop, audit logging, model fallback | Compliant (framework published) |

### NCA (National Cybersecurity Authority)
| ID | Obligation | Owner | Cadence | Evidence | Product control | Status |
|---|---|---|---|---|---|---|
| C-020 | Essential Cybersecurity Controls alignment | Tech Lead | Annual review; quarterly access review | Control mapping; access review minutes | RBAC across 24 roles, audit trails, MFA | Aligned; ISO 27001 stage 1 planned Y2 |
| C-021 | Annual penetration test | Tech Lead | Annual (scheduled in January) | Pen-test report | | Scheduled |
| C-022 | Quarterly phishing simulation and backup restore drill | Operations, DevOps | Quarterly | Drill records | | Scheduled |

### Labour, Nitaqat, GOSI, Qiwa
| ID | Obligation | Owner | Cadence | Evidence | Product control | Status |
|---|---|---|---|---|---|---|
| C-030 | Nitaqat Saudization band monitoring (Green tier Y1) | Operations, HR | Monthly | Nitaqat status | HR module tracks nationality mix | Compliant target |
| C-031 | GOSI contributions by the 10th of each month | Finance | Monthly | Payment receipts | GOSI rate tables in payroll | Compliant |
| C-032 | Contracts via Qiwa; wages via Mudad | HR | Per hire; monthly | Qiwa records | HR module | Compliant |
| C-033 | Saudi labour law leave, hours (48 a week, 36 in Ramadan), end-of-service gratuity | HR | Continuous | HR settings | Leave types and gratuity rules configured | Compliant |
| C-034 | Iqama renewal tracking | HR | 60-day prior alert | HR alerts | Iqama tracking | Compliant |

### Other regulators
| ID | Regulator | Obligation | Owner | Status |
|---|---|---|---|---|
| C-040 | SAMA | Payment flows via licensed providers (Mada, STC Pay); direct oversight only once an embedded financial layer matures (Y3) | Finance, Product | Not yet applicable |
| C-041 | Ministry of Commerce (MoCI) | Consumer protection in quotes, invoices, and customer portal terms | Legal, Product | Compliant `[to confirm]` |
| C-042 | MoMRAH | Municipal licensing for customers' premises (guidance in product, not a company obligation) | Product | Informational |
| C-043 | Monsha'at | Approved-vendor listing requirements (incorporation certificate, financials, references, security attestation) | Founder, Operations | In progress (apply by M9) |

### Change log
| Date | Change | By |
|---|---|---|
| 2026-09-05 | Register created from plans 95 and 26 and the regulatory theme overview | Documentation |

## Using the register in enterprise sales
Map each questionnaire section to register IDs and attach the evidence column. Compliance burden rises with customer tier: single-branch SMB buyers check ZATCA and Arabic; accounts above roughly 50 employees, fleet-tied, insurance-linked, or government-adjacent open the full map.

## Open items
- Confirm PDPL controller notification status and the data residency hosting arrangement `[to confirm]`.
- Confirm the ZATCA Phase 3 readiness owner and target date `[to confirm]`.
- Add UAE and Bahrain rows before Year 3 entry.
