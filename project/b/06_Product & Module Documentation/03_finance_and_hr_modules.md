# Finance and HR Modules

| | |
|---|---|
| **Audience** | Finance buyers, accountants, HR managers, implementation consultants, trainers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_module_catalogue_by_navigation_group.md`, `02_core_operations_modules.md`, `../02_User Docs/03_frequently_asked_questions.md` |

## Summary

The finance and HR families are where Saudi compliance lives. Finance covers invoicing and payments, ZATCA e-invoicing and VAT, a double-entry accounting suite of ten bilingual modules on a Saudi GAAP chart of accounts, and reporting. HR covers the staff lifecycle with Saudi labour law leave, Iqama tracking, GOSI, end-of-service gratuity, and payroll. This document describes each module and the compliance rules built into it.

## Invoicing and payments

| Module | What it does |
|---|---|
| Invoices | Auto-generated from a job card on completion or converted from an approved estimate; line items with live Subtotal, VAT 15%, Total; finalise, void, send, PDF; recurring invoices and payment plans with instalments; only Admin and Manager can delete, and deletion is irreversible |
| ZATCA e-invoicing | Phase 1 QR (Base64 TLV) on every invoice; Phase 2 XML clearance API; 15-digit TRN validated in real time; CLEARED or REPORTED means success; development stub until live credentials (variables named `ZATCA_CSID` and `ZATCA_API_URL`) are set; 5-year archive |
| Payments | Record Cash, Card, Bank Transfer, or Check; PDF receipts; Stripe intents and PayPal orders with signature-verified webhooks; Mada, Apple Pay, Google Pay; online card payment in the customer portal in rollout |
| Refunds and Credits | Refund management with approval |
| Gate Pass | Vehicle release only after the invoice is Paid |
| Expense Tracking and Commission Tracking | Operating expenses and staff commissions |
| Tax Management | Multi-jurisdiction rates; VAT config; Zakat calculations at 2.5% on business assets and liabilities |
| Financial Settings, Bank Accounts, Loss Account | Configuration, banking, and write-offs |
| Accounting Integration | Export to QuickBooks, Xero, Sage, FreshBooks |

VAT returns are due by the end of the month following the tax period.

## The 10 core accounting modules

Released December 2025, production-ready, bilingual Arabic and English with RTL, PDF and Excel export, search and filter, all built on the tabs page archetype with react-hook-form and Zod validation.

| # | Module (Arabic) | Route | Content |
|---|---|---|---|
| 1 | General Ledger (دفتر الأستاذ) | `/general-ledger` | Chart of Accounts by Assets, Liabilities, Equity, Revenue, Expenses; real-time debit and credit; sub-accounts |
| 2 | Journal Entries (القيود اليومية) | `/journal-entries` | Double entry, multi-line; statuses Draft, Posted, Approved; types Standard, Adjusting, Closing, Reversing; templates; bulk export |
| 3 | Trial Balance (ميزان المراجعة) | `/trial-balance` | Adjusted and unadjusted; difference highlighting |
| 4 | Income Statement (قائمة الدخل) | `/income-statement` | Service revenue, parts sales, other income, COGS, gross profit, operating expenses, operating income, other items, tax, net income; prior-period comparison |
| 5 | Balance Sheet (الميزانية) | `/balance-sheet` | Current and non-current assets, current and long-term liabilities, shareholders' equity; IFRS and GAAP |
| 6 | Cash Flow Statement (التدفقات النقدية) | `/cash-flow-statement` | Operating (indirect), investing, financing; opening and closing reconciliation |
| 7 | Accounts Receivable (المدينين) | `/accounts-receivable` | Ageing buckets Current, 30, 60, 90+; status badges; DSO; payment recording |
| 8 | Accounts Payable (الدائنين) | `/accounts-payable` | Vendor obligations, terms, DPO; 3-way match of PO, goods receipt, vendor invoice |
| 9 | Cost Centers (مراكز التكلفة) | `/cost-centers` | Service bays, parts warehouse, administration, diagnostic lab, marketing and sales; budget variance |
| 10 | Budget Management (الميزانية التقديرية) | `/budget-management` | Operating, marketing, maintenance, HR, technology, inventory categories; budget versus actual; forecast |

Additional bilingual ledgers in the Billing group: Assets, Liabilities, Sales, Expenses, Equity, Capital, Partners Current Account, Retained Earnings.

## Chart of accounts and accounting rules

Saudi GAAP-aligned numeric chart: 1000 Assets (1100 current, 1200 fixed), 2100 Current Liabilities (VAT payable sits here) and 2200 Long-term, 3000 Equity (owner's capital, retained earnings), 4000 Income (service, parts, other), 5000 Expenses (COGS, operating, payroll, utilities). Custom accounts can be added.

Rules: invoice auto-generation on job completion; journal entries posted automatically on payment receipt; Hijri and Gregorian dual dates on statements; bilingual financial statements; a seven-step month-end close; pre-built report templates (daily revenue, weekly performance, monthly financial statement, quarterly business review). Accounting RBAC: Owner, Accountant, and Finance Manager full CRUD; General Manager view and reports; Branch Manager own branch; Service Advisor limited view.

## Reporting and analytics for finance

Reports and Custom Reports (report builder with scheduled exports), KPI Dashboard, Business Intelligence and BI Dashboard, Profit Margin Analysis, Customer LTV, Inventory Analytics, Service Type Analysis, Heat Maps, Predictive Analytics, and ML Fraud Detection (96% accuracy across labour fraud, parts theft, discount leakage, insurance fraud, and after-hours activity, with Low, Medium, and High alert levels). BI endpoints expose profitable services, peak hours, technician utilisation, customer acquisition cost, and customer lifetime value.

## HR management

| Module | What it does |
|---|---|
| HR Dashboard | Headcount by department and branch; pending leave approvals and reviews due; this month's hires, terminations, and payroll date; compliance alerts (expiring contracts, missing documents, Iqama expiry); training completion |
| Staff Directory | Personal info and emergency contact, employment details, contract type (full-time, part-time, contractor), salary and benefits, leave balance, performance rating |
| Onboarding | Add employee, upload documents (ID or Iqama, contract, certificates), auto-create the user account, enrol mandatory LMS courses |
| Leave Requests | Employee submits, HR notified, balance and coverage checked, approve or reject, calendar and schedule auto-update; Saudi statutory types: annual, sick, Hajj, maternity, paternity, bereavement, marriage |
| Attendance | Time clock with GPS verification, timesheets, shift scheduling |
| Payroll | Monthly from time-clock entries, leave deductions, bonuses; GOSI contributions on payslips |
| Iqama tracking | Automatic alerts 60 days before expiry |
| Offboarding | End-of-service gratuity auto-calculated per Saudi labour law; remaining leave converted to pay; notice-period adjustments; asset collection (access card, uniform, tools) |
| Performance Reviews and Training LMS | Reviews, certifications, courses |
| Saudization | Nitaqat ratio tracking; the 2026 business plan targets 30%, 40%, and 50% over three years for the company itself |

Seeded demo HR data: 70 staff across 24 roles in two garages (30 technicians, 10 garage managers, 4 service advisors, 2 service managers, 2 general managers, 2 owners, 1 system administrator).

## Compliance summary for finance and HR buyers

| Requirement | Module |
|---|---|
| ZATCA Phase 1 and 2 | Invoices, Compliance Management |
| VAT 15% and returns | Invoices, Tax Management |
| Zakat 2.5% | Tax Management |
| 5-year invoice archival | Document Management, audit trail |
| Saudi GAAP and IFRS statements | Accounting suite |
| GOSI | Payroll |
| Saudi labour law leave and gratuity | Leave Requests, Offboarding |
| Iqama renewals | HR Dashboard alerts |
| Nitaqat | HR reporting |
| Hijri calendar | Statements and HR dates |
| PDPL for employee data | Access controls, audit trail, retention policy |

## Open items

- Which ZATCA credential variable names are current (`ZATCA_CSID` and `ZATCA_API_URL` in the FAQ; `ZATCA_API_KEY` and `ZATCA_API_SECRET` in the API brief) `[to confirm]`.
- Go-live date for online card payment in the customer portal `[to confirm]`.
