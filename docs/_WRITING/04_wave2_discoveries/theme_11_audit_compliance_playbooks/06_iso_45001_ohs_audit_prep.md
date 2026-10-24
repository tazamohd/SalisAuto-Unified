# ISO 45001 Occupational Health & Safety Management System Audit Preparation Playbook

## Executive Summary

ISO 45001:2018 is the international standard for Occupational Health and Safety (OH&S) management systems. While SalisAuto is primarily a software company, its SLIS-GMS platform serves automotive dealerships, body shops, parts-distribution warehouses, and (in the ambulance vertical) emergency-services depots — environments saturated with workshop hazards: vehicle lifts, hydraulic presses, paint-booth solvents, battery-acid spills, EV high-voltage systems, forklifts, and confined-space tank entry. SalisAuto's own Riyadh head office, fleet of demo vehicles, and on-site implementation teams operating inside customer workshops also create direct OH&S obligations. This playbook walks through the ISO 45001 clause structure, the alignment with KSA's General Organization for Social Insurance (GOSI), the Ministry of Human Resources and Social Development (MHRSD) labour code, the Saudi OSH Council, and the practical evidence pack a SalisAuto compliance officer must assemble for an external certification audit. The playbook ships with workshop-hazard registers, JHA templates, and an integrated audit-evidence catalogue runnable end-to-end without external consultancy.

## Table of Contents

1. ISO 45001:2018 — Standard Overview
2. Scoping OH&S for SalisAuto
3. Clause Structure and Annex SL Alignment
4. Workshop Hazards — The Automotive Risk Universe
5. KSA Labour-Law Integration (MHRSD, GOSI, OSH Council)
6. Control Mapping and Evidence Catalogue
7. Audit Lifecycle and Common Findings
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. ISO 45001:2018 — Standard Overview

### 1.1 Authoring Body and Lineage

ISO 45001:2018 was published by the International Organization for Standardization in March 2018, superseding the British Standards Institution's OHSAS 18001. It is the first truly global OH&S management-system standard and follows the High-Level Structure (Annex SL) shared with ISO 9001, ISO 14001, ISO 27001, and ISO 22301 — a deliberate harmonisation that allows SalisAuto to operate an Integrated Management System (IMS) rather than five siloed compliance programmes.

### 1.2 Standard at a Glance

ISO 45001:2018 contains 10 clauses. Clauses 1–3 are scope/normative/terms. Clauses 4–10 are auditable:

| Clause | Topic | Sub-clauses |
|--------|-------|-------------|
| 4 | Context of the organisation | 4.1, 4.2, 4.3, 4.4 |
| 5 | Leadership and worker participation | 5.1, 5.2, 5.3, 5.4 |
| 6 | Planning | 6.1, 6.2 |
| 7 | Support | 7.1, 7.2, 7.3, 7.4, 7.5 |
| 8 | Operation | 8.1, 8.2 |
| 9 | Performance evaluation | 9.1, 9.2, 9.3 |
| 10 | Improvement | 10.1, 10.2, 10.3 |

Worker participation (clause 5.4) is a distinctive ISO 45001 emphasis absent in OHSAS 18001 — workers, not just management, must demonstrably influence the OH&S MS.

### 1.3 Plan-Do-Check-Act Loop

```
        +-----------+
        |   PLAN    | <-- Cl. 4 Context | Cl. 5 Leadership | Cl. 6 Planning
        +-----+-----+
              |
              v
        +-----------+
        |    DO     | <-- Cl. 7 Support | Cl. 8 Operation
        +-----+-----+
              |
              v
        +-----------+
        |   CHECK   | <-- Cl. 9 Performance Evaluation
        +-----+-----+
              |
              v
        +-----------+
        |    ACT    | <-- Cl. 10 Improvement
        +-----+-----+
              |
              +----------------> back to PLAN
```

### 1.4 Why SalisAuto Cares

Three drivers:

1. **Customer flow-down.** Tier-1 OEM dealer principals (Toyota, Lexus, BMW) require ISO 45001 of any vendor whose engineers enter customer workshops to install or service software. The SLIS-GMS Field Implementation Team enters more than 200 customer workshops per year.
2. **Ambulance vertical.** SalisAuto's emergency-services product line places hardware in EMS bays and ambulance ready-rooms — environments with biological-hazard and shift-work risks that fall squarely under ISO 45001.
3. **KSA labour-law alignment.** Saudi MHRSD's Decision 4904 (2016) and successor Decision 142309 (2019) require a documented OH&S programme; ISO 45001 is the recognised satisfying standard.

---

## 2. Scoping OH&S for SalisAuto

### 2.1 Scope Statement

