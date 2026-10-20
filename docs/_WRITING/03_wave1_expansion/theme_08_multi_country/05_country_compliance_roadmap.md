# Theme 8.5 — Country Compliance Roadmap

> **The cross-country regulatory grid.** This document is the operational reference for what compliance obligations attach to SalisAuto in each priority country: e-invoicing (where required, in which technical format, on what timeline), data-residency (where it forces local hosting), labour-law variations that affect hiring and contracts, consumer-protection rules that affect customer terms, and the cost-to-comply per country. The audience is the Country Manager, the General Counsel, the CFO, the CTO, and the Head of People — each consults this document at country-launch planning, at regulatory-change events, and at annual compliance reviews.

---

## Executive Summary

A multi-country SaaS platform accumulates regulatory obligations the moment it bills a customer in a new country. Even before a legal entity is established locally, cross-border supply of digital services triggers tax-registration thresholds, consumer-protection law, data-protection law, and (where applicable) e-invoicing mandates. This document maps the obligations across ten priority countries (KSA, UAE, Kuwait, Qatar, Oman, Bahrain, Egypt, Jordan, Morocco, Kenya) and produces a comparative grid that drives launch sequencing, a per-country compliance backlog estimate (engineering, legal, operational hours), and a compliance-cost-to-enter estimation methodology. The grid covers seven obligation categories: corporate registration, tax registration (VAT plus corporate tax), e-invoicing, data residency, data protection, consumer protection, labour law. The methodology produces ranges: a clean GCC country (UAE, Bahrain) requires ~$80K–$140K compliance setup with 8–14 weeks effort; a tax-heavy GCC country (KSA, Egypt) requires $150K–$250K with 16–24 weeks; an Africa JV market requires variable cost dependent on JV terms with 20–36 weeks operational onboarding. The roadmap is reviewed quarterly; specific obligations are tracked in a per-country compliance backlog that the General Counsel maintains as a living document.

---

## Table of Contents

1. The Compliance Obligation Categories
2. Per-Country Obligation Matrix (10 Countries)
3. E-Invoicing — The Detailed Picture
4. Data Residency — When Local Hosting Is Forced
5. Data Protection — PDPL, GDPR-likes, and Country Variants
6. Labour-Law Variations
7. Consumer Protection and Distance-Selling
8. Compliance-Cost-to-Enter Estimation Methodology
9. Use Cases
10. Related Topics and Adjacent Documents
11. Sources
12. Audiences

---

## 1. The Compliance Obligation Categories

Country compliance obligations fall into seven categories, each with distinct ownership and engineering implications.

**Corporate registration** governs whether SalisAuto needs a legal entity in-country to sell to customers there. Most countries permit cross-border supply of digital services without local entity registration up to a threshold (revenue, customer count, or duration); above the threshold, registration becomes mandatory.

**Tax registration** covers VAT or its equivalent (GST in some jurisdictions, sales tax in others) plus corporate income tax. Each country has thresholds, filing cadences (monthly, quarterly, annually), formats (paper, portal upload, API), and penalty regimes.

**E-invoicing** is the structured-invoice mandate increasingly common across the region. KSA's ZATCA Phase 2 is the most advanced; UAE FTA's pilot is rolling out through 2026; Egypt's ETA system is mature; Jordan's Joofi is live; Morocco, Oman, and Bahrain are at varying stages of consultation and pilot.

**Data residency** is the requirement (where it exists) that certain categories of data be stored on infrastructure physically located in the country. KSA's PDPL and SAMA / NCA frameworks impose data-residency requirements for specific sectors (financial services, government) but not as a blanket SaaS rule. UAE has sector-specific residency. Other countries are mixed.

**Data protection** is the broader regime governing how personal data is collected, processed, transferred cross-border, and disposed of. PDPL (KSA), GDPR (extraterritorial impact for EU residents and EU-data exposure), UAE PDPL, Egypt Data Protection Law, Kenya DPA — each has distinct registration, DPO appointment, and breach-notification obligations.

**Consumer protection** governs B2C-flavoured terms, cooling-off periods, distance-selling notices, and refund obligations. Some KSA workshop owners are individual proprietors not LLCs — consumer protection may apply depending on the contract structure.

