# ISO 20000 IT Service Management Audit Prep — SalisAuto / SLIS-GMS

## Executive Summary

ISO/IEC 20000-1:2018 specifies requirements for a Service Management System (SMS) covering planning, delivery, and continual improvement of IT services. Certification demonstrates that SalisAuto/SLIS-GMS operates a disciplined service management practice for its internal IT and customer-facing technology services, and is a differentiator in B2B garage relationships and OEM partner conversations. This playbook covers the SMS scope, key processes mandated by the standard, integration with the existing ISO 27001 ISMS, evidence requirements for certification, and the audit workflow. Target: Stage 1 audit Q1 2027 following ISO 27001 and 27701 certifications. SalisAuto's existing ITSM platform and processes are already aligned with ITIL practices, providing a strong starting baseline.

## Table of Contents

1. ISO 20000 Scope and Service Management System
2. Mandatory Processes
3. Integration with ISMS and PIMS
4. Service Catalogue and SLA Discipline
5. Audit Evidence and Readiness
6. Continual Improvement
7. Use Cases

## 1. ISO 20000 Scope and Service Management System

The Service Management System (SMS) is the management system for delivering services to customers. Its scope is defined by:

- Services in scope (which services are covered)
- Customers in scope (internal users? external customers? both?)
- Geographies in scope
- Suppliers integrated into service delivery

SalisAuto's proposed SMS scope:

```
   +----------------------------------------------+
   |  SMS Scope - SalisAuto/SLIS-GMS              |
   +----------------------------------------------+
   |                                              |
   |  Services in scope:                          |
   |  - SLIS-GMS platform (B2B garages)           |
   |  - B2B Parts Marketplace                     |
   |  - Inspection report platform                |
   |  - Driver mobile app backend                 |
   |  - Customer support technology services      |
   |                                              |
   |  Customers:                                  |
   |  - External: B2B garages, B2C drivers,       |
   |              OEM partners                    |
   |  - Internal: SalisAuto employees             |
   |                                              |
   |  Geographies: Saudi Arabia                   |
   |                                              |
   |  Excluded: Corporate IT services consumed    |
   |            internally only with no customer  |
   |            impact (HRIS, payroll systems)    |
   +----------------------------------------------+
```

The SMS scope is documented and approved by EXCO. Changes to scope require management review and re-certification consideration.

## 2. Mandatory Processes

ISO 20000-1:2018 mandates the following process families. SalisAuto status mapping:

| Process Family | Process | Current State |
|---|---|---|
| Service portfolio | Service catalogue management | Mature |
| | Asset management | Maturing |
| | Configuration management | Maturing |
| Relationship | Business relationship management | Mature |
| | Supplier management | Mature |
| Supply | Service level management | Mature |
| | Budget and accounting | Mature |
| | Demand management | Maturing |
| | Capacity management | Maturing |
| Design and transition | Service design and transition | Maturing |
| | Change management | Mature |
| | Release and deployment | Mature |
| Resolution | Incident management | Mature |
| | Service request management | Mature |
| | Problem management | Maturing |
| Service assurance | Service availability management | Mature |
| | Service continuity management | Maturing |
| | Information security management | Mature (via 27001) |

"Maturing" indicates established and operating but with identifiable improvements in flight for certification readiness.

```
   Process Maturity Heatmap (Q2 2026)
   
   Service Catalogue   #####  Mature
   Asset Mgmt          ####   Maturing
   Config Mgmt         ####   Maturing
   BRM                 #####  Mature
   Supplier Mgmt       #####  Mature
   SLM                 #####  Mature
   Demand              ####   Maturing
   Capacity            ####   Maturing
   Change              #####  Mature
   Incident            #####  Mature
   Problem             ####   Maturing
   Availability        #####  Mature
   Continuity          ####   Maturing
```

## 3. Integration with ISMS and PIMS

ISO 20000 explicitly recognizes integration with related management systems. SalisAuto's approach: a single integrated management system with separable management system clauses for ISMS (27001), PIMS (27701), and SMS (20000).

```
                +--------------------------+
                |  Integrated Management   |
                |       System             |
                +-----------+--------------+
                            |
        +-------------------+--------------------+
        |                   |                    |
        v                   v                    v
   +---------+         +---------+         +---------+
   |  ISMS   |         |  PIMS   |         |   SMS   |
   |  27001  |         |  27701  |         |  20000  |
   +---------+         +---------+         +---------+
        |                   |                    |
        +--------+----------+----------+---------+
                 |                     |
                 v                     v
         Common controls         Common processes
         - Risk mgmt             - Change mgmt
         - Internal audit        - Incident mgmt
         - Management review     - Document control
         - Continual improve     - Resource mgmt
```

Common elements (risk management, internal audit, management review, document control, training) operate once with management-system-specific tailoring. This reduces audit fatigue and ensures consistency.

## 4. Service Catalogue and SLA Discipline

The service catalogue is a central artifact. Each service entry documents:

