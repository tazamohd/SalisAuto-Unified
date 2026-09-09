# Regulatory Registrations: KSA

| | |
|---|---|
| **Audience** | Compliance officer, legal counsel, sales engineers, CISO, enterprise prospects, government accounts |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_entity_and_governance_setup.md](01_entity_and_governance_setup.md), [03_compliance_calendar.md](03_compliance_calendar.md), [../10_Staffing_and_Team_Building/03_saudization_and_career_ladders.md](../10_Staffing_and_Team_Building/03_saudization_and_career_ladders.md), <../../Lettered_Project_Structure/E Legal and Regulatory Setup/> |

## Summary

This document maps the Saudi regulators that touch SALIS AUTO as a company and as a product, and what each expects in terms of registration, evidence and product behaviour. ZATCA and VAT are the visible surface, but enterprise, fleet, insurance-network and government buyers table a much larger set. The document exists so that a compliance questionnaire of 200 to 400 line items can be answered with references rather than improvised.

## Why regulatory depth decides enterprise deals

For a single-branch SMB, ZATCA Phase 2 certification plus Arabic UI plus SAR currency is enough. For any account above roughly 50 employees, multi-branch, government-adjacent, fleet-tied or insurance-integrated, procurement adds a second gate staffed by a compliance committee, often a cybersecurity committee, and increasingly a data-protection officer whose appointment is itself mandated under PDPL. Typical blocking questions:

- Is personal data of Saudi data subjects stored within the Kingdom, with the PDPL article and the hosting data-residency clause cited?
- Provide the NCA-ECC self-assessment, mapped control by control and signed by the CISO.
- State the AI risk classification of any automated decision-making feature under the SDAIA framework.
- Confirm the Nitaqat band with the latest Qiwa report.
- Provide Commercial Registration, MoMRAH municipal licence and workshop classification.
- Confirm that any embedded financing has SAMA authorisation.

A vendor that can answer all of these with documented references wins by default against one that cannot.

## Vision 2030 context

Regulation is dense and recent: PDPL was issued by Royal Decree M/19 in September 2021 and is now in active enforcement; NCA-ECC dates from 2018; SDAIA was established in 2019; Nitaqat was reformed in 2021. Sovereignty is strategic, not rhetorical: data localisation, sovereign cloud (STC Cloud, Oracle Cloud KSA, AWS KSA region) and local-content rules all favour in-Kingdom hosting. The regulators talk to each other: a data breach triggers PDPL notification to SDAIA and potentially NCA; a failed Nitaqat audit can suspend work permits, which breaks payroll under GOSI, which breaks invoicing under ZATCA.

## The regulator map

| # | Regulator | Scope | SALIS AUTO modules affected | Primary instrument |
|---|---|---|---|---|
| 1 | ZATCA | VAT, e-invoicing, Zakat, excise, customs | Invoicing, estimates, accounting | VAT Implementing Regulations; E-Invoicing Regulation (2020) |
| 2 | NDMO (under SDAIA) | Data governance, classification, sharing | Audit logs, data lifecycle, exports | NDMO data-management and PDP standards |
| 3 | SDAIA | AI governance, PDPL administration | AI Service Advisor, predictions, all AI features | PDPL Royal Decree M/19; SDAIA AI Ethics Framework |
| 4 | NCA | Cybersecurity controls, critical infrastructure | All security layers, IAM, monitoring | ECC-1:2018; CSCC; OTCC |
| 5 | SAMA | Banking, payments, BNPL, insurance, fintech | Payment integration, Tabby and Tamara, embedded finance | SAMA Cyber Security Framework; Finance Companies Control Law |
| 6 | MoCI | Commercial registration, consumer protection, advertising | Customer-facing pricing, refunds, warranty disclosure | E-Commerce Law (M/126); consumer-protection regulations |
| 7 | MoMRAH | Municipal licensing, workshop classification, environmental permits | Branch profile, licence tracking | Municipal licensing regulations |
| 8 | Customs / FASAH | Cross-border parts, HS classification, duty | Parts Network | Customs Law; unified tariff |
| 9 | MHRSD (MoL) | Labour law, Nitaqat, Iqama, work permits | HR, payroll, Saudization tracking | Labour Law M/51; Nitaqat regulations |
| 10 | GOSI | Social insurance contributions | HR, payroll deductions | Social Insurance Law |
| 11 | SASO | Product standards for parts; SABER platform | Parts catalogue, imports | SASO technical regulations |
| 12 | CST | Cloud-services and telecom rules | SMS integration, cloud hosting | Cloud Computing Regulatory Framework |
| 13 | Civil Defense | Fire and safety certification for workshops | Branch profile, document tracking | Civil Defense regulations |
| 14 | Ministry of Environment / NCEC | Waste oil, hazardous materials | Environmental compliance tracking | Environment Law |
| 15 | Qiwa (MHRSD digital) | Employment contracts, Nitaqat reporting | HR, contract management | Qiwa implementing decisions |