**Labour law** governs how SalisAuto hires locally: required-nationals quotas (Saudization, Emiratisation, Omanisation, Bahrainisation, Qatarisation, Kuwaitisation), working-hour rules, end-of-service gratuity, social-security contributions, work-permit processes.

## 2. Per-Country Obligation Matrix (10 Countries)

| Country | Corp reg threshold | VAT | E-invoice mandate | Data residency | DPA | Labour quota |
|---|---|---|---|---|---|---|
| KSA | SAR 1M cross-border or any local hire | 15% | ZATCA Phase 2 (live, mandatory) | Sectoral; SAMA-regulated, NCA-regulated | PDPL (live) | Nitaqat / Saudization |
| UAE | None for digital services up to threshold; AED-revenue-driven | 5% | FTA pilot rolling out 2024–26 | Sector-specific (telecoms, health) | UAE PDPL Federal Decree-Law 45/2021 | Emiratisation (FTA-listed firms) |
| Bahrain | BHD 50K threshold for several activities | 10% | NBR consultation stage | Light, sector-specific | PDPL 2018 | Bahrainisation |
| Qatar | Local sponsor or QFC | 0% | None | Light | Data Privacy Law 2016 | Qatarisation |
| Oman | OMR 50K MOCIIP threshold | 5% | OTA pilot consultation | Light | Personal Data Protection Law 2022 | Omanisation |
| Kuwait | KDIPA or 51% local | 0% | None | Light | Data Protection Decree 2024 (emerging) | Kuwaitisation |
| Egypt | EGP-revenue threshold; investor licence often needed | 14% | ETA mandatory B2B (live) | Sector-specific; CBE for financial | Data Protection Law 151/2020 | Some sectoral quotas |
| Jordan | JOD-revenue threshold; JIC licensing | 16% | Joofi (phased mandatory 2023+) | Light | Personal Data Protection Law 2023 | Jordanisation quotas |
| Morocco | DGI threshold; CRI registration | 20% (std) | DGI consultation; phased intent | Light; CNDP rules for personal data | Law 09-08 + CNDP authority | Moroccanisation (limited) |
| Kenya | KRA PIN threshold; foreign investor registration | 16% | TIMS mandatory phased | Kenya DPA local-storage triggers for some categories | Kenya DPA 2019 (active) | Various sectoral |

The matrix reveals patterns: e-invoicing is moving from "selective" to "blanket" across the region, with KSA / Egypt / Jordan / Kenya leading and UAE / Bahrain / Morocco / Oman in active rollout. VAT is harmonised in the GCC but with rate variations; MENA outside GCC has higher VAT rates. Data-residency requirements are sector-specific almost everywhere rather than blanket — the SaaS general rule is "store wherever you want as long as cross-border transfer mechanisms are in place" — but specific verticals (financial, government, healthcare) may force local storage.

## 3. E-Invoicing — The Detailed Picture

E-invoicing is the single most engineering-intensive compliance area for a multi-country SaaS platform. Each country's e-invoicing system has a distinct technical specification, distinct on-boarding flow, distinct certificate requirements, and distinct ongoing obligations.

**KSA — ZATCA Phase 2.** The most demanding regime in the region. Invoices must be issued as XML in the ZATCA invoice schema (a UBL 2.1 derivative); each invoice must carry a cryptographic stamp (digital signature) using a certificate issued by ZATCA; each invoice must be cleared (B2B) or reported (B2C-style simplified invoices) through ZATCA's Fatoora portal within a defined window; the integration runs via the Fatoora APIs. SalisAuto's KSA build supports Phase 2 since 2024.

**UAE — FTA e-invoicing.** Modelled on PEPPOL (the Pan-European Public Procurement Online network). UAE businesses register with the FTA as either issuers, accredited service providers, or both. Invoices flow as UBL 2.1 documents through accredited service providers; the receiver-issuer architecture is "4-corner" (sender, sender's SP, receiver's SP, receiver). The phased rollout targets full coverage of VAT-registered businesses through 2026. SalisAuto's UAE invoicing engine must integrate with an accredited service provider; the architecture choice (build vs use a service like Pagero, Avalara, Sovos) is a Year-2 engineering decision.

