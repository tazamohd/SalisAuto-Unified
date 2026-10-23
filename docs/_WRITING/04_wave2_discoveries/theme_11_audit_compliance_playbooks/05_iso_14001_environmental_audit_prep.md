# ISO 14001:2015 Environmental Management Audit Preparation Playbook

## Executive Summary

ISO 14001:2015 is the international standard for Environmental Management Systems (EMS). It specifies the requirements for an organisation to enhance its environmental performance, fulfil compliance obligations, and achieve its environmental objectives. While SalisAuto as a SaaS provider has a comparatively light direct environmental footprint, the SLIS-GMS customer base — independent garages and dealer service centres — is environmentally regulated under the Kingdom of Saudi Arabia's Ministry of Municipal, Rural Affairs and Housing (MoMRAH) waste-oil regime, the National Center for Environmental Compliance (NCEC) emission permits, and emerging Vision 2030 sustainability targets. SalisAuto is targeting ISO 14001 certification by Q4 2027 to (a) reduce its own footprint, (b) credibly market sustainability features to its garage customers, (c) qualify for OEM sustainable-supplier programmes, and (d) prepare for future Saudi Green Initiative supply-chain reporting. This playbook is the operational handbook for the EMS programme: it walks through the ten clauses of the standard, the aspect/impact register, MoMRAH and NCEC compliance obligations, the KSA environmental KPI set, the management review, and the integration with the IMS already running ISO 27001 and ISO 22301.

## Table of Contents

1. ISO 14001:2015 — Standard Overview
2. Scoping ISO 14001 for SalisAuto
3. The Auditable Clauses (4-10)
4. Aspect/Impact Register
5. Compliance Obligations — KSA Environmental Law
6. Environmental Objectives and KPIs
7. Operational Controls
8. Performance Evaluation and Management Review
9. Control Mapping vs ISO 27001 / 22301 / Vision 2030
10. Evidence Catalogue
11. Audit Lifecycle
12. Common Findings and Remediation Playbook
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. ISO 14001:2015 — Standard Overview

### 1.1 Authoring and Authority

ISO 14001:2015 was published by ISO Technical Committee TC 207 (Environmental management). The 2015 revision aligned the standard to the High-Level Structure common to other ISO management-system standards, embedded the concept of "life cycle perspective", strengthened leadership and risk-based thinking. The standard is certifiable by accredited certification bodies under IAF MD 9.

### 1.2 Structure

ISO 14001:2015 follows HLS:

| Clause | Title | Auditable |
|--------|-------|-----------|
| 1-3 | Scope, references, definitions | Informational |
| 4 | Context of the organisation | Yes |
| 5 | Leadership | Yes |
| 6 | Planning | Yes |
| 7 | Support | Yes |
| 8 | Operation | Yes |
| 9 | Performance evaluation | Yes |
| 10 | Improvement | Yes |

### 1.3 Why SalisAuto

Five reasons drive ISO 14001 even before mandatory scope applies:

1. **OEM sustainable-supplier programmes.** Toyota, BMW, Hyundai global procurement increasingly require ISO 14001 from non-Tier-1 partners over time.
2. **Vision 2030 / Saudi Green Initiative.** Anticipating supply-chain reporting requirements.
3. **Customer feature differentiation.** Sustainability-aware garage chains (e.g., Petromin) value EMS-certified providers.
4. **Investor sustainability metrics.** ESG reporting demands.
5. **Insurance and bank covenants.** Increasingly include EMS evidence.

---

## 2. Scoping ISO 14001 for SalisAuto

### 2.1 Scope Statement

> "The Environmental Management System of SalisAuto Technologies LLC covers the operation of its Riyadh head-office and the SLIS-GMS multi-tenant SaaS platform hosted on AWS Middle East (Bahrain), including all employees and contractors of SalisAuto, with consideration of upstream cloud-energy footprint and downstream customer-enabled environmental impact via SLIS-GMS sustainability features."

### 2.2 Direct vs Indirect Aspects

| Type | Examples |
|------|----------|
| Direct (SalisAuto controls) | HQ electricity, water, waste, employee commute, business travel, IT-equipment lifecycle, paper |
| Indirect (SalisAuto influences) | AWS Bahrain cloud-energy footprint; customer-garage waste-oil management enabled by SLIS-GMS features |

