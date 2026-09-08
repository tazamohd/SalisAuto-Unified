# Saudi Compliance Matrix

| | |
|---|---|
| **Audience** | Compliance officer, Finance, Tech Lead, sales engineers answering regulatory questions |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_security_controls.md](./01_security_controls.md), [03_audit_playbook_summary.md](./03_audit_playbook_summary.md), `../03_Business & Financial Documentation/`, `../08_Deployment & Maintenance/03_backup_and_recovery.md` |

## Summary

This matrix maps every Saudi regulatory obligation SALIS AUTO must satisfy, as a product used by garages and as a company operating in the Kingdom, to the feature or control that satisfies it and the recurring deadline that keeps it satisfied. It is the single reference for "which regulator, which rule, which feature, which date".

## Regulatory landscape

| Regulator or law | Scope | Product features | Company obligations |
|---|---|---|---|
| ZATCA (Zakat, Tax and Customs Authority) | E-invoicing (Fatoorah), VAT, Zakat | Phase 1 QR codes, Phase 2 clearance and reporting, VAT engine, Zakat utilities | Own VAT and Zakat filings |
| PDPL (Personal Data Protection Law) | Personal data of customers and staff | Data-subject endpoints, consent, minimisation | Registry of processing, breach notification, in-Kingdom residency |
| NCA-ECC (National Cybersecurity Authority Essential Controls) | Cybersecurity baseline | Security controls document | Policies, training, vulnerability management |
| SAMA (Saudi Central Bank) | Payments | Mada, STC Pay, Apple Pay via licensed partners; tokenisation | No card storage; partner attestations |
| MoCI / consumer protection | Customer-facing commerce | Transparent quotes, invoices, cancellation notice (2 hours) | Complaint handling |
| Saudi labour law, GOSI, Nitaqat | HR and payroll | Leave types, GOSI rates, end-of-service, Iqama alerts, Saudization dashboard | Own Saudization tier and GOSI filings |
| SDAIA (Saudi Data and AI Authority) | AI ethics | AI governance framework v2.0.0, human-approval workflow | Assessment alignment |

## ZATCA e-invoicing

| Requirement | Implementation |
|---|---|
| Phase 1 (from 4 December 2021) | Every simplified (B2C) invoice carries a Base64 TLV QR code: seller name, 15-digit VAT number, ISO 8601 timestamp, total with VAT, VAT amount |
| Phase 2 (rolling waves from 1 January 2023) | UBL 2.1 XML, cryptographic stamp via a tenant-specific certificate (CSID), B2B clearance in real time, B2C reporting within 24 hours, credit and debit notes |
| TRN validation | 15-digit numeric, validated in real time, displayed in grouped format |
| Certificate lifecycle | CSR generation at tenant onboarding; renewal alerts at 30, 7, and 1 days |
| Failure handling | Outage: queue and retry, alert if backlog exceeds 1 hour. Rejection: explained to the tenant, engineering ticket auto-filed, replacement invoice within 1 hour |
| Evidence | Signed XML kept 10 years; audit log of every clearance attempt; daily reconciliation of cleared and reported invoices against the ledger; annual attestation by an external advisor |
| Phase 3 | Tracked as an engineering response item; see the ZATCA Phase 3 technical reference plan |

## VAT and Zakat

| Item | Value |
|---|---|
| VAT standard rate | 15% (raised from 5% in July 2020) |
| VAT registration | Mandatory above SAR 375,000 annual revenue; optional between SAR 187,500 and 375,000; exempt below |
| Zero-rated handled | Export services, international transport |
| Zakat rate | 2.5% of zakatable assets minus zakatable liabilities, Hijri-year basis |
| Chart of accounts | Saudi GAAP bilingual: 1000 assets, 2000 liabilities, 3000 equity, 4000 revenue, 5000 expenses |
| VAT return preparation | Output VAT, input VAT, net VAT payable, exported in ZATCA-accepted format |
| Filing cadence | Monthly return prepared by the external accountant by the 25th (company); quarterly returns in January, April, July, October for garages on the quarterly scheme; annual Zakat filing in February or March |

