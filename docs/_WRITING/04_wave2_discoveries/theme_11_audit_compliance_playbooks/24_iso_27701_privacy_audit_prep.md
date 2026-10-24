# ISO 27701 Privacy Information Management Audit Prep — SalisAuto / SLIS-GMS

## Executive Summary

ISO 27701:2019 extends ISO 27001 with PIMS (Privacy Information Management System) requirements covering both controller and processor obligations. Certification provides external assurance to customers, partners, and regulators that SalisAuto's privacy program meets a recognized international standard, complementing PDPL compliance and supporting cross-border B2B engagement. This playbook covers the PIMS scope, the relationship with ISO 27001 ISMS, certification readiness activities, evidence requirements, common audit findings to avoid, and the certification audit workflow. SalisAuto/SLIS-GMS target: Stage 1 audit Q4 2026, Stage 2 audit Q1 2027, initial certification Q1 2027 with three-year cycle thereafter.

## Table of Contents

1. ISO 27701 Scope and Relationship to ISO 27001
2. Controller and Processor Obligations
3. Mandatory Documentation
4. Readiness Assessment
5. Certification Audit Workflow
6. Common Findings and How to Avoid Them
7. Use Cases

## 1. ISO 27701 Scope and Relationship to ISO 27001

ISO 27701 is an extension to ISO 27001. It cannot be certified independently — the organization must have (or be pursuing in parallel) ISO 27001 certification. The relationship:

```
   +-------------------------------------------+
   |          ISO 27001 ISMS                   |
   |  (Information Security Management)        |
   |                                           |
   |  +-------------------------------------+  |
   |  |        ISO 27701 PIMS               |  |
   |  |  (Privacy Information Management)   |  |
   |  |                                     |  |
   |  |  - Controller-specific controls     |  |
   |  |  - Processor-specific controls      |  |
   |  |  - Privacy-extended ISMS controls   |  |
   |  |                                     |  |
   |  +-------------------------------------+  |
   +-------------------------------------------+
```

ISO 27701 modifies and adds to:
- ISO 27001 management system clauses (4-10) with privacy-specific extensions
- ISO 27002 controls (Annex A) with PII-protection extensions (clauses 6.x)
- Adds controller-specific controls (clause 7.x, Annex A)
- Adds processor-specific controls (clause 8.x, Annex B)

SalisAuto operates as both controller and processor; the PIMS scope therefore includes both control sets.

## 2. Controller and Processor Obligations

**Controller obligations (Annex A of ISO 27701).** Where SalisAuto determines purposes and means of processing:

- Identifying and documenting purpose
- Identifying lawful basis
- Determining when and how consent is obtained
- Obtaining and recording consent
- Privacy impact assessments
- Contracts with PII processors
- Joint controller arrangements
- Records related to processing PII
- Identifying when international transfers apply, jurisdictions, and risk
- PII principal rights (mirrors PDPL data subject rights)
- Privacy by design and default
- Information for PII principals
- Specific controller obligations on retention, disposal, sharing

**Processor obligations (Annex B).** Where SalisAuto acts on behalf of a customer-controller:

- Customer agreement and instructions documentation
- Sub-processor approval and oversight
- International transfers governance for processor activities
- Supporting customer with their PII principal rights
- Records of categories of processing on behalf of each customer
- Returning/deleting PII at end of customer relationship

The scope of each controllership and processorship relationship is documented in a Processing Roles Register reviewed semi-annually.

## 3. Mandatory Documentation

ISO 27701 mandates documented information across the management system and across both controller and processor sets:

| Document Type | Examples |
|---|---|
| PIMS scope | Boundaries, organizational units, data subjects, jurisdictions |
| Privacy policy | Internal policy; external notices per channel |
| Roles and responsibilities | DPO charter, RACI |
| Risk assessment | Privacy risk assessment methodology and current register |
| SoA (Statement of Applicability) | Inclusion/exclusion rationale for each control |
| Records of processing activities (ROPA) | Per controller and processor relationship |
| Procedures | DSR handling, breach notification, DPIA, retention, transfers |
| Training records | All staff + role-specific PII handler training |
| Audit results | Internal audits, management reviews, certification audits |
| Operational records | Consent logs, transfer logs, DPIA outputs, vendor reviews |

The ROPA is the spine of ISO 27701 evidence. Each ROPA entry documents: processing activity name, controller or processor role, purpose, lawful basis, categories of data subjects, categories of PII, recipients, retention, transfers, security measures, and DPIA status.

```
   ROPA Entry Skeleton
   +---------------------------------------------+
   | Processing activity: Inspection Report Mgmt |
   | Role: Controller                            |
   | Purpose: Generate and deliver inspection    |
   |          reports to vehicle owners          |
   | Lawful basis: Contract performance + LI     |
   | Data subjects: Vehicle owners, drivers      |
   | PII categories: Identity, contact, vehicle  |
   |                 details, photos             |
   | Recipients: Garage operator, owner          |
   | Retention: 7 years (regulatory + commercial)|
   | Transfers: None outside KSA                 |
   | Security: Encryption at rest, access mgmt   |
   | DPIA: Yes - PIA-2025-007                    |
   +---------------------------------------------+
```