### 2.3 Interested Parties (Clause 4.2)

| Party | Need |
|-------|------|
| Customers | Sustainability features in product |
| OEM partners | Sustainable-supplier reporting |
| Regulators (MoMRAH, NCEC, Saudi Green Initiative) | Compliance reporting |
| Employees | Healthy workplace |
| Investors | ESG metrics |
| Insurers | Risk profile |
| Community | Reasonable environmental conduct |

---

## 3. The Auditable Clauses (4-10)

### 3.1 Clause 4 — Context

- 4.1 External and internal issues with environmental relevance.
- 4.2 Interested-party needs.
- 4.3 EMS scope.
- 4.4 EMS established.

### 3.2 Clause 5 — Leadership

- 5.1 Top management commitment.
- 5.2 Environmental policy.
- 5.3 Roles and responsibilities (Sustainability Officer + reporting line).

### 3.3 Clause 6 — Planning

- 6.1 Environmental aspects, compliance obligations, risks/opportunities.
- 6.2 Environmental objectives + plans to achieve.

### 3.4 Clause 7 — Support

- 7.1 Resources.
- 7.2 Competence.
- 7.3 Awareness.
- 7.4 Communication (internal and external).
- 7.5 Documented information.

### 3.5 Clause 8 — Operation

- 8.1 Operational planning and control (including life-cycle perspective).
- 8.2 Emergency preparedness and response.

### 3.6 Clause 9 — Performance Evaluation

- 9.1 Monitoring, measurement (incl. compliance evaluation).
- 9.2 Internal audit.
- 9.3 Management review.

### 3.7 Clause 10 — Improvement

- 10.1 Nonconformity and corrective action.
- 10.2 Continual improvement.

---

## 4. Aspect/Impact Register

### 4.1 Methodology

The aspect/impact register identifies activities, products, and services that interact with the environment. Each aspect is evaluated for significance using SalisAuto's risk-based matrix (Likelihood x Severity x Scale x Regulatory Sensitivity).

### 4.2 Register — Direct Aspects

| Aspect | Activity | Impact | Significance |
|--------|----------|--------|--------------|
| Electricity consumption | HQ operation | GHG emissions (Scope 2) | Significant |
| Water consumption | HQ operation | Resource depletion | Low |
| Solid waste — general | HQ operation | Landfill | Medium |
| E-waste | Laptop/monitor disposal | Hazardous waste | Significant |
| Paper consumption | Printing | Resource depletion | Low |
| Toner cartridge waste | Printing | Hazardous waste | Low |
| Employee commute | Daily travel | GHG (Scope 3) | Medium |
| Business travel — flights | Sales, conferences | GHG (Scope 3) | Significant |
| HVAC refrigerant leakage | A/C maintenance | GHG (Scope 1) | Low |
| Backup generator diesel | Emergency | Air emissions | Low |

### 4.3 Register — Indirect Aspects

| Aspect | Activity | Impact | Significance |
|--------|----------|--------|--------------|
| Cloud compute (AWS) | SLIS-GMS hosting | Cloud-energy footprint (Scope 3) | Significant |
| Customer-enabled paperless invoicing | ZATCA e-invoicing | Paper reduction at scale | Positive |
| Customer-enabled appointment optimisation | Scheduling | Fewer wasted vehicle trips | Positive |
| Customer-enabled waste-oil tracking module | EMS feature | Compliance enablement | Positive |

### 4.4 Significance Ranking

A 5x5 matrix scores Likelihood and Severity. Aspects with score >=15 are flagged Significant and require operational control + objective + KPI.

---

## 5. Compliance Obligations — KSA Environmental Law

### 5.1 Authorities and Frameworks

| Authority | Scope | Relevance to SalisAuto |
|-----------|-------|------------------------|
| MoMRAH (Municipal, Rural Affairs, Housing) | Waste management licensing | Direct (HQ waste); Indirect (customer-garage waste oil) |
| National Center for Environmental Compliance (NCEC) | Emissions permits, environmental impact | Direct (HQ); Indirect (cloud provider) |
| Ministry of Energy | Energy efficiency | Direct (HQ kWh) |
| Saudi Green Initiative | National sustainability targets | Future reporting obligation |
| General Authority for Meteorology and Environmental Protection (GAMEP, historical) | Predecessor framework | Legacy register references |

