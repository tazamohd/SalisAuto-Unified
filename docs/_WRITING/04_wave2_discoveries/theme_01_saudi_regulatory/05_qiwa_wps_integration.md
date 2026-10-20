# Qiwa Labour Portal and WPS Integration for SalisAuto HR Module

## Executive Summary

Qiwa is the unified labour services platform operated by the Saudi Ministry of Human Resources and Social Development (MHRSD) in partnership with the Human Resources Development Fund (HRDF) and Takamol Holding. The Wage Protection System (WPS) is the integrated SAMA-Qiwa mechanism mandating monthly salary disbursement reporting for all private-sector employers. Together, Qiwa and WPS define the digital plane on which Saudi labour compliance operates: contract registration, employee transfers, occupational changes, Saudisation (Nitaqat) classification, exit visas, work-permit renewals, and verifiable wage protection. For SalisAuto dealership customers operating workshops, sales floors, finance back-offices, and parts warehouses with potentially hundreds of employees, the SLIS-GMS HR module must integrate natively with Qiwa and WPS to remove manual touchpoints and reduce non-compliance risk. This document defines the integration scope, the data flows, the impact on Nitaqat classification, and the operational runbooks.

## Table of Contents

- [1. Qiwa and WPS Regulatory Backdrop](#1-qiwa-and-wps-regulatory-backdrop)
- [2. Integration Architecture and API Surfaces](#2-integration-architecture-and-api-surfaces)
- [3. WPS Salary Submission Workflow](#3-wps-salary-submission-workflow)
- [4. Qiwa Contract, Transfer, and Permit Workflows](#4-qiwa-contract-transfer-and-permit-workflows)
- [5. Nitaqat Impact and Strategic HR Decisions](#5-nitaqat-impact-and-strategic-hr-decisions)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Operational Runbooks and Edge Cases](#7-operational-runbooks-and-edge-cases)

## 1. Qiwa and WPS Regulatory Backdrop

### 1.1 Legal Foundation

The Saudi Labour Law (Royal Decree M/51 of 1426H, with subsequent amendments) is the foundational statute. Implementing regulations issued by MHRSD operationalize specific obligations including the Wage Protection System (introduced progressively from 2013), the Nitaqat Saudisation programme (revised in 2021 to a more nuanced "Improved Nitaqat" model), and the labour reform initiatives of 2021 that transformed the kafala-style sponsorship into a more contract-driven model.

Qiwa was rolled out from 2019 onwards as the digital front-end to many of these obligations. WPS, originally a SAMA-bank coordination protocol, was integrated with Mudad (a Takamol subsidiary platform for salary processing) and tied to Qiwa for compliance reporting. The integration of these platforms means that an employer's compliance posture is continuously visible to MHRSD and that non-compliance triggers automatic consequences (Qiwa service restrictions, Nitaqat downgrade, fines).

### 1.2 Applicability to SalisAuto Customers

Every dealership operating in Saudi Arabia is subject to Saudi Labour Law and therefore subject to Qiwa registration and WPS reporting if it employs even one person. The threshold for WPS coverage has progressively expanded; today essentially all private-sector employers regardless of size must report. Nitaqat applicability depends on employee count and economic activity; for dealerships, the activity code falls under the "Retail Trade" sector with specific Saudisation targets that have tightened over the past several years.

### 1.3 Why SalisAuto Must Integrate

A dealership manually operating Qiwa and WPS faces three structural problems: (a) data duplication between dealership HR systems and Qiwa, causing reconciliation pain; (b) timing risk where WPS submission must occur within specific windows or trigger non-compliance flags; (c) Nitaqat planning blindness because real-time Saudisation ratios are not visible without integration. SalisAuto's HR module solves all three by acting as the single source of HR truth and orchestrating Qiwa/WPS interactions.

## 2. Integration Architecture and API Surfaces

### 2.1 Qiwa API Programme

Qiwa exposes APIs through its "Qiwa Establishments" programme. Onboarding requires the establishment owner to grant SalisAuto (or its software) authorization via the Qiwa portal, with SalisAuto operating as an "authorized service provider". The API surface covers contract creation and modification, employee transfers (with consent flows), occupation change requests, work permit renewals, dependant occupations, and compliance status queries.

### 2.2 Mudad and WPS

WPS submissions flow through Mudad. Mudad is the salary processing infrastructure that holds employer bank account information, employee bank/IBAN details, and processes salary instructions. SalisAuto integrates with Mudad to upload monthly salary files, monitor processing status, and reconcile against bank statements. The Mudad API uses certificate-based authentication and signed payload submission.

### 2.3 SLIS-GMS HR Module Components

The HR module comprises an employee master, a contract repository, a payroll engine, a benefits and time-off engine, a Qiwa connector, and a Mudad connector. The connectors are isolated microservices with dedicated credentials, dedicated KMS keys, and dedicated audit logging.

```
+----------------------------------------------------------------+
|              SalisAuto HR Module Topology                      |
+----------------------------------------------------------------+
|                                                                |
|   [Dealership HR User]                                         |
|         |                                                      |
|         v                                                      |
|   [SLIS-GMS HR UI]                                             |
|         |                                                      |
|         v                                                      |
|   +----+-----------------+-------------------+                 |
|   |                      |                   |                 |
|   v                      v                   v                 |
| [Employee Master]   [Payroll Engine]   [Compliance Engine]     |
|   |                      |                   |                 |
|   |                      v                   v                 |
|   |             [Mudad Connector]    [Qiwa Connector]          |
|   |                      |                   |                 |
|   |                      v                   v                 |
|   |              [Mudad / WPS]         [Qiwa / MHRSD]          |
|   |                                                            |
|   v                                                            |
| [GOSI Connector] --> [GOSI - Social Insurance]                 |
|                                                                |
+----------------------------------------------------------------+
```

### 2.4 GOSI Adjacency

The General Organization for Social Insurance (GOSI) operates a separate but related platform for social insurance contributions. The SLIS-GMS HR module also integrates with GOSI for contribution submissions and employee occupational reporting, completing the trinity of Qiwa/WPS/GOSI compliance touchpoints. GOSI's API surface is similar in style to Qiwa's and onboarding follows comparable patterns.

## 3. WPS Salary Submission Workflow

### 3.1 Monthly Cycle

The WPS cycle is monthly with submission windows tied to the Hijri calendar but with most employers aligning to Gregorian. SLIS-GMS HR module orchestrates the cycle as follows: (a) on day 25 of the month, payroll preview is generated and circulated for approval; (b) on day 28, approved payroll is locked; (c) on day 30, salaries are processed through Mudad; (d) by day 5 of the following month, WPS confirmation is received from MHRSD; (e) reconciliation against bank statements is performed by day 10.

### 3.2 Data Submission Format

WPS submission via Mudad requires structured data including employer establishment number, employee national ID or Iqama, employee Mudad-registered IBAN, basic salary, allowances, deductions, net salary, and the salary period. The submission is digitally signed and the SLIS-GMS Mudad connector handles the signature using employer-delegated credentials.

### 3.3 Discrepancy Handling

A salary submission may be rejected for various reasons: IBAN mismatch, employee status (e.g., on exit visa), establishment status, or insufficient funds. The SLIS-GMS Compliance Engine consumes Mudad's response codes and routes exceptions to the HR user with remediation guidance. For example, an IBAN mismatch triggers an employee notification to update bank details via the Mudad employee portal, and SLIS-GMS tracks the employee until resubmission succeeds.

| WPS Status | Meaning | SalisAuto Action |
|---|---|---|
| Submitted | File received by Mudad | Monitor |
| Processed | Bank initiated transfer | Monitor |
| Confirmed | Transfer completed | Reconcile |
| Rejected — IBAN | Employee IBAN invalid | Employee remediation workflow |
| Rejected — Status | Employee status precludes salary | HR review |
| Partial | Some employees processed, others rejected | Triage |

## 4. Qiwa Contract, Transfer, and Permit Workflows

### 4.1 Contract Registration

The Labour Reform Initiative requires that all private-sector employment relationships be registered as digital contracts on Qiwa. When a dealership hires a new employee, SLIS-GMS HR module creates the employee record and submits the contract to Qiwa via API. Qiwa validates the contract against minimum standards (minimum wage for Saudi nationals counted toward Nitaqat, valid Iqama for non-Saudis, occupation matching the work permit), and the employee accepts the contract via the Qiwa worker app. Once accepted, the contract is binding.

### 4.2 Employee Transfer

The Labour Reform Initiative enables employee transfers between employers without the historical employer's consent under specified conditions (contract expiry, contract violation, certain notice periods). SLIS-GMS HR module supports both inbound and outbound transfers. An outbound transfer (a SalisAuto-customer dealership losing an employee to another employer) triggers an offboarding workflow, final settlement calculation, and removal from forthcoming WPS submissions. An inbound transfer (gaining an employee from another employer) triggers an onboarding workflow including contract creation, payroll setup, and Nitaqat impact assessment.

### 4.3 Work Permit Lifecycle

For non-Saudi employees, the work permit lifecycle includes initial issuance, annual renewal, transfer of occupation, and termination. SLIS-GMS HR module tracks the work permit expiry dates and triggers renewal workflows 60, 30, and 15 days before expiry. Renewal payments are calculated based on the employee's category and the establishment's Nitaqat band (with higher Nitaqat bands enjoying lower permit fees as a policy incentive).

### 4.4 Exit Re-entry and Final Exit

When an employee leaves the country (exit/re-entry or final exit), SLIS-GMS HR module coordinates the Qiwa and Jawazat (Passports Directorate, via Absher) workflows. Final exit triggers final settlement, end-of-service benefit calculation (per Labour Law Article 84 and 85), and removal from subsequent WPS and GOSI submissions.

## 5. Nitaqat Impact and Strategic HR Decisions

### 5.1 Improved Nitaqat Framework

The Improved Nitaqat introduced in 2021 evaluates establishments on multiple dimensions: Saudi employee count, average Saudi salary, female Saudi participation, and high-skill Saudi employment. Bands range from Platinum (highest) through Green (compliant) to Yellow (transitional) to Red (non-compliant). Lower bands face increasing restrictions on services and permit fees.

### 5.2 Real-Time Nitaqat Visibility

SLIS-GMS HR module's Compliance Engine maintains a real-time Nitaqat projection for each dealership customer. The projection updates as hires, terminations, transfers, and salary changes occur. The HR user sees current band, projected band based on planned changes, and recommended actions to maintain or improve band.

| Dealership Profile | Activity Code | Size Band | Saudisation Target |
|---|---|---|---|
| Mid-size multi-brand dealership | Retail Trade — Motor Vehicles | Medium | 35-45% depending on size sub-band |
| Workshop-only operation | Repair of Motor Vehicles | Small/Medium | 25-35% |
| Parts distribution | Wholesale Trade — Parts | Medium/Large | 30-40% |
| Multi-location dealership group | Retail Trade — Motor Vehicles | Large/Giant | 40-50% |

### 5.3 Strategic Workforce Planning

The HR module's Workforce Planning sub-feature allows dealership HR leaders to model scenarios: opening a new branch, expanding the workshop, launching a parts e-commerce operation. For each scenario, the projected Nitaqat impact is computed alongside payroll cost, GOSI obligations, and work permit fees. The planning output informs business case approval for expansions.

### 5.4 Salary Programme for Saudisation

Because Improved Nitaqat weights average Saudi salary, dealerships have an incentive to ensure Saudi employee compensation exceeds the calculated thresholds. SLIS-GMS HR module surfaces the threshold and tracks each Saudi employee against it, alerting when a salary is below the contribution threshold. This drives more equitable Saudi employment and aligns the dealership's compensation policy with regulatory expectations.

## 6. Practical Use Cases

### Use Case 1: Monthly WPS Cycle for a 220-Employee Dealership Group

The dealership group operates three locations with a total of 220 employees (75 Saudi, 145 non-Saudi). On day 25, payroll preview is approved by the group HR director. On day 28, the payroll is locked. On day 30, Mudad processes 220 salary instructions; 215 are confirmed, 5 are rejected for IBAN issues. The SLIS-GMS Compliance Engine generates remediation tickets for the 5 employees; within 3 business days, IBANs are updated and a supplementary submission is processed. The Qiwa establishment compliance status remains green.

### Use Case 2: Inbound Employee Transfer

A skilled technician working at a competitor dealership initiates a transfer request via Qiwa. The technician is on a contract eligible for transfer. The receiving SalisAuto-customer dealership accepts via SLIS-GMS HR module; a new contract is generated, transmitted to Qiwa, and accepted by the technician. SLIS-GMS sets up payroll, registers with GOSI, and projects the Nitaqat impact (slight downward adjustment due to non-Saudi addition, offset by planned Saudi hires).

### Use Case 3: Nitaqat Band Maintenance for Q4

A dealership group is projected to drop from Green to Yellow band by end of Q4 due to natural attrition of Saudi employees. The SLIS-GMS Compliance Engine surfaces the projection in October. The HR director uses the Workforce Planning tool to model scenarios; the chosen scenario is to accelerate the recruitment of three Saudi sales advisors at salary levels above the contribution threshold. The hiring workflow is initiated through the HR module; by mid-December, the three new hires are onboarded and the Nitaqat band stabilizes at Green.

## 7. Operational Runbooks and Edge Cases

### 7.1 Qiwa Outage

Qiwa platform outages have occurred during major releases. The SLIS-GMS Qiwa connector implements circuit-breaker logic to detect outages and queue submissions for retry. Time-sensitive operations (e.g., a contract that must be registered before an Iqama renewal deadline) are surfaced to the HR user with manual fallback guidance. Status page updates inform dealership users.

### 7.2 Mid-Cycle Salary Changes

When a salary change occurs mid-cycle (promotion, restructuring), the SLIS-GMS Payroll Engine pro-rates the change appropriately. The WPS submission reflects the actual amount paid for the period. Qiwa contract amendments may be required if the change exceeds materiality thresholds, and the connector handles the amendment workflow.

### 7.3 Death-in-Service

The death of an employee triggers a sensitive workflow that touches Qiwa (contract termination), Mudad (final salary), GOSI (death benefit), and the dealership HR for family communication and end-of-service benefit. The SLIS-GMS HR module's Sensitive Events sub-feature provides a step-by-step runbook with appropriate access controls (limited to HR leadership) and a respectful UI.

### 7.4 Annual Saudi Labour Court Risk

Disputes that escalate to the Saudi Labour Court (now called the Labour Disputes Settlement courts under the Saudi judicial reform) require evidentiary submission. The SLIS-GMS HR module maintains a comprehensive audit trail of all contract changes, payroll calculations, WPS submissions, and disciplinary records — providing the evidence pack within hours of request.

### 7.5 Privacy Considerations

Employee data including salaries is sensitive PII. The HR module enforces strict access controls: salary visibility is limited to HR and the employee's direct line manager; medical data is segregated to the benefits sub-module; and disciplinary records are restricted to HR leadership. PDPL data subject requests from employees are handled through the same self-service portal as customer requests, with appropriate identity verification via Nafath.

## Related Topics

- [04_nafath_absher_integration.md](./04_nafath_absher_integration.md) — Employee identity verification
- [02_nitaqat_saudization_compliance.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/02_nitaqat_saudization_compliance.md) — Nitaqat deep dive
- [01_pdpl_personal_data_protection.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/01_pdpl_personal_data_protection.md) — PDPL framework
- [09_saudi_localization_and_compliance.md](../../_TOPIC_FULL/09_saudi_localization_and_compliance.md) — Regulatory landscape
- [03_sama_cybersecurity_framework.md](./03_sama_cybersecurity_framework.md) — Bank integration for WPS

## Sources

- Royal Decree M/51 of 1426H — Saudi Labour Law and subsequent amendments
- MHRSD Qiwa Platform Documentation
- Mudad WPS Documentation
- GOSI Social Insurance Documentation
- MHRSD Improved Nitaqat Guidelines (2021)
- Labour Reform Initiative documentation (2021)
- HRDF Programmes Documentation

## Audiences

- HR Module Product Managers and Engineers
- Dealership HR Directors and Payroll Officers
- Compliance Officers responsible for Labour Law alignment
- Workforce Planning and Strategic HR Leaders
- Saudi Labour Counsel
