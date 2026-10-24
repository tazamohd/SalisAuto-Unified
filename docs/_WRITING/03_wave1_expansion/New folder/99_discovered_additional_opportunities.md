# Discovered Additional Opportunities — Theme 1 Saudi Regulatory

While drafting the eight Theme 1 deep-dive documents (`00_theme_overview.md` through `08_momrah_municipal_compliance.md`), a number of additional sub-topics surfaced. Each warrants its own future deep-dive but fell outside the scope of this batch. Each entry below is a single-paragraph description suitable as a brief for the next writing round.

---

## 1. SABER Conformity — Standalone Deep-Dive

**Why it matters:** SABER (the SASO-administered product conformity verification platform) was referenced in the customs / FASAH document but deserves its own treatment. Almost every automotive part imported into Saudi Arabia requires a Certificate of Conformity for the SKU; failures break supply chains. Coverage should include the registration steps, accredited conformity assessment bodies, common-pitfall SKUs (electronics, batteries, lighting), and the SalisAuto B2B Parts Network's catalogue-level SABER tracking. **Source material:** SABER platform documentation; SASO Technical Regulations; cross-reference to the customs document. **Audience:** Parts Network product team, supply chain managers, suppliers.

## 2. SAMA Cyber Security Framework — Independent Mapping

**Why it matters:** The SAMA Cyber Security Framework (May 2017, v1.0) was referenced briefly in the SAMA document, but its 4-domain, 4-maturity-level structure deserves a dedicated control-by-control mapping document for SAMA-regulated customers (insurers running MBI products, BNPLs integrated into SalisAuto). The mapping is substantially overlapping with NCA-ECC but not identical — gaps include sector-specific incident notification expectations, the customer-protection sub-domain, and outsourcing-governance rigor. **Source material:** SAMA framework publication; cross-walk to NCA-ECC. **Audience:** CISOs at financial-sector customers, GRC analysts.

## 3. NDMO Data Management Standards — Operational Deep-Dive

**Why it matters:** The PDPL document references NDMO standards (DM.2 classification, DM-PDPS personal-data standard) but does not fully treat the seven NDMO operational domains (data strategy, data governance, data architecture, data quality, metadata, master data, data lifecycle). Each domain has implementation expectations. A SalisAuto deployment in a government context will be scored against NDMO maturity. **Source material:** NDMO Standards v1.5 publication; SDAIA guidelines. **Audience:** Data engineers, data owners, government-sector compliance.

## 4. CCC-1:2020 Cloud Cybersecurity Controls — Mapping

**Why it matters:** NCA published Cloud Cybersecurity Controls in 2020 as a supplement to ECC for cloud-resident workloads. SalisAuto is cloud-hosted, so CCC applies directly. The framework adds 28 cloud-specific sub-controls covering shared-responsibility, cloud-customer-side controls, multi-tenancy isolation, vendor-side attestations, and exit/portability. A dedicated document mapping SalisAuto's AWS/Oracle deployment to CCC is overdue. **Source material:** CCC-1:2020 publication. **Audience:** CISOs, cloud architects, regulated-sector buyers.

## 5. OTCC-1:2022 Operational Technology Cybersecurity Controls — Scope Assessment

**Why it matters:** OT controls were summarized at high level in the NCA-ECC document. For garages servicing critical-infrastructure fleets (oil and gas, utilities, airports) or for garage operations themselves with sensor-laden shop floors, OTCC applicability is an unresolved question. A focused document classifying SalisAuto's exposure and offering a pragmatic boundary would resolve it. **Source material:** OTCC publication. **Audience:** CISOs at critical-infrastructure-adjacent customers.

## 6. DCC-1:2022 Data Cybersecurity Controls — Mapping

**Why it matters:** Issued in 2022, NCA's Data Cybersecurity Controls is a focused control set for data protection that bridges between ECC and the PDPL/NDMO data perimeter. Many enterprise customers cite DCC alongside ECC. A dedicated mapping document would close this gap. **Source material:** DCC-1:2022 publication. **Audience:** Data owners, CISOs.

## 7. TCC-1:2021 Telework Cybersecurity Controls