## Registrations and evidence the company holds or must hold

| Item | Authority | Status in sources |
|---|---|---|
| Commercial Registration | MoCI | Entity registered in KSA; CR number `[to confirm]` |
| ZATCA Phase 2 certification and Fatoorah integration | ZATCA | Live in production; B2B clearance real-time, B2C reported within 24 h; clearance success target at least 99.5% |
| VAT registration and monthly returns | ZATCA | Returns prepared by external accountant, submitted by the 25th |
| Zakat filing | ZATCA | Annual, via external advisor, filed in February |
| PDPL controller obligations | SDAIA | Data-subject requests within 30 days; breach notification within 72 hours; sub-processor list reviewed quarterly; DPA template PDPL-compliant |
| NCA-ECC self-assessment | NCA | Mapped control by control; annual pen-test; quarterly access reviews |
| SDAIA AI ethics alignment | SDAIA | AI Governance v2.0.0 (March 2025); Human Rights Impact Assessment; SDAIA assessment planned Q4 2025 |
| Nitaqat band | MHRSD via Qiwa | Green tier targeted from Year 1, Platinum aspiration by Year 3 |
| GOSI registration | GOSI | Payroll contributions; product also computes GOSI and end-of-service for tenants |
| ISO 27001 | External certifier | Stage 1 audit planned month 22; certification planned Q2 2026 |
| Etimad and Tawreed vendor registration | Government procurement | Required for government tenders |
| ICV (In-Country Value) score | Government procurement | Recalculated annually; tender-specific documentation |

## Mapping the product surface to regulators

| Product surface | Regulators that examine it | What SALIS AUTO provides |
|---|---|---|
| Identity and access | PDPL, NCA-ECC, SAMA, NDMO | 24-role RBAC, hashed passwords, optional TOTP MFA, session management, account audit log |
| Audit logging | PDPL, NCA-ECC, NDMO | Immutable-timestamp audit table with retention policy |
| Data residency and hosting | PDPL, CST, NCA | Compose stack with the database on no published ports; KSA-resident production environment |
| Invoicing and accounting | ZATCA, MoCI | Signed e-invoices with QR, Fatoorah clearance, 5-year invoice archive, VAT 15% and Zakat 2.5% handling, Hijri and Gregorian dates |
| AI features | SDAIA, PDPL | "Suggestions only" labelling, mandatory human approval, bilingual output, quarterly human-rights monitoring |
| Payments and financing | SAMA | Mada, STC Pay, Apple Pay, BNPL via licensed partners; any credit product needs SAMA authorisation |
| HR and payroll | MHRSD, GOSI, Qiwa | Saudi labour-law rules, Nitaqat tracking, GOSI deductions |
| Branch profile | MoMRAH, Civil Defense, Environment | Licence and certificate tracking per branch |

## Compliance burden by customer tier

SMB single-branch customers need ZATCA, VAT and basic PDPL handling. Multi-branch chains add NCA-ECC questionnaires and Nitaqat reporting. Fleet, insurance-network and government accounts add SAMA (if financing is involved), NDMO data-classification alignment, ICV, Etimad registration and, for government fleets, references from other public deployments.

## Open items

- Record the Commercial Registration number, ZATCA certification reference and Nitaqat band in a controlled internal register (not in this folder) `[to confirm]`.
- Confirm the outcome of the SDAIA assessment planned for Q4 2025 and the ISO 27001 certification planned for Q2 2026 `[to confirm]`.
- MoMRAH workshop-classification obligations apply to customers rather than to SALIS AUTO; confirm the product tracks them per branch as described.