> "The OH&S Management System applies to all workers, contractors, and visitors at SalisAuto Technologies LLC head-office in Riyadh, the Jeddah and Dammam regional offices, the Dubai DIFC office, all customer worksites visited by SalisAuto employees, and all SalisAuto-controlled fleet vehicles. Scope includes SLIS-GMS hardware installation, EMS-product deployments, on-site training delivery, and corporate operations."

### 2.2 In/Out of Scope

| Population | In Scope | Notes |
|------------|----------|-------|
| Riyadh HQ (95 staff) | Yes | Office hazards, ergonomics |
| Field implementation engineers | Yes | Workshop visits, hardware install |
| EMS product engineers | Yes | Ambulance bay work, biohazard adjacent |
| Demo fleet drivers | Yes | Road-safety controls |
| Outsourced cleaners | Yes (contracted) | OH&S flow-down clause |
| Customer workshop staff | No | Customer's OH&S MS |
| Sister company | No | Separate legal entity |

### 2.3 Worker Definition

ISO 45001 defines "worker" broadly: employees, agency staff, contractors, interns, vendors performing work under SalisAuto's control. SalisAuto's worker register at 31 May 2026 contains 312 named workers, including 47 non-employees who must be inducted into the OH&S programme.

---

## 3. Clause Structure and Annex SL Alignment

### 3.1 Clause 4 — Context

SalisAuto must document internal/external issues (clause 4.1), interested parties and their needs (4.2), the scope (4.3), and the OH&S MS itself (4.4). Interested parties for SalisAuto include MHRSD, GOSI, civil-defence (KSA), customers' OH&S departments, Tadawul ESG investors, and the families of workers.

### 3.2 Clause 5 — Leadership and Worker Participation

The CEO is accountable under 5.1. The OH&S Policy (5.2) must be documented, communicated, and signed. Roles and responsibilities (5.3) cascade through the RACI. Clause 5.4 — worker consultation and participation — is operationalised through the OH&S Committee (4 management, 4 worker representatives, quarterly meetings).

### 3.3 Clause 6 — Planning

The hazard identification and risk assessment methodology (6.1.2) is the heart of the system. SalisAuto uses a 5x5 likelihood-severity matrix calibrated to MHRSD severity bands. Compliance obligations (6.1.3) include MHRSD, GOSI, OSH Council, Saudi Building Code SBC-801, NFPA-equivalent KSA standards, and customer contracts.

### 3.4 Clause 7 — Support

Resources (7.1), competence (7.2), awareness (7.3), communication (7.4), and documented information (7.5). Each new hire receives a 4-hour OH&S induction; workshop-deploying engineers receive an additional 16-hour module before first dispatch.

### 3.5 Clause 8 — Operation

Operational planning (8.1) covers eliminating hazards, reducing OH&S risks, management of change, procurement, contractors, and outsourcing. Emergency preparedness (8.2) governs fire, medical, evacuation, active-threat, and (for EMS vertical) biohazard scenarios.

### 3.6 Clause 9 — Performance Evaluation

Monitoring (9.1) includes leading indicators (training completion, hazard reports, near-miss rate) and lagging indicators (LTIFR, MTC, fatalities). Internal audit (9.2) runs annually. Management review (9.3) is quarterly.

### 3.7 Clause 10 — Improvement

Incident, nonconformity, and corrective action (10.2) feed continual improvement (10.3).

---

## 4. Workshop Hazards — The Automotive Risk Universe

### 4.1 Hazard Categories

| Category | Examples | Typical Severity |
|----------|----------|-----------------|
| Mechanical | Vehicle lifts, hydraulic presses, pneumatic tools | High |
| Chemical | Brake fluid, solvents, paint, battery acid | Medium-High |
| Electrical | EV traction packs (400-800V), workshop mains | Catastrophic |
| Thermal | Welding, exhaust headers, hot brake rotors | Medium |
| Ergonomic | Awkward postures under cars, heavy lifting | Medium |
| Biological | EMS vertical: blood, sharps, pathogens | High |
| Noise | Compressors, impact wrenches, body-shop hammers | Medium |
| Psychosocial | Customer aggression at service desk, shift work | Medium |
| Road safety | Demo-vehicle test drives, customer-site travel | High |
| Confined space | Fuel-tank entry, paint-booth cleaning | High |

### 4.2 SalisAuto-Specific Hazards

Field engineers installing SLIS-GMS tablets inside customer workshops are exposed to:

- **Falling-object risk** — lifts overhead, tools on benches.
- **Slip/trip risk** — oil, coolant, ATF spills.
- **Electrocution risk** — uncertified extension leads at customer sites.
- **EV battery risk** — Chinese-brand EV growth in KSA market means Tier-2 workshops without HV-safe procedures.
- **Heat stress** — non-climate-controlled service bays in Jeddah summer.