**Egypt — ETA e-invoicing.** Mature regime live since 2020 in phases. Invoices are XML in the ETA schema; issued via the ETA portal or API; carry a cryptographic signature via a USB token or a software-based certificate. Egyptian businesses must clear invoices through the ETA before they are legally valid for VAT purposes. SalisAuto's Egypt distributor handles ETA integration; SalisAuto's role is providing the line-item data via API to the distributor's invoicing system.

**Jordan — Joofi.** Phased rollout from 2023. Invoices flow through the national e-invoicing system; XML schema and API-based; required for VAT-registered businesses above thresholds.

**Bahrain, Oman, Morocco — Consultation and pilot stage.** Each tax authority has signalled intent through public consultations; technical specifications are evolving. The strategy is to build a flexible invoicing engine that can adapt to the eventual schemas; specific integrations begin when the mandate is published with a defined effective date.

**Kuwait, Qatar — No mandate.** Standard PDF tax invoices acceptable.

**Kenya — TIMS / eTIMS.** The Kenya Revenue Authority's structured-invoicing system is mandatory for VAT-registered businesses. Each invoice generates a control unit hash via an Electronic Tax Register (ETR) device or via the eTIMS software interface. Kenya JV must implement eTIMS.

The engineering pattern that supports this diversity is a **per-country invoicing-adapter architecture**. The core invoicing service produces a canonical invoice domain object; per-country adapters serialise it into the country's required format, apply the country's signing flow, submit to the country's portal, and capture the country's response (clearance number, hash, status). The adapter pattern isolates country-specific complexity from the core billing logic.

## 4. Data Residency — When Local Hosting Is Forced

Data residency rules vary widely. The default for SaaS in the region is **no blanket requirement** — most countries permit foreign-hosted SaaS subject to cross-border transfer mechanisms. Specific overrides:

- **KSA — Sectoral.** SAMA-regulated financial institutions are required to keep core banking data in-country; NCA's Essential Cybersecurity Controls impose residency for certain categories; PDPL requires cross-border transfer to be on a permitted basis (adequacy decision, contractual safeguards, or consent). For SalisAuto's general workshop customers, no residency mandate applies; for SalisAuto's potential SAMA-regulated customers (insurance integrations), the contract-level requirement may demand in-country storage of specific data fields.

- **UAE — Sectoral.** The Telecommunications and Digital Government Regulatory Authority (TDRA) imposes residency for telco-customer data; the Central Bank of UAE has residency expectations for regulated financial institutions; DIFC and ADGM have their own data-protection regimes.

- **Bahrain — Light.** Generally no residency requirement for SaaS; AWS me-south-1 region exists and is a practical option for any customer who wants in-country storage.

- **Egypt — Sectoral.** The Central Bank of Egypt has residency expectations for banking data; the Egyptian Telecom Regulatory Authority for telecoms; general SaaS has no blanket mandate.

- **Kenya — Conditional.** The Kenya DPA empowers the Data Commissioner to require local storage of sensitive personal data; specific guidance is still emerging.

The architectural response is the **dual-region capability**: SalisAuto's hosting strategy (file 06) supports primary-region hosting in KSA AWS me-central-1 with DR in Bahrain me-south-1, with the option to provision additional in-country regions when a high-value customer requires it. The data model is designed so that customer-scoped data can be sharded by region if needed.

## 5. Data Protection — PDPL, GDPR-likes, and Country Variants

Data-protection regimes across the region increasingly resemble GDPR in structure while diverging in detail.

**KSA PDPL** (Personal Data Protection Law, effective September 2023 with grace period and amendments through 2024) requires data controllers to register with SDAIA in some scenarios, to appoint a DPO above certain thresholds, to obtain consent for processing, to honour data-subject rights (access, rectification, deletion, portability, objection), and to notify breaches within 72 hours. Cross-border transfer requires adequacy, contractual safeguards, or specific exemptions.

**UAE PDPL** (Federal Decree-Law 45/2021) is broadly GDPR-shaped; DIFC and ADGM have their own DPLs with distinct compliance regimes. Free-zone entities operating in DIFC or ADGM follow those regimes.

**Bahrain PDPL** (2018, predates GDPR) covers personal data processing with consent requirements and data-subject rights.

