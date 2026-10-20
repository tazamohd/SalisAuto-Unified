# Saudi Personal Status Law: HR Module Implications for SalisAuto / SLIS-GMS

## Executive Summary

The Saudi Personal Status Law, promulgated by Royal Decree M/73 dated 06/08/1443H (corresponding to 8 March 2022) and effective from 18 June 2022, represents the first codification of family law in the Kingdom. The law consolidates rules on marriage, divorce, custody, alimony, paternity, and inheritance into a single statute administered by the Family Affairs Courts under the Ministry of Justice. For SalisAuto's HR module within the SLIS-GMS platform, the implications are pervasive: marital status changes affect end-of-service benefit beneficiaries, family allowances, dependent registration with GOSI and CCHI, custody arrangements affect leave entitlements, and inheritance rules govern the distribution of unpaid wages and benefits upon employee death. This document codifies the requirements and prescribes the HR module's data model and workflow configuration.

## Table of Contents

- [1. Regulatory Foundation and Scope](#1-regulatory-foundation-and-scope)
- [2. Marital Status Lifecycle and HR Impact](#2-marital-status-lifecycle-and-hr-impact)
- [3. Inheritance Rules and Beneficiary Management](#3-inheritance-rules-and-beneficiary-management)
- [4. Custody, Guardianship, and Leave Entitlements](#4-custody-guardianship-and-leave-entitlements)
- [5. SLIS-GMS HR Module Configuration](#5-slis-gms-hr-module-configuration)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Privacy, Consent, and Documentation](#7-privacy-consent-and-documentation)

## 1. Regulatory Foundation and Scope

### 1.1 Legislative Background

Before March 2022, Saudi personal status matters were adjudicated by Sharia courts applying classical Islamic jurisprudence without a codified statutory framework. The absence of codification produced inconsistent rulings between courts, generated uncertainty in employment benefit administration, and complicated cross-border family matters for the Kingdom's large expatriate workforce. Royal Decree M/73 codifies 142 articles across seven parts: marriage, divorce, custody, paternity and lineage, maintenance, wills, and inheritance.

The law applies to all Saudi nationals regardless of their location, to all persons resident in the Kingdom for matters arising in the Kingdom, and to specific personal matters of expatriates where the affected parties elect Saudi jurisdiction. For non-Muslim expatriates, the law preserves the option to apply the personal law of the country of nationality for marriage and inheritance matters, subject to the public policy exception. The HR implications differ materially between these populations and SLIS-GMS must distinguish accordingly.

### 1.2 Family Courts and the Najiz Integration

The Family Affairs Courts, a specialized division of the General Courts, were re-organized concurrent with the new law. Family court rulings — marriage contracts, divorce decrees, custody orders, inheritance certificates (Hasr Al-Wirathah) — are issued electronically through the Najiz portal and are accessible by API to authorized parties including employers with employee consent. SalisAuto's HR module integrates with Najiz to verify documentary changes to an employee's marital status, replacing the legacy practice of accepting paper certificates that were frequently fraudulent or stale.

### 1.3 Scope of HR Module Engagement

SalisAuto's HR module engages with personal status data in eight specific contexts: (1) initial employee onboarding and dependent registration, (2) family allowance eligibility under the Saudi Labour Law, (3) GOSI and CCHI dependent enrolment, (4) end-of-service benefit beneficiary nomination, (5) maternity and paternity leave calculation, (6) compassionate leave entitlements upon family bereavement, (7) Iddah leave following marriage dissolution or widowhood for female Muslim employees, and (8) processing of deceased-employee wage arrears and final settlements. Each context demands precise compliance with the Personal Status Law's underlying rules.

## 2. Marital Status Lifecycle and HR Impact

### 2.1 Marriage Registration

Article 11 of the Personal Status Law requires marriages to be registered through the Family Court to be legally enforceable. The marriage contract specifies the dowry, any maintenance commitments, and special conditions agreed between the spouses. For HR purposes, the SLIS-GMS module recognizes a marriage only upon verification of the Najiz-registered contract. The employee's marital status changes from single to married, which triggers cascading updates: addition of the spouse as a potential beneficiary, eligibility for spouse-related family allowances under the employer's policy, and adjustment to housing allowance if the employer scales housing benefits to family size.

### 2.2 Divorce — Three Variants

The law recognizes three forms of divorce: Talaq (unilateral declaration by the husband), Khula (wife-initiated dissolution with consideration), and judicial dissolution (granted by the court on grounds including harm, non-maintenance, or absence). All three forms must be registered through the Family Court to take effect. From the HR perspective, the relevant event date is the date the divorce is final — for Talaq this is after the Iddah period (typically three menstrual cycles or three months), for Khula it is the date of the court's certification, and for judicial dissolution it is the date the judgment becomes binding.

SLIS-GMS HR records the divorce event with the precise date the marital status changes, removes the former spouse from active dependent enrolments (subject to any maintenance order that may require continued benefit provision), and prompts the employee to review beneficiary nominations. For female Muslim employees, the system automatically schedules the Iddah leave entitlement.

### 2.3 The Iddah Period and Female Employee Leave

The Iddah is a waiting period following marriage dissolution or widowhood during which the woman observes religious and legal restrictions. For divorce, the Iddah is three menstrual cycles (or three months for women not menstruating). For widowhood, the Iddah is four months and ten days. The Saudi Labour Law, as supplemented by the Personal Status Law's effects, entitles a Muslim female employee to paid Iddah leave for the widowhood period of four months and ten days, fully paid. For the divorce Iddah, the leave entitlement is unpaid but job-protected.

SLIS-GMS HR's Leave Module includes a specific leave type `IDDAH_WIDOWHOOD` and `IDDAH_DIVORCE` with distinct pay treatment, automatic start-date calculation upon registration of the precipitating event, and integration with the GOSI Wage Protection System to ensure salary continuation during the paid Iddah period.

## 3. Inheritance Rules and Beneficiary Management

### 3.1 The Codified Inheritance Framework

Part Seven of the Personal Status Law (Articles 116-142) codifies the rules of inheritance previously applied as classical Islamic jurisprudence. The fixed shares (Fara'id) assigned to specific relatives — spouse, parents, children, siblings — are restated in statutory language. Key shares relevant to employee benefit administration:

| Relationship | Fixed Share Scenario | Statutory Fraction |
|---|---|---|
| Surviving wife (with children) | Fixed share | 1/8 |
| Surviving wife (no children) | Fixed share | 1/4 |
| Surviving husband (with children) | Fixed share | 1/4 |
| Surviving husband (no children) | Fixed share | 1/2 |
| Daughter (single) | Fixed share | 1/2 |
| Two or more daughters | Fixed share (combined) | 2/3 |
| Mother (with children) | Fixed share | 1/6 |
| Father (with children) | Fixed share | 1/6 |
| Son(s) | Residual ('Asabah) | Variable |

The full distribution requires the Hasr Al-Wirathah (heir certification) issued by the Family Court, which enumerates all qualifying heirs and their statutory shares.

### 3.2 End-of-Service Benefits and the Hasr Al-Wirathah Requirement

When an employee dies in service, the End-of-Service Benefit (EOSB), unpaid wages, accrued leave compensation, and any vested employer-provided savings must be distributed to heirs in accordance with the Personal Status Law. The employer cannot disburse based on the employee's nomination form alone — a beneficiary form is informative but not legally binding against the inheritance regime. The disbursement must follow the Hasr Al-Wirathah certificate issued by the Family Court following the employee's death.

The SLIS-GMS HR module structures the workflow accordingly: employee nominations are captured during employment as "intent" data, but the death-event workflow requires upload of the Hasr Al-Wirathah certificate before payment authorization. Payment is then calculated by the Inheritance Calculation engine which parses the certificate's recognized heirs and their statutory shares, generates bank payment instructions for each heir, and produces a full audit trail mapped to each share.

### 3.3 The Wasiyyah (Will) Limitation

Under the Personal Status Law, an employee may bequeath up to one-third of their estate to non-heirs via a registered Wasiyyah. This is particularly relevant for expatriate employees who may wish to direct portions of their EOSB to charities, non-relatives, or relatives who would otherwise not qualify under the fixed-shares regime. The Wasiyyah must be registered with the Notary or recorded in the Family Court to be enforceable. SLIS-GMS HR captures a Wasiyyah reference for each employee but does not act on it independently of the Hasr Al-Wirathah certification process.

## 4. Custody, Guardianship, and Leave Entitlements

### 4.1 Custody Rules Post-Divorce

Articles 95-110 of the law codify custody rules. The default position grants custody of young children to the mother, with the father retaining guardianship (Wilayah) over decisions affecting the child's education, travel, and property. Custody arrangements may be varied by court order based on the child's best interests. For HR purposes, custody status affects: (a) which parent may take parental leave for the child, (b) which parent's medical insurance covers the child as a dependent, and (c) which parent receives family allowances calculated on the basis of dependent children.

### 4.2 Maternity, Paternity, and Parental Leave

The Saudi Labour Law provides female employees with ten weeks of paid maternity leave, of which four weeks may be taken before the expected delivery date. The Personal Status Law indirectly affects this by establishing the legal parentage that triggers entitlement — the leave is tied to the legal mother as recorded in the birth registration linked through Absher. Paternity leave is three days under the Labour Law. SLIS-GMS HR validates entitlement claims against the birth registration retrieved from the Civil Affairs Department via the Yakeen verification service.

### 4.3 Compassionate Leave

Article 113 of the Labour Law grants five days of paid compassionate leave on the death of a spouse, ascendant, or descendant. The Personal Status Law's definition of legal relatives governs eligibility. Polygamous male employees are entitled to compassionate leave on the death of any of their lawful wives. SLIS-GMS HR's Leave Module references the verified family register to validate claims, preventing fraudulent claims based on extended-family deaths that do not qualify under the statutory definition.

```
+------------------------------------------------------------+
|       SalisAuto HR Personal Status Event Workflow          |
+------------------------------------------------------------+
|                                                            |
|   [Employee Initiates Event]                               |
|       |                                                    |
|       v                                                    |
|   [Najiz Document Upload] --> [Auto-Verify via API]        |
|       |                              |                     |
|       v                              v                     |
|   [Marital Status Update]    [Family Register Sync]        |
|       |                              |                     |
|       +-------+----------+-----------+                     |
|               v          v                                 |
|       [Benefit Cascade] [Leave Eligibility]                |
|               |          |                                 |
|               v          v                                 |
|       [GOSI/CCHI Sync] [Payroll Adjust]                    |
|               |                                            |
|               v                                            |
|       [Beneficiary Form Refresh Prompt]                    |
|                                                            |
+------------------------------------------------------------+
```

## 5. SLIS-GMS HR Module Configuration

### 5.1 Data Model Extensions

The `hr.employee` table is supplemented by `hr.personal_status_history` capturing every marital event with effective date, Najiz reference, and verification status. The `hr.family_member` table records each lawful relationship with type (spouse, parent, child, sibling), Absher-linked national ID, relationship start date, and current status. The `hr.beneficiary_nomination` table records the employee's stated wishes for distribution of discretionary benefits, distinguished from the statutorily-determined heirs.

### 5.2 Workflow Engine Rules

The HR workflow engine implements rules enforcing the Personal Status Law's requirements: (1) no dependent can be added to medical insurance without an Absher-verified family relationship, (2) no death-event payment can be released without an uploaded Hasr Al-Wirathah, (3) no Iddah leave can be granted without a registered divorce or death event, and (4) any change to a beneficiary nomination requires re-verification of the underlying family circumstances.

### 5.3 Integration Points

The module integrates with: Najiz for court document verification, Yakeen for civil registry data, Absher for national ID validation, GOSI for social insurance updates, the CCHI Council of Health Insurance for medical dependent enrolment, and the Wage Protection System for payroll instructions. Each integration is governed by employee consent captured at onboarding and refreshable annually.

## 6. Practical Use Cases

### Use Case 1: Employee Marriage and Spouse Enrolment

A Saudi national service technician registers his marriage through the Najiz portal. The SLIS-GMS HR module, polling Najiz with the employee's consent token, detects the registered marriage contract and prompts the employee to confirm the update. Upon confirmation, the spouse is added to the family register, the employee's housing allowance is recalculated under the family-tier rate, the spouse is offered enrolment under the employer's CCHI medical insurance, and the beneficiary nomination workflow is launched to capture the employee's updated preferences for discretionary benefits.

### Use Case 2: Employee Death in Service and EOSB Distribution

A long-tenured Saudi general manager dies in service after 18 years with the dealership group. His EOSB calculated under Article 84 of the Labour Law totals SAR 850,000. Unpaid wages and accrued leave compensation add SAR 95,000. The SLIS-GMS death-event workflow is triggered by the HR Director's report. The deceased's family obtains the Hasr Al-Wirathah from the Family Court showing one widow, four children (two sons, two daughters), and surviving parents. The Inheritance Calculation engine applies the statutory shares: widow 1/8, mother 1/6, father 1/6, residual to children split with each son receiving twice a daughter's share. Bank instructions are generated for each heir's IBAN. Total processing time from court certificate upload to bank file release: 6 working hours.

### Use Case 3: Iddah Leave for Bereaved Female Employee

A female finance officer's husband dies. She uploads the death certificate and Najiz family register update. The SLIS-GMS HR module automatically schedules her Iddah Widowhood leave for four months and ten days, fully paid under the Personal Status Law's effect on Labour Law entitlements. Her CCHI medical insurance continues uninterrupted, her annual leave accrual continues, and her end-of-period bonus calculation is unaffected. The Workforce Planning module backfills her role with a temporary cover and the Manager Self-Service portal pre-fills the return-to-work date 130 days forward.

## 7. Privacy, Consent, and Documentation

The Personal Data Protection Law (Royal Decree M/19 of 1443H) classifies personal status data as sensitive personal data subject to heightened protection. SalisAuto's HR module records explicit employee consent for each integration point — Najiz, Yakeen, Absher, GOSI, CCHI — with the consent captured electronically with timestamp and IP. Consent withdrawal triggers a controlled de-provisioning workflow that revokes API tokens, marks the related records for retention-period archival, and notifies the affected systems.

Documentation retention follows the dual requirements of the Labour Law (records retained until two years after employment termination plus disputes period) and the Personal Status Law's evidentiary rules (Hasr Al-Wirathah and related certificates retained for the limitation period applicable to inheritance disputes, typically ten years). The SLIS-GMS Document Vault implements differentiated retention policies and automated purge with audit logging.

---

### Related Topics

- Saudi Labour Law and EOSB Calculation (Theme 1, Document 02)
- GOSI Social Insurance Integration (Theme 1, Document 05)
- Personal Data Protection Law (Theme 1, Document 07)
- HR Module Architecture (Theme 5, Document 04)

### Sources

- Royal Decree M/73 dated 06/08/1443H — Personal Status Law
- Royal Decree M/51 of 1426H — Saudi Labour Law
- Royal Decree M/19 of 1443H — Personal Data Protection Law
- Ministry of Justice Najiz Integration Guidelines
- Civil Affairs Department Yakeen Service Documentation
- Council of Health Insurance Dependent Enrolment Rules
- GOSI Wage Protection System Specifications

### Audiences

- SalisAuto Group HR Director
- Dealership HR and Payroll Administrators
- SLIS-GMS Implementation Consultants (HR Module)
- Personal Data Protection Officer
- Employee Self-Service Portal Users