**Why it matters:** Post-pandemic telework is now normal. NCA's Telework Cybersecurity Controls regulate remote-access scenarios. SalisAuto's customer-facing remote-work patterns (remote service advisors, branch-manager dashboards from home, mobile estimating apps) all fall under TCC. **Source material:** TCC publication. **Audience:** IT operations, security engineering.

## 8. SAMA Outsourcing Regulations — Vendor Compliance

**Why it matters:** SAMA's Outsourcing Regulation (2008, updated 2019) governs how SAMA-regulated entities outsource technology and operations to third parties — exactly the relationship a SAMA-regulated insurer would have with SalisAuto. The regulation imposes specific contractual terms, audit rights, sub-processor controls, and exit obligations. A document mapping SalisAuto's contractual and operational stance to the regulation supports financial-sector sales. **Source material:** SAMA Outsourcing Regulations. **Audience:** Legal counsel, financial-sector customers.

## 9. SAMA Business Continuity Management Framework

**Why it matters:** SAMA has a sector-specific BCM framework with prescriptive RTO/RPO expectations stricter than ECC. SAMA-regulated customers will impose these on their critical suppliers. A document mapping SalisAuto's DR/BCP posture (covered in Theme 12) to the SAMA framework would streamline financial-sector pre-sales. **Source material:** SAMA BCM publications. **Audience:** Financial-sector CISOs, BCP teams.

## 10. Cooperative Insurance and Claims-Integration Specifics

**Why it matters:** The SAMA document touched on insurance distribution, but cooperative-insurance-specific mechanics — surplus distribution, claims-funding, Sharia-compliant structuring — deserve their own treatment. Most Saudi motor insurance is cooperative; the structure affects how claims settle and how garages integrate. **Source material:** Cooperative Insurance Companies Control Law; insurer documentation. **Audience:** Insurance-network customers, body-shop verticals.

## 11. Tawuniya / Bupa / Insurance-Network Integration Patterns

**Why it matters:** A practitioner-focused document on how SalisAuto integrates with the major Saudi insurers (Tawuniya, Bupa Arabia, MEDGULF, AXA GCIC, Allianz Saudi Fransi) would convert a compliance topic into a sales topic. Each insurer's claims-network has distinct technical patterns. **Source material:** Insurer API documentation; integration playbooks. **Audience:** Sales engineers, integration team.

## 12. Wage Protection System (WPS) — Operational Deep-Dive

**Why it matters:** WPS was referenced in the Nitaqat document but deserves its own treatment. The file-format details, the bank-side reconciliation patterns, the compliance penalties, and the multi-bank scenario (employees paid by different banks across the chain) all merit explicit coverage. **Source material:** WPS Implementing Decisions; SAMA WPS guidance. **Audience:** Payroll specialists, finance teams.

## 13. SIMAH Credit Bureau Integration

**Why it matters:** SIMAH (the Saudi Credit Bureau) is the national credit-data utility. Where SalisAuto-integrated BNPL providers report customer behavior to SIMAH, and where embedded-finance partners pull SIMAH data for credit decisions, the consent-and-data-flow mechanics involve PDPL + SAMA + SIMAH simultaneously. A focused document would clarify. **Source material:** SIMAH documentation; SAMA credit reporting regulation. **Audience:** Embedded-finance product owners.

## 14. Qiwa Platform Implementation Details

**Why it matters:** Qiwa was referenced in the Nitaqat document; a deeper Qiwa technical-integration document would cover the contract-API specifics, the unified-contract templates that MHRSD now mandates, the e-signature mechanics, the dispute-and-amendment flow, and the integration patterns for SalisAuto's HR module. **Source material:** Qiwa platform documentation; MHRSD implementing decisions. **Audience:** HR module engineers, HR managers.

## 15. Absher / Nafath Identity Verification

**Why it matters:** Absher (citizen services) and Nafath (the National Single Sign-On for government services) are the identity-verification anchors for many Saudi-customer-facing flows. Where SalisAuto needs to verify customer identity (e.g., for a high-value transaction subject to AML KYC), Nafath integration is the streamlined path. A dedicated document on the integration mechanics, the user-consent flow, and the PDPL implications is worth writing. **Source material:** Nafath developer documentation; SDAIA guidance. **Audience:** Customer-experience team, identity engineering.

