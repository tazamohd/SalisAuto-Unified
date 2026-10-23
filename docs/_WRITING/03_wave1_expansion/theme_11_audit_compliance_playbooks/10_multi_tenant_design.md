# Multi Tenant Design

_Wave-1 expansion drafted on 2026-06-19 for theme `theme_11_audit_compliance_playbooks`. Source: `_ORGANIZED/overview/multi_tenant_design.txt`. Target ~4000 words. This expansion takes the source content and develops the Theme 11 Audit Compliance Playbooks angle in depth._

## Executive summary

Multi-Tenant Design: The system will employ a multi-tenant architecture, where subcontractors can only view data related to their workers, while Panda Market has a cross-tenant view for oversight. Role-Based Access: Secure data access based on roles, ensuring data privacy and compliance across the platform. API Integration: The platform will integrate with Panda’s HR, financial, and payroll systems via APIs to automate data syncing. Integrations with SAP Fieldglass, Beeline, or Workday VNDLY can be considered for future scalability, ensuring smooth data flows for invoicing, payroll, and financial processing. Cloud-Based Infrastructure: The system will be hosted on a cloud platform for scalability and high availability, ensuring that Panda’s operations across the country are supported efficiently. Security and Compliance Wage Protection System (WPS): The system will generate WPS-compliant payroll files (with SAR currency, IBAN details, and employee ID) for every payroll cycle, ensuring compliance with Saudi Arabia’s regulations. Compliance Workflow: Track disputes, approvals, and payments in line with government mandates. Personal Data Protection Law (PDPL): Sensitive data like biom

## 1. Theme 11 Audit Compliance Playbooks - regulatory and policy context

Data Residency: The system will allow for flexible data residency to comply with the regional requirements, hosting data in compliant data centers for various regions. Security Standards: The system will meet the ISO 27001, SOC 1, and SOC 2 security certifications, ensuring high standards for data protection, audit trails, and breach management. Cost Proposal and Timeline Development Costs: Subcontractor Management App: $X,XXX Employee App: $X,XXX Backend Development: $X,XXX Integration with Panda’s Systems: $X,XXX Testing & QA: $X,XXX Ongoing Costs: Monthly Maintenance: $X,XXX Server Costs (Cloud hosting): $X,XXX User Support & Updates: $X,XXX Timeline: System Development: 8-12 weeks Integration & Testing: 4-6 weeks Training & Deployment: 2-3 weeks Total Timeline: 14-21 weeks Implementation Phases Phase A: Core Attendance & Payroll – Focus on attendance capture, payroll reconciliation, and automated reporting. Phase B: Subcontractor Portal & Compliance – Implement subcontractor portal for request management and compliance documentation.

## 2. Source-document key facts

Phase C: Performance Tracking & KPI Dashboards – Add performance scorecards, advanced analytics, and reporting features. Phase D: WPS & Financial Integration – Full integration with payroll systems, WPS-compliant outputs, and bank disbursements. Conclusion This integrated system proposal offers Panda Market an end-to-end solution for subcontractor and employee workforce management. By leveraging the latest in Vendor Management Systems (VMS) capabilities and ensuring full WPS and PDPL compliance, Panda can streamline operations, reduce administrative overhead, improve payroll accuracy, and maintain a highly compliant workforce.

## 3. Technical surface area

The proposed system will not only meet the current needs of Panda Market but also scale as the company grows and its operational complexities evolve. Panda Market wants to simplify and streamline the entire process of managing the subcontractors, their employees, and all related workflows using an integrated system. The goal is to create a centralized platform that handles attendance, KPI tracking, requests, orders, and employee-related processes in the most efficient way possible. Let’s break this down into two main parts: the Subcontractor Management App and the Employee App.

## 4. Operational workflows

Subcontractor Management App (for Panda) The Subcontractor Management App will be used by Panda to handle all activities related to subcontractor companies, employees, and communications. This app will ensure that the following processes are automated, tracked, and managed smoothly: Key Features: Employee Attendance and Adherence Tracking: Daily Attendance: Subcontractors can track employee check-ins, check-outs, overtime, and absences in real-time. Monthly Reports: Automatically generate monthly reports for all subcontractor employees, detailing attendance, overtime, and performance. KPI Tracking: Monitor performance KPIs for employees and subcontractors, like work quality, hours worked, and overtime.

## 5. Compliance and audit posture

Alerts for when KPIs fall below expected levels. Communication Between Panda and Subcontractors: Requests and Orders: Subcontractors can submit requests or updates directly via the app, which will automatically notify the relevant Panda department for approval or follow-up. Document Sharing: The system will allow for easy sharing of documents like contracts, work schedules, and reports, keeping everything in one place. Approval Process: Workflow management for approvals of payroll, employee attendance, new hire requests, and any other updates.

## 6. Risk and exposure analysis

Alerts and Notifications: Real-time alerts for any important updates, new orders, requests, or changes in employee status that require attention. Financial and Payroll Management: Payroll Processing: Subcontractors can upload their monthly attendance reports, which will be processed and approved by Panda. Expense Tracking: Track and verify subcontractor expenses related to labor costs and other services provided to Panda. Reports and Analytics: Custom Reports: Generate custom reports for attendance, performance, employee satisfaction, and payroll.

## 7. Stakeholder map

Analytics Dashboard: Visual dashboards that summarize data, highlighting key trends like attendance issues, financial discrepancies, and KPI tracking. Automated Monthly Reports: Automatically send payroll and attendance reports to Panda for final approval and disbursement. Request Management: New Requests: Subcontractors can submit new service requests or updates about work or employee-related matters. Tracking: Each request is assigned a status and tracked until it is completed.

## 8. Implementation checklist

Task Assignment: Assign tasks to specific employees or subcontractors to resolve issues or process requests. Employee Status Monitoring: Employee Health and Safety Compliance: Track employees' medical requirements and ensure that all required certifications or safety checks are completed. HR Requests: Handle HR requests like time off, medical leave, and other employee-related concerns, making the process smoother for everyone. Employee App (for Workers) The Employee App will be used by employees to stay updated on their work status, requests, HR requirements, and communication with subcontractors and Panda.

## 9. KPIs and observability

This app will provide workers with the ability to manage and track their activities efficiently. Key Features: Attendance and Adherence Tracking: Clock In/Out: Employees can log in and out via the app, allowing subcontractors to track attendance in real-time. Overtime and Absences: Employees can view and request overtime or report absences, which will be processed by subcontractors and Panda. Daily Reports: Employees can access their own daily attendance logs and see if any discrepancies exist.

## 10. Roadmap and open questions

Employee HR and Medical Requests: HR Requests: Employees can submit HR-related requests (leave, medical, etc.) directly through the app. Medical Information: Employees can upload and manage their medical records, vaccinations, and safety certifications. Health & Safety Tracking: Workers can receive health and safety updates or alerts, ensuring they comply with necessary requirements. Real-Time Communication: Messaging System: Employees can communicate directly with their subcontractor management or HR for quick issue resolution.

## Practical use cases

1. **Theme 11 Audit Compliance Playbooks compliance review** - Use this expansion to brief auditors and regulators on the Multi Tenant Design surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Multi Tenant Design module's Theme 11 Audit Compliance Playbooks angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Multi Tenant Design architecture from a Theme 11 Audit Compliance Playbooks lens.

## Related topics

- Brief and full-topic counterparts for `Multi Tenant Design` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_11_audit_compliance_playbooks`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_11_audit_compliance_playbooks/`.

## Sources

- `_ORGANIZED/overview/multi_tenant_design.txt`

## Audiences

- Compliance officers and theme 11 audit compliance playbooks subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