### 5.2 Customer-Side Regulatory Context (Indirect)

SalisAuto's customers operate under stringent environmental regulation:

- **Waste oil.** MoMRAH requires garages to surrender used motor oil to licensed collectors; manifest documentation required.
- **Used tyres.** Specific disposal route to MoMRAH-licensed facilities.
- **Used batteries.** Lead-acid battery take-back regulation.
- **Refrigerants.** A/C servicing requires certified refrigerant handlers; venting prohibited.
- **Air emissions.** Spray-paint booths subject to NCEC permit.
- **Wastewater.** Garage floor wash subject to MoMRAH guidance.

SLIS-GMS includes (as feature roadmap):

- Waste-oil tracking module (volume captured, collector, manifest reference, MoMRAH licence number).
- Used-tyre and used-battery disposal tracking.
- Refrigerant logbook.
- Sustainability dashboard for garage owner.

### 5.3 Compliance Register

```
COMPLIANCE-001 Environmental Compliance Register v2
Item ID | Authority | Requirement | Applicability | Status | Evidence
ENV-001 | MoMRAH | HQ general waste contract | Direct | Compliant | Contract on file
ENV-002 | NCEC | HQ emissions permit (if needed) | Not required | N/A | n/a (office only)
ENV-003 | MoMRAH | E-waste disposal to licensed contractor | Direct | Compliant | Manifests on file
ENV-004 | Ministry of Energy | kWh reporting threshold | Below threshold | N/A | Below 500MWh/yr
ENV-005 | Saudi Green Initiative | Anticipated supplier reporting | Future | Watch | n/a yet
ENV-006 | MoMRAH | Customer-feature: waste-oil module | Indirect | In dev | Roadmap Q3 2027
```

---

## 6. Environmental Objectives and KPIs

### 6.1 Objectives (Clause 6.2)

| Objective | Metric | Target | Baseline | Owner |
|-----------|--------|--------|----------|-------|
| Reduce HQ electricity intensity | kWh / FTE / yr | -15% by 2027 | 2025 | Office Manager |
| Reduce business-travel GHG | tCO2e / FTE / yr | -25% by 2028 | 2025 | COO |
| 100% e-waste to licensed disposal | % | 100% | 100% (maintain) | IT Manager |
| Paperless office | sheets / FTE / yr | <500 | 2,400 (2025) | Office Manager |
| Cloud-energy renewable share | % | 100% by 2030 | AWS RE100 path | CTO |
| Customer waste-oil module adoption | tenant % | 60% by 2028 | 0% | Product |
| Vision 2030 / SGI supplier-readiness | binary | Ready by 2028 | n/a | Compliance |

### 6.2 KPI Dashboard

```
+--------------------------------------------------+
| ENVIRONMENTAL KPI DASHBOARD (Snapshot 2026-Q2)   |
+--------------------------------------------------+
|                                                  |
|  HQ kWh / FTE / yr ............. 1,820  Target 1,950 GREEN|
|  Business travel tCO2e / FTE ... 0.92   Target 1.20 GREEN|
|  E-waste licensed disposal ..... 100%   Target 100% GREEN|
|  Paper consumption sheets/FTE .. 1,650  Target <2,000 GREEN|
|  AWS region RE100 status ....... Path   Target 2030 AMBER|
|  Customer waste-oil adoption ... 0%     Target 2028 AMBER|
|                                                  |
+--------------------------------------------------+
```

---

## 7. Operational Controls

### 7.1 HQ Operational Controls

| Aspect | Control |
|--------|---------|
| Electricity | Lighting timers; HVAC setback; LED retrofit; smart-meter monitoring |
| E-waste | Annual asset write-off via MoMRAH-licensed contractor; manifests retained 3 yrs |
| Paper | Default duplex print; print-quota policy; secure recycle bins |
| Refrigerants | HVAC contract with certified technician; logbook |
| Business travel | Travel policy preference for video conferencing; carbon-aware booking tool |
| Procurement | Sustainability-criteria in IT and office-supply RFPs |

### 7.2 Cloud Operational Controls

