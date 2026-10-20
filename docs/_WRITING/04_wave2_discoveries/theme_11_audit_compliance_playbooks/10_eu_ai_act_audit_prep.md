# EU AI Act Audit Preparation Playbook

## Executive Summary

Regulation (EU) 2024/1689 — the Artificial Intelligence Act — entered into force on 1 August 2024 and has phased application: prohibited-AI provisions from 2 February 2025, general-purpose AI (GPAI) obligations from 2 August 2025, the bulk of high-risk-AI obligations from 2 August 2026, and full applicability by 2 August 2027. SalisAuto's SLIS-GMS today is largely a non-EU SaaS, but three trajectories pull the company into AI Act scope: (1) the planned 2026/2027 EU expansion targeting Spain, Germany, Netherlands, and Belgium; (2) existing EU-customer interactions through cross-border KSA OEM relationships (BMW Group, Mercedes, Volkswagen); (3) the SLIS-GMS AI-powered modules (parts demand-forecasting, used-vehicle pricing, fraud-scoring for credit assessments, predictive maintenance) which intersect with high-risk and limited-risk categories. This playbook walks through the AI Act's risk-based architecture, the classification logic, the high-risk system obligations, GPAI rules, conformity assessment routes, post-market monitoring, and the evidence pack required for an EU notified-body audit or competent-authority inspection. It is calibrated to a SalisAuto where AI Act readiness must scale from "out-of-scope today" to "fully conformant by 2027."

## Table of Contents

1. AI Act — Regulation Overview
2. Scoping for SalisAuto's EU Exposure
3. Risk Categories and Classification Logic
4. High-Risk System Obligations
5. GPAI and Foundation-Model Obligations
6. Conformity Assessment and CE Marking
7. Control Mapping and Evidence Catalogue
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. AI Act — Regulation Overview

### 1.1 Authoring and Authority