**Qatar Data Privacy Law** (2016) — older framework with consent-based processing and sectoral oversight.

**Oman Personal Data Protection Law** (2022) — GDPR-shaped; effective from February 2023.

**Kuwait Data Protection Decree** — under development as of 2026.

**Egypt Data Protection Law 151/2020** — GDPR-shaped; implementing regulations have been delayed; the supervisory authority (the Data Protection Centre) is in the establishment phase.

**Jordan Personal Data Protection Law 2023** — GDPR-shaped; recently adopted.

**Morocco Law 09-08** — older but functional regime; CNDP (Commission Nationale de Contrôle de la Protection des Données) operates as the supervisory authority.

**Kenya Data Protection Act 2019** — GDPR-shaped; Office of the Data Protection Commissioner is active; mandatory registration of data controllers and processors above thresholds.

The compliance pattern is similar across countries: privacy notice, lawful basis identification, data-subject-request workflow, breach-notification workflow, DPO appointment where required, registration where required, data-processing-record maintenance, cross-border transfer mechanisms. SalisAuto's compliance posture treats the most demanding regime in scope as the baseline and applies it across all jurisdictions for efficiency, with country-specific additions only where required.

## 6. Labour-Law Variations

Each country's labour law affects the cost and timing of hiring in-country. Key dimensions:

**Nationalisation quotas.** KSA's Nitaqat programme classifies firms into Platinum, Green, Yellow, Red tiers based on Saudi-national workforce share; a SalisAuto KSA entity must hit the Green-or-above target to maintain work-permit issuance for expatriate hires. UAE's Emiratisation programme imposes a 2% annual increase in Emirati hires for firms above 50 employees, scaling. Oman's Omanisation, Bahrain's Bahrainisation, Qatar's Qatarisation, Kuwait's Kuwaitisation, and Jordan's Jordanisation quotas follow similar patterns. Each Country Manager's hiring plan must hit the national-quota target.

**Employment contract terms.** End-of-service gratuity is mandatory in GCC countries — typically 21 days' wages per year for the first five years, 30 days per year thereafter, with variations. Notice periods, probation lengths, leave entitlements, and termination grounds vary materially.

**Working hours.** Most GCC countries impose Ramadan-reduced working hours for Muslim employees. The KSA labour-law-reform of 2021 made several modernisations.

**Social security and benefits.** GOSI (KSA), GPSSA (UAE), PIFSS (Kuwait), PASI (Oman), SIO (Bahrain), GRSIA (Qatar), NIF (Jordan), CNSS (Morocco), NSSF (Kenya), Pension Commission (Egypt) — each requires registration and contribution.

**Work permits.** Iqama (KSA), labour card (UAE), work permits in other GCC, work-permit processes in Egypt, Jordan, Morocco, Kenya — each has timing, cost, and documentary requirements.

The Country Manager's hiring plan, the local employment contract templates, and the HR-compliance backlog are the operational outputs.

## 7. Consumer Protection and Distance-Selling

Most SalisAuto customers are B2B (workshops, fleets, insurers), but some segments (single-mechanic owner-operators, individual workshop owners) carry consumer-protection implications.

- **KSA Consumer Protection Regulation** — issued by the Ministry of Commerce; covers fair-trade practices, refund obligations, contract clarity.
- **UAE Consumer Protection Law (Federal Law 15/2020)** — broad consumer rights framework.
- **Egypt Consumer Protection Law 181/2018** — refund rights, distance-selling disclosures.
- **Other countries** — similar frameworks of varying maturity.

The default SalisAuto contract structure treats all customers as business customers; where a customer is plausibly an individual proprietor, the contract includes consumer-protection-friendly clauses (clear refund terms, transparent renewal notices, cooling-off where applicable).

## 8. Compliance-Cost-to-Enter Estimation Methodology

The compliance cost to enter a new country is the sum of:

- **One-time legal setup**: entity registration, tax registrations, DPA registrations, sector-specific registrations.
- **One-time engineering**: e-invoicing integration, tax-engine configuration, data-residency configuration if needed, country-specific contract templates.
- **Recurring legal**: ongoing counsel retainer, annual returns and filings.
- **Recurring tax**: VAT filings (monthly or quarterly), corporate-tax filing (annual), tax-engine maintenance.
- **Recurring HR-compliance**: nationalisation reporting, social-security contributions admin, payroll-tax administration.
- **Recurring data protection**: DPO retainer if required, annual DPA renewals where required.

