# Saudi Compliance Matrix

| | |
|---|---|
| **Audience** | Compliance officer, finance, HR, sales engineers, enterprise buyers' compliance committees |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_security_program.md](01_security_program.md) · [03_ai_governance_framework.md](03_ai_governance_framework.md) · [../04_Investor_and_Legal_Documents/03_legal_agreements_overview.md](../04_Investor_and_Legal_Documents/03_legal_agreements_overview.md) · [../08_Deployment_Maintenance_DevOps/04_maintenance_calendar.md](../08_Deployment_Maintenance_DevOps/04_maintenance_calendar.md) |

## Summary

This matrix maps every Saudi regulator and obligation that touches SALIS AUTO to the product features and operational controls that satisfy it. ZATCA e-invoicing and VAT are the visible gate; enterprise and government buyers also table PDPL, NCA-ECC, Nitaqat, SDAIA, SAMA, MoCI, and labour law. The matrix is written so a compliance committee can find the answer in the regulator's own vocabulary.

## Regulator map

| Regulator or law | Obligation | Product feature | Operational control | Evidence |
|---|---|---|---|---|
| ZATCA (Fatoorah) Phase 1 | E-invoices with QR code (Dec 2021) | TLV QR on every invoice PDF | Sequential numbering; 5-year archive in product | Invoice samples |
| ZATCA Phase 2 | Real-time integration (Jan 2023+); UBL 2.1 XML; cryptographic stamp | B2B clearance; B2C 24-hour reporting; credit and debit notes; ZATCA clearance table | Tenant certificate enrolment with T-30, T-7, T-1 alerts; signer in isolated infra; daily reconciliation; manual override with justification | Signed XML retained 10 years; clearance audit log; annual external attestation |
| ZATCA Phase 3 | Future sector and cross-border rules | Roadmap item | Compliance surge plan | Technical reference plan |
| VAT (15%) | Charge, collect, return | Auto VAT on labour, parts, fees; VAT-inclusive and exclusive; reverse VAT; zero-rated exports; quarterly return preparation with output, input, and net VAT | Returns filed January, April, July, October (monthly where applicable) | Filing receipts |
| Zakat (2.5%) | Annual Hijri-year computation | Zakat utility on zakatable assets minus liabilities | Annual return in March via external advisor | Filing |
| TRN | 15-digit registration number | Real-time validation; formatted display; buyer TRN on B2B | Captured at tenant onboarding | Garage record |
| PDPL | Personal data protection | Data-subject rights endpoints (access, rectification, erasure with 30-day grace, JSON portability); consent capture; preferred-language flag | Data inventory; lawful bases; in-Kingdom storage; DPA with every processor; breach notification | DPA, data-flow diagrams, subject-request log |
| NCA-ECC | Essential cybersecurity controls | Audit log, RBAC, 2FA, encryption | Identity, network, data, logging, vulnerability, and endpoint controls (see security programme) | Control-by-control self-assessment signed by the security officer |
| SAMA | Payments and embedded finance | Tokenised payments via licensed partners; no card storage | Finance features only with SAMA-licensed partners | Partner agreements |
| MoCI | Consumer protection, commercial registration | CR number in garage profile; clear pricing; cancellation policy (2-hour notice) | Terms of service | Tenant profile |
| MoMRAH | Municipal licensing of workshops | Licence fields in tenant profile `[to confirm]` | Onboarding checklist | Tenant record |
| Saudi labour law | Working hours, leave, end of service | 48-hour week (36 in Ramadan), 150% overtime, Friday rest; leave types annual, sick, Hajj, maternity, paternity, bereavement, marriage; end-of-service 15 days per year (2 to 5 years) and 30 days per year (over 5) | HR settings with statutory defaults | HR module records |
| GOSI | Social insurance contributions | Saudi national 9.75% employee and 12.5% employer (22.25% total); non-Saudi 2% employer work-injury only | Monthly payment by the 10th | Receipts |
| Nitaqat and Saudization (Qiwa, Mudad) | Saudisation bands and wage protection | HR reporting; Iqama tracking with 60-day alerts | Nitaqat report from Qiwa; wage files via Mudad | Portal reports |
| SDAIA AI Ethics | Seven principles; 11 reports | AI governance features (disclosure, override, audit trail) | Per-feature and annual reporting | Filed reports (see AI governance document) |
| Customs (FASAH) | Import of parts | Supplier and PO records | Partner-managed | Not in product scope today |

Regulator names in Arabic where they matter: ZATCA (Fatoorah), Nitaqat, GOSI, Mada, STC Pay, Absher, Tamm, Elm/Yakeen, Wathq, Mudad, Qiwa, SDAIA, PDPL, NCA-ECC.

## VAT registration thresholds

| Annual revenue | Registration |
|---|---|
| Above SAR 375,000 | Mandatory |
| SAR 187,500 to 375,000 | Optional |
| Below SAR 187,500 | Exempt |

## ZATCA invoice requirements checklist

- [ ] Seller name in Arabic and English
- [ ] Seller 15-digit VAT registration number
- [ ] Invoice date in Gregorian and Hijri
- [ ] Sequential invoice number
- [ ] Total in SAR and VAT amount in SAR (two decimals)
- [ ] TLV QR (five tags) encoded as Base64
- [ ] Phase 2 cryptographic stamp (UUID plus QR hash) stored with submission status
- [ ] Buyer TRN for B2B
- [ ] Signed XML archived 10 years

The QR encoder auto-detects browser and Node environments; the VAT and Zakat utilities live in shared modules used by both client and server.

## Localisation controls

- Arabic and English UI with full RTL; 2,000+ translation keys; IBM Plex Arabic when Arabic is active.
- Hijri and Gregorian dual dates with Ramadan and Hajj month detection.
- Phone numbers enforced as E.164 with the +966 prefix for SMS; WhatsApp Business as the primary customer channel with pre-approved bilingual templates.
- Saudi GAAP chart of accounts (1000 assets, 2000 liabilities, 3000 equity, 4000 revenue, 5000 expenses), bilingual.
- Nine currencies supported for cross-border tenants; SAR default.

## Annual compliance calendar

| When | Obligation |
|---|---|
| Monthly, by the 10th | GOSI contributions |
| January, April, July, October | VAT returns |
| March | Zakat return |
| Quarterly | Internal compliance audit; SDAIA quarterly reports; access review |
| October to November | All 11 SDAIA reports refreshed |
| Annual | Penetration test; ISO 27001 milestone; policy review; external attestation |
| Continuous | ZATCA certificate renewals with alerts |

## Compliance burden by customer tier

| Tier | Typical questionnaire | What satisfies it |
|---|---|---|
| Single-branch SMB | ZATCA, Arabic UI, SAR | Certified product |
| Multi-branch or 50+ staff | Plus PDPL, NCA-ECC self-assessment, Nitaqat | Security programme, DPA, HR module |
| Government, fleet, insurance | Plus data residency clauses, SDAIA classification, SAMA confirmation, CR and municipal licence | Full evidence pack; tender library |

## Compliance KPIs

| KPI | Target |
|---|---|
| ZATCA clearance success | 99.5% or higher |
| Replacement invoice after rejection | Under 1 hour |
| PDPL subject-request response | Under 30 days |
| Customer-facing ZATCA penalties caused by product defects | Zero |

## Open items

- VAT filing frequency (monthly versus quarterly) depends on tenant revenue and on the company's own registration `[to confirm]` for both.
- Municipal licence fields in the tenant profile `[to confirm]`.
- Customs and FASAH integration is out of scope; confirm if parts importers request it.