Regulation (EU) 2024/1689 of the European Parliament and Council was adopted 13 June 2024, published in the OJEU 12 July 2024, in force 1 August 2024. Competent authorities are designated at Member-State level (typically a national AI authority — for example Spain's AESIA, Germany's BNetzA, Netherlands' AP) and coordinated through the EU AI Office (Commission DG CNECT) and the European Artificial Intelligence Board.

### 1.2 Regulation at a Glance

| Element | Description |
|---------|-------------|
| Approach | Risk-based: unacceptable / high / limited / minimal |
| Extraterritorial | Yes — applies if AI output used in EU |
| Conformity assessment | Required for high-risk |
| CE marking | Required for high-risk |
| Post-market monitoring | Required |
| Penalties | Up to EUR 35m or 7% global turnover (prohibited); EUR 15m or 3% (high-risk) |
| Sandboxes | Member-State regulatory sandboxes available |
| Enforcement start | Phased 2025-2027 |

### 1.3 Risk Pyramid

```
              +---------------------+
              |   UNACCEPTABLE RISK |   Prohibited (Art. 5)
              +---------------------+
              |       HIGH RISK     |   Annex III + Annex I sectors (Art. 6)
              +---------------------+
              |     LIMITED RISK    |   Transparency obligations (Art. 50)
              +---------------------+
              |     MINIMAL RISK    |   No specific obligations (voluntary codes)
              +---------------------+

         Plus: General-Purpose AI (GPAI) horizontal layer.
```

### 1.4 Why SalisAuto Cares

1. **EU expansion 2026/27.** Selling SLIS-GMS into Germany, Spain, Netherlands, Belgium means EU establishment or EU-customer routes — full AI Act scope.
2. **OEM-driven extraterritoriality.** BMW Group, Mercedes, VW headquartered in EU; data and model outputs from SLIS-GMS used in EU. Extraterritorial trigger applies.
3. **High-risk module candidates.** Credit-scoring (fraud detection on dealer-finance applications) is Annex III item 5(b); workforce-management (KPI scoring for service technicians) may fall under Annex III item 4(a).

---

## 2. Scoping for SalisAuto

### 2.1 Scope Statement

> "EU AI Act obligations apply to all SalisAuto Technologies LLC AI systems whose output is intended to be used, or is in fact used, in the European Union, including (i) SLIS-GMS modules deployed to EU dealers from 2027, (ii) AI-derived analytics shipped to EU-headquartered OEM customers, (iii) any GPAI fine-tuned by SalisAuto for EU-bound services. SalisAuto acts as Provider (for SalisAuto-developed AI) and as Deployer (for third-party AI used internally on EU operations)."

### 2.2 Roles

The Act distinguishes:

- **Provider** — develops or places AI on EU market. Heaviest obligations.
- **Deployer** — uses AI under its own authority (was "User" in drafts).
- **Importer / Distributor** — supply-chain roles.
- **Authorised Representative** — EU-based representative for non-EU providers (mandatory for SalisAuto pre-establishment).

### 2.3 Authorised Representative

Before EU placement, SalisAuto appoints an EU-based AR. Options under evaluation: AR-as-a-service firm in Dublin, or appointment of EU subsidiary (planned 2027). AR holds technical documentation and liaises with authorities.

---

## 3. Risk Categories and Classification Logic

### 3.1 Prohibited Practices (Art. 5)

Outright bans applicable from 2 Feb 2025:

- Subliminal / manipulative AI causing harm.
- Exploitation of vulnerabilities of specific groups.
- Social scoring by public authorities (and broadly).
- Real-time remote biometric identification in public spaces by law enforcement (narrow exceptions).
- Untargeted facial-image scraping for databases.
- Emotion recognition in workplace and education (limited exceptions).
- Biometric categorisation for sensitive attributes.
- Predictive policing solely on profiling.

SalisAuto self-assessment: none of these apply. Documented in internal AI Use Inventory.

### 3.2 High-Risk (Art. 6)

Two routes to high-risk classification:

**Route A (Art. 6(1))** — AI is a safety component of a product covered by EU harmonisation legislation listed in Annex I (e.g., machinery, medical devices, vehicles). SalisAuto's predictive-maintenance AI used in EU-sold vehicle fleets potentially relevant.

**Route B (Art. 6(2))** — Standalone AI in areas listed in Annex III:

| Annex III Area | SalisAuto Module Candidate |
|----------------|---------------------------|
| Biometrics | None |
| Critical infrastructure | None |
| Education | None |
| Employment / worker management | Service-tech KPI / scheduling (in scope) |
| Essential private services (creditworthiness) | Dealer-finance fraud scoring (in scope) |
| Law enforcement | None |
| Migration / asylum / border | None |
| Justice / democracy | None |

### 3.3 Limited Risk (Art. 50)

Transparency obligations: tell users they are interacting with AI (chatbots), label deep-fakes, mark AI-generated content, inform when emotion-recognition or biometric-categorisation systems are used. SalisAuto modules in scope: customer-service chatbot, AI-generated parts-demand reports.

### 3.4 Minimal Risk

Default for all other AI: spam filters, dealer-page recommendations, dynamic pricing within tight bounds. Voluntary codes of conduct.

### 3.5 SalisAuto AI Use Inventory (Excerpt)

| AI System ID | Function | EU Use? | Classification | Provider/Deployer |
|--------------|----------|---------|----------------|-------------------|
| AI-001 | Parts demand forecasting | Planned EU 2027 | Minimal | Provider |
| AI-002 | Used-vehicle pricing | Planned EU 2027 | Minimal-Limited | Provider |
| AI-003 | Dealer credit-fraud scoring | EU OEM customer 2026 | High (Annex III 5(b)) | Provider |
| AI-004 | Service-tech KPI / scheduling | Planned EU 2027 | High (Annex III 4(a)) | Provider |
| AI-005 | Predictive-maintenance (in-vehicle) | EU OEM customer 2026 | Potentially high (Annex I) | Provider |
| AI-006 | Customer-service chatbot | Planned EU 2027 | Limited (Art. 50) | Provider |
| AI-007 | Vendor fraud detection (internal) | EU vendors | Minimal | Deployer |

---

## 4. High-Risk System Obligations

### 4.1 Provider Obligations (Art. 16 et seq.)

For each high-risk system SalisAuto must:

1. Establish a **Risk Management System** across the lifecycle (Art. 9).
2. Implement **Data Governance** (Art. 10) — training, validation, test data quality, bias detection, representativeness.
3. Maintain **Technical Documentation** (Art. 11 + Annex IV).
4. Enable **Record-Keeping (Logs)** (Art. 12).
5. Provide **Transparency Information** to deployers (Art. 13).
6. Enable **Human Oversight** (Art. 14).
7. Ensure **Accuracy, Robustness, Cybersecurity** (Art. 15).
8. Implement a **Quality Management System** (Art. 17).
9. Affix **CE marking** and register in EU database (Art. 48, 49, 71).
10. Perform **Conformity Assessment** (Art. 43).
11. Conduct **Post-Market Monitoring** (Art. 72).
12. Report **Serious Incidents** within 15 days (Art. 73).

### 4.2 Deployer Obligations (Art. 26)

- Use system in accordance with instructions.
- Assign human oversight.
- Conduct Fundamental Rights Impact Assessment (FRIA) if public authority or service of essential public character (limited SalisAuto applicability).
- Monitor and inform provider of risks / incidents.
- Cooperate with authorities.

### 4.3 Documentation Spine

Annex IV technical documentation (mandatory) covers: general description, design, monitoring, performance, risk management, changes, EU DoC, post-market plan. SalisAuto's tech-doc template is a single Confluence space per high-risk system.

### 4.4 Data Governance Specifics (Art. 10)

For each high-risk training run SalisAuto records: data provenance, collection methods, labelling decisions, examination for biases, identification of gaps, statistical properties. Failure to evidence Article 10 is the most common deficiency in EU pilot enforcement actions.

### 4.5 Human Oversight (Art. 14)

Each deployment must enable a human to: understand capabilities/limitations, monitor operation, intervene/override, halt. SalisAuto designs an "Oversight Console" surfacing model confidence, drift alerts, override controls for each high-risk module.

---

## 5. GPAI and Foundation-Model Obligations

### 5.1 GPAI Obligations (from 2 Aug 2025)

For general-purpose AI models, providers must:

- Draw up and maintain technical documentation.
- Provide information and documentation to downstream providers.
- Comply with copyright (Art. 53(1)(c)).
- Publish a summary of training data (Art. 53(1)(d)).
- Maintain Code of Practice adherence or equivalent.

### 5.2 Systemic-Risk GPAI

Models exceeding 10^25 FLOPs training compute or designated by Commission as systemic-risk face additional obligations: model evaluation, systemic-risk assessment, adversarial testing, incident reporting, cybersecurity protection.

### 5.3 SalisAuto Posture

SalisAuto does not train foundation models. SalisAuto **uses** third-party GPAI (Anthropic Claude, OpenAI GPT-4 family, Mistral) and **fine-tunes** for specific tasks. Under the AI Act, fine-tuning that significantly modifies a GPAI may trigger downstream-provider obligations. SalisAuto's posture: limit fine-tuning to non-systemic-risk modes; document data lineage; maintain Annex XI-style transparency.

### 5.4 Code of Practice Adherence

SalisAuto commits to the General-Purpose AI Code of Practice as a recognised compliance route for GPAI obligations, while building organisation-specific documentation aligned to Article 53.

---

## 6. Conformity Assessment and CE Marking

### 6.1 Conformity Routes (Art. 43)

| Route | Used For |
|-------|----------|
| Internal control (Annex VI) | Most Annex III high-risk systems |
| Notified-body assessment (Annex VII) | Biometric / safety-component high-risk |

SalisAuto's high-risk modules (AI-003, AI-004, AI-005) follow Annex VI internal-control route. Annex IV technical documentation must be complete; harmonised standards (forthcoming CEN-CENELEC JTC 21 deliverables) provide presumption of conformity.

### 6.2 EU Declaration of Conformity

Drawn up by Provider; states regulation compliance; signed by authorised signatory; held for 10 years. Template under SalisAuto Legal & Compliance.

### 6.3 CE Marking

Affixed to high-risk AI system (in the digital interface for SaaS) per Art. 48. Identification number of notified body (if Annex VII) accompanies CE mark.

### 6.4 EU Database Registration (Art. 71)

Providers register each high-risk system in the EU Database, including: provider details, name and intended purpose, status, conformity assessment carried out.

### 6.5 Lifecycle Diagram

```
+----------------+    +----------------+    +----------------+
|   Design       | -> | Risk Mgmt +    | -> | Data Gov +     |
|                |    | Tech Doc       |    | Training       |
+----------------+    +----------------+    +----------------+
                                                    |
                                                    v
+----------------+    +----------------+    +----------------+
| CE Mark + DoC  | <- | Conformity     | <- | Internal       |
| + EU DB Reg    |    | Assessment     |    | Validation     |
+----------------+    +----------------+    +----------------+
        |
        v
+----------------+    +----------------+    +----------------+
| Deploy + Logs  | -> | Post-Market    | -> | Serious-       |
| + Oversight    |    | Monitoring     |    | Incident       |
|                |    |                |    | Reporting      |
+----------------+    +----------------+    +----------------+
```

---

## 7. Control Mapping and Evidence Catalogue

### 7.1 Cross-Standard Map

| Topic | AI Act | ISO 42001 (AIMS) | NIST AI RMF | GDPR |
|-------|--------|------------------|-------------|------|
| Governance/QMS | Art. 17 | Cl. 4-10 | Govern | Art. 24 |
| Risk Mgmt | Art. 9 | Cl. 6.1 | Map/Measure | Art. 35 (DPIA) |
| Data Governance | Art. 10 | A.7 | Measure | Art. 5/9 |
| Tech Doc | Art. 11 / Annex IV | A.4 | Govern | Art. 30 (RoPA) |
| Logging | Art. 12 | A.6 | Manage | Art. 30 |
| Transparency | Art. 13/50 | A.5 | Govern | Art. 13/14 |
| Human Oversight | Art. 14 | A.9 | Govern/Manage | n/a |
| Accuracy/Robustness | Art. 15 | A.8 | Measure | n/a |
| Incident report | Art. 73 | A.6.3 | Manage | Art. 33 |

### 7.2 Evidence Catalogue

| Evidence ID | Description | Location | Owner |
|-------------|-------------|----------|-------|
| AI-001 | AI Use Inventory (org-wide) | GRC | AI Compliance Lead |
| AI-002 | Risk Mgmt System (per high-risk) | Confluence | Model Owner |
| AI-003 | Data Governance records (Art. 10) | DVC repo | Data Lead |
| AI-004 | Technical Documentation (Annex IV) | Confluence | Model Owner |
| AI-005 | Model cards / dataset cards | GitHub | ML Eng |
| AI-006 | Training logs (Art. 12) | MLflow / S3 | ML Eng |
| AI-007 | Bias / fairness test reports | SharePoint | Data Sci |
| AI-008 | Robustness / adversarial test reports | SharePoint | Data Sci |
| AI-009 | Cybersecurity test reports (Art. 15) | SecOps | CISO |
| AI-010 | Human-oversight design (Oversight Console) | Confluence | Product |
| AI-011 | Transparency notice to deployer | Customer portal | Product |
| AI-012 | EU DoC | Legal | Legal |
| AI-013 | Conformity assessment records (Annex VI) | Legal | AI Compliance Lead |
| AI-014 | EU Database registration confirmation | EU DB | AI Compliance Lead |
| AI-015 | Post-market monitoring plan | Confluence | Product |
| AI-016 | Post-market monitoring reports | Datadog / dashboards | Product |
| AI-017 | Serious-incident register | GRC | AI Compliance Lead |
| AI-018 | Authorised Representative agreement | Legal | Legal |
| AI-019 | QMS manual (Art. 17) | Confluence | Quality Mgr |
| AI-020 | FRIA (for in-scope deployers) | Privacy Portal | DPO |
| AI-021 | GPAI usage register (third-party models) | GRC | AI Compliance Lead |
| AI-022 | Code-of-Practice adherence statement | Legal | Legal |
| AI-023 | Training records — AI-handling staff | LMS | HR |
| AI-024 | Internal audit report — AI Act | Audit | Internal Audit |
| AI-025 | Notified-body correspondence (if applicable) | Legal | Legal |

---

## 8. Audit Lifecycle and Common Findings

### 8.1 Phased Application Calendar

```
2 Feb 2025  ---> Prohibited practices live
2 Aug 2025  ---> GPAI obligations live
2 Aug 2026  ---> Most high-risk obligations live
2 Aug 2027  ---> Full applicability (incl. Annex I products)
```

### 8.2 Enforcement Surface

Member-State competent authorities conduct market surveillance; can demand documentation, inspect, issue corrective measures, fines. Cross-border cases coordinated by EU AI Office.

### 8.3 Common Findings (Pilot Enforcement / Sandboxes)

1. **Article 10 data-governance shortfalls** — incomplete provenance.
2. **Missing FRIA in deployer-side public-service uses.**
3. **CE marking on SaaS unclear** — where does the mark go in a digital product.
4. **Post-market monitoring plans theoretical** — no operational dashboards.
5. **Human oversight design absent** — no tooling for override.
6. **GPAI downstream-provider docs missing** when SalisAuto fine-tunes.
7. **AI Use Inventory incomplete** — shadow AI from individual teams.

---

## 9. Use Cases

### Use Case 1 — Dealer Credit-Fraud Scoring for German BMW Dealer Group

SalisAuto's AI-003 (credit-fraud scoring) ships to a German BMW dealer group. The system scores dealer-finance applicants for fraud signals. Classification: high-risk under Annex III 5(b). SalisAuto completes: risk-mgmt file (AI-002); data-governance file showing training set was de-biased across age/gender/nationality proxies (AI-003); technical documentation (AI-004); Oversight Console enables dealer credit officer to view top-5 model features and override (AI-010); logs retained 12 months (AI-006). EU DoC signed (AI-012); registered in EU DB (AI-014). German competent authority requests evidence in a market-surveillance check; SalisAuto produces pack in 5 days. No findings.

### Use Case 2 — Predictive Maintenance for Mercedes Fleet (Spain)

AI-005 is embedded in a fleet-telematics service sold to a Mercedes-operated rental subsidiary in Spain. Classification analysis identifies it as Annex I safety-adjacent. SalisAuto opts for the Annex VII notified-body route (conservative). Notified body in Madrid conducts technical-documentation review and surveillance audit. SalisAuto's QMS (AI-019) and post-market plan (AI-015) demonstrate continuous monitoring against the EU drift KPI. AESIA observes from the side; no enforcement triggered.

### Use Case 3 — Internal Vendor Fraud Detection (Deployer Role)

SalisAuto uses a third-party GPAI-based fraud-detection SaaS internally for vendor-onboarding risk. Classification: minimal (internal, not Annex III deployer-trigger). However, SalisAuto records the system in AI Use Inventory (AI-001), captures provider documentation (AI-021), and tracks third-party GPAI compliance. When EU subsidiary spins up in 2027, the same governance carries through without retrofit.

---

## 10. Related Topics

- ISO/IEC 42001:2023 (AI Management System)
- NIST AI Risk Management Framework
- EU GDPR (Art. 22 automated decisions; Art. 35 DPIA)
- KSA PDPL
- General-Purpose AI Code of Practice
- CEN-CENELEC JTC 21 harmonised standards
- SalisAuto EU Expansion Programme
- Model cards / Datasheets for Datasets
- Article 6 classification debates
- Notified bodies (e.g., TUV, BV, SGS for AI)

---

## 11. Sources

- Regulation (EU) 2024/1689 — Artificial Intelligence Act, OJEU 12 Jul 2024
- AI Act Annex III — high-risk areas
- AI Act Annex IV — technical documentation
- AI Act Annex VI/VII — conformity assessment routes
- AI Act Annex XI — GPAI technical documentation
- EU AI Office guidance (2025-2026)
- ISO/IEC 42001:2023 AI Management Systems
- ISO/IEC 23894:2023 AI Risk Management
- NIST AI RMF 1.0
- General-Purpose AI Code of Practice (final 2025)
- AESIA, BNetzA, AP, CNIL national-authority guidance
- CEN-CENELEC JTC 21 work programme

---

## 12. Audiences

- SalisAuto AI Compliance Lead
- Chief AI Officer / Head of Data
- Legal Counsel (EU)
- DPO (overlapping GDPR/PDPL)
- ML Engineering Leads (per high-risk module)
- Product Managers (high-risk modules)
- CISO (Art. 15 cyber)
- Internal Audit
- EU Authorised Representative
- EU Subsidiary GM (from 2027)
- Member-State competent authorities (AESIA, BNetzA, AP, CNIL)
- EU AI Office
- Notified bodies (if Annex VII used)
- OEM EU customers (BMW, Mercedes, VW)