A simple model:

```
Country compliance cost (Y1, USD) =
    legal_setup
  + engineering_setup
  + (legal_annual + tax_annual + hr_annual + dp_annual) * (1 + buffer)
```

| Country | Legal setup | Eng setup | Legal annual | Tax annual | HR annual | DP annual | Y1 total |
|---|---|---|---|---|---|---|---|
| KSA | $30K | $80K (ZATCA done) | $50K | $40K | $40K | $25K | $265K |
| UAE | $15K | $45K (FTA pilot) | $30K | $25K | $25K | $20K | $160K |
| Bahrain | $8K | $20K | $15K | $15K | $15K | $10K | $83K |
| Qatar | $25K | $10K | $25K | $15K | $20K | $10K | $105K |
| Oman | $12K | $25K | $20K | $18K | $20K | $12K | $107K |
| Kuwait | $20K (partner) | $5K | $15K | $10K | $15K | $8K | $73K |
| Egypt | $20K (via distrib) | $60K (ETA integration) | $30K | $25K | $25K | $15K | $175K |
| Jordan | $15K | $40K (Joofi) | $20K | $18K | $18K | $15K | $126K |
| Morocco | $25K | $35K | $30K | $25K | $25K | $18K | $158K |
| Kenya | $25K (JV) | $50K (TIMS) | $35K | $30K | $30K | $25K | $195K |

The model is indicative; actuals vary based on entity choice, partner economics, and integration complexity. The model is updated each time a country is opened with actuals; the next country planning uses the updated baseline.

## 9. Use Cases

**Use case 1 — UAE FTA mandates e-invoicing for SalisAuto's customer cohort by Q3 2026.** The UAE invoicing-engine integration is on the engineering backlog. The General Counsel surfaces the binding effective date; the CTO accelerates the integration project; the chosen accredited service provider is engaged; cutover testing runs in Q2; production go-live ahead of the mandate.

**Use case 2 — KSA PDPL amendment introduces a new DPO-registration requirement.** The General Counsel reviews; the existing DPO contractor's registration is updated; the policy is republished; affected customer-facing notices are revised; the change is documented in the compliance register.

**Use case 3 — A Kenyan customer requires data residency for personal data of their fleet drivers.** The contract includes a residency clause; SalisAuto deploys a Kenya-shard subset using AWS Cape Town (the nearest African region) or a Kenya local hosting partner; technical architecture file 06 elaborates.

**Use case 4 — A SAMA-regulated insurance group becomes a SalisAuto customer in KSA.** The customer's data-residency requirement extends to all SAMA-regulated categories; SalisAuto confirms KSA-region hosting; the contract includes the SAMA-required clauses on data sovereignty and breach notification.

**Use case 5 — Quarterly compliance review finds an Egyptian VAT filing was late.** The CFO and the distributor identify the cause (a public-holiday miscalibration); penalty paid; root cause documented; the calendar is updated.

## 10. Related Topics and Adjacent Documents

- `00_theme_overview.md` — the parent expansion framework.
- `01_gcc_expansion_sequencing.md` — country-specific entry decisions.
- `02_mena_expansion.md` — MENA-specific complications.
- `06_in_country_hosting_strategy.md` — data-residency-driven hosting decisions.
- `07_channel_strategy_by_country.md` — partner and JV agreements that incorporate compliance allocation.
- Theme 1 (Saudi regulatory) — the KSA baseline.
- Theme 11 (Audit & Compliance Playbooks) — auditor-specific evidence requirements.

## 11. Sources

- ZATCA Phase 2 specification documents.
- UAE FTA e-invoicing programme documentation.
- Egyptian Tax Authority e-invoicing specifications.
- Jordan Joofi e-invoicing portal documentation.
- Kenya Revenue Authority TIMS / eTIMS guidance.
- KSA PDPL Implementing Regulations (SDAIA).
- UAE PDPL (Federal Decree-Law 45/2021).
- Bahrain PDPL (Law 30/2018).
- Oman PDPL (Royal Decree 6/2022).
- Egypt Data Protection Law 151/2020.
- Kenya Data Protection Act 2019.
- Each country's Ministry of Labour / Manpower / Human Resources publications.

