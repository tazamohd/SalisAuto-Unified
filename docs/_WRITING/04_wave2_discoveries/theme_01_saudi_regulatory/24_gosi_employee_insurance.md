# GOSI Employee Insurance for SalisAuto / SLIS-GMS

## Executive Summary

The General Organization for Social Insurance (GOSI) administers the Kingdom's mandatory social insurance regime under the Social Insurance Law (Royal Decree M/33 dated 03/09/1421H) and successive implementing regulations. GOSI obligations are inescapable for employers operating in Saudi Arabia — every Saudi national employee and many expatriate employees must be registered, contributions must be calculated and remitted on the prescribed schedule, joiner and leaver events must be notified within tight windows, and the GOSI Online platform integrates tightly with Qiwa, Muqeem, Mudad WPS, and the broader employer-services ecosystem. For SalisAuto's dealership tenants, GOSI compliance is operationally inseparable from payroll, HR onboarding, exit processing, and the WPS salary-payment workflow. This document specifies the GOSI obligation architecture, the contribution calculation mechanics, the integration touchpoints, the joiner/leaver and salary-revision event handling, and the SLIS-GMS HR Module integration design that automates GOSI compliance.

## Table of Contents

- [1. Regulatory Foundation and the Social Insurance Architecture](#1-regulatory-foundation-and-the-social-insurance-architecture)
- [2. Contribution Calculation Mechanics](#2-contribution-calculation-mechanics)
- [3. Event Notification Discipline](#3-event-notification-discipline)
- [4. SLIS-GMS HR Module Integration](#4-slis-gms-hr-module-integration)
- [5. Audit, Inspection, and Reconciliation](#5-audit-inspection-and-reconciliation)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Adjacent Programmes and Recent Reforms](#7-adjacent-programmes-and-recent-reforms)

## 1. Regulatory Foundation and the Social Insurance Architecture

### 1.1 The Social Insurance Law

The Social Insurance Law establishes a contributory insurance scheme covering: occupational hazards (workplace injury, occupational disease), annuities (retirement, disability, death), and unemployment insurance (Saned, introduced by separate regulation). Coverage is mandatory for Saudi-national employees across the categories and is selective for expatriate employees (occupational hazards coverage is mandatory; annuities coverage applies only to Gulf Cooperation Council nationals working under specific regimes).

### 1.2 GOSI's Institutional Role

GOSI operates as a quasi-governmental body with operational autonomy and direct supervisory accountability. The institution administers: employer registration, employee registration, contribution collection, benefit assessment and disbursement, and enforcement against non-compliant employers. GOSI's enforcement authority includes administrative fines, payment-default tracking, and the ability to block CR renewals and government-services access through the cross-platform employer-compliance signal.

### 1.3 The Wage Definition

The wage definition for GOSI purposes is broader than basic salary. The contribution-base wage includes basic salary, housing allowance, transportation allowance, and any other allowances paid in cash on a regular basis. It excludes overtime pay (treated separately), one-off bonuses, end-of-service indemnity, and reimbursed expenses. The wage definition is operationally consequential — misclassification of allowances as non-contributory results in under-payment that surfaces in audit.

### 1.4 The Cross-Platform Integration

GOSI integrates with Qiwa (labour office registrations), Muqeem (resident worker administration), Mudad WPS (salary disbursement validation), Absher (national identity verification), ELM (employer information), and the broader employer-services ecosystem. The integration architecture means that an employee event recorded in one system propagates to the others — a Qiwa employment contract registration creates the GOSI registration trigger; a Muqeem exit transaction creates the GOSI leaver trigger.

## 2. Contribution Calculation Mechanics

### 2.1 The Contribution Rate Structure

The contribution rate structure differentiates Saudi nationals from expatriate employees and differentiates by coverage branch.

| Branch | Saudi National | Expatriate | Employer Share | Employee Share |
|---|---|---|---|---|
| Occupational Hazards | 2% of wage | 2% of wage | 100% | 0% |
| Annuities (Retirement) | 18% of wage | N/A | 9% | 9% |
| Unemployment (Saned) | 2% of wage | N/A | 1% | 1% |
| **Total — Saudi** | **22%** | — | **12%** | **10%** |
| **Total — Expat** | — | **2%** | **2%** | **0%** |

### 2.2 The Wage Cap

A wage cap (currently SAR 45,000 per month, subject to periodic revision) limits the contribution-base wage. Contributions are calculated on the lower of (actual wage) and (wage cap). The cap matters operationally for senior management and executive payrolls — the SLIS-GMS payroll engine must apply the cap consistently and surface clearly which portion of an executive's wage is contributory and which is excluded.

### 2.3 The Settlement Cycle

Contributions are settled monthly. The employer is responsible for: deducting the employee share from the employee's payroll, computing the employer share, remitting the combined amount to GOSI by the prescribed deadline (typically the 15th of the following month), and filing the monthly contribution declaration through GOSI Online. Late remittance triggers interest charges; persistent late remittance triggers escalation through the cross-platform compliance signal.

### 2.4 The Wage Revision Discipline

Wage revisions (raises, allowance changes) take effect for GOSI purposes in the month they occur. The contribution calculation must reflect the revised wage from the effective month. Backdated revisions require contribution-base adjustments with documented justification. The SLIS-GMS HR Module captures wage revisions with effective dates and propagates them to the contribution-calculation engine and to the Mudad WPS settlement records.

## 3. Event Notification Discipline

### 3.1 The Joiner Event

A new employee must be registered with GOSI within 30 calendar days of the employment commencement date. The registration captures: employee identity, nationality, employment commencement date, basic wage, allowance composition, position, and the employer's GOSI establishment identity. Registration through GOSI Online creates the employee-employer linkage and starts the contribution-obligation clock.

### 3.2 The Leaver Event

An employee separation must be notified to GOSI within 15 calendar days of the separation date. The notification captures: the separation date, the reason for separation (resignation, termination, end-of-contract, death, transfer to another employer), the final wage, and the end-of-service indemnity computation. Notification through GOSI Online closes the employee-employer linkage and stops the contribution-obligation clock.

### 3.3 The Wage Revision Event

Wage revisions must be notified to GOSI within 15 calendar days of the revision effective date. The notification captures: the previous wage, the revised wage, the effective date, and the revision reason. Notification updates the contribution-base wage from the effective month forward.

### 3.4 The Establishment Event

Establishment events — branch openings, branch closures, employer entity changes, ownership transfers — must be notified within the prescribed window (typically 30 days). The employer establishment registry must reflect the operational reality; mismatch creates audit findings and complicates employee transfers.

```
+--------------------------------------------------------------+
|              GOSI Event Notification Windows                 |
+--------------------------------------------------------------+
|                                                              |
|  Event                          Window         Consequence   |
|  --------------------------    --------       --------------|
|  Employee joiner                30 days       Contribution   |
|                                                obligation     |
|                                                from join date |
|                                                              |
|  Employee leaver                15 days       Contribution   |
|                                                stops; benefit |
|                                                eligibility    |
|                                                determined     |
|                                                              |
|  Wage revision                  15 days       Contribution   |
|                                                base updated   |
|                                                from effective |
|                                                              |
|  Establishment change           30 days       Registry       |
|                                                update;        |
|                                                impacts        |
|                                                downstream     |
|                                                              |
|  Late notification triggers: late fees, Bureau intervention, |
|  cross-platform compliance signal, CR renewal risk.          |
|                                                              |
+--------------------------------------------------------------+
```

## 4. SLIS-GMS HR Module Integration

### 4.1 The Integration Architecture

The SLIS-GMS HR Module integrates with GOSI Online through the GOSI API surface (limited to the employer-services API set), through the Muqeem integration for cross-validation, and through the Qiwa integration for employment-contract cross-reference. The integration architecture is designed to keep the source of truth in SLIS-GMS for HR data while ensuring GOSI Online holds the authoritative compliance record.

### 4.2 The Event-Driven Notification

Joiner, leaver, and wage-revision events in the SLIS-GMS HR Module trigger automatic GOSI notification preparation. The event captures the required data fields, validates against the registration completeness checklist, queues the notification for submission, and tracks the submission outcome. The operational discipline is to never let an event linger in the queue beyond the notification window minus an operational safety margin (typically 7 days).

### 4.3 The Contribution Calculation Engine

The contribution calculation engine computes the per-employee, per-month contribution based on: nationality (Saudi/expat/GCC), wage composition (basic, housing, transport, other), wage cap application, joiner/leaver pro-rating for partial months, and any retroactive adjustments. The engine produces the monthly contribution declaration in the GOSI-required format, the per-employee detail for payroll deduction, and the cash-flow projection for treasury.

### 4.4 The Reconciliation Discipline

Monthly reconciliation cross-checks: the SLIS-GMS-computed contribution against the GOSI Online declared amount, the GOSI Online declared amount against the Mudad WPS salary file, the Mudad WPS salary file against the SLIS-GMS payroll engine, and the payroll deductions against the bank transfer instructions. Reconciliation is automated where possible and surfaces exceptions for operator review. The discipline prevents the contribution under/over-payment that is the most common GOSI audit finding.

## 5. Audit, Inspection, and Reconciliation

### 5.1 The Audit Modalities

GOSI audits come in three forms. Routine compliance audits sample employers on a risk-weighted schedule. Triggered audits respond to specific signals (unusual contribution patterns, employee complaints, leaver-event clusters suggesting systematic issues). Closure audits accompany establishment closures or major reorganisations. Each audit requires the standard evidence pack with employer-specific specifications.

### 5.2 The Evidence Pack

The standing evidence pack includes: the monthly contribution declarations for the audit window, the per-employee payroll records, the wage-revision documentation, the joiner/leaver records, the contract documentation, the bank transfer records confirming actual contribution remittance, and the reconciliation worksheets. The SLIS-GMS HR Module produces the standing pack on demand.

### 5.3 The Common Findings

Common GOSI audit findings include: under-classification of allowances (treating contributory allowances as non-contributory), late event notifications, wage-revision lag (contribution base not updated promptly), mismatch between Qiwa-registered contracts and GOSI-registered employments, and payroll-vs-Mudad discrepancies. The SLIS-GMS architecture systematically prevents these findings by enforcing the source-of-truth discipline.

### 5.4 The Sanctions Cascade

Sanctions cascade from advisory notices (for minor discrepancies) through administrative fines (typically a percentage of the under-paid amount plus interest) to cross-platform compliance signals (affecting CR renewals, Qiwa services, Mudad processing) and ultimately to the employer's commercial-registration risk. The cascading effect is what makes GOSI compliance a board-level concern for larger dealership operators.

## 6. Practical Use Cases

**Use Case 1 — Multi-Branch Dealership Onboarding Wave.** A dealership tenant is opening four new service branches simultaneously, each hiring 40-65 employees over a 6-week onboarding window. The SLIS-GMS HR Module captures each new hire with the GOSI-required fields, queues the GOSI notification, and tracks the submission outcome. The 220-employee onboarding wave completes with zero late notifications and zero rejected registrations, contrasted with a prior wave (under a legacy system) that had 23 late notifications and 4 rejections.

**Use Case 2 — Annual Wage Revision Cycle.** A dealership tenant runs its annual wage revision cycle covering 380 employees with varying revision dates across a 6-week window. The HR Module captures the revisions with effective dates, runs the contribution-base recalculation, generates the GOSI notifications staggered to match each employee's effective date, and produces the updated Mudad salary files. The cycle closes with a documented audit trail and zero GOSI-side discrepancies in the subsequent monthly declaration.

**Use Case 3 — Employee Workplace Injury Benefit Claim.** A workshop technician suffers a workplace injury triggering the occupational-hazards benefit pathway. The SLIS-GMS HR Module captures the incident, generates the GOSI notification, retrieves the employee's contribution history (confirming entitlement), prepares the benefit-application supporting documentation, and tracks the claim through GOSI determination. The integrated workflow reduces the typical claim cycle from 60 days to 24 days.

## 7. Adjacent Programmes and Recent Reforms

### 7.1 The Saned Unemployment Insurance

Saned (the unemployment insurance branch) provides income support to qualifying Saudi-national leavers. Eligibility requires minimum contribution history, the leaver classification (involuntary or specified voluntary categories), and the active job-seeker status. The SLIS-GMS HR Module captures the leaver reason in the GOSI-required classification, supporting accurate Saned eligibility determination.

### 7.2 The Recent Reform — Contribution Floor Adjustments

GOSI has periodically adjusted the contribution rates and wage caps in response to actuarial reviews and policy direction. The most recent adjustment affected the wage cap and is reflected in the SLIS-GMS contribution engine as a parameter-table update — no code change required, just a configuration update with effective date.

### 7.3 The Vision 2030 Adjacencies

Vision 2030 has driven adjacent programmes including: the Nitaqat Saudisation framework (cross-referenced with GOSI employee classification), the Human Resources Development Fund (HRDF) reskilling incentives (cross-referenced through employer-services touchpoints), and the broader Saudisation acceleration programmes. The SLIS-GMS HR Module supports the cross-programme reporting that increasingly characterises sophisticated dealership HR operations.

### 7.4 The GOSI Online Modernisation

GOSI Online has undergone substantial modernisation through 2023-2024, with expanded API surfaces, improved bulk-operation support, and enhanced reporting. The SLIS-GMS integration roadmap tracks the modernisation, taking advantage of new capabilities as they stabilise. The discipline is to wait until APIs are documented and stable rather than chase the bleeding edge — but to integrate within a quarter of stabilisation to remain current with the platform's evolution.

| Recent Reform | Effective Date | SLIS-GMS Impact | Operational Posture |
|---|---|---|---|
| Wage cap adjustment | 2024 | Parameter update | Configuration change only |
| Saned eligibility expansion | 2024 | Leaver classification | Form-field update |
| GOSI Online API expansion | 2024 | Integration enhancement | Roadmap addition |
| Cross-platform compliance signal | 2023 | Risk dashboard | Reporting enhancement |

## Related Topics

- Qiwa employment contract registration
- Mudad WPS salary disbursement
- Muqeem expatriate worker administration
- Nitaqat Saudisation classification
- Saned unemployment insurance
- Personal Status Law impact on HR

## Sources

- Social Insurance Law (Royal Decree M/33 of 1421H)
- GOSI Implementing Regulations
- GOSI Online employer-services documentation
- Saned Unemployment Insurance Regulation
- HRDF programme documentation
- Vision 2030 Saudisation strategy documents

## Audiences

- Dealership HR directors and payroll managers
- SalisAuto product team responsible for the HR Module
- Payroll administrators
- Tenant finance directors managing contribution cash-flow
- GOSI liaison personnel
- Internal audit and compliance teams
