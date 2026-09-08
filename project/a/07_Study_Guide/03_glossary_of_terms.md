# Glossary of Terms

| | |
|---|---|
| **Audience** | Everyone reading the PROJECT documentation set; translators; new engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_how_to_study_this_platform.md`, `02_module_by_module_study_notes.md`, `../04_Data/01_data_model_overview.md`, `../03_Architecture/01_system_architecture_overview.md` |

## Summary

SALIS AUTO documentation mixes garage vocabulary, Saudi regulatory names, double-entry accounting, and web-engineering terms. This glossary defines the ones that recur across the PROJECT folders so readers do not have to guess. Arabic regulatory names are kept as they appear in the product. Entries are alphabetical within four groups: product and operations, Saudi regulation and compliance, finance and accounting, and engineering.

## Product and operations terms

| Term | Meaning |
|---|---|
| **Appointment** | A booked time slot for a vehicle, entered by walk-in, phone, portal, or mobile. First link in the five-step chain. |
| **Auto-reorder** | Per-part threshold rules that trigger purchase orders automatically when stock falls low. |
| **Bay / Service bay** | A physical work position in the workshop. The Service Bay Monitor shows occupancy in real time over WebSocket. |
| **Customer Portal** | Self-service web app for vehicle owners: booking, tracking, estimate approval, invoices, history. Also delivered as a mobile PWA. |
| **Digital walkaround** | Photo and video documentation of a vehicle at check-in, capturing pre-existing damage. |
| **Estimate** | A priced quote for work. Once Approved it can be converted to a job card or invoice in one click. |
| **Five-step chain** | Appointment → Estimate → Job Card → Invoice → Payment. The spine of every role's work. |
| **Gate pass** | A QR code issued on a fully paid invoice that authorises the vehicle to leave. Idempotent; used or expired passes are rejected. |
| **Garage** | The tenant. Every login belongs to one garage and sees only that garage's data. |
| **Job card** | The work order. Six states: Draft, Pending Approval, In Progress, QC Check, Ready, Completed. |
| **Kiosk check-in** | Public self-service terminal for customer arrival; unauthenticated by design and rate-limited. |
| **Loyalty tiers** | Bronze, Silver, Gold in commercial docs; Platinum appears in customer-experience docs. |
| **Navigation group** | One of 18 collapsible, workflow-ordered sidebar groups, filtered by role and plan. |
| **Plan** | Subscription level that gates feature groups. Manual: STARTER, PRO, ENTERPRISE. Commercial: Basic, Standard, Premium, bespoke Enterprise. |
| **Portal** | A separate layout for an audience: Main Dashboard, Customer, VIP Client, Technician (desktop and mobile), Vendor/Supplier, Purchase Agent, Parts Network, Kiosk. |
| **Quick Actions** | The Ctrl/Cmd + K command palette with 19 named actions in three categories. |
| **Role** | The permission template assigned to a user. Six application roles in the manual; 24 professional roles in the catalogue across SYSTEM, GARAGE, BRANCH, FRANCHISE scopes. |
| **Service reminder** | Scheduled customer notification for upcoming maintenance; a key driver of the no-show reduction in the ROI model. |
| **Smart assignment** | AI ranking of technicians for a job by skill match, workload, performance, availability, and bay. |
| **Technician Portal** | Desktop and mobile interface for technicians: my jobs, clock in and out, parts lookup, documentation, guides, profile. |
| **VIN decoder** | Look-up of a 17-character Vehicle Identification Number that auto-fills make, model, year, engine, and body. |
| **VIP Client portal** | B2B corporate and fleet portal with consolidated billing and e-signature. |

## Saudi regulation and compliance terms

| Term | Meaning |
|---|---|
| **Absher** | Saudi government e-services platform for individuals; referenced in identity and driver-related integrations. |
| **Elm / Yakeen** | Saudi identity verification services used to validate national ID and Iqama details. |
| **Fatoorah (Fatoora)** | ZATCA's e-invoicing programme and portal. "ZATCA Phase 2 (Fatoorah)" is the integration phase SALIS AUTO is compliant with. |
| **GOSI** | General Organization for Social Insurance. Employer and employee contributions calculated in payroll. |
| **Hijri calendar** | Islamic lunar calendar. The platform supports dual Hijri and Gregorian dates and Hijri-friendly formats. |
| **Iqama** | Residency permit for expatriate workers. HR tracks expiry with alerts 60 days ahead. |
| **Mada** | Saudi domestic debit card network, supported through the payment gateway alongside Visa, Mastercard, Apple Pay, Google Pay. |
| **MoCI** | Ministry of Commerce and Investment; consumer-protection rules referenced in warranty and complaint handling. |
| **Mudad** | Saudi wage-protection and payroll compliance platform. |
| **NCA-ECC** | National Cybersecurity Authority Essential Cybersecurity Controls; the security baseline the platform aligns to. |
| **Nitaqat / Saudization** | Programme setting required ratios of Saudi nationals in a workforce. HR reports compliance status. |
| **PDPL** | Saudi Personal Data Protection Law. Governs customer data handling, retention, and consent. |
| **Qiwa** | Ministry of Human Resources labour-services platform for contracts and work permits. |
| **SAMA** | Saudi Central Bank; regulator relevant to payment processing. |
| **SDAIA** | Saudi Data and AI Authority. The AI Governance framework aligns with SDAIA AI ethics principles. |
| **STC Pay** | Saudi digital wallet referenced as a regional payment method. |
| **Tamm** | Government vehicle-services platform (registration, ownership) referenced in vehicle integrations. |
| **TRN** | Tax Registration Number: 15 digits starting with 3, validated on every invoice. |
| **VAT** | Value-added tax at 15% standard rate, calculated automatically on taxable lines. |
| **Wathq** | Commercial-registration verification service for business customers. |
| **Zakat** | Islamic wealth levy at 2.5%, handled through the compliance module and annual filing. |
| **ZATCA** | Zakat, Tax and Customs Authority. Its Phase 2 e-invoicing requires UBL 2.1 XML, TLV-encoded QR codes, hash chaining, and clearance. |

## Finance and accounting terms

| Term | Meaning |
|---|---|
| **3-way matching** | Reconciling purchase order, goods receipt, and vendor invoice before paying in Accounts Payable. |
| **Accounts Payable (AP)** | What the garage owes suppliers; tracks payment terms and days-payable-outstanding. |
| **Accounts Receivable (AR)** | What customers owe the garage; aged Current / 30 / 60 / 90+ with days-sales-outstanding. |
| **Balance Sheet** | Assets, liabilities, and equity as of a date. |
| **Cash Flow Statement** | Operating, investing, and financing cash movements for a period, indirect method. |
| **Chart of Accounts** | The tree of ledger accounts (Assets, Liabilities, Equity, Revenue, Expenses). Arabic: شجرة الحسابات. |
| **Cost centre** | A unit that costs are attributed to, such as a service bay, parts warehouse, or administration. |
| **General Ledger** | The central record of all posted entries. Arabic: دفتر الأستاذ. |
| **Income Statement** | Revenue, cost of goods sold, expenses, and net income for a period. |
| **Journal entry** | A dated, multi-line debit and credit record; must balance to post. Types: standard, adjusting, closing, reversing. |
| **Payment plan** | An invoice split into scheduled instalments with their own due dates. |
| **Trial Balance** | List of all account balances proving debits equal credits. |

## Engineering terms

| Term | Meaning |
|---|---|
| **Drizzle ORM** | The TypeScript ORM used for type-safe, parameterised PostgreSQL queries. Schema in `shared/schema.ts` (407 tables in the current schema). |
| **garageId** | The tenant key stamped on every multi-tenant table and enforced at storage, API, session, and DB layers. |
| **Hybrid router** | Pattern where modular route files under `server/routes/` take priority and the legacy monolith `server/routes.ts` is the fallback. |
| **JWT** | JSON Web Token used for mobile and API clients under `/api/mobile/*`; web clients use session cookies. |
| **PWA** | Progressive Web App; the customer and technician mobile companions run as PWAs. |
| **RBAC** | Role-based access control: roles, resources, actions, and per-user overrides with optional expiry. |
| **shadcn/ui** | The React component library, built on Radix and Tailwind, that the Design System v14.0.0 uses. |
| **TabsPageLayout** | Shared multi-tab page shell every module uses. |
| **TanStack Query** | Server-state library that caches and refreshes API data on the client. |
| **WebSocket** | Persistent connection for real-time chat, notifications, and bay updates. |
| **wouter** | The lightweight routing library used by the React client. |
| **Zod** | Schema validation library used on both client forms and server request bodies. |

## Open items

- None.