## 16. Yakeen Business Verification

**Why it matters:** Yakeen, operated by the Saudi Credit Bureau, is the business-entity verification service. CR validation, owner verification, and many compliance pre-checks pass through Yakeen. The mechanics, costs, and use cases are not covered in the current materials. **Source material:** Yakeen service documentation. **Audience:** B2B integration team, compliance, onboarding.

## 17. Trademark and IP Protection (SAIP)

**Why it matters:** SalisAuto and its customer garages each hold trademarks and brand assets. The Saudi Authority for Intellectual Property (SAIP) administers a modern IP regime including the recent Patent Law amendments and the Trademark Law. A document on garage-branding, multi-tenant white-label IP arrangements, and SAIP enforcement is relevant especially for franchised garage chains. **Source material:** SAIP publications. **Audience:** Brand teams, legal counsel, franchise customers.

## 18. Bankruptcy Law and Distressed-Garage Workouts

**Why it matters:** The 2018 Bankruptcy Law modernized commercial-insolvency handling. For SalisAuto, the implications are: (a) what happens to customer data when a garage tenant enters bankruptcy, (b) what happens to a parts-supplier in the B2B Parts Network, (c) what creditor-of-the-platform rights arise. A document on the bankruptcy life-cycle would inform contract drafting. **Source material:** Bankruptcy Law (Royal Decree M/50 of 1439H); implementing regulations. **Audience:** Legal counsel, finance.

## 19. ZATCA Phase 2 — Wave Onboarding Detail

**Why it matters:** ZATCA Phase 2 (real-time e-invoicing integration) was launched in waves, with each wave covering progressively smaller taxpayers. The canonical compliance topic (`09_saudi_localization_and_compliance.md`) treats Phase 2 generally; a wave-by-wave document with effective-date math, integration steps per wave, and current wave thresholds would be a useful practitioner reference. **Source material:** ZATCA wave-onboarding announcements. **Audience:** Finance teams, ZATCA integration engineers.

## 20. ZATCA E-Invoicing Cryptographic Details

**Why it matters:** The QR-code TLV format and the cryptographic stamp mechanics are referenced in the compliance topic but not deeply walked. A standalone technical document — covering key generation, certificate enrollment via the Fatoora portal, hash computation, signature verification, and rollback after a key compromise — would support an engineering-team audience. **Source material:** ZATCA Phase 2 technical specifications. **Audience:** Backend engineers, security engineering.

## 21. Excise Tax (Selective Goods)

**Why it matters:** ZATCA also administers Excise Tax on selective goods (energy drinks, sugary drinks, tobacco, e-cigarettes). The relevance to a garage is tangential but real for retail-attached operations (e.g., a garage with a convenience-store add-on, a car-wash chain selling drinks). A short document clarifying when Excise applies and when not. **Source material:** Excise Tax Law; ZATCA guidance. **Audience:** Multi-format operators, finance.

## 22. Real Estate Transaction Tax (RETT)

**Why it matters:** RETT applies to real-estate transfers — relevant when a garage chain acquires or disposes of properties. Not core to the ERP, but the chain-level CFO will want to know the workflow. **Source material:** ZATCA RETT publications. **Audience:** Finance, CFO.

## 23. ZATCA Audit Process and Dispute Mechanism

**Why it matters:** When ZATCA audits a tenant — for VAT, for e-invoicing compliance, for Zakat — the process is structured: notification, document request, on-site visit, draft findings, dispute, settlement, appeal. SalisAuto's compliance module could pack the entire audit response. A dedicated document on the audit lifecycle would help operators. **Source material:** ZATCA audit procedure publications. **Audience:** Finance teams, tax advisors.

## 24. PDPL Sensitive-Category Edge Cases

**Why it matters:** PDPL's sensitive-category list includes location data, credit data, and (notably) data of children. For some garage workflows (e.g., a roadside-assistance app that uses real-time location, a child-passenger-seat installation workflow that records the child's data), the sensitive-category implications are non-obvious. A dedicated short document would close practical gaps. **Source material:** PDPL Implementing Regulation Article 16; SDAIA case decisions as published. **Audience:** Product leads on location-aware or child-data-touching features.