## 4. Readiness Assessment

A readiness assessment is performed before Stage 1. Output dimensions:

| Dimension | Q2 2026 status | Target by Stage 1 |
|---|---|---|
| ISO 27001 baseline | Implemented | Certified (Q3 2026) |
| PIMS scope defined | Drafted | Approved |
| ROPA complete | 80% | 100% |
| SoA drafted | 60% | 100% |
| DPIA process operational | Yes | Yes |
| DSR process operational | Yes | Yes |
| Breach notification process | Yes | Tested |
| Vendor management | Operational | Mature |
| Internal audit (PIMS) | Planned | Completed |
| Management review (PIMS) | Planned | Completed |
| Training coverage | 78% | >95% |

Internal audit and management review must precede Stage 1 — these are explicit Stage 1 evidence requirements.

## 5. Certification Audit Workflow

```
   Months -4 to 0     Internal readiness
                      Internal audit
                      Management review
                          |
                          v
   Stage 1 audit      Doc review + readiness check
                      Typically 2-3 days
                          |
                          v
   Findings response  Resolve any major NCs
                      Typically 4-8 weeks
                          |
                          v
   Stage 2 audit      On-site evidence audit
                      Typically 4-8 days
                          |
                          v
   Certification      Issue of certificate
                      3-year cycle
                          |
                          v
   Surveillance       Annual audits in years 1, 2
   Recertification    Year 3
```

**Stage 1.** Focuses on documentation, scope, and readiness. Common Stage 1 outcomes: confirmation of readiness for Stage 2, or identification of gaps requiring closure first.

**Stage 2.** On-site (or remote) evidence audit. Auditors interview staff, inspect records, observe processes, sample case files.

**Non-conformities.** Major NCs must be closed before certification. Minor NCs typically allow conditional certification with closure deadline.

## 6. Common Findings and How to Avoid Them

Industry-typical certification audit findings and avoidance:

| Finding Pattern | Avoidance |
|---|---|
| ROPA incomplete or stale | Quarterly ROPA review tied to change mgmt |
| DPIA not done for high-risk processing | DPIA trigger embedded in SDLC |
| Vendor contracts missing PII clauses | Standard contract templates, contract review |
| Sub-processor list not maintained | Sub-processor approval workflow in vendor mgmt |
| Training stale | Annual mandatory refresh tracked |
| Privacy notices not aligned with ROPA | Notice review at each ROPA change |
| Retention not enforced | Automated retention with exception process |
| Breach notification timing | Tabletop tests measuring time-to-decision |
| Records of consent | Consent logged with version, timestamp, context |
| Joint controller arrangements | Documented agreement and ROPA reflection |

```
                Top 10 Findings (typical certification audits)
                
   ROPA stale/incomplete       ###############  
   DPIA gaps                   ############
   Vendor contracts            ##########
   Training stale              ########
   Privacy notices             ########
   Retention enforcement       #######
   Consent records             ######
   Breach process              ######
   Sub-processor list          #####
   Joint controller            ####
```

## 7. Use Cases

**Use Case A — Stage 1 Documentation Review.** Auditor reviews PIMS scope, ROPA samples, SoA, internal audit report. Finds ROPA missing for two new processing activities introduced in Q3 2026. Identified as Stage 1 finding to close before Stage 2. Closure plan: ROPA entries created within 3 weeks, change-management gate strengthened to require ROPA update on new processing approval.

**Use Case B — Stage 2 Processor Evidence Sample.** Auditor selects three customer-instructed processing relationships and reviews: customer agreement, customer instructions on file, sub-processor list provided to customer, evidence of customer notification on sub-processor change, evidence of supporting customer with a DSR. All evidence available within request SLA; minor NC raised on one historical sub-processor notification not retained — remediation: enhanced retention process for customer notifications.

**Use Case C — Surveillance Audit Year 2.** Surveillance audit focuses on changes since previous audit, complaint and incident handling, and a sample of continuing controls. SalisAuto demonstrates breach tabletop tests, training refresh records, and vendor reassessments. Auditor confirms PIMS continues to operate as designed.

## Related Topics

- Theme 11 / Doc 22: PDPL Data Subject Request Audit
- Theme 11 / Doc 23: PCI DSS v4.0 Audit Prep
- Theme 11 / Doc 25: ISO 20000 ITSM Audit Prep
- Theme 10 / Doc 22: Supply Chain Risk Assessment

## Sources

- ISO/IEC 27701:2019
- ISO/IEC 27001:2022
- ISO/IEC 27002:2022
- SalisAuto Privacy Management Framework
- Saudi PDPL Implementing Regulations

## Audiences

- DPO
- CISO
- Privacy Office
- ISMS Manager
- Internal Audit
- Customer-facing legal team (for processor side)
- Vendor Management
- Risk Committee
