# Saudi Civil Defense Compliance for SalisAuto / SLIS-GMS

## Executive Summary

The General Directorate of Civil Defense (GDCD), under the Ministry of Interior, is the Kingdom's authority on fire safety, emergency preparedness, evacuation discipline, and hazardous materials handling. For SalisAuto tenants operating workshops, body shops, paint booths, parts warehouses, and customer-facing showrooms, Civil Defense compliance is not a peripheral concern — it is a precondition for occupancy, a recurring inspection cycle, and a frequent point of operational scrutiny. The workshop environment combines combustible fluids, pressurised vessels, electrical ignition sources, and customer-facing congregation in one footprint; the regulatory regime accordingly imposes structured prevention, detection, suppression, evacuation, and competence requirements. This document specifies the GDCD compliance framework as it applies to dealership operations, the SLIS-GMS compliance module that operationalises the obligations, and the audit-evidence discipline that enables successful inspections.

## Table of Contents

- [1. Regulatory Foundation and Scope](#1-regulatory-foundation-and-scope)
- [2. Workshop Fire Safety Architecture](#2-workshop-fire-safety-architecture)
- [3. Evacuation Planning and Drill Discipline](#3-evacuation-planning-and-drill-discipline)
- [4. Hazardous Materials Handling](#4-hazardous-materials-handling)
- [5. SLIS-GMS Civil Defense Compliance Module](#5-slis-gms-civil-defense-compliance-module)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Inspection Readiness and Cross-Authority Coordination](#7-inspection-readiness-and-cross-authority-coordination)

## 1. Regulatory Foundation and Scope

### 1.1 The Civil Defense Mandate

The General Directorate of Civil Defense derives its authority from the Civil Defense Law, the supporting Royal Decrees, and a long-running body of technical regulations covering building codes, occupancy classifications, hazardous-substance handling, emergency planning, and inspector empowerment. The Directorate's mandate spans prevention (codes and permits before occupancy), enforcement (inspections during operation), and response (emergency operations during incidents). For commercial automotive premises, the Directorate is among the most frequent regulatory touch-points after ZATCA and the Municipality.

### 1.2 The Premises in Scope

A typical dealership premises includes multiple Civil Defense scope-classes simultaneously: an industrial workshop area (mechanical and electrical service), a paint and body operation (high-hazard occupancy with combustible paints and solvents), a parts warehouse (combustible storage classification), a customer-facing showroom and waiting area (assembly occupancy), and administrative offices (business occupancy). Each class has distinct prevention, detection, suppression, and evacuation requirements; the integrated premises must satisfy all of them simultaneously, with appropriate compartmentation between higher-hazard and lower-hazard zones.

### 1.3 The Permit Architecture

Civil Defense permits are issued in stages: a pre-construction permit validates the design against fire-code requirements; a post-construction occupancy permit confirms that the as-built premises matches the design; an operational permit (typically renewable annually or biennially) confirms that the operating conditions remain compliant. The SLIS-GMS Tenant Configuration captures each permit reference with the issuance and expiry, surfaces renewal alerts in advance, and supports the application packet preparation for renewals.

### 1.4 The Inspector Empowerment

Civil Defense inspectors have substantial empowerment: routine periodic inspections, complaint-triggered inspections, post-incident inspections, and inter-agency coordinated inspections. Inspector findings range from advisory observations through corrective-action orders to immediate-closure orders for severe deficiencies. The SLIS-GMS compliance module retains the inspector-encounter record (the inspector identification, the visit date, the findings, the remediation closure) as a multi-year compliance history.

## 2. Workshop Fire Safety Architecture

### 2.1 The Prevention Layer

Prevention begins with design and discipline: ignition-source control in fuel-handling zones, electrical-system compliance with the prevailing standards, hot-work permitting for welding and cutting, smoking-prohibition discipline, and housekeeping that prevents combustible accumulation. The SLIS-GMS workshop module enforces hot-work permitting as a precondition for the job-card stages that involve welding or grinding, requires the permit closure with the post-work fire-watch confirmation, and retains the permit history with the operator identity.

### 2.2 The Detection Layer

Detection systems include smoke detection (in low-particulate zones), heat detection (in workshop bays where particulate would generate smoke-detector nuisance alarms), beam detection (in high-ceiling warehouse spaces), flame detection (in paint-booth and fuel-handling zones), and manual call-points distributed per code. The SLIS-GMS asset register includes each detection device with the location, the type, the certifying authority, and the test history.

### 2.3 The Suppression Layer

Suppression provisions include portable extinguishers (classified by hazard type and distributed per code), hose reels and standpipes (typically required throughout the workshop), foam systems (for fuel-handling zones in larger operations), and automatic sprinkler systems (typically required throughout the premises with paint-booth and high-storage area specialisation). Each system has commissioning evidence, periodic testing schedules, and competence-of-testing requirements that the SLIS-GMS asset register tracks.

### 2.4 The Compartmentation Discipline

Compartmentation — the physical separation of higher-hazard areas from lower-hazard areas with fire-resistant construction — is fundamental to limiting fire spread and protecting occupants. Paint booths are compartmented from general workshop. Fuel-handling areas are compartmented from electrical workshop. Customer-facing zones are compartmented from operational hazard zones. The SLIS-GMS premises register captures the compartmentation drawing with the fire-resistance ratings and the penetration-management schedule.

```
+--------------------------------------------------------------+
|                Workshop Fire Safety Architecture             |
+--------------------------------------------------------------+
|                                                              |
|  PREVENTION                                                  |
|       Hot-work permits, electrical compliance,               |
|       housekeeping, smoking prohibition                      |
|              |                                               |
|              v                                               |
|  DETECTION                                                   |
|       Smoke / heat / flame detectors, manual call-points,    |
|       sprinkler waterflow, beam detectors                    |
|              |                                               |
|              v                                               |
|  ALARM AND NOTIFICATION                                      |
|       Audible/visual alarms, two-way communication,          |
|       Civil Defense direct-link (where required)             |
|              |                                               |
|              v                                               |
|  SUPPRESSION                                                 |
|       Portable extinguishers, hose reels, sprinklers,        |
|       foam systems, paint-booth deluge                       |
|              |                                               |
|              v                                               |
|  EVACUATION                                                  |
|       Egress paths, assembly points, accountability roll,    |
|       drill discipline                                       |
|              |                                               |
|              v                                               |
|  RESPONSE                                                    |
|       Civil Defense dispatch, on-site fire team, mutual aid  |
|                                                              |
+--------------------------------------------------------------+
```

## 3. Evacuation Planning and Drill Discipline

### 3.1 The Evacuation Plan Documentation

Every premises subject to Civil Defense oversight must maintain a current evacuation plan: floor plans showing egress paths and assembly points, occupancy counts by zone, the alarm system description, the responsibility matrix for evacuation roles, and the assembly point management. The plan is posted in occupant-visible locations in Arabic and English. The SLIS-GMS document module retains the master plan with the version history and the per-revision approval trail.

### 3.2 The Drill Cadence

Evacuation drills are conducted on a documented cadence — typically quarterly for high-occupancy premises and at least semi-annually for lower-occupancy premises. Each drill exercises specific scenarios (general evacuation, paint-booth fire, fuel spill with fire, customer-area evacuation). The drill record captures the date and time, the scenario, the participating occupants, the muster time, the findings, and the corrective actions assigned.

### 3.3 The Special-Population Provisions

Dealership premises include customer-facing zones with disabled occupants, families with young children, and elderly customers among the routine occupant mix. Evacuation provisions accordingly include accessible egress routes, designated evacuation assistance roles, and consideration of refuge spaces where horizontal evacuation is impractical. The SLIS-GMS premises register captures the accessibility provisions with the validation evidence.

### 3.4 The Post-Drill Improvement Loop

Each drill generates a findings list — egress doors held open by clutter, alarm-tone insufficiency in specific zones, accountability gaps for transient occupants, assembly-point congestion. The SLIS-GMS compliance module captures the findings, assigns the responsibility, tracks the remediation, and surfaces the closure in the next drill's preparation. The continuous-improvement loop is itself an inspector-relevant evidence stream.

## 4. Hazardous Materials Handling

### 4.1 The Hazardous-Substance Inventory

A dealership operation routinely handles substantial quantities of hazardous substances: motor fuels for vehicle servicing and customer reissue, motor oils and transmission fluids, brake fluids, coolants, refrigerants, solvents for parts cleaning, paint and paint thinners, body-filler chemistries, battery electrolyte, welding gases, refrigeration gases, and miscellaneous workshop chemistries. The SLIS-GMS hazardous-substance inventory module captures each substance with the safety data sheet, the storage location, the quantity-on-hand, and the consumption rate.

### 4.2 The Storage Discipline

Each hazardous-substance class has prescribed storage requirements: flammable liquids in fire-rated cabinets or dedicated rooms with bunding, compressed gases in upright restraint with appropriate ventilation, paint and solvent storage in fire-rated separation, battery electrolyte in eye-wash adjacency, and refrigerant storage with leak-detection coverage. The SLIS-GMS premises register validates the as-stored conditions against the per-substance requirements.

### 4.3 The Handling Competence

Handling competence — the training and certification of operators handling hazardous substances — is enforced through the SLIS-GMS HR module. Each operator has a competence profile listing the hazardous-substance classes they are authorised to handle, the underlying training records, and the periodic refresher status. Job-card task assignment validates that the assigned operator's competence matches the task's hazardous-substance touch.

### 4.4 The Spill-Response Provision

Spill response is provisioned per scenario: small-quantity spills handled by the operator with the prescribed absorbent and disposal; medium-quantity spills handled by the on-shift response team with the documented procedure; large-quantity spills triggering the external response with Civil Defense and Environment Authority notification. The SLIS-GMS module retains the spill-response materials inventory, the team designation, and the incident record for any spill events.

## 5. SLIS-GMS Civil Defense Compliance Module

### 5.1 The Module Scope

The Civil Defense compliance module integrates: the permit register, the premises and asset register, the test and inspection schedule, the operator competence register, the drill and incident record, the hazardous-substance inventory, the document store with the master plans and procedures, and the inspector-encounter history. The integration produces a coherent compliance picture from disparate underlying records.

### 5.2 The Test and Inspection Schedule

Every fire-safety asset has a prescribed test schedule — portable extinguishers monthly inspection and annual service, sprinkler systems quarterly waterflow test and annual full test, alarm panels monthly self-test and annual end-to-end test, detection devices per manufacturer cadence. The schedule generator computes the upcoming tests, surfaces them in the operations planning queue, captures the executed test with the technician identification, and retains the test certificate.

### 5.3 The Operator Competence Validation

Operator competence is validated at task assignment. A job card requiring hot work cannot be assigned to an operator without current hot-work competence. A spill-response role cannot be assigned to an operator without current spill-response training. The compliance gate enforces the requirement at the workflow boundary, surfacing the competence shortfall before the violation rather than after.

### 5.4 The Inspector-Encounter Workflow

When a Civil Defense inspector arrives on premises, the SLIS-GMS module supports the encounter: the inspector identification is captured, the inspection scope is recorded, the evidence production is staged from the document store, the findings are captured with the prescribed remediation, and the closure is tracked through the assigned operator. The complete encounter history is available for trend analysis and for future inspector-encounter preparation.

## 6. Practical Use Cases

**Use Case 1 — Paint Booth Annual Inspection.** The Civil Defense annual inspection schedule includes the paint-booth fire-suppression system test and the overall paint-shop fire-safety review. The SLIS-GMS module surfaces the inspection preparation packet 14 days in advance: the current suppression certificate, the operator competence list for the booth, the recent drill findings, the substance inventory for the booth area, and the compartmentation drawing. The inspector arrives on the scheduled date; the packet is presented; the inspection completes with no findings; the renewed certificate is registered in the asset record.

**Use Case 2 — Welder Hot-Work Permit Workflow.** A body-shop technician initiates a job card involving structural welding on a customer vehicle. The job card requires hot-work permitting. The SLIS-GMS workflow validates the technician's hot-work competence, validates the supervisor's permit-authorisation competence, generates the permit with the prescribed precautions (fire-watch designation, extinguisher staging, surrounding-area combustible clearance), and gates the job-card progression on the permit acceptance. After the welding is complete, the fire-watch period closes with the post-work verification; the permit is archived with the job-card linkage.

**Use Case 3 — Quarterly Evacuation Drill at a High-Footfall Showroom.** A Riyadh showroom with weekend customer footfall of 800-1,200 conducts the quarterly evacuation drill on a chosen Saturday morning. The drill scenario is a paint-shop fire requiring full evacuation. The SLIS-GMS module surfaces the drill preparation pack with the prior drill's open findings, the current evacuation-role assignments, and the assembly-point map. The drill executes with a 4-minute 50-second clear time (within the 6-minute target), captures three findings (one egress door obscured by promotional materials; one alarm-tone insufficient in the service-advisor cubicles; one accountability gap for the showroom valet staff), and the findings enter the remediation workflow for closure before the next drill.

## 7. Inspection Readiness and Cross-Authority Coordination

### 7.1 The Inspection-Ready Posture

The compliance module's design supports a continuous inspection-ready posture rather than episodic pre-inspection preparation. Each asset's test status is current; each operator's competence is current; the drill cadence is on schedule; the substance inventory is reconciled; the documents are versioned and accessible. An unannounced inspection encounters a ready operation, not a scramble.

### 7.2 The Coordination with Municipality and Other Authorities

Civil Defense inspections often coordinate with Municipality (for the building-permit aspects), with the Environment Authority (for environmental aspects of hazardous substances), and with the Labour Inspectorate (for worker-safety aspects). A coordinated multi-agency inspection is operationally demanding; the SLIS-GMS compliance module supports it by presenting the compliance picture in the multiple agencies' relevant slices.

### 7.3 The Incident-Triggered Inspection

Any reportable fire incident, significant near-miss, or third-party complaint can trigger an investigative Civil Defense visit. The SLIS-GMS incident register captures the incident with the prescribed reporting, supports the investigation preparation, and retains the inspector findings with the corrective-action closure. The incident history is itself an inspector-relevant evidence stream for repeat-inspector continuity.

### 7.4 The Continuous Improvement Posture

The compliance practice is itself subject to continuous improvement. Quarterly compliance reviews examine the inspection findings trend, the drill findings trend, the test-failure trend, and the operator-competence currency trend. Adverse trends drive investment decisions in equipment, training, or procedural change.

| Compliance Element | Cadence | Owner | SLIS-GMS Support |
|---|---|---|---|
| Operational permit renewal | Annual/biennial | Compliance Officer | Permit register and renewal alerts |
| Portable extinguisher inspection | Monthly | Workshop Foreman | Asset register and inspection schedule |
| Sprinkler waterflow test | Quarterly | Facilities Manager | Test schedule and certificate retention |
| Alarm end-to-end test | Annual | Facilities Manager | Test schedule and certificate retention |
| Evacuation drill | Quarterly | Site Manager | Drill record and findings remediation |
| Hot-work permit | Per-job | Supervisor | Job-card workflow gate |
| Hazardous-substance inventory reconciliation | Monthly | Compliance Officer | Substance inventory module |
| Operator competence refresh | Per-cert cycle | HR/Compliance | Competence register |

## Related Topics

- Workshop hazardous-substance inventory management
- HR competence and certification tracking
- Facilities asset register and test scheduling
- Incident reporting and investigation
- Environment Authority interactions
- Municipality occupancy permits

## Sources

- Civil Defense Law and implementing regulations
- General Directorate of Civil Defense technical regulations
- Saudi Building Code fire-safety provisions
- Hazardous substances handling guidance
- NFPA-aligned standards as adopted in KSA
- GDCD inspector guidance documents

## Audiences

- Tenant compliance officers
- Workshop and body-shop managers
- Facilities and engineering directors
- HR responsible for competence tracking
- SalisAuto product team responsible for compliance modules
- Internal audit