## 25. Cross-Border Data Transfer Impact Assessment (TIA) Template

**Why it matters:** PDPL Article 29 references appropriate safeguards and TIAs. A standalone TIA template, with worked examples for typical SalisAuto patterns (analytics consolidation, backup replication, OEM diagnostics-sharing with a foreign principal), would serve both SalisAuto's own compliance and customer requests for templates. **Source material:** PDPL Implementing Regulation; SDAIA TIA guidance. **Audience:** DPOs, compliance teams.

## 26. Saudi Personal Status Reform and HR Module Implications

**Why it matters:** Recent Saudi reforms — women driving (2018), women working in expanded sectors, Family Protection Law (2013, updated), Personal Status Law (M/73 of 1443H, 2022) — affect HR module configurability around leave types, family events, dependents, and Saudization weighting. A document tracking these reforms and the HR module's response is worth writing. **Source material:** Personal Status Law; MHRSD reform announcements. **Audience:** HR product owners, HR managers.

## 27. Saudi Federation of Chambers (Council of Chambers) Engagement

**Why it matters:** Beyond direct regulators, the Federation of Saudi Chambers is the industry-association layer. For SalisAuto, engagement with the National Committee for Automotive (under the Federation) is a strategic channel for sector-policy input. Not a regulatory document, but a regulatory-adjacent strategic one. **Source material:** Federation publications. **Audience:** Government-affairs leads, executive sponsors.

## 28. Free-Zone and Special-Economic-Zone Considerations

**Why it matters:** Saudi Arabia has launched Special Economic Zones (King Abdullah Economic City, Jazan, Ras Al-Khair, and the new SEZ under the Public Investment Fund). SEZs offer regulatory exemptions and tax incentives. A garage opening in an SEZ may have a materially different regulatory profile. **Source material:** ECZA (Economic Cities and Special Zones Authority) publications. **Audience:** Strategic-customer team.

## 29. Regional Headquarters (RHQ) Program Implications

**Why it matters:** The RHQ Program (effective January 2024) requires multinationals to establish their regional HQ in Saudi Arabia to win government contracts. The compliance and tax implications of RHQ relocation touch the multi-country pattern (Theme 8). A SalisAuto customer that is a multinational dealer or insurance group may navigate RHQ; the data-residency implications cascade. **Source material:** RHQ Program documentation; Ministry of Investment. **Audience:** Multi-country accounts, strategic accounts.

## 30. PDPL vs UAE PDPL and Bahrain PDPL — Comparative Guide

**Why it matters:** SalisAuto's Theme 8 (multi-country) requires comparative treatment of regional data-protection regimes. UAE published a federal Personal Data Protection Law in 2021 (Federal Decree-Law No. 45 of 2021); Bahrain has its own PDPL since 2018. A comparative document would support cross-border deployments without duplicating each country's full treatment. **Source material:** UAE PDPL; Bahrain PDPL; cross-references. **Audience:** Multi-country compliance, regional sales.

## 31. The Saudi Anti-Cybercrime Law

**Why it matters:** Royal Decree M/17 of 1428H (2007) — the Anti-Cybercrime Law — establishes criminal offences for unauthorized access, data interception, identity-related crimes, and online fraud. The law has been used in enforcement actions affecting tech vendors. A document on the offences relevant to SaaS providers, the criminal-vs-civil pathways, and the cooperation expectations with law enforcement would close a real gap. **Source material:** Anti-Cybercrime Law; recent enforcement actions. **Audience:** Legal counsel, CISO.

---

**Summary:** 31 discovered opportunities. Several map naturally as second-tier expansions of Theme 1; others bridge into Themes 4 (AI/ML Ops), 8 (multi-country), 11 (audit playbooks), and 12 (DR/BCP). A reasonable next-batch prioritization would tackle SABER (1), CCC mapping (4), SAMA Cyber Framework mapping (2), NDMO standards (3), Qiwa technical integration (14), and the comparative PDPL/UAE/Bahrain document (30) — those six map most directly to expected near-term enterprise-deal needs.