| Aspect | Control |
|--------|---------|
| AWS region selection | Prefer regions with higher renewable share where feasible |
| Right-sizing | Quarterly RI/Savings-Plan review; FinOps process |
| Auto-scaling | Reduces idle compute |
| Storage lifecycle | Tier to Glacier reduces footprint |
| Carbon dashboard | AWS Customer Carbon Footprint Tool reviewed quarterly |

### 7.3 Customer-Enabled Controls (Product Roadmap)

| Feature | Description | Status |
|---------|-------------|--------|
| Waste-oil tracking | Manifest workflow + MoMRAH-licence collector registry | Q3 2027 |
| Used-tyre tracking | Disposal route logging | Q4 2027 |
| Refrigerant logbook | Service-by-service refrigerant balance | Q1 2028 |
| Sustainability dashboard | Per-garage environmental KPIs | Q1 2028 |
| Paperless invoicing | Already live (ZATCA Phase 2) | Live |

---

## 8. Performance Evaluation and Management Review

### 8.1 Monitoring and Measurement

- Monthly: kWh, water, waste manifests, paper.
- Quarterly: business-travel GHG, AWS carbon footprint, KPI dashboard.
- Annually: full aspect/impact register refresh; compliance evaluation.

### 8.2 Internal Audit

Annual EMS internal audit:

- Compliance register currency check.
- Aspect/impact register currency check.
- KPI evidence sampling.
- Operational control walk-through.
- Interview Sustainability Officer + control owners.

### 8.3 Management Review (Bi-Annual)

```
ISO 14001 Management Review — Bi-Annual
Duration: 60 minutes
Attendees: CEO (chair), CFO, COO, CTO, Sustainability Officer, Compliance Officer

1. Actions from previous review (5 min)
2. Compliance status (10 min)
3. KPI performance (10 min)
4. Aspect register changes (10 min)
5. Internal audit findings (5 min)
6. Interested-party feedback (5 min)
7. Resource needs (5 min)
8. Improvement decisions (10 min)
```

---

## 9. Control Mapping vs ISO 27001 / 22301 / Vision 2030

| ISO 14001 | ISO 27001 | ISO 22301 | Vision 2030 / SGI |
|-----------|-----------|-----------|-------------------|
| 4.1 Context | Cl 4.1 | Cl 4.1 | n/a |
| 5.2 Policy | A.5.1 | Cl 5.2 | SGI Pillar |
| 6.1 Risks | Cl 6.1 | Cl 6.1 | SGI risk register |
| 7.4 Communication | A.7.4 | Cl 7.4 | n/a |
| 8.1 Operational control | A.8.x | Cl 8.1 | SGI initiatives |
| 8.2 Emergency response | A.5.24 | Cl 8.4 | n/a |
| 9.1 Monitoring | Cl 9.1 | Cl 9.1 | SGI KPI reporting |
| 9.2 Internal audit | Cl 9.2 | Cl 9.2 | n/a |
| 9.3 Management review | Cl 9.3 | Cl 9.3 | Board ESG report |

The IMS allows joint internal audit and joint management review for all three management-system standards, reducing audit overhead by approximately 40%.

---

## 10. Evidence Catalogue

```
/ISO-14001-Evidence/
   /Cl-4-Context/
      Context_Analysis.pdf
      Interested_Parties_Register.pdf
      EMS_Scope.pdf
   /Cl-5-Leadership/
      Environmental_Policy_v2.pdf
      Sustainability_Officer_Appt.pdf
   /Cl-6-Planning/
      Aspect_Impact_Register_v3.xlsx
      Compliance_Register_v2.xlsx
      Risks_Opportunities.xlsx
      Objectives_2026-2028.pdf
   /Cl-7-Support/
      Competence_Matrix.xlsx
      Awareness_Training_LMS.pdf
      Communication_Plan.pdf
   /Cl-8-Operation/
      Operational_Control_SOPs.zip
      Emergency_Response_Plan.pdf
      Supplier_Sustainability_DDQ.pdf
   /Cl-9-Performance/
      KPI_Dashboard_Snapshots.zip
      Internal_Audit_Report_2026.pdf
      Mgmt_Review_Minutes_Bi-Annual.zip
      Compliance_Evaluation_2026.pdf
   /Cl-10-Improvement/
      Action_Tracker.xlsx
   /Compliance-Evidence/
      MoMRAH_Waste_Contract.pdf
      E-Waste_Manifests_Pack.zip
      HVAC_Refrigerant_Log.pdf
      AWS_Carbon_Footprint_Report.pdf
```