## 12. Audiences

- **General Counsel** — primary owner of the compliance register.
- **Country Managers** — operational owners per country.
- **CFO** — tax-filing and registration owner.
- **CTO and engineering leads** — implementing the technical obligations.
- **Head of People** — labour-law and nationalisation obligations.
- **Board Audit Committee** — quarterly compliance reporting recipient.
- **Investors and prospective acquirers** — diligence on cross-country regulatory exposure.

---

## Appendix A — The Country-Compliance Register and Operating Cadence

The compliance roadmap is not a static reference document — it is operationalised as a **living compliance register** maintained by the General Counsel and reviewed on a defined cadence. The register's purpose is to ensure that obligations are tracked, owners are assigned, deadlines are surfaced, and evidence is collected. The register has the following structural fields per obligation row: country, obligation category, specific obligation description, source legal reference, effective date, owner (functional and named individual), recurring cadence (one-time, monthly, quarterly, annual), next-due-date, evidence-collection requirements, status (compliant, action required, blocked, deferred), notes. The register lives in a structured document store (Notion, Confluence, or a compliance-specific tool like Vanta, Drata, or Secureframe extended for non-US compliance) and is exported quarterly into a PDF for the Audit Committee pack.

The **operating cadence** is layered. Weekly: the General Counsel's team reviews status of any obligation with a next-due-date in the coming 30 days. Monthly: the General Counsel and the CFO jointly review the register's status across all countries, flagging any obligation with status "action required" or "blocked". Quarterly: the Audit Committee receives a one-page summary of the register, with material status changes highlighted; the Country Managers each present a five-minute country-specific compliance update. Annually: the register is fully audited internally — each obligation row is verified against current regulation, owners are re-confirmed, evidence files are spot-checked. The annual audit is timed to feed into the external audit's planning phase.

The register also functions as the operational data source for the **board's quarterly enterprise-risk report**, which aggregates compliance risk across countries and categories. A compliance obligation in "blocked" status for more than 30 days automatically escalates to the CEO; obligations in "action required" for more than 60 days escalate to the COO. The escalation rules prevent silent accumulation of risk.

## Appendix B — Country-Compliance Pre-Launch Checklist