- Service name and description
- Customer(s) and audience(s)
- Owner and supporting team
- Service hours and support hours
- Service Level Targets (availability, response, resolution)
- Dependencies (upstream services, suppliers)
- Cost basis (where chargeback applies)
- Lifecycle status (development/operational/retiring)

```
+---------------------------------------------+
| Service: SLIS-GMS Platform (B2B Garages)    |
+---------------------------------------------+
| Owner: Head of Garage Platform Engineering  |
| Customer: 1,400 active B2B garages          |
| Hours: 24x7                                 |
| Support hours: 8-22 KSA daily               |
| Availability SLO: 99.9% rolling 30 days     |
| Response SLA P1: 15 min, P2: 1 hr           |
| Resolution SLA P1: 4 hr, P2: 8 hr           |
| Dependencies: IaaS, identity, payments,     |
|               messaging, telematics ingest  |
| Lifecycle: Operational                      |
+---------------------------------------------+
```

SLAs are reviewed annually with customers (where applicable). SLA performance is reported monthly to service owners and quarterly to customers via account managers.

Service Level Management discipline includes:
- Monthly service review per major service
- SLA breach root-cause analysis
- Capacity forecast vs SLA implications
- Service improvement plan (SIP) per service

## 5. Audit Evidence and Readiness

Evidence package for ISO 20000 audit:

```
/iso-20000-evidence/{audit-year}/
   /00-sms-overview/        -- scope, policies, manual
   /01-leadership/          -- mgmt commitment, policies
   /02-planning/            -- objectives, SIP, plan-do-check-act
   /03-support/             -- resources, competence, awareness
   /04-operation/           -- by process family
      /design-transition/
      /change-management/
      /incident-management/
      /problem-management/
      /...
   /05-performance/         -- KPIs, internal audit, mgmt review
   /06-improvement/         -- NC log, corrective action, SIPs
   /99-related-systems/     -- integration with ISMS, PIMS
```

Sample evidence per process:

| Process | Sample evidence |
|---|---|
| Change | Change records, CAB minutes, change failure rate |
| Incident | Incident records, MTTR, post-incident reviews |
| Problem | Problem records, RCAs, known error database |
| Capacity | Capacity plan, forecast vs actual, breach analysis |
| Availability | Availability calculations, SLO reports, error budgets |
| Continuity | BCP documentation, exercise records, AAR |
| SLM | SLA documents, monthly reviews, customer reports |
| Supplier | Supplier register, performance reviews, contracts |

## 6. Continual Improvement

Continual improvement (CI) is a management system requirement, not an aspiration. SalisAuto's CI mechanisms:

- Service Improvement Plans (SIPs) per major service, updated monthly
- Lessons learned from incidents and problems
- Internal audit findings and corrective action
- Customer feedback integrated into service reviews
- Management review actions tracked to closure
- Quarterly process owner review of process effectiveness

The Continual Improvement Register tracks every improvement opportunity from identification through closure with evidence of benefit realized.

```
   CI Flow
   
   Identify -> Assess -> Approve -> Plan -> Execute -> Validate -> Close
       |                                                              |
       +--------------------------------------------------------------+
                       Lessons learned feed back
```

## 7. Use Cases

**Use Case A — Service Level Breach Root Cause.** SLIS-GMS platform breached P1 response SLA twice in a month. Service review identifies on-call rotation gap during a public holiday. Problem record opened, root cause: rotation handover process did not account for holiday coverage. Corrective action: revised on-call calendar, validated for next 12 months. Evidence: problem record, RCA, change record, validation. Demonstrates incident-problem-change linkage during audit.

**Use Case B — Capacity Forecast Saves Customer Onboarding.** Capacity management process forecasts inspection report platform reaching 80% headroom in 90 days. SIP triggers infrastructure right-sizing ahead of demand. Major B2B customer onboarding proceeds without capacity-related delay. Evidence: capacity forecast, plan, execution, post-action verification. Demonstrates proactive capacity discipline.

**Use Case C — Supplier Performance Review.** Annual supplier review of payment processor identifies degraded response times against SLA. Supplier management escalates; supplier remediation plan obtained, monitored, validated. Evidence: supplier review record, escalation correspondence, remediation tracking, validated improvement. Demonstrates supplier management process operation.

## Related Topics

- Theme 11 / Doc 22: PDPL Data Subject Request Audit
- Theme 11 / Doc 23: PCI DSS v4.0 Audit Prep
- Theme 11 / Doc 24: ISO 27701 Audit Prep
- Theme 12 / Doc 24: Resilience Testing Plan
- Theme 12 / Doc 25: Recovery Priority Framework

## Sources

- ISO/IEC 20000-1:2018
- ISO/IEC 20000-2:2019 (guidance)
- ITIL 4 (reference framework)
- SalisAuto Service Management Manual
- ITSM platform reports

## Audiences

- CIO
- Head of Service Management
- Service Owners
- Process Owners (Change, Incident, Problem, Capacity, etc.)
- Internal Audit
- Risk Committee
- Customer Account Management
