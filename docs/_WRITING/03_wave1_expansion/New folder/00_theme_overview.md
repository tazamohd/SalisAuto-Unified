# Theme 1 — Saudi Regulatory Deep Dives: Overview & Regulator Map

**Document type:** Theme overview / navigation document
**Audience:** Enterprise prospects, government accounts, compliance officers, legal counsel, sales engineers, CISOs, executive sponsors
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/09_saudi_localization_and_compliance.md`

---

## Executive Summary

SalisAuto (SLIS-GMS) is a garage management ERP designed to operate inside the Kingdom of Saudi Arabia's complex, layered regulatory environment. ZATCA e-invoicing and VAT are the most visible compliance surface — they are the deals that any vendor must clear to be considered. But once SalisAuto enters enterprise and government conversations (fleet contracts with Aramco, SABIC, Ministry of Interior; insurance-network deals with Tawuniya, Bupa Arabia; multi-branch dealer service operations), the buyer's compliance team will table a dramatically larger set of regulators. PDPL (the Personal Data Protection Law), the National Cybersecurity Authority's Essential Cybersecurity Controls (NCA-ECC), Nitaqat Saudization bands, SDAIA AI governance, SAMA financial-services oversight, Customs/FASAH, MoCI consumer protection, and MoMRAH municipal licensing each become gating items.

This theme overview maps the full regulator landscape, explains why deep-dive coverage of each matters commercially, and shows how SalisAuto's product surface (authentication, audit logging, RBAC, AI features, finance modules, HR module, customer-facing flows) maps to each regulator's expectations. It is the navigation document for the nine companion deep-dive documents in this folder. The intent is to ensure that, when a buyer's compliance committee opens a section, they find a document that speaks their regulatory vocabulary with rigor — not a marketing brochure.

---

## Table of Contents

1. Why Saudi Regulatory Depth Decides Enterprise Deals
2. Vision 2030 and the Regulatory Modernization Agenda
3. The Full Regulator Map of the Kingdom
4. Mapping SalisAuto's Product Surface to Each Regulator
5. The Compliance Burden by Customer Tier
6. How To Use This Theme — Navigation Guide
7. Cross-Cutting Concerns: Audit, Evidence, Reporting
8. Related Topics & Cross-References
9. Sources & Further Reading
10. Audiences

---

## 1. Why Saudi Regulatory Depth Decides Enterprise Deals

A common mistake among SaaS vendors entering the Saudi market is to assume that ZATCA Phase 2 e-invoicing certification, combined with Arabic UI and SAR currency, constitutes "Saudi readiness." For SMB single-branch garages, that may be true. For any account above roughly 50 employees, multi-branch, government-adjacent, fleet-tied, or insurance-network-integrated, the procurement cycle adds a second compliance gate that is wider than the first.

That second gate is staffed by a compliance committee, sometimes a separate cybersecurity committee, and increasingly a data-protection officer (DPO) whose appointment is itself mandated under PDPL. Their questionnaires routinely run 200 to 400 line items. The items that block deals are not the ones SaaS vendors anticipate; they are specific articles of specific regulations with specific evidence expectations.

Examples of the line items that decide deals:

- "Confirm whether personal data of Saudi data subjects is stored within the territory of the Kingdom, citing the relevant PDPL article and the data-residency clause in your hosting contract."
- "Provide the NCA-ECC self-assessment, mapped control-by-control, signed by the CISO."
- "State the AI risk classification of any automated decision-making feature under the SDAIA AI Ethics Framework, and provide the registration reference if registered."
- "Confirm Nitaqat band and provide the latest Nitaqat report from the Qiwa portal."
- "Provide CR (Commercial Registration) details, MoMRAH municipal license, and confirmation that the workshop classification matches the services rendered."
- "Confirm that any embedded financing offered through the platform has SAMA authorization and does not exceed the threshold under the Finance Companies Control Law."

The asymmetry is severe: a vendor who can answer all of these with documented references wins by default against vendors who cannot. The companion documents in this theme are written precisely so that SalisAuto's compliance answer is documented, defensible, and current.

## 2. Vision 2030 and the Regulatory Modernization Agenda

Saudi Arabia's Vision 2030, announced in 2016, is the umbrella under which most of the Kingdom's modern regulatory framework was authored or rewritten. Three implications matter for any ERP vendor:

**Regulation is dense and recent.** PDPL was issued by Royal Decree M/19 in September 2021, took effect with grace periods through 2023 and 2024, and is now in active enforcement. NCA-ECC was issued in 2018 and has been mandatory for government and critical-sector entities ever since. SDAIA was established in 2019. Nitaqat was extensively reformed in 2021. The regulatory texts that buyers cite are recent enough that internet copies are sometimes incomplete or out of date; the authoritative version is always the gazette publication.

**Sovereignty is a strategic theme, not a slogan.** Data localization, sovereign cloud (the STC Cloud, Oracle Cloud KSA, AWS KSA region), and local-content rules (the "Iktiva" national-content program) all reflect a deliberate policy of building national digital infrastructure. ERP vendors who plan to use only a non-Saudi cloud region will encounter friction at the procurement stage, regardless of whether the underlying regulation strictly requires localization for the specific data class.

**The regulators talk to each other.** A breach of personal data triggers PDPL notifications to SDAIA (which administers PDPL) and potentially NCA notifications under critical-infrastructure rules. An incident with an AI feature might require SDAIA notification plus PDPL data-subject communication plus an NCA-ECC log-analysis trail. A failed Nitaqat audit can cause MoL to suspend work-permit issuance, which then breaks payroll under GOSI rules, which causes invoicing problems under ZATCA. A single compliance failure cascades.

## 3. The Full Regulator Map of the Kingdom

The following matrix lists every Saudi regulator that materially touches an automotive-services ERP buyer. For each, the table identifies the regulator's English/Arabic name, scope, the SalisAuto product modules affected, and the regulatory instrument(s) that govern.

| # | Regulator | Arabic | Scope | SalisAuto Modules Affected | Primary Instrument |
|---|-----------|--------|-------|----------------------------|--------------------|
| 1 | ZATCA (Zakat, Tax & Customs) | الزكاة والضريبة والجمارك | VAT, e-invoicing, Zakat, Excise, Customs | Invoicing, Estimates, Accounting | VAT Implementing Regulations; E-Invoicing Regulation (2020) |
| 2 | NDMO (National Data Management Office) under SDAIA | المكتب الوطني لإدارة البيانات | Data governance, data classification, sharing | Audit logs, data lifecycle, exports | NDMO Data Management & Personal Data Protection Standards |
| 3 | SDAIA (Saudi Data & AI Authority) | الهيئة السعودية للبيانات والذكاء الاصطناعي | AI governance, PDPL administration, data strategy | AI features, AI Service Advisor, NN Prediction | PDPL Royal Decree M/19; SDAIA AI Ethics Framework |
| 4 | NCA (National Cybersecurity Authority) | الهيئة الوطنية للأمن السيبراني | Cybersecurity controls, critical infrastructure | All security layers, IAM, monitoring | ECC-1:2018; CSCC; OTCC |
| 5 | SAMA (Saudi Central Bank) | البنك المركزي السعودي | Banking, payments, BNPL, insurance, fintech | Payment integration, embedded finance, Tabby/Tamara | SAMA Cyber Security Framework; Finance Companies Control Law |
| 6 | MoCI (Ministry of Commerce) | وزارة التجارة | CR registration, consumer protection, advertising | Customer-facing pricing, refunds, warranty disclosure | E-Commerce Law (M/126); Consumer Protection regulations |
| 7 | MoMRAH (Ministry of Municipal, Rural Affairs & Housing) | وزارة الشؤون البلدية والقروية والإسكان | Municipal licensing, workshop classification, environmental permits | Branch/location profile, license tracking | Municipal Licensing Regulations |
| 8 | Customs / FASAH | الجمارك / فسح | Cross-border parts movement, HS classification, duty | Parts Network, B2B Parts Network | Customs Law; Unified Customs Tariff |
| 9 | MoL / MHRSD (Ministry of Human Resources & Social Development) | وزارة الموارد البشرية والتنمية الاجتماعية | Saudi Labor Law, Nitaqat, Iqama, work permits | HR module, payroll, Saudization tracking | Labor Law Royal Decree M/51; Nitaqat Regulations |
| 10 | GOSI (General Organization for Social Insurance) | المؤسسة العامة للتأمينات الاجتماعية | Social insurance contributions | HR module, payroll deductions | Social Insurance Law |
| 11 | SASO (Saudi Standards, Metrology & Quality Org) | الهيئة السعودية للمواصفات والمقاييس والجودة | Product standards for automotive parts; SABER platform | Parts catalog, imports | SASO Technical Regulations; SABER |
| 12 | CST (Communications, Space & Technology Commission) | هيئة الاتصالات والفضاء والتقنية | Cloud-services regulation, telecom rules | SMS/Twilio integration, cloud hosting | Cloud Computing Regulatory Framework |
| 13 | Saudi Civil Defense | الدفاع المدني | Fire & safety certification for workshops | Branch profile, document tracking | Civil Defense Regulations |
| 14 | Ministry of Environment / NCEC | وزارة البيئة | Waste oil, hazardous-material handling | Environmental compliance tracking | Environment Law |
| 15 | Qiwa platform (MHRSD digital) | قوى | Employment contracts, Nitaqat reporting | HR module, contract management | Qiwa Implementing Decisions |

These fifteen entities form the operating compliance perimeter. The companion documents in this theme cover items 2–10 in depth (ZATCA already has full coverage in the canonical topic file `09_saudi_localization_and_compliance.md`). SASO, CST, Civil Defense, and the Ministry of Environment receive cross-reference treatment within the MoMRAH document and the discovered-opportunities document.

## 4. Mapping SalisAuto's Product Surface to Each Regulator

The product surface that compliance committees scrutinize falls into seven categories:

**(a) Identity & Access.** Login, MFA, role-based access control, session management, password policy, account lifecycle. This surface is examined by PDPL (for protection of authentication data), NCA-ECC (for IAM control objectives), SAMA (if payments are involved), and NDMO (for access-classification alignment). SalisAuto's 24-role RBAC, JWT + bcrypt authentication, optional TOTP MFA, and structured account audit log map directly to these requirements.

**(b) Audit Logging.** Who did what when. PDPL requires that data-subject access and modification be auditable. NCA-ECC requires that privileged actions be logged and reviewed. NDMO requires data-lineage logging. SalisAuto's `audit_logs` table, with retention policy and immutable timestamps, is the evidence vehicle.

**(c) Data Storage & Residency.** Where the data physically sits. PDPL Article 29 restricts cross-border transfer of personal data without SDAIA approval (with carve-outs). NCA-ECC and SAMA prefer Kingdom-resident hosting for regulated workloads. Sovereign cloud options (STC, Oracle KSA region, AWS Riyadh region) become procurement requirements. SalisAuto's deployment model supports each.

**(d) AI Features.** Anything that automates a decision affecting a customer or employee. SDAIA classifies AI by risk; high-risk AI requires registration. SalisAuto's AI Service Advisor (recommendations), Fraud Detection (anti-fraud scoring), and Neural Network Prediction (predictive maintenance) each receive a classification analysis in the SDAIA document.

**(e) Financial Flows.** Anything that moves money or extends credit. ZATCA covers invoicing and VAT; SAMA covers consumer credit (BNPL via Tabby/Tamara), insurance, and large repair-financing. Customs covers cross-border parts movement. SalisAuto's accounting module, payment gateway integrations, and B2B Parts Network are all in scope.

**(f) HR & Workforce.** Anything about employees. MoL/MHRSD covers Saudization (Nitaqat), Iqama tracking, labor contracts (now via Qiwa), end-of-service benefits. GOSI covers social-insurance deductions. SalisAuto's HR module, leave management, and payroll calculation are in scope.

**(g) Customer-Facing Disclosure.** Anything the customer sees. MoCI covers advertised-price discipline, warranty disclosure, refund/return rights. Consumer-Protection Law and the E-Commerce Law govern. Customer portal, quotation, invoice, and SMS communications are in scope.

A simple matrix:

```
Module / Regulator           ZATCA  PDPL  NCA  SDAIA  SAMA  MoCI  MoMRAH  Customs  MoL/GOSI
--------------------------------------------------------------------------------------------
Auth, RBAC                          X     X
Audit Logs                          X     X     X
Customer Records, CRM               X     X            X     X
Vehicle Records, Service History    X     X
Invoicing                    X      X                         X
Payment Gateway Integration  X                    X
B2B Parts Network            X                          X      X         X
AI Service Advisor                  X            X
Fraud Detection                     X     X      X
NN Predictive Maintenance                        X
HR Module, Payroll                                                                  X
Leave Mgmt, Iqama Tracking                                                          X
Branch Profile, Licensing                                            X
Customer Portal                     X                         X
SMS / Notifications                 X     X (CST)
```

This matrix is reproduced and expanded in each deep-dive document with the specific control mappings.

## 5. The Compliance Burden by Customer Tier

The depth of compliance evidence demanded scales with the customer's own regulatory exposure. The following tiers calibrate vendor expectations:

**Tier A — SMB single-branch garage.** Compliance asks are limited to ZATCA Phase 2 certification, VAT calculation, Arabic invoicing, CR validation. Most other regulators apply to the customer (the garage's own license, the garage's own Nitaqat band) and the ERP merely tracks data the customer enters. Sales cycle: 1–3 months.

**Tier B — Multi-branch garage chain or specialty network (~50–500 employees).** Adds Nitaqat-band tracking across branches, multi-CR aggregation, basic PDPL data-subject rights, branch-level municipal-license tracking. Compliance ask doubles. Sales cycle: 3–6 months. Often a compliance officer joins meetings from week 4.

**Tier C — Enterprise customer (insurance network, dealer group, fleet operator).** Adds full PDPL, NCA-ECC mapping, SDAIA-classified AI features, SAMA scope if financing is involved, FASAH integration if parts cross borders. Compliance becomes a separate workstream. Sales cycle: 6–12 months. Procurement gate at month 4 typically requires the full evidence pack.

**Tier D — Government, semi-government, critical infrastructure.** Adds: full NCA-ECC self-assessment with NCA approval; SDAIA AI registration for any AI feature; mandatory data-residency in the Kingdom; security clearance for vendor personnel touching production; possible source-code escrow. Sales cycle: 12–24 months. Compliance team independently audits.

Each deep-dive document calls out which tier the regulation primarily affects, so account executives know which evidence to bring to which meeting.

## 6. How To Use This Theme — Navigation Guide

The companion documents are:

- `01_pdpl_personal_data_protection.md` — PDPL, NDMO standards, breach notification, data-subject rights. Read first if entering an enterprise compliance review. Cross-references GDPR for context.
- `02_nitaqat_saudization_compliance.md` — Nitaqat bands, Saudi headcount tracking, GOSI, Iqama, Qiwa integration. Read when scoping HR module fit.
- `03_nca_ecc_cybersecurity_controls.md` — NCA-ECC five domains and the 114 sub-controls mapped to SalisAuto. The deepest technical document; read with CISO present.
- `04_sdaia_ai_governance.md` — SDAIA AI Ethics Framework, AI registration, classification of SalisAuto AI features. Read for any account that asks about AI use.
- `05_sama_central_bank_requirements.md` — SAMA scope around embedded finance, BNPL, insurance. Read whenever Tabby/Tamara or financing is on the table.
- `06_customs_fasah_integration.md` — Customs duty, HS codes, FASAH platform integration for the B2B Parts Network.
- `07_moci_consumer_protection.md` — MoCI consumer-protection rules, CR linkage, refund/warranty disclosure.
- `08_momrah_municipal_compliance.md` — Municipal license linkage, workshop classification, environmental permits.
- `99_discovered_additional_opportunities.md` — Adjacent topics surfaced during this theme that warrant their own future deep-dive.

A typical reading order for a compliance committee response is: `00` overview → `03` NCA-ECC → `01` PDPL → the regulator(s) specific to the deal (e.g., SAMA for an embedded-finance pitch, FASAH for a parts-import deal). Read time is roughly 30–45 minutes per document.

## 7. Cross-Cutting Concerns: Audit, Evidence, Reporting

Three concerns recur across every regulator and are therefore worth flagging at the theme level rather than re-explaining in every document:

**Evidence packs.** Every regulator's audit, whether NCA, SDAIA, or ZATCA inspection, asks for the same artefact types: policies (signed by management), procedures (versioned, dated), screenshots (showing controls in action), logs (covering the audit window), and management attestation (signed declaration). SalisAuto deployments include an "Evidence Pack Generator" that compiles these artefacts on demand for a defined audit window — described in `03_nca_ecc_cybersecurity_controls.md` Section 6.

**The breach-notification clock.** PDPL gives 72 hours from awareness to notify SDAIA of a personal-data breach affecting Saudi data subjects (PDPL Implementing Regulation Article 24). NCA expects "as soon as possible" notification for critical-sector incidents under sector-specific rules. SAMA mandates immediate notification for incidents at regulated financial entities. SalisAuto's incident-response runbook routes incidents through the appropriate clock(s), described in `01_pdpl_personal_data_protection.md` Section 7 and `03_nca_ecc_cybersecurity_controls.md` Section 5.

**Data classification.** NDMO standards classify data into four levels — Top Secret, Secret, Confidential, Public — and every personal-data field must be tagged. SalisAuto carries classification tags in the schema so that downstream controls (encryption, access, export blocking) can attach automatically. Discussed in `01_pdpl_personal_data_protection.md` Section 5.

## 8. Related Topics & Cross-References

**Canonical topic files:**
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — primary ZATCA, VAT, Zakat, labour-law leave document. This theme extends and does not duplicate that file.
- `_TOPIC_FULL/12_security_and_hardening.md` — internal security architecture; foundational for NCA-ECC mapping.
- `_TOPIC_FULL/17_hr_management.md` — HR module surface; foundational for Nitaqat document.
- `_TOPIC_FULL/07_ai_and_automation.md` — AI feature inventory; foundational for SDAIA document.
- `_TOPIC_FULL/25_project_history_and_governance.md` — references PDPL, ISO 27001, IEEE 7000, ISO 23894.

**Source files in `_ORGANIZED/`:**
- `security_compliance/saudi_compliance_zatca_vat.md`
- `security_compliance/compliance_flows_and_guide.md`
- `security_compliance/authentication_and_rbac.md`
- `security_compliance/security_audit_and_hardening.md`
- `business/impact_and_governance.md`

**Other themes:**
- Theme 4 (AI/ML Ops) overlaps with the SDAIA document.
- Theme 11 (Audit & Compliance Playbooks) operationalizes the evidence pack concept.
- Theme 12 (DR/BCP Tabletop) intersects with breach-notification clocks.

## 9. Sources & Further Reading

**Saudi regulatory sources (authoritative):**
- PDPL: Royal Decree No. M/19 dated 9/2/1443H (16 September 2021), as amended by Royal Decree M/148 dated 27 March 2023; Implementing Regulation issued by SDAIA, September 2023.
- NCA-ECC: National Cybersecurity Authority, "Essential Cybersecurity Controls — ECC-1:2018."
- SDAIA AI Ethics: SDAIA, "AI Ethics Principles" (2023); "Generative AI Guidelines" (2023).
- SAMA Cyber Security Framework: SAMA, version 1.0, May 2017 (still authoritative).
- Nitaqat: MHRSD Ministerial Resolution 4040 of 1442H reforming Nitaqat (effective 2021); Qiwa platform implementing decisions.
- Labor Law: Royal Decree M/51, dated 23/8/1426H, as amended.
- VAT Law: Royal Decree M/113, dated 2/11/1438H; VAT Implementing Regulations (ZATCA).
- E-Invoicing Regulation: ZATCA Resolution dated 4/3/1442H.
- Customs Law: GCC Common Customs Law; SASO Technical Regulations.
- Commercial Court Law and E-Commerce Law: Royal Decree M/126.

**SalisAuto internal sources:**
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md`
- `_ORGANIZED/security_compliance/` directory contents
- `_ORGANIZED/business/impact_and_governance.md`

**Comparative regulatory frameworks (for context):**
- GDPR (Regulation 2016/679) — referenced throughout the PDPL document.
- ISO/IEC 27001:2022 — Information Security Management.
- ISO/IEC 23894:2023 — AI Risk Management.
- NIST Cybersecurity Framework v2.0.

## 10. Audiences

This document, and the theme it introduces, primarily serves:

- **Compliance officers and DPOs at prospective customers** — who need a regulator-by-regulator narrative they can paste into procurement responses.
- **Internal SalisAuto compliance and legal teams** — who answer RFPs, drive audit readiness, and brief sales engineers.
- **Sales engineers and account executives** — who need to know which document to surface in which meeting.
- **CISOs and security leaders at prospective customers** — who care most about NCA-ECC, SAMA framework, and PDPL technical controls.
- **CTO / engineering leadership inside SalisAuto** — who own the technical controls each regulation expects.
- **Government, semi-government, and critical-infrastructure buyers** — Tier D, where the full theme is exercised.
- **Executive sponsors** — for whom this overview is the executive read; the deep-dives are reference material for their teams.
- **External counsel and advisors** — Saudi law firms validating that SalisAuto compliance answers are technically accurate to the cited articles.
