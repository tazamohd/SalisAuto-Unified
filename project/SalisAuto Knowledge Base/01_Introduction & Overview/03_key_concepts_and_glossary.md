# Key Concepts and Glossary

| | |
|---|---|
| **Audience** | Everyone; especially new staff, support agents, translators, and writers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_welcome_to_salis_auto.md`, `02_platform_tour.md`, `../Help Center & Support/03_troubleshooting_common_issues.md`, `../../2/MASTER_RBAC_MATRIX.md` |

## Summary

This glossary defines the terms that every other SALIS AUTO article assumes. It is split into platform concepts, operational terms, finance and compliance terms, Saudi regulatory vocabulary, and technical terms that surface in error messages or configuration. When two documents use different words for the same thing, the preferred term is listed first.

## Platform and tenancy concepts

| Term | Definition |
|---|---|
| **Tenant / Garage** | The business that owns a SALIS AUTO account. Each login belongs to one garage and sees only that garage's data. Isolation is enforced by `garageId` at storage, API, session, and database layers. |
| **Branch** | A physical location inside a garage. Multi-branch operators and franchises manage several branches under one tenant; the plan sets a maximum branch count. |
| **Franchise** | A network of garages managed centrally through the Enterprise & Franchise group. |
| **Role** | The set of permissions attached to a user. The platform catalogue has 24 professional roles in four scopes: SYSTEM, GARAGE, BRANCH, FRANCHISE. The six everyday badge names are Platform Admin, Admin, Manager, Advisor, Technician, Accountant. |
| **RBAC** | Role-Based Access Control. Menus, pages, and API routes are filtered by role. Per-user permission overrides can grant or deny individual permissions, optionally with an expiry, and every change is audit-logged. |
| **Plan / Tier** | The subscription level that unlocks feature groups. Commercial tiers are Basic, Standard, Premium, and bespoke Enterprise. In-app plan codes are STARTER, PRO, and ENTERPRISE; see the one-line note in Open items. |
| **Feature flag** | A switch that turns a single feature on or off within a plan, as opposed to plan gating which unlocks whole groups. |
| **Portal** | A separate entry point for a specific audience: customer, VIP client, technician, vendor, purchase agent, parts network, kiosk. |
| **Navigation group** | One of the 18 collapsible sidebar sections ordered by workflow, from Dashboard to System & Settings. |

## Operational terms

| Term | Definition |
|---|---|
| **Appointment** | A booked time slot for a vehicle. Lifecycle: Scheduled → Confirmed → In Progress → Completed, with Cancel and No-Show branches that can be rescheduled. |
| **Estimate** | A priced proposal for work, sent to the customer, convertible to a job card or directly to an invoice. |
| **Job card** | The unit of work in the workshop. Requires job number, garage, and vehicle details; moves Assigned → In Progress → Completed. Status is locked once Completed or Cancelled. |
| **Service template** | A reusable definition of tasks and parts for a common service. |
| **Bay** | A physical work position. The Service Bay Monitor shows real-time occupancy over WebSockets. |
| **VIN decode** | Entering a 17-character Vehicle Identification Number to auto-fill make, model, and year. "Invalid VIN" means the length is wrong; "VIN Decode Failed" means the lookup failed and details must be typed manually. |
| **Live tracking link** | A link or QR code shared with a customer to follow job progress. Links expire after 7 days. |
| **Gate pass** | A collection authorisation issued only when the invoice is fully paid. Issuing is idempotent; verification at the exit is limited to Admin, Manager, and Advisor roles. |
| **Loaner vehicle** | A courtesy car lent to a customer during service. |
| **Loyalty tiers** | Bronze, Silver, Gold for the platform's customer programme; Platinum appears in customer-experience documents. |

## Finance and accounting terms

| Term | Definition |
|---|---|
| **Invoice** | The billing document. Statuses: Draft (editable), Sent, Paid, Overdue, Cancelled. Allowed moves: Draft → Sent or Cancelled; Sent → Paid, Overdue, or Cancelled; Overdue → Paid or Cancelled. Paid and Cancelled are final. |
| **Line item** | A Service, Part, or Labor row on an invoice with quantity and unit price in SAR. |
| **VAT** | Value Added Tax at 15%, calculated automatically on line items. A SAR 300 net invoice carries SAR 45 VAT and totals SAR 345. |
| **Payment** | Money recorded against an invoice: Cash, Card, Bank Transfer, or Check, with an optional reference number and a downloadable PDF receipt. |
| **Payment plan / installment** | Scheduled partial payments attached to an invoice, each with its own due date and amount. |
| **Refund** | A reversed payment. The invoice re-opens with a balance and a correcting journal entry keeps the General Ledger accurate. |
| **Journal entry** | A double-entry posting. Total debits must equal total credits before it can post. |
| **Balance Sheet** | Reported "as of a date". Income Statement and Cash Flow are reported "for a period". |
| **AR / AP aging** | Reports showing how long receivables or payables have been outstanding. |
| **Zakat** | The 2.5% levy applicable to Saudi-owned businesses, supported in the compliance module. |

## Saudi regulatory vocabulary

| Term | Meaning in SALIS AUTO |
|---|---|
| **ZATCA** | Zakat, Tax and Customs Authority, the regulator behind e-invoicing and VAT. |
| **Fatoorah (Fatoora)** | ZATCA's e-invoicing programme and portal. Phase 2 requires structured XML, a QR code, and clearance or reporting of invoices. Result CLEARED or REPORTED means success. |
| **ZATCA Phase 2** | The integration phase SALIS AUTO complies with: validate required fields, generate QR, submit for clearance. Live submission needs `ZATCA_CSID` and `ZATCA_API_URL` configured. |
| **CSID** | Cryptographic Stamp Identifier issued by ZATCA to a taxpayer's e-invoicing solution. |
| **GOSI** | General Organization for Social Insurance; employer and employee contributions handled in HR and payroll. |
| **Nitaqat / Saudization** | The programme that classifies employers by share of Saudi nationals; compliance data is surfaced from the labour compliance endpoint. |
| **PDPL** | Saudi Personal Data Protection Law; drives privacy-by-design, consent records, data requests, and 72-hour breach notification. |
| **NCA-ECC** | National Cybersecurity Authority Essential Cybersecurity Controls, the security baseline the platform aligns with. |
| **SAMA** | Saudi Central Bank; governs payment rules relevant to Mada, STC Pay, and card gateways. |
| **MoCI** | Ministry of Commerce consumer-protection rules for service businesses. |
| **SDAIA** | Saudi Data and AI Authority; its AI ethics principles shape the AI governance framework. |
| **Absher, Tamm, Elm/Yakeen, Wathq, Mudad, Qiwa** | Government identity, vehicle, verification, commercial-registry, payroll, and labour platforms that appear in integration and compliance plans. |
| **Hijri calendar** | Islamic lunar calendar shown alongside Gregorian dates. |

## Technical terms you may meet in messages

| Term | Definition |
|---|---|
| **Session / "Unauthorized"** | Authentication is session-based. "Unauthorized" or "session expired" means you must sign in again. |
| **Integration key** | A credential an administrator configures for SMS, WhatsApp, email, AI, or payment gateways. Keys are never displayed in the app and never appear in this documentation. |
| **Webhook** | A signed callback from a payment gateway confirming a transaction; the app then polls payment status until it settles. |
| **Sample data** | Placeholder figures some analytics and marketing screens show until connected to live sources. Use Reports and Custom Reports for real numbers. |
| **PWA** | Progressive Web App, the installable mobile experience used by technicians and customers. |
| **WebSocket** | The real-time channel behind bay monitoring, notifications, and IoT views. |
| **Audit trail** | The immutable log of security-relevant and financial actions. |

## Open items

- Plan naming differs between sources: commercial documents use Basic / Standard / Premium / Enterprise, in-app code uses STARTER / PRO / ENTERPRISE, and the executive one-pager lists Starter / Growth / Pro / Chain / Enterprise. This glossary follows the product fact sheet for commercial names `[to confirm mapping]`.
- The 24-role catalogue and the six everyday badge names coexist; the mapping table lives in the RBAC matrix under `../../2/`.