---

## 11. Audit Lifecycle

### 11.1 Integrated Management System Audit

SalisAuto's plan is to integrate ISO 14001 with the existing IMS (ISO 27001 + ISO 22301) under a single certification body and single audit team:

- Stage 1 (documentation review) — 2 days.
- Stage 2 (implementation audit) — 4-5 days combined across all three standards.
- Surveillance Year 2 / 3 — 3-4 days combined.
- Recertification Year 4 — 5-6 days combined.

### 11.2 Certification Body

Same body as ISO 27001 (BSI) — IAF MD 9 accreditation for ISO 14001 is confirmed.

---

## 12. Common Findings and Remediation Playbook

### 12.1 Top Findings

| # | Finding | Frequency | Remediation |
|---|---------|-----------|-------------|
| F1 | Aspect register stale | High | Annual refresh task |
| F2 | Compliance register missing item | High | Quarterly legal scan |
| F3 | E-waste manifest not retained 3 yrs | High | Doc retention policy + audit |
| F4 | KPI baseline not documented | Med | Baseline memo per KPI |
| F5 | Indirect aspect (cloud) ignored | Med | Add AWS carbon footprint to KPI |
| F6 | Supplier sustainability DDQ absent | Med | Add to vendor risk programme |
| F7 | Awareness training under 95% | Med | LMS reminder |
| F8 | Management review missed | Med | Calendar lock |
| F9 | Customer-enabled features not measured | Low | Add product analytics |
| F10 | Doc version mismatch | Low | Doc control |

### 12.2 Remediation Playbook

1. **Acknowledge** within 5 working days.
2. **Root-cause** within 15 working days.
3. **Plan** within 20 working days.
4. **Implement** within 90 days.
5. **Verify** at next bi-annual management review.

---

## 13. Use Cases

### 13.1 OEM Sustainable Supplier Programme

Toyota Saudi Arabia announces a Sustainable Supplier Programme requiring ISO 14001 by 2028 for all integrated DMS partners. The Sustainability Officer triggers the readiness sprint with the 18-month plan from this playbook, achieves certification 4 months ahead of deadline, and submits the certificate to Toyota procurement, securing continued integration eligibility and a preference rating uplift.

### 13.2 Garage Customer Feature Adoption

A multi-branch garage chain (Petromin) demands MoMRAH-aligned waste-oil tracking inside SLIS-GMS as a renewal condition. The Product team delivers the feature in Q3 2027; the Compliance Officer adds it to the indirect-aspect register and documents the positive environmental impact (estimated 1,200 tonnes/yr of waste oil better tracked across the customer base). Used as evidence for Vision 2030 supplier reporting.

### 13.3 Board ESG Report

Investors request an annual ESG report. The Sustainability Officer reuses the EMS evidence pack to produce a 12-page ESG memo cited with ISO 14001 audit results, KPI dashboard, AWS carbon footprint, business-travel reductions, and customer-enabled positive impact. Saves an estimated 80 hours vs starting from scratch.

---

## 14. Related Topics

- Playbook 4: ISO 22301 BCM audit prep — IMS partner.
- Theme 11 (`02_iso_27001_audit_prep.md`) — IMS partner.
- Theme 09 (`12_vision_2030_supplier_reporting.md` — future).
- `_TOPIC_FULL/12_security_and_hardening.md` — IT-equipment lifecycle context.

## 15. Sources

- ISO 14001:2015 Environmental management systems.
- ISO 14004:2016 Guidelines on the implementation of an EMS.
- ISO 14005:2019 Guidelines for flexible EMS implementation.
- IAF MD 9 ISO 14001 certification mandatory document.
- MoMRAH regulatory bulletins on waste management.
- NCEC operational guidance.
- Saudi Green Initiative national reports.
- AWS Customer Carbon Footprint Tool documentation.

## 16. Audiences

- Compliance Officer (primary owner with Sustainability Officer).
- Sustainability Officer (EMS owner).
- COO (operational owner — HQ).
- CTO (cloud and IT-equipment owner).
- Product (customer-enabled features owner).
- CFO (ESG reporting consumer).
- CEO (board sponsor).
- Certification body (recipient).
