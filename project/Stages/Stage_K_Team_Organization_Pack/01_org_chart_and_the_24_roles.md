# Org Chart and the 24 Roles

| | |
|---|---|
| **Audience** | Founder, function leads, hiring managers, product and customer success staff configuring tenant roles, new hires |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_raci_matrix.md`, `03_team_rituals_and_communication.md`, `../Stage_J_Templates/01_job_description_template.md`, `../../2/MASTER_RBAC_MATRIX.md`, `/c/docs/_WRITING/01_briefs/13_the_24_roles.md`, `/c/docs/_WRITING/_PROJECT_PLANS/10_hr_team_plan.md` |

## Summary
Two organisations matter to SALIS AUTO: the company that builds the product and the garage that runs on it. This document gives the company org chart for the end of Year 1 and Year 2 with the hiring sequence, then catalogues the product's 24 professional roles by scope and portal, and explains how the live 14-role permission matrix enforces them. It is the reference for headcount planning and for configuring roles at a customer.

## Company org chart (end of Year 1, about 17 excluding the Founder)

```
Founder / CEO
  ├── Tech Lead / VP Engineering
  │     ├── 2 Senior Full-stack
  │     ├── 2 Mid Full-stack
  │     ├── 1 Junior Full-stack
  │     ├── 1 DevOps / Platform
  │     └── 1 QA / Test automation
  ├── Product Manager
  │     └── 1 Product Designer (Arabic-fluent)
  ├── Head of Operations
  │     ├── 1 RevOps generalist
  │     └── 1 Finance generalist
  ├── Head of Customer Success
  │     ├── 1 Senior CSM
  │     └── 1 Support agent (Arabic)
  ├── Marketing Lead
  │     └── 1 Content / community
  └── Sales
        ├── 1 SDR
        └── 1 AE (joining M8)
