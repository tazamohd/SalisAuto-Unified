# SALIS AUTO -- Training Program Overview

| Field         | Value                                      |
|---------------|--------------------------------------------|
| Document ID   | SA-TRN-001                                 |
| Version       | 1.0                                        |
| Date          | 2026-08-31                                 |
| Author        | SALIS AUTO PMO                             |
| Status        | Approved                                   |
| Classification| Internal -- Confidential                   |

---

## 1. Purpose

This document defines the SALIS AUTO training program structure, delivery methods, scheduling, and success metrics. It serves as the master reference for all role-based training courses across the platform.

The training program ensures every user -- from Owner/CEO to external customers and suppliers -- can operate the SALIS AUTO platform confidently within their assigned scope and approval limits.

---

## 2. Program Scope

The training program covers all 13 platform domains:

| # | Domain                  | Primary Roles                        |
|---|-------------------------|--------------------------------------|
| 1 | Workshop                | Technician, Service Advisor, QC      |
| 2 | Registry                | Service Advisor, Receptionist        |
| 3 | Finance                 | Accountant, Owner, Manager           |
| 4 | Accounting              | Accountant, Owner                    |
| 5 | CRM & Marketing         | Call Center, Service Advisor         |
| 6 | Administration          | Super Admin, Owner                   |
| 7 | Authentication          | Super Admin                          |
| 8 | AI Platform             | All roles (contextual)               |
| 9 | Parts & Inventory       | Storekeeper, Procurement, Technician |
| 10| Call Center             | Call Center Agent                    |
| 11| Reports & Analytics     | Owner, Manager, Accountant           |
| 12| Team & HR               | HR Manager, Manager                  |
| 13| Portals                 | Customer, Supplier                   |

---

## 3. Training Tracks

The program is organized into four tracks, prioritized by go-live dependency.

| Track       | Roles                                                          | Duration      | Priority        |
|-------------|----------------------------------------------------------------|---------------|-----------------|
| Executive   | Owner/CEO, Branch Manager, Super Admin                         | 4-8h each     | P0 (go-live)    |
| Operations  | Service Advisor, Technician, QC Inspector                      | 4-8h each     | P1 (week 1-2)   |
| Back-Office | Accountant, Storekeeper, Procurement, HR, Receptionist, Call Center | 8-10h combined | P2 (week 2-4)   |
| External    | Customer, Supplier                                             | 2-3h each     | P3 (week 4-6)   |

### 3.1 Executive Track (P0)

Covers strategic oversight, financial controls, and platform administration. Must be completed before go-live.

- **Owner/CEO Course** (SA-TRN-002): Dashboard & KPIs, Approvals (unlimited SAR), Reports & Strategic Analytics -- 4 hours
- **Branch Manager Course** (SA-TRN-003): Branch Setup, Workshop Ops, Team Mgmt, Approvals (50,000 SAR), Reports -- 8 hours
- **Super Admin Course** (SA-TRN-011): Platform Admin, RBAC Config, System Config, Security & Audit -- 6 hours

### 3.2 Operations Track (P1)

Covers day-to-day workshop operations and the full job lifecycle: Check-In, Inspection, Estimate, Repair, QC, Delivery.

- **Service Advisor Course** (SA-TRN-004): Customer Reception, Inspection, Estimates (5,000 SAR), Job Management, Appointments -- 8 hours
- **Technician Course** (SA-TRN-005): Job Assignment, Repair Workflow, Parts Requests, Documentation -- 6 hours
- **QC Inspector Course** (SA-TRN-006): QC Checklist, Pass/Fail Workflow, Reporting -- 4 hours

### 3.3 Back-Office Track (P2)

Covers finance, inventory, procurement, HR, and support functions.

- **Finance Course** (SA-TRN-007): Chart of Accounts, Invoicing & ZATCA, Payments, Parts Inventory, Procurement, Financial Reporting -- 10 hours
- **Support Staff Course** (SA-TRN-008): Front Desk, Call Center, HR Management, CRM & Lead Management, Communication Tools -- 8 hours

### 3.4 External Track (P3)

Covers self-service portals for external stakeholders.

- **Customer Course** (SA-TRN-009): Registration, Service Tracking, Invoices & Feedback -- 2 hours
- **Supplier Course** (SA-TRN-010): Registration & Catalog, Order Management, Invoicing -- 3 hours

---

## 4. Delivery Methods

### 4.1 Instructor-Led Training (ILT)

- Live sessions conducted by certified trainers
- Maximum 12 participants per session
- Bilingual delivery (EN/AR) with RTL interface demonstration
- Hands-on labs using demo environment accounts
- Recommended for Executive and Operations tracks

### 4.2 Self-Paced Learning

- LMS-hosted video modules with interactive exercises
- Progress tracking and auto-graded quizzes
- Available 24/7 after initial enrollment
- Recommended for External track and refresher training

### 4.3 Blended Learning

- Combination of ILT for core modules and self-paced for supplementary content
- Recommended for Back-Office track
- Includes scheduled check-in sessions with trainers

---

## 5. Demo Environment

All training uses a dedicated demo environment with pre-configured accounts.

