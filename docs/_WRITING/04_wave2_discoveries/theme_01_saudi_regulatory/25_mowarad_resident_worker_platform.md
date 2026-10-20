# Mowarad Resident Worker Platform for SalisAuto / SLIS-GMS

## Executive Summary

The Mowarad platform (the resident-worker administration platform operated under the Ministry of Human Resources and Social Development) consolidates the administrative workflows surrounding expatriate workers' lifecycle in the Kingdom — from initial work-permit issuance through Iqama tracking, contract registration, transfer between sponsors, family-dependant administration, and exit. For SalisAuto's dealership tenants, where workshop technicians, body-shop specialists, parts-counter staff, and showroom personnel include a substantial expatriate workforce, Mowarad integration is operationally indispensable. The platform exposes APIs and structured data flows that, when integrated with SLIS-GMS's HR Module, enable Iqama-expiry advance warning, contract-renewal workflow automation, transfer-event handling, dependant-administration support, and exit-process orchestration. This document specifies the Mowarad architecture, the integration patterns, the data model, and the SLIS-GMS implementation that supports tenant HR operations across the expatriate-worker lifecycle.

## Table of Contents

- [1. Regulatory and Operational Foundation](#1-regulatory-and-operational-foundation)
- [2. The Iqama Lifecycle and Expiry Discipline](#2-the-iqama-lifecycle-and-expiry-discipline)
- [3. Contract Registration and Transfer Workflows](#3-contract-registration-and-transfer-workflows)
- [4. SLIS-GMS Mowarad Integration Implementation](#4-slis-gms-mowarad-integration-implementation)
- [5. Dependant Administration and Family Sponsorship](#5-dependant-administration-and-family-sponsorship)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Adjacent Platforms and the Employer-Services Mesh](#7-adjacent-platforms-and-the-employer-services-mesh)

## 1. Regulatory and Operational Foundation

### 1.1 The Resident-Worker Regime

The Saudi resident-worker regime governs the entry, residency, employment, and exit of expatriate workers. The regime is anchored in the Residency Law, the Labour Law, and a substantial body of implementing regulations and ministerial decisions. The administrative architecture is delivered through a mesh of digital platforms — Mowarad, Muqeem, Qiwa, Absher, Mudad, ELM — each owning a specific lifecycle aspect with cross-platform data flows ensuring consistency.

### 1.2 Mowarad's Position in the Mesh

Mowarad is the resident-worker administration platform with primary ownership of contract registration, employer-sponsor relationship management, transfer workflows, and certain exit-process orchestrations. Mowarad does not own Iqama issuance (which sits with the General Directorate of Passports under Muqeem) but does own the contract-related data that ties to the Iqama's validity. The platform integrates closely with Qiwa (which owns employment contract terms registration), with Mudad (which validates salary payment compliance), and with Absher (which serves identity verification).

### 1.3 The Operational Significance

For dealership tenants employing 80-400 expatriate workers, Mowarad's workflows touch HR operations daily: a new hire requires contract registration and sponsor-linking; an existing employee approaching contract end requires renewal initiation; an inter-employer transfer requires release authorisation and new-employer acceptance; an employee returning from leave requires re-entry validation; an exit requires final-settlement reconciliation. Each workflow has prescribed evidence requirements and processing windows that, missed, generate cascading consequences.

### 1.4 The Reform Trajectory

The Labour Reform Initiative announced in 2020 and implemented progressively through 2021-2024 substantially modernised the expatriate-worker regime, expanding worker mobility, formalising contract requirements, and reducing certain restrictive elements of the prior sponsorship system. Mowarad's design reflects this trajectory — the platform's workflows assume the post-reform mobility regime and require employers to operate within it.

## 2. The Iqama Lifecycle and Expiry Discipline

### 2.1 The Iqama as the Critical Credential

The Iqama (Residence Permit) is the expatriate worker's critical credential for in-Kingdom presence, employment legitimacy, banking access, healthcare access, family administration, and travel. Iqama expiry without renewal creates serious cascading consequences — labour-law violation for the employer, immigration violation for the employee, blocking of cross-platform services, and ultimately deportation risk. The renewal discipline is therefore non-optional and must be operationalised with proactive tracking.

### 2.2 The Renewal Window

Iqama renewal must be initiated before expiry. The practical operational window is 60 days before expiry — renewal in this window is administratively straightforward; renewal in the final 30 days requires escalation; renewal in the final week or after expiry triggers late fees and additional scrutiny. The SLIS-GMS HR Module enforces a tiered alert regime: T-90 days (advisory), T-60 days (action required), T-30 days (escalation), T-7 days (executive escalation).

### 2.3 The Renewal Prerequisites

Renewal prerequisites include: GOSI registration current and contributions paid, Mudad WPS salary payments documented as current, no outstanding labour-court matters, no outstanding traffic fines or absher-recorded violations, and the work-permit and employment-contract both in valid state. The pre-requisites are validated by the platform at renewal initiation — any failure surfaces immediately, allowing operational remediation before the renewal blocking date.

### 2.4 The Renewal Workflow Stages

The renewal workflow proceeds through stages: prerequisite verification, fee payment, Mowarad submission, Muqeem processing, biometric or photo update (where required), and credential reissuance. The SLIS-GMS HR Module orchestrates the stages, capturing each milestone with timestamp and outcome.

| Renewal Stage | Time from Initiation | Typical Outcome | Failure Path |
|---|---|---|---|
| Prerequisite verification | 0-1 day | Validation passed | Remediate prerequisites |
| Fee payment | 1-2 days | Payment confirmed | Treasury escalation |
| Mowarad submission | 2-3 days | Submission accepted | Field-level correction |
| Muqeem processing | 5-15 days | Renewal approved | Inspector intervention |
| Credential reissuance | 1-2 days | New Iqama issued | Reprint workflow |

## 3. Contract Registration and Transfer Workflows

### 3.1 The Contract Registration Discipline

Every expatriate employment relationship requires a registered contract specifying: the parties, the position, the duration, the salary composition, the working hours, the leave entitlement, the housing and transportation provisions, the dispute-resolution clause, and the end-of-service indemnity terms. The contract is registered through Qiwa with Mowarad cross-reference. Registration is the precondition for Iqama validity and for the employee's access to dependant administration and other resident services.

### 3.2 The Contract Term Discipline

The contract term is bounded by the Labour Law (indefinite-term for Saudi nationals; definite-term within prescribed limits for expatriates). The contract end-date triggers either the renewal workflow or the exit workflow. The SLIS-GMS HR Module tracks contract terms separately from Iqama expiry — the two are correlated but not identical, and they require independent renewal management.

### 3.3 The Inter-Employer Transfer

Under the post-reform regime, expatriate workers have substantially expanded transfer rights. The transfer workflow proceeds: the worker initiates the transfer request through Mowarad; the current employer may accept or contest; if contested, the dispute resolution mechanism applies; on acceptance, the new employer is registered as the sponsor; the Iqama is updated to reflect the new sponsor. The SLIS-GMS HR Module handles both incoming transfers (where the tenant is the new employer) and outgoing transfers (where the tenant is the releasing employer).

### 3.4 The Sectoral Specialisation

The automotive service sector has specific occupational classifications used in Mowarad and Qiwa registrations: automotive mechanic, body shop technician, painter, electrical specialist, parts counter staff, service advisor, sales consultant. The classification governs the work-permit issuance, the Saudisation count contribution under Nitaqat, and certain training and certification expectations. The SLIS-GMS HR Module captures the classification per employee with the Mowarad-compatible coding.

```
+--------------------------------------------------------------+
|              Mowarad-Integrated Worker Lifecycle             |
+--------------------------------------------------------------+
|                                                              |
|  Pre-arrival                                                 |
|       |                                                      |
|       v                                                      |
|  Work permit issued (Mowarad) -> Visa issued                 |
|       |                                                      |
|       v                                                      |
|  Worker arrives -> Iqama issued (Muqeem)                     |
|       |                                                      |
|       v                                                      |
|  Contract registered (Qiwa, Mowarad cross-ref)               |
|       |                                                      |
|       v                                                      |
|  Active employment (GOSI contributions, Mudad WPS)           |
|       |                                                      |
|       +-- Iqama renewal cycle (annual)                       |
|       +-- Contract renewal cycle (per contract term)         |
|       +-- Dependant administration (family Iqama)            |
|       +-- Transfer event (optional)                          |
|       |                                                      |
|       v                                                      |
|  Exit event                                                  |
|       +-- Final settlement (Mudad WPS)                       |
|       +-- GOSI leaver notification                           |
|       +-- Mowarad exit registration                          |
|       +-- Muqeem departure confirmation                      |
|                                                              |
+--------------------------------------------------------------+
```

## 4. SLIS-GMS Mowarad Integration Implementation

### 4.1 The Integration Architecture

The SLIS-GMS Mowarad integration is implemented through the documented government-services API surface, accessed via tenant-specific credentials with the prescribed authentication regime. The integration is event-driven on outbound flows (a contract registration in SLIS-GMS triggers Mowarad submission) and scheduled on inbound flows (a daily reconciliation against Mowarad data validates the SLIS-GMS local cache). The architecture prioritises consistency over latency — small delays are preferable to inconsistencies between systems.

### 4.2 The Data Model Mapping

The data model mapping aligns SLIS-GMS internal employee records with Mowarad's expected schema. Key mappings include: employee identity (national/Iqama number with format normalisation), occupational classification (SLIS-GMS internal codes mapped to Mowarad's classification), salary composition (basic/allowances broken out to Mowarad's expected structure), and event types (joiner/leaver/transfer/renewal coded to the Mowarad vocabulary).

### 4.3 The Validation Layer

Pre-submission validation catches format errors, missing mandatory fields, and inconsistencies before the Mowarad API call. The validation reduces submission rejections and supports operator-driven correction. Validation rules are maintained against the Mowarad documentation and updated when the documentation evolves — a documented review cycle ensures the validation layer does not drift away from the platform's actual expectations.

### 4.4 The Audit and Compliance Trail

Every Mowarad interaction is logged with: the operator initiating the action, the data submitted, the platform response, the timestamp, and any subsequent reconciliation findings. The audit trail is retained for the prescribed period (typically 7 years matching GOSI and tax audit windows) and is available for inspector evidence production and internal audit.

## 5. Dependant Administration and Family Sponsorship

### 5.1 The Dependant Iqama

Expatriate workers may sponsor family dependants (spouse, children, in some cases extended family members) for resident status. The dependant Iqama administration runs in parallel to the worker Iqama but with its own renewal cycle, its own fee structure, and its own validity dependencies. The SLIS-GMS HR Module tracks dependant Iqamas with the worker linkage so that worker exit triggers the dependant exit cascade and renewal cycles can be coordinated.

### 5.2 The Salary Threshold

Family sponsorship is conditioned on salary thresholds — the worker must demonstrate income above prescribed minimums to support family dependants. The threshold varies by family composition. The SLIS-GMS HR Module flags workers approaching the threshold from below (where a salary increase would unlock family-sponsorship eligibility) and flags workers crossing the threshold downward (where dependant administration may be at risk).

### 5.3 The Family Educational and Health Dependencies

Family Iqama enables family access to education and healthcare. Education-system registration and healthcare-coverage enrolment are downstream consequences of family sponsorship. While SLIS-GMS does not directly administer education or healthcare, the platform supports HR conversations with employees about these life-event implications when family-sponsorship status changes.

### 5.4 The Cultural and Operational Sensitivity

Family administration is intensely personal for the affected workers. The SLIS-GMS HR Module supports HR personnel in handling family-sponsorship matters with appropriate sensitivity — surfacing relevant information at the right moments, maintaining privacy in handling, and supporting documented HR conversations with the worker's consent.

## 6. Practical Use Cases

**Use Case 1 — Workshop Technician Iqama Expiry Wave.** A dealership tenant's workshop operation employs 84 expatriate technicians with Iqamas issued in successive waves over a 90-day period three years prior. The SLIS-GMS HR Module surfaces the upcoming renewal wave at T-90 days, schedules HR processing across 12 weeks, captures the prerequisites verification per technician, and produces the renewal-status dashboard for daily HR review. All 84 technicians complete renewal within the operational window with zero late renewals — a contrast with the prior year, where 11 technicians required emergency in-person processing.

**Use Case 2 — Inter-Dealership Transfer of a Specialist Painter.** A specialist painter at a competitor dealership initiates a Mowarad transfer request to the SalisAuto tenant. The tenant's HR team receives the inbound transfer notification, reviews the painter's profile, and accepts the transfer. The SLIS-GMS HR Module captures the transfer event, initiates the GOSI joiner workflow, registers the new contract in Qiwa, and validates the Mowarad-side completion. The painter's first day in the new dealership is fully administratively prepared.

**Use Case 3 — Family Sponsorship for a Long-Service Service Advisor.** A long-service service advisor receives a promotion crossing the family-sponsorship salary threshold. The SLIS-GMS HR Module flags the threshold crossing and surfaces the family-sponsorship eligibility opportunity. The HR team supports the advisor in initiating family-Iqama applications for his spouse and three children. The Module tracks the application progression through Mowarad and produces the coordinated renewal schedule across all four dependants.

## 7. Adjacent Platforms and the Employer-Services Mesh

### 7.1 The Cross-Platform Consistency Imperative

The employer-services mesh — Mowarad, Muqeem, Qiwa, Mudad, Absher, ELM — operates with cross-platform data flows and validation. Inconsistencies between platforms trigger downstream failures: a contract registered in Qiwa but not reflected in Mowarad blocks Iqama renewal; a Mudad salary file inconsistent with the GOSI declaration triggers compliance signals; an Absher identity inconsistent with the Muqeem record blocks family administration. The SLIS-GMS integration architecture maintains consistency as a first-class concern.

### 7.2 The ELM Information Hub

ELM (the employer information hub) consolidates employer-side data for cross-platform validation. SalisAuto's tenants maintain their ELM profile (establishment information, branch listings, authorised representatives) with periodic synchronisation against the SLIS-GMS tenant configuration. ELM drift is a slow-burn issue that surfaces in audit — proactive synchronisation prevents the issue from accumulating.

### 7.3 The Qiwa Employment Contract Layer

Qiwa's role in employment contract registration overlaps with Mowarad's role in the resident-worker administration. The two platforms have aligned data models but maintain independent records; the SLIS-GMS HR Module submits contract registrations to both as required, with consistency validation between the submissions.

### 7.4 The Future Direction

The Saudi employer-services mesh is on a continuing modernisation trajectory. Expected developments include: deeper integration between the platforms (reducing duplicate submissions), expanded self-service capabilities for workers (reducing employer-side administrative load), and richer analytics layers for both employers and regulators. SLIS-GMS's roadmap tracks the trajectory with quarterly review of platform announcements and proactive integration of new capabilities.

| Platform | Primary Function | SLIS-GMS Integration | Consistency Priority |
|---|---|---|---|
| Mowarad | Resident-worker administration | Direct API | High |
| Muqeem | Iqama issuance and renewal | Cross-reference | High |
| Qiwa | Employment contract registration | Direct API | High |
| Mudad | WPS salary disbursement | Direct file | Critical |
| Absher | Identity verification | OAuth/OIDC | High |
| ELM | Employer information | Periodic sync | Medium |
| GOSI Online | Social insurance | Direct API | Critical |

## Related Topics

- Qiwa employment contract registration
- Muqeem Iqama issuance
- Mudad WPS salary disbursement
- GOSI social insurance
- Nitaqat Saudisation classification
- Labour Reform Initiative implementation

## Sources

- Residency Law and implementing regulations
- Labour Law and implementing regulations
- Mowarad platform documentation
- Labour Reform Initiative announcements
- Vision 2030 labour market strategy documents
- MHRSD employer-services documentation

## Audiences

- Dealership HR directors managing expatriate workforce
- SalisAuto product team responsible for HR integrations
- Payroll administrators
- Tenant operations directors
- Mowarad/Muqeem liaison personnel
- Internal audit and compliance teams