The per-garage tax configuration table stores the VAT registration number, VAT enabled flag and rate, ZATCA certification status and date, Zakat enabled flag and rate, and Arabic company name and address for invoices.

## PDPL

| Requirement | Implementation |
|---|---|
| Data inventory | Customer name, mobile, email, vehicle id, payment tokens; passport and national id not processed unless required and consented; no sensitive data in Year 1 |
| Lawful bases | Contract performance for service customers; legitimate interest for own marketing with opt-out; consent for partner marketing |
| Data-subject rights | Access and rectification via endpoints and portal self-service; erasure automated with a 30-day grace period and legal-hold exception; portability as JSON export |
| Response time | Under 30 days (statutory) |
| Residency | Personal data stored in Kingdom-region infrastructure; vendors commit in writing to in-Kingdom processing or contractual safeguards |
| Breach | Internal triage within 1 hour; regulator notified within 72 hours; data subjects notified per guidance; postmortem within 5 business days |

## HR, labour law, and Saudization

| Item | Value |
|---|---|
| Statutory leave types configured | Annual, sick, Hajj, maternity, paternity, bereavement, marriage |
| Working hours | 48 per week standard; 36 during Ramadan; 150% overtime; Friday rest |
| End-of-service gratuity | Under 2 years none; 2 to 5 years 15 days' salary per year; over 5 years 30 days' salary per year |
| GOSI | Saudi national 9.75% employee plus 12.5% employer (22.25%); non-Saudi 2% employer work-injury only |
| Iqama | Renewal alerts 60 days ahead |
| Monthly deadline | GOSI contributions by the 10th |
| Nitaqat | Monthly tier check; full annual review in September |

## Payments and PCI scope

- Card data is never stored; capture and tokenisation happen at the payment partner.
- The platform holds tokens only.
- Quarterly approved-scanning-vendor scan if scope ever grows.
- Local rails: Mada, STC Pay, Apple Pay; international rails: Stripe and PayPal.

## Localisation obligations

- Arabic-first UI with full RTL, 2,000+ translation keys, seven UI languages.
- Hijri and Gregorian dual calendar with Ramadan and Hajj detection.
- Phone numbers enforced in E.164 with the `+966` prefix for SMS routing.
- WhatsApp Business as the primary customer channel with pre-approved bilingual templates.

## Compliance calendar (condensed)

| When | Activity | Owner |
|---|---|---|
| Daily | B2B clearance, B2C reporting, reconciliation review | System, Finance |
| Weekly | Certificate expiry triage | Tech Lead |
| Monthly, 10th | GOSI | Finance, HR |
| Monthly, 25th | VAT return prepared | Finance, accountant |
| Monthly, last business day | Saudization tier check | Ops, HR |
| Quarterly | Access review, phishing simulation, restore drill, risk register refresh | DevOps, Ops |
| January | Penetration test scheduling | Tech Lead |
| February | Zakat filing, regulator compliance statement | Finance, Legal |
| May | Annual policy review | Ops, Legal |
| June | Security training refresh | Ops, Tech Lead |
| September | Nitaqat full review | HR |

## Compliance KPIs

| KPI | Target |
|---|---|
| ZATCA clearance success | 99.5% or higher |
| Replacement invoice after rejection | under 1 hour |
| PDPL subject-request response | under 30 days |
| Critical vulnerability fix | under 7 days |
| Quarterly restore drills passed | 4 of 4 |

## Open items

- Confirm which ZATCA Phase 2 wave the company's own entity falls in and the go-live date.
- Confirm whether the external advisor's annual ZATCA attestation has been completed for the current year.
- Confirm the current Nitaqat tier `[to confirm]`.
- Confirm the SDAIA assessment status (planned for Q4 2025 in the governance package).