### 4.3 Hazard Register Template

A working register must capture: hazard ID, location, activity, hazard description, who exposed, existing controls, residual risk score, owner, review date. SalisAuto's master register at 31 May 2026 contains 187 entries.

```
+--------------------+      +-----------------+      +-------------------+
| Hazard Identifier  | -->  | Risk Assessment | -->  | Control Hierarchy |
+--------------------+      +-----------------+      +-------------------+
                                                              |
                                                              v
                                              +----------------------------+
                                              | 1. Eliminate               |
                                              | 2. Substitute              |
                                              | 3. Engineering Controls    |
                                              | 4. Administrative Controls |
                                              | 5. PPE                     |
                                              +----------------------------+
                                                              |
                                                              v
                                                  +----------------------+
                                                  | Residual Risk Score  |
                                                  +----------------------+
```

---

## 5. KSA Labour-Law Integration

### 5.1 Regulatory Stack

- **MHRSD** — Ministry of Human Resources and Social Development. Issues the Labour Law (Royal Decree M/51, 2005, amended through 2024) and OH&S Regulations (Decision 4904/2016).
- **GOSI** — General Organization for Social Insurance. Operates the Occupational Hazards Branch insurance scheme; requires incident reporting within 3 business days of occurrence.
- **KSA OSH Council** — National Council for Occupational Safety and Health, formed 2018, sets KSA OSH Strategy 2030.
- **Civil Defence (Saudi)** — Fire-safety inspections, emergency-evacuation drill obligations.
- **MoH** — Ministry of Health, for biohazard / EMS-vertical aspects.

### 5.2 Statutory Touchpoints

| Statutory Obligation | Frequency | Owner |
|---------------------|-----------|-------|
| GOSI incident notification | Within 3 business days | HR + OH&S Manager |
| Annual safety committee report to MHRSD | Annual | OH&S Manager |
| Fire-evacuation drill (Civil Defence) | Bi-annual | Facilities |
| First-aid trained personnel ratio | Continuous | HR |
| Working-hours and rest-period compliance | Continuous | HR (payroll system) |
| Heat-stress mid-day work ban (June 15 – Sept 15, 12:00-15:00) | Seasonal | Field Operations |

### 5.3 Mapping ISO 45001 to KSA Law

| ISO 45001 Clause | KSA Statutory Equivalent |
|------------------|-------------------------|
| 5.1 Leadership | Labour Law Art. 121 (employer duty) |
| 6.1.2 Hazard ID | OH&S Reg. Art. 4 |
| 7.2 Competence | OH&S Reg. Art. 11 (training) |
| 8.2 Emergency | Civil Defence Reg. + OH&S Reg. Art. 15 |
| 9.1.2 Incident reporting | GOSI Hazards Branch reporting |
| 10.2 Corrective action | OH&S Reg. Art. 19 |

---

## 6. Control Mapping and Evidence Catalogue

### 6.1 Cross-Standard Control Map

| Topic | ISO 45001 | ISO 14001 | ISO 27001 | ISO 22301 |
|-------|-----------|-----------|-----------|-----------|
| Leadership policy | 5.2 | 5.2 | 5.2 | 5.2 |
| Risk assessment | 6.1.2 | 6.1.2 | 6.1.2 | 8.2.2 |
| Legal/compliance register | 6.1.3 | 6.1.3 | A.5.31 | 4.2.2 |
| Competence | 7.2 | 7.2 | 7.2 | 7.2 |
| Internal audit | 9.2 | 9.2 | 9.2 | 9.2 |
| Mgmt review | 9.3 | 9.3 | 9.3 | 9.3 |
| Nonconformity | 10.2 | 10.2 | 10.2 | 10.2 |

### 6.2 Evidence Catalogue

| Evidence ID | Description | Location | Owner |
|-------------|-------------|----------|-------|
| OHS-001 | OH&S Policy signed by CEO | SharePoint /OHS/Policies | OH&S Mgr |
| OHS-002 | Hazard register | OHS Portal | OH&S Mgr |
| OHS-003 | Risk assessments (workshop, office, fleet) | OHS Portal | OH&S Mgr |
| OHS-004 | Worker consultation meeting minutes | SharePoint | Committee Chair |
| OHS-005 | Induction training records | LMS | HR |
| OHS-006 | First-aid trainer certificates | HR | HR |
| OHS-007 | Civil-Defence drill records | Facilities | Facilities Mgr |
| OHS-008 | GOSI incident submissions | GOSI portal exports | HR |
| OHS-009 | Internal audit reports | QMS | Internal Audit |
| OHS-010 | Mgmt review minutes | Exec | COO |
| OHS-011 | LTIFR, MTC, near-miss dashboards | OHS Portal | OH&S Mgr |
| OHS-012 | Contractor OH&S pre-qual records | Procurement | Procurement Mgr |
| OHS-013 | EV-HV awareness training (field engineers) | LMS | Field Ops Mgr |
| OHS-014 | Heat-stress hydration logs | Field Ops | Field Ops Mgr |
| OHS-015 | PPE issue register | Stores | Stores Keeper |