```

### Hiring sequence (Year 1)
| # | Role | Month | # | Role | Month |
|---|---|---|---|---|---|
| 1 | Tech Lead / VP Engineering | M0 | 11 | Marketing Lead | M5 |
| 2 | Senior Full-stack | M1 | 12 | Head of Operations | M5 |
| 3 | Product Designer (Arabic) | M1 | 13 | Content / community | M6 |
| 4 | Product Manager | M2 | 14 | SDR | M6 |
| 5 | DevOps / Platform | M2 | 15 | Senior CSM | M7 |
| 6 | Senior Full-stack | M2 | 16 | AE #1 | M8 |
| 7 | QA / Test automation | M3 | 17 | Support agent | M9 |
| 8 | Mid Full-stack | M3 | 18 | Junior Full-stack | M9 |
| 9 | Customer Success / Pilot Manager | M3 | 19 | RevOps generalist | M10 |
| 10 | Mid Full-stack | M5 | 20 | Finance generalist | M11 |

### Year 2 growth (to about 35)
Notable adds: 2 senior engineers, 1 architect, 1 engineering manager, 1 senior PM, 2 designers, 2 AEs, 1 SDR, 1 Customer Success lead for chains, 1 Head of People, 1 Compliance Officer, 1 in-house accountant. Year 3 scales to about 70 with VP-grade leadership and UAE and Bahrain teams.

### People principles that shape the chart
1. Hire for ownership and judgment over experience.
2. Saudi-resident and Arabic-fluent first; remote regional second; offshore only for narrowly scoped roles.
3. Pay competitive, not extravagant; reserve equity for builders who stay (roles 1 to 10 receive equity).
4. The Founder must be replaceable in every operational role within 18 months.
5. Documented decision rights at every level; no informal vetoes.

Saudization targets: Nitaqat Green tier at end of Y1 (17 heads), Green plus 5% buffer at Y2 (35), Platinum aspiration at Y3 (70). Female participation above 25% by Y2.

## The product's 24 professional roles

The platform ships a 24-role catalogue (25 if Apprentice Technician is counted separately) across four scopes: SYSTEM, GARAGE, BRANCH, FRANCHISE, plus external portal users. Each role maps to a primary portal route, a default dashboard, a responsibility set, and an RBAC permission template. The seeded demo distributes 70 staff users across the 24 roles in two demo garages plus 200 customers.

### System and administrative
| Role | Scope | Portal | Responsibilities |
|---|---|---|---|
| System Administrator | SYSTEM | `/dashboard` | Full access; user accounts and role assignment, configuration, security, backup and DR, integrations |
| Business Owner / Franchise Owner | GARAGE | `/dashboard` | Read across all locations, financial reports, strategic decisions, franchise management |
| General Manager | GARAGE | `/dashboard` | Operations, HR, analytics, compliance |
| Garage Manager | GARAGE | `/dashboard` | Day-to-day garage operations |
| Branch Manager | BRANCH | `/dashboard` | Branch operations, task assignment, customer relations |

### Service operations
| Role | Scope | Portal | Responsibilities |
|---|---|---|---|
| Service Manager | BRANCH | `/dashboard` | Job cards, scheduling, technician oversight, QC |
| Service Advisor | BRANCH | `/dashboard` | Customer intake, estimates, job creation, invoicing |
| Lead Technician | BRANCH | `/technician-portal` | Team lead, quality review, training content |
| Technician | BRANCH | `/technician-portal` | Executes jobs, diagnostics, repairs on own job cards |
| Apprentice Technician | BRANCH | `/technician-portal` | Limited trainee access |

### Finance, inventory, purchasing
| Role | Scope | Portal | Responsibilities |
|---|---|---|---|
| Finance Manager | GARAGE | `/accounting-dashboard` | Financial oversight, reporting, payroll, accounting integration |
| Accountant | GARAGE | `/accounting-dashboard` | Invoicing, payments, reconciliation, expenses |
| Parts Manager | BRANCH | `/inventory` | Stock, reorder, suppliers, forecasting |
| Inventory Controller | BRANCH | `/inventory` | Stock tracking and audits |
| Purchase Agent | BRANCH | `/purchase-agent/orders` | Supplier orders, vendor management |
| Warehouse Manager | GARAGE | warehouse views | Warehouse and logistics |

### HR, customer-facing, quality, specialised
| Role | Scope | Portal | Responsibilities |
|---|---|---|---|
| HR Manager | GARAGE | `/hr-management` | Staff, payroll, leave, training, reviews |
| Receptionist | BRANCH | `/appointments` | Check-in, scheduling, front desk |
| Call Center Agent | BRANCH | `/call-center` | Customer calls and support |
| BDC Specialist | BRANCH | `/marketing-automation` | Business development |
| Customer Service Representative | BRANCH | service views | Interactions, tracking, chat |
| Assistant | BRANCH | general | Administrative support |
| Compliance Officer | GARAGE | `/compliance` | ZATCA, VAT, regulatory |
| Quality Control Inspector | BRANCH | `/quality-control` | Inspections, audits, job-card review |
| Marketing Manager | GARAGE | `/marketing-automation` | Campaigns, loyalty, reviews, analytics |
| Fleet Manager | GARAGE | `/fleet-management` | Fleet tracking and maintenance |
| Data / Business Analyst | GARAGE | `/bi-dashboard` | Read-only across data and reports |
| AI Automation Specialist | GARAGE | `/ai-automation` | AI systems and automation |
| Customer Success Manager | GARAGE | `/customer-profiles` | Customer relationships |
| Franchise Manager | FRANCHISE | franchise views | Multi-branch oversight, enterprise features |

The catalogue above lists more than 24 named entries because some sources split or merge adjacent roles (Assistant, Customer Service Representative, Warehouse Manager). The canonical count is 24 professional roles; confirm the exact canonical list against the seed data `[to confirm]`.

### Portal users (outside the staff catalogue)
Vendor / Supplier (PO acknowledgement, deliveries, payment status); Customer (`/client/dashboard`: appointments, history, invoices, tracking, chat); VIP Client (enhanced self-service plus e-signature); B2B Parts Network members (multi-supplier quoting); External Compliance Officers (scoped audit access). Tracked in the same users table with a `userType` distinction.

### Branch scoping and overrides
Roles attach at branch level through `userRoleBranch` rows (userId, roleId, branchId, isPrimaryRole), so one person can be Lead Technician at Branch A and Service Advisor at Branch B. Per-user permission overrides grant or deny specific permissions with optional expiry and a full audit trail. Nine convenience role groups exist: ADMIN, MANAGEMENT, SERVICE_OPERATIONS, FINANCE, HR, INVENTORY, CUSTOMER_FACING, ANALYTICS, COMPLIANCE, TECHNOLOGY. The sidebar is filtered by role and by minimum subscription plan.

## How the live permission matrix relates to the 24 roles
The generated RBAC matrix (built 2026-08-30) enforces 14 permission roles across 28 modules: owner, superadmin, manager, advisor, technician, qc, parts, accountant, hr, frontdesk, callcenter, procurement, supplier, customer. Actions are view, create, edit, delete, approve. The 24 professional roles are the catalogue customers see and hire against; several map onto one permission role (for example General Manager, Garage Manager, and Branch Manager all use the manager template with different scope). The server is asserted equal to the generated matrix; it is not written from documentation. When adding a professional role, decide which permission role it inherits before writing any UI.

Examples from the live matrix: accountant holds full rights on accounting, invoices, and payments; technician holds view-edit on job cards and view on inventory; qc holds view-approve on job cards; supplier holds create-edit on the network module and view-delete on the supplier portal only.

## Open items
- Publish the canonical 24-role list and its mapping to the 14 permission roles `[to confirm]`.
- Confirm current headcount against the Y1 hiring sequence for the org chart snapshot `[to confirm]`.
