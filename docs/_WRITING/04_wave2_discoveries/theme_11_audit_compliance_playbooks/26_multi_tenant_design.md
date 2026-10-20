# Multi Tenant Design

_Wave-2 discovery doc drafted on 2026-06-19 for theme `theme_11_audit_compliance_playbooks`. Source: `_ORGANIZED/overview/multi_tenant_design.txt`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

Multi-Tenant Design: The system will employ a multi-tenant architecture, where subcontractors can only view data related to their workers, while Panda Market has a cross-tenant view for oversight. Role-Based Access: Secure data access based on roles, ensuring data privacy and compliance across the platform. API Integration: The platform will integrate with Panda’s HR, financial, and payroll systems via APIs to automate data syncing. Integrations with SAP Fieldglass, Beeline, or Workday VNDLY can be considered for future scalability, ensuring smooth data flows for invoicing, payroll, and financial processing. Cloud-Based Infrastructure: The system will be hosted on a cloud platform for scalability and high availability, ensuring that Panda’s operations across the country are supported efficiently. Security and Compliance Wage Protection System (WPS): The system will generate WPS-compliant payroll files (with SAR currency, IBAN details, and employee ID) for every payroll cycle, ensuring 

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/multi_tenant_design.txt` as material that belongs in theme `theme_11_audit_compliance_playbooks` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Compliance Workflow: Track disputes, approvals, and payments in line with government mandates. Personal Data Protection Law (PDPL): Sensitive data like biometric (fingerprints or facial recognition) and health records will be encrypted and stored securely, adhering to Saudi PDPL guidelines. Data Residency: The system will allow for flexible data residency to comply with the regional requirements, hosting data in compliant data centers for various regions. Security Standards: The system will meet the ISO 27001, SOC 1, and SOC 2 security certifications, ensuring high standards for data protection, audit trails, and breach management.

## Connection to the parent theme

Cost Proposal and Timeline Development Costs: Subcontractor Management App: $X,XXX Employee App: $X,XXX Backend Development: $X,XXX Integration with Panda’s Systems: $X,XXX Testing & QA: $X,XXX Ongoing Costs: Monthly Maintenance: $X,XXX Server Costs (Cloud hosting): $X,XXX User Support & Updates: $X,XXX Timeline: System Development: 8-12 weeks Integration & Testing: 4-6 weeks Training & Deployment: 2-3 weeks Total Timeline: 14-21 weeks Implementation Phases Phase A: Core Attendance & Payroll – Focus on attendance capture, payroll reconciliation, and automated reporting. Phase B: Subcontractor Portal & Compliance – Implement subcontractor portal for request management and compliance documentation. Phase C: Performance Tracking & KPI Dashboards – Add performance scorecards, advanced analytics, and reporting features. Phase D: WPS & Financial Integration – Full integration with payroll systems, WPS-compliant outputs, and bank disbursements.

## Differences from existing wave-1 expansions

Conclusion This integrated system proposal offers Panda Market an end-to-end solution for subcontractor and employee workforce management. By leveraging the latest in Vendor Management Systems (VMS) capabilities and ensuring full WPS and PDPL compliance, Panda can streamline operations, reduce administrative overhead, improve payroll accuracy, and maintain a highly compliant workforce. The proposed system will not only meet the current needs of Panda Market but also scale as the company grows and its operational complexities evolve. Panda Market wants to simplify and streamline the entire process of managing the subcontractors, their employees, and all related workflows using an integrated system.

## Open questions raised

The goal is to create a centralized platform that handles attendance, KPI tracking, requests, orders, and employee-related processes in the most efficient way possible. Let’s break this down into two main parts: the Subcontractor Management App and the Employee App. Subcontractor Management App (for Panda) The Subcontractor Management App will be used by Panda to handle all activities related to subcontractor companies, employees, and communications. This app will ensure that the following processes are automated, tracked, and managed smoothly: Key Features: Employee Attendance and Adherence Tracking: Daily Attendance: Subcontractors can track employee check-ins, check-outs, overtime, and absences in real-time.

## Recommended next steps

Monthly Reports: Automatically generate monthly reports for all subcontractor employees, detailing attendance, overtime, and performance. KPI Tracking: Monitor performance KPIs for employees and subcontractors, like work quality, hours worked, and overtime. Alerts for when KPIs fall below expected levels. Communication Between Panda and Subcontractors: Requests and Orders: Subcontractors can submit requests or updates directly via the app, which will automatically notify the relevant Panda department for approval or follow-up.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_11_audit_compliance_playbooks` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/multi_tenant_design.txt`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_11_audit_compliance_playbooks/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_11_audit_compliance_playbooks/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