| Role         | Name                | Email                   | Password    |
|--------------|---------------------|-------------------------|-------------|
| Owner/CEO    | Abdullah Al-Salis   | owner@salisauto.sa      | Salis-Demo-2026   |
| Super Admin  | Platform Admin      | admin@salisauto.com     | Salis-Demo-2026   |
| Branch Manager| Faisal Al-Harbi    | manager@salisauto.sa    | Salis-Demo-2026   |
| Service Advisor| Noura Al-Qahtani  | advisor@salisauto.sa    | Salis-Demo-2026   |
| Technician   | Saeed Al-Zahrani    | tech@salisauto.sa       | Salis-Demo-2026   |
| QC Inspector | Majed Al-Otaibi     | qc@salisauto.sa         | Salis-Demo-2026   |
| Storekeeper  | Yousef Al-Ghamdi    | parts@salisauto.sa      | Salis-Demo-2026   |
| Accountant   | Hessa Al-Mutairi    | finance@salisauto.sa    | Salis-Demo-2026   |
| HR Manager   | Reem Al-Dossari     | hr@salisauto.sa         | Salis-Demo-2026   |
| Receptionist | Lama Al-Shehri      | frontdesk@salisauto.sa  | Salis-Demo-2026   |
| Call Center  | Turki Al-Anazi      | calls@salisauto.sa      | Salis-Demo-2026   |
| Procurement  | Bandar Al-Subaie    | procurement@salisauto.sa| Salis-Demo-2026   |
| Supplier     | Al-Jazira Parts Co. | supplier@aljazira.sa    | Salis-Demo-2026   |
| Customer     | Ahmed Al-Rashid     | ahmed@example.sa        | Salis-Demo-2026   |

Demo environment is reset nightly at 02:00 AST. Trainers may request ad-hoc resets via the admin portal.

---

## 6. Prerequisites

| Track       | Prerequisites                                                  |
|-------------|----------------------------------------------------------------|
| Executive   | Business domain knowledge; laptop with Chrome/Edge             |
| Operations  | Basic automotive terminology; laptop or tablet                 |
| Back-Office | Familiarity with ERP concepts; laptop with Chrome/Edge         |
| External    | Internet access; smartphone or laptop                          |

All participants must complete the **Platform Fundamentals** module (30 minutes) before starting their track. This module covers login, navigation, language switching, and the notification system.

---

## 7. LMS Overview

The SALIS AUTO LMS provides:

- **Course Catalog**: All 14 courses organized by track
- **Progress Dashboard**: Completion percentage, quiz scores, time spent
- **Certificate Generation**: Automatic issuance upon passing assessments
- **Reporting**: Trainer and admin dashboards for cohort-level analytics
- **Notifications**: Email and in-app reminders for upcoming sessions and deadlines

Enrollment is managed by HR (hr@salisauto.sa) for internal users and via self-registration for external users.

---

## 8. Schedule Overview

### 8.1 Recommended Rollout Timeline

| Week   | Activity                                              |
|--------|-------------------------------------------------------|
| Week -2 | Trainer certification (SA-TRN-012)                   |
| Week -1 | Demo environment validation; LMS content upload      |
| Week 0  | Go-live: Executive track delivery                    |
| Week 1  | Operations track -- Service Advisors                 |
| Week 2  | Operations track -- Technicians, QC Inspectors       |
| Week 2-3| Back-Office track -- Finance, Inventory              |
| Week 3-4| Back-Office track -- Support Staff                   |
| Week 4-5| External track -- Customers                          |
| Week 5-6| External track -- Suppliers                          |
| Week 7  | Assessment window; certification issuance            |
| Week 8  | Program review and gap analysis                      |

### 8.2 Session Scheduling

- Executive sessions: Mornings (09:00-13:00 AST)
- Operations sessions: Split shifts to minimize workshop downtime
- Back-Office sessions: Afternoons (13:00-17:00 AST)
- External sessions: Evenings (18:00-20:00 AST) or self-paced

---

## 9. Success Metrics

| Metric                        | Target    | Measurement Method           |
|-------------------------------|-----------|------------------------------|
| Course completion rate        | >= 95%    | LMS tracking                 |
| Assessment pass rate          | >= 85%    | Quiz scores (70% minimum)    |
| Time to proficiency           | <= 2 weeks| Manager observation checklist |
| User satisfaction (NPS)       | >= 8/10   | Post-training survey         |
| Support ticket reduction      | >= 30%    | Help desk analytics          |
| Certification rate            | >= 80%    | LMS certificate issuance     |

---

## 10. Governance

- **Training Coordinator**: HR Manager (Reem Al-Dossari, hr@salisauto.sa)
- **Content Owner**: SALIS AUTO PMO
- **Review Cycle**: Quarterly content review; annual program refresh
- **Escalation Path**: Trainer -> HR Manager -> Branch Manager -> Owner/CEO

---

## 11. Related Documents

- [Getting Started Guide](../user-documentation/guides/getting-started.md)
- [Owner & Super Admin Guide](../user-documentation/guides/owner-superadmin-guide.md)
- [Manager Guide](../user-documentation/guides/manager-guide.md)
- [Workshop Staff Guide](../user-documentation/guides/workshop-staff-guide.md)
- [Finance Staff Guide](../user-documentation/guides/finance-staff-guide.md)
- [Support Staff Guide](../user-documentation/guides/support-staff-guide.md)
- [RBAC Matrix](../knowledge-base/reference/rbac-matrix.md)
- [Assessment Bank](assessment-bank.md) (SA-TRN-013)
- [Certification Framework](certification-framework.md) (SA-TRN-014)
- [Train-the-Trainer Guide](train-the-trainer.md) (SA-TRN-012)

---

## 12. Revision History

| Version | Date       | Author           | Changes          |
|---------|------------|------------------|------------------|
| 1.0     | 2026-08-31 | SALIS AUTO PMO   | Initial release  |