Each country's pre-launch checklist contains approximately 35–50 items, organised by obligation category. The KSA pre-launch checklist is the most extensive reference; new-country checklists are tailored from the KSA template. Indicative items for a clean GCC country (UAE-grade) include: MISA-equivalent foreign-investor licence approved; Commercial Registration issued; tax (VAT and CIT where applicable) registrations completed; e-invoicing service-provider contracted and integration tested; bank accounts opened with at least two banks; nationalisation-tier baseline established; first local hire's work permit issued; mandatory health-insurance policy in place; data-protection registration (where applicable) submitted; privacy notice translated to local language(s); customer-facing contract templates localised and legal-reviewed; sample invoice issued and validated against tax-authority specification; first regulatory filing (e.g., the first month's VAT return) successfully filed; emergency-response procedures (breach-notification, regulatory-incident) documented; compliance register populated with country-specific rows.

The checklist is signed off by the General Counsel, the CFO, and the Country Manager before the country launch is announced publicly. Sign-off captures the date, the named individuals, and any caveats. The signed checklist is stored in the country's launch-readiness folder and is the artefact the Audit Committee can request to verify launch quality.

## Appendix C — Regulatory-Change Monitoring

Regulatory regimes in the region are evolving rapidly. ZATCA Phase 2 was a major change; the UAE introduced corporate income tax in 2023; Bahrain doubled VAT; Egypt's e-invoicing programme is in its fifth iteration of guidance; Kenya's data-protection regulations are still being implemented. The General Counsel maintains a **regulatory-change monitoring** programme that consists of: subscription to official regulator publications and gazette feeds per country; relationships with the in-country counsel in each priority jurisdiction with a quarterly call cadence; membership in regional business chambers (American Chambers of Commerce in the GCC, the European Business Council, MENA-specific industry associations); attendance at regulatory consultations and public comment periods; participation in the SaaS-industry working groups where they exist.

When a material regulatory change is identified, the General Counsel issues a regulatory alert to the affected functional owners (CTO for technical changes like e-invoicing schema updates; CFO for tax-rate changes; Head of People for labour-law changes), the executive team, and where appropriate the Audit Committee. The alert includes: a description of the change, the effective date, the affected SalisAuto entities or workflows, the estimated implementation effort, the owner of the implementation work, and the deadline for implementation. The alert is logged in the compliance register and tracked through to implementation.

The regulatory-change monitoring programme also produces an annual **horizon report** that looks 12–24 months ahead at known and signalled regulatory developments across all priority countries. The horizon report informs the budget cycle (compliance engineering work is forecast and resourced) and the country-sequencing reviews (a country with a material regulatory development on the horizon may be moved up or down in the queue accordingly).

## Appendix D — Tax-Engine Architecture for Multi-Country Compliance

The tax engine is the architectural component that converts a transaction into the correct tax-impact line items for the country of the transaction. The KSA implementation supports 15% VAT with ZATCA Phase 2 invoicing; subsequent country additions extend the engine with each country's specific rules. The architectural pattern is a **rules engine plus per-country adapters**, with the rules engine evaluating tax-impact at transaction time and the adapters serialising the resulting invoice into the country's required format.

The core rules engine accepts a transaction context: the supplier entity, the customer (with country, VAT-registration status, exemption status), the line items (with product category, quantity, unit price), and the date. The engine evaluates: which country's tax rules apply (typically the customer's country for B2B SaaS); what rate applies to each line item (standard, reduced, zero, exempt, out-of-scope); whether the customer's VAT-registration status changes the treatment (reverse-charge, intra-GCC reverse-charge); whether any cross-border digital-services rules apply; whether withholding tax applies to the transaction. The engine produces a tax-decomposition output that the invoicing layer renders.

The adapter pattern supports country-specific output formats. The ZATCA adapter produces XML in the ZATCA UBL schema with cryptographic signing; the FTA adapter produces UBL via the accredited service provider; the ETA adapter produces XML in the Egyptian schema; the Joofi adapter produces the Jordan schema; the Bahrain NBR adapter produces compliant tax invoices in PDF (until the structured-invoicing mandate is published, at which point the adapter is upgraded); the Kenya eTIMS adapter produces the control-unit-signed invoice. Each adapter is independently versioned, independently tested, and independently swappable as regulations evolve.

The tax engine is a critical compliance artefact. Its rules are reviewed quarterly by the General Counsel and the CFO; its outputs are spot-checked monthly; it is part of the external audit scope each year. Material rule changes (a new country, a rate change, a new exemption category) follow a defined change-management process: rule drafted by the tax-tech team, reviewed by tax counsel, approved by the CFO, tested in staging with sample transactions, deployed to production with a documented effective date.

## Appendix E — Customer-Facing Compliance Communications

Customers expect transparency on how SalisAuto handles their data, their invoices, and their compliance footprint. The compliance communication artefacts that customers receive include: the per-jurisdiction Privacy Policy (in local language and English); the per-jurisdiction Data Processing Addendum offered as a contract attachment; the Trust Centre page on the marketing site listing certifications (ISO 27001, SOC 2 where applicable), data-residency commitments, and compliance attestations; the customer-portal compliance dashboard that shows the customer's tenant residency, the controls applicable to their account, and any compliance-related events (breach notifications, regulatory communications affecting their account).

The customer-facing compliance communications are also a sales artefact. Enterprise prospects increasingly run security and compliance reviews as part of procurement; SalisAuto's library of standard answers (CSA CAIQ, SIG, HECVAT, and country-specific bank questionnaires) is maintained jointly by the Security team and the Sales Engineering team. The library is sized at approximately 300–500 standard Q&A entries and grows each quarter as new questions are encountered.

The communications also include **mandatory regulatory notices** that some jurisdictions require be displayed to customers — for example, KSA's PDPL implementing regulations require certain notices on consent screens; UAE PDPL requires breach-notification timing commitments. Each new country launch reviews the mandatory notices and adds them to the UI through the i18n pipeline.