---

## 7. Audit Lifecycle and Common Findings

### 7.1 Annual Cycle

```
Jan         Apr         Jul         Oct         Dec
 |           |           |           |           |
 v           v           v           v           v
[Mgmt      [Internal   [Surveil-   [Mgmt       [Year-end
 Review]    Audit]      lance       Review]     OHS report
                        Audit]                   to MHRSD]
```

### 7.2 Certification Stages

Stage 1 (documentation review, ~2 days), Stage 2 (on-site audit, ~4 days), Surveillance (year 2 and 3, 2 days each), Recertification (year 3, 4 days).

### 7.3 Common Findings at Peers

1. **Worker consultation evidence thin.** Auditors look for active two-way participation. SalisAuto mitigates with quarterly Committee minutes plus a digital hazard-report channel.
2. **Contractor OH&S flow-down weak.** Cleaning, IT outsource, security contractors lack pre-qualification.
3. **Heat-stress controls only documented, not measured.** WBGT readings absent.
4. **EV high-voltage controls missing.** Workshop visits to EV-capable bays require HV awareness module.
5. **Management of change incomplete.** Office moves or new product launches not assessed.

---

## 8. Use Cases

### Use Case 1 — Field Engineer Installing SLIS-GMS Tablets in a Dealer Workshop

Ahmed (Field Engineer) drives to a Toyota dealer in Buraydah. Pre-visit, he completes a digital JHA in the OHS Portal, scoring lift-zone proximity, slip risk, and EV battery exposure. The OHS Portal blocks his job pack if PPE inventory is not current. On site, he scans a workshop-bay QR code that surfaces site-specific hazards from SalisAuto's accumulated register and the dealer's MOC. If he sees a new hazard he submits a 30-second hazard report; the OH&S Manager triages within 4 hours.

### Use Case 2 — Ambulance Vertical Bio-Hazard Incident

A SalisAuto EMS-product engineer is installing dispatch hardware inside a Red Crescent ambulance ready-room and observes a sharps-disposal container overflowing. He reports the hazard via the app. The OH&S Manager invokes the bio-hazard procedure (OHS-PRO-014), notifies the customer's safety officer, withdraws the engineer until remediation. GOSI need not be notified (no exposure). The incident is logged for trend analysis. Sept 2025 trend showed 3 similar events; SalisAuto added a customer-side pre-arrival checklist.

### Use Case 3 — Heat-Stress Mid-Day Ban Compliance

Between 12:00–15:00 from 15 June to 15 September, KSA outdoor work is prohibited under MHRSD decree. SalisAuto's dispatch scheduler reads weather data and worker GPS; field-engineer jobs in outdoor-exposed bays are auto-rescheduled. Evidence: dispatch logs feed the OH&S dashboard. In Aug 2025, zero violations; the ISO auditor sampled 12 dispatched jobs and accepted the control.

---

## 9. Related Topics

- ISO 14001 environmental management (Playbook 05)
- ISO 22301 BCM (Playbook 04)
- ISO 31000 risk management (Playbook 07)
- KSA MHRSD labour code
- Workshop-hazard catalogue
- EV high-voltage safety
- SalisAuto Field Operations runbook
- Emergency-services / ambulance vertical
- ESG reporting

---

## 10. Sources

- ISO 45001:2018 — Occupational health and safety management systems — Requirements with guidance for use
- ISO/IEC Directives Part 1 Annex SL
- MHRSD Decision 4904/2016 — KSA Occupational Safety and Health Regulations
- MHRSD Decision 142309/2019 — Worker training
- KSA Labour Law (Royal Decree M/51, 2005, as amended)
- GOSI Occupational Hazards Branch regulations
- KSA OSH Council — National OSH Strategy 2030
- Saudi Civil Defence — Fire Safety Code
- Saudi Building Code SBC-801
- ILO Convention 155 (Saudi accession 2023)

---

## 11. Audiences

- SalisAuto OH&S Manager
- SalisAuto HR Director
- SalisAuto COO
- SalisAuto Field Operations Manager
- SalisAuto EMS Product Manager
- Internal Audit
- External certification body (BSI, BV, SGS, DNV, LRQA, TUV)
- Customer OH&S departments (during procurement DD)
- Regulators: MHRSD, GOSI, Civil Defence
