// AUTHORED FILE, the source of truth: edit it directly. It began as a port of
// project/gms-data.js, which is stale; nothing regenerates this file.
import type { ScreenMeta } from '../types'

/** Every designed screen with its canonical route. Parsed from
 *  handoff/SCREEN_MAP.md — 211 screens (three AI chatbot screens retired
 *  into `AIAssistant` in batch 8).
 *
 *  Two entries are hand-added rather than ported, for the same reason: no
 *  design source exists for either capability, so there was nothing for
 *  `port-design-data.mjs` to port.
 *
 *  - `DeclinedJobs` — Declined Job Tracking & Follow-Up (Sprint 1, P0).
 *  - `HealthCheckReport` — the customer-facing DVHC report
 *    (Sprint 2, P0).
 *  - `CannedJobs` — predefined, priced service packages an advisor can
 *    apply to an estimate (build-order item 5).
 *  - `Parts-Catalogue` — the TecDoc parts catalogue boundary: status, the
 *    server's refusal in its own words, the lookup log and a part's
 *    catalogue references. No design source exists for it either.
 *  - `Close-The-Month` — the month-end checklist (finance F2-11): what is
 *    unposted, unreconciled, unpaid, the month's VAT, and the close itself.
 *    No design source exists for it either.
 *  - `ForcePasswordChange` — the only screen a session whose password an
 *    administrator reset may open (OC-05/T13). The design bundle has no
 *    screen for it because the capability did not exist when the bundle was
 *    drawn, so `hasMobile` is false: it is responsive like every other
 *    undesigned screen, and claiming a `.Mobile.dc.html` that does not exist
 *    would put a design source in the registry that nobody drew.
 *  - `HRReports` — HR's own reports: the headcount, the payroll runs and the
 *    recorded time (audit RH4: the report library listed only finance reports
 *    while HR had none of its own). No design source exists for it either, so
 *    `hasMobile` is false for the same reason.
 *
 *  `npm run registry` (`build-registry.mjs`) still discovers each correctly
 *  from its route plus its screen file; leaving them here rather than
 *  inventing a `.dc.html` source is the honest choice (§3, §A25 — provenance
 *  is never misrepresented). A future design-bundle regeneration should fold
 *  these in properly. The array below must stay valid JSON (`build-registry.mjs`
 *  parses it with `JSON.parse`, not a JS evaluator), so this note lives here
 *  rather than as an inline comment next to either entry. */
export const SCREENS: readonly ScreenMeta[] = [
  {
    "name": "AccountLocked",
    "route": "/account-locked",
    "hasMobile": true,
    "purpose": "Account locked — recover flow"
  },
  {
    "name": "AdvancedSettings",
    "route": "/advanced-settings",
    "hasMobile": true,
    "purpose": "Power-user settings"
  },
  {
    "name": "AgentDashboard",
    "route": "/agent-dashboard",
    "hasMobile": true,
    "purpose": "AI agent runtime dashboard"
  },
  {
    "name": "AgentRegistry",
    "route": "/agent-registry",
    "hasMobile": true,
    "purpose": "Deployed AI agents"
  },
  {
    "name": "AI-Automation",
    "route": "/ai-automation",
    "hasMobile": false,
    "purpose": "AI-driven workshop automation rules"
  },
  {
    "name": "AIAnalytics",
    "route": "/aianalytics",
    "hasMobile": true,
    "purpose": "AI usage & cost analytics"
  },
  {
    "name": "AIAssistant",
    "route": "/aiassistant",
    "hasMobile": true,
    "purpose": "Conversational AI helper"
  },
  {
    "name": "AppointmentCalendar",
    "route": "/appointment-calendar",
    "hasMobile": true,
    "purpose": "Calendar view of bookings"
  },
  {
    "name": "Appointments",
    "route": "/appointments",
    "hasMobile": true,
    "purpose": "Booking list"
  },
  {
    "name": "ApprovalInbox",
    "route": "/approval-inbox",
    "hasMobile": false,
    "purpose": "Approve/reject items above your delegated limit"
  },
  {
    "name": "DeclinedJobs",
    "route": "/declined-jobs",
    "hasMobile": false,
    "purpose": "Track declined estimate lines for advisor follow-up and recovered revenue"
  },
  {
    "name": "CannedJobs",
    "route": "/canned-jobs",
    "hasMobile": false,
    "purpose": "Maintain predefined, priced service packages and apply one to an estimate"
  },
  {
    "name": "Parts-Catalogue",
    "route": "/parts-catalogue",
    "hasMobile": false,
    "purpose": "Look a part up in the TecDoc catalogue by article, OE or trade number, see the catalogue's status and lookup log, and record a stock part's catalogue references"
  },
  {
    "name": "Close-The-Month",
    "route": "/close-the-month",
    "hasMobile": false,
    "purpose": "Read what is still unposted, unreconciled and unpaid in one month, see the month's VAT return, and close the period"
  },
  {
    "name": "HealthCheckReport",
    "route": "/customer-portal/health-check-report",
    "hasMobile": true,
    "purpose": "Customer-facing digital vehicle health check: findings, severity and photo/video evidence for one visit"
  },
  {
    "name": "AuditLog",
    "route": "/audit-log",
    "hasMobile": true,
    "purpose": "System audit trail"
  },
  {
    "name": "AutomationRules",
    "route": "/automation-rules",
    "hasMobile": true,
    "purpose": "Trigger-based automations"
  },
  {
    "name": "Backup",
    "route": "/backup",
    "hasMobile": true,
    "purpose": "Backups & exports"
  },
  {
    "name": "BankReconciliation",
    "route": "/bank-reconciliation",
    "hasMobile": true,
    "purpose": "Bank feed reconciliation"
  },
  {
    "name": "BIDashboard",
    "route": "/bidashboard",
    "hasMobile": true,
    "purpose": "BI dashboard — executive charts"
  },
  {
    "name": "BiometricSetup",
    "route": "/biometric-setup",
    "hasMobile": true,
    "purpose": "Enrol Face ID / Touch ID"
  },
  {
    "name": "Branches",
    "route": "/branches",
    "hasMobile": true,
    "purpose": "Branch registry"
  },
  {
    "name": "CallCenter",
    "route": "/call-center",
    "hasMobile": false,
    "purpose": "Contact-centre queue + call logs"
  },
  {
    "name": "CallCenter.Logs",
    "route": "/call-center/logs",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "Campaigns",
    "route": "/campaigns",
    "hasMobile": true,
    "purpose": "Marketing campaigns"
  },
  {
    "name": "ChartOfAccounts",
    "route": "/chart-of-accounts",
    "hasMobile": true,
    "purpose": "Accounting — chart of accounts"
  },
  {
    "name": "ConversationHistory",
    "route": "/conversation-history",
    "hasMobile": true,
    "purpose": "AI conversation logs"
  },
  {
    "name": "CookiePolicy",
    "route": "/cookie-policy",
    "hasMobile": false,
    "purpose": "Legal — cookie policy"
  },
  {
    "name": "CreatePIN",
    "route": "/create-pin",
    "hasMobile": true,
    "purpose": "Choose device PIN"
  },
  {
    "name": "CRMCalendar",
    "route": "/crmcalendar",
    "hasMobile": true,
    "purpose": "CRM calendar view"
  },
  {
    "name": "CRMTasks",
    "route": "/crmtasks",
    "hasMobile": true,
    "purpose": "CRM task queue"
  },
  {
    "name": "CustomerApp.Appointments",
    "route": "/customer-app/appointments",
    "hasMobile": false,
    "purpose": "Booking list"
  },
  {
    "name": "CustomerApp.Garage",
    "route": "/customer-app/garage",
    "hasMobile": false,
    "purpose": "Customer mobile app — Garage"
  },
  {
    "name": "CustomerApp.Home",
    "route": "/customer-app/home",
    "hasMobile": false,
    "purpose": "Customer mobile app — Home"
  },
  {
    "name": "CustomerApp.Insurance",
    "route": "/customer-app/insurance",
    "hasMobile": false,
    "purpose": "Customer mobile app — Insurance"
  },
  {
    "name": "CustomerApp.Loans",
    "route": "/customer-app/loans",
    "hasMobile": false,
    "purpose": "Customer mobile app — Loans"
  },
  {
    "name": "CustomerApp.Marketplace",
    "route": "/customer-app/marketplace",
    "hasMobile": false,
    "purpose": "Customer mobile app — Marketplace"
  },
  {
    "name": "CustomerApp.Notifications",
    "route": "/customer-app/notifications",
    "hasMobile": false,
    "purpose": "Customer mobile app — Notifications"
  },
  {
    "name": "CustomerApp.Orders",
    "route": "/customer-app/orders",
    "hasMobile": false,
    "purpose": "Customer mobile app — Orders"
  },
  {
    "name": "CustomerApp.Profile",
    "route": "/customer-app/profile",
    "hasMobile": false,
    "purpose": "User profile"
  },
  {
    "name": "CustomerApp.ServiceTracking",
    "route": "/customer-app/service-tracking",
    "hasMobile": false,
    "purpose": "Customer mobile app — ServiceTracking"
  },
  {
    "name": "CustomerApp.Wallet",
    "route": "/customer-app/wallet",
    "hasMobile": false,
    "purpose": "Customer mobile app — Wallet"
  },
  {
    "name": "CustomerApproval",
    "route": "/customer-approval",
    "hasMobile": false,
    "purpose": "Customer signs off on estimate (e-signature, itemised)"
  },
  {
    "name": "CustomerDetail",
    "route": "/customer-detail",
    "hasMobile": true,
    "purpose": "Customer 360 (contact, vehicles, jobs, invoices)"
  },
  {
    "name": "CustomerFeedback",
    "route": "/customer-feedback",
    "hasMobile": true,
    "purpose": "CSAT / feedback"
  },
  {
    "name": "CustomerPortal",
    "route": "/customer-portal",
    "hasMobile": false,
    "purpose": "Customer self-service portal"
  },
  {
    "name": "CustomerPortal.Booking",
    "route": "/customer-portal/booking",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "CustomerPortal.Vehicles",
    "route": "/customer-portal/vehicles",
    "hasMobile": false,
    "purpose": "The customer's own vehicles, and adding one"
  },
  {
    "name": "CustomerRegister",
    "route": "/customer-register",
    "hasMobile": false,
    "purpose": "Car-owner sign-up with the garage picked on the map"
  },
  {
    "name": "Customers",
    "route": "/customers",
    "hasMobile": true,
    "purpose": "Customer directory"
  },
  {
    "name": "CustomerSegments",
    "route": "/customer-segments",
    "hasMobile": true,
    "purpose": "Customer segmentation"
  },
  {
    "name": "CustomReports",
    "route": "/custom-reports",
    "hasMobile": true,
    "purpose": "User-built report builder"
  },
  {
    "name": "Dashboard",
    "route": "/dashboard",
    "hasMobile": true,
    "purpose": "Role-adaptive KPI home"
  },
  {
    "name": "Departments",
    "route": "/departments",
    "hasMobile": true,
    "purpose": "Departments per branch"
  },
  {
    "name": "DiagnosticReport",
    "route": "/diagnostic-report",
    "hasMobile": false,
    "purpose": "OBD report generation + share to reception / customer / storekeeper / supervisor"
  },
  {
    "name": "EmailMarketing",
    "route": "/email-marketing",
    "hasMobile": true,
    "purpose": "Email marketing composer"
  },
  {
    "name": "Error404",
    "route": "/error404",
    "hasMobile": true,
    "purpose": "404 — page not found"
  },
  {
    "name": "EstimateDetail",
    "route": "/estimate-detail",
    "hasMobile": true,
    "purpose": "Full estimate — line items"
  },
  {
    "name": "Estimates",
    "route": "/estimates",
    "hasMobile": true,
    "purpose": "Estimate list"
  },
  {
    "name": "ExecutiveReports",
    "route": "/executive-reports",
    "hasMobile": true,
    "purpose": "Board / CEO KPIs"
  },
  {
    "name": "Expenses",
    "route": "/expenses",
    "hasMobile": true,
    "purpose": "Expense claims / ledger"
  },
  {
    "name": "FinancialReports",
    "route": "/financial-reports",
    "hasMobile": true,
    "purpose": "Balance sheet, P&L, cash flow, trial balance"
  },
  {
    "name": "FinancialStatements",
    "route": "/financial-statements",
    "hasMobile": true,
    "purpose": "IFRS financial statements"
  },
  {
    "name": "FleetContract",
    "route": "/fleet-contract",
    "hasMobile": true,
    "purpose": "Fleet contract detail"
  },
  {
    "name": "FleetManagement",
    "route": "/fleet-management",
    "hasMobile": true,
    "purpose": "Fleet accounts overview"
  },
  {
    "name": "FlowSpec",
    "route": "/flow-spec",
    "hasMobile": false,
    "purpose": "Cross-screen workflow specification (approvals, notifications)"
  },
  {
    "name": "ForcePasswordChange",
    "route": "/force-password-change",
    "hasMobile": false,
    "purpose": "Choose a new password after an administrator reset it"
  },
  {
    "name": "ForgotPassword",
    "route": "/forgot-password",
    "hasMobile": true,
    "purpose": "Password recovery start"
  },
  {
    "name": "GlobalSearch",
    "route": "/global-search",
    "hasMobile": true,
    "purpose": "Cross-entity search"
  },
  {
    "name": "HRPayroll",
    "route": "/hrpayroll",
    "hasMobile": true,
    "purpose": null
  },
  {
    "name": "HRReports",
    "route": "/hr-reports",
    "hasMobile": false,
    "purpose": "Headcount, payroll and recorded time"
  },
  {
    "name": "Index",
    "route": "/index",
    "hasMobile": false,
    "purpose": "Full screen index for internal navigation"
  },
  {
    "name": "InsuranceReports",
    "route": "/insurance-reports",
    "hasMobile": true,
    "purpose": "Insurance claim reports"
  },
  {
    "name": "Integrations",
    "route": "/integrations",
    "hasMobile": true,
    "purpose": "3rd-party integrations"
  },
  {
    "name": "Inventory",
    "route": "/inventory",
    "hasMobile": true,
    "purpose": "Spare-parts stock"
  },
  {
    "name": "InventoryReports",
    "route": "/inventory-reports",
    "hasMobile": true,
    "purpose": "Stock reports"
  },
  {
    "name": "InviteAcceptance",
    "route": "/invite-acceptance",
    "hasMobile": true,
    "purpose": "Accept a team invite"
  },
  {
    "name": "InvoiceCreate",
    "route": "/invoice-create",
    "hasMobile": true,
    "purpose": "Compose a new invoice"
  },
  {
    "name": "InvoiceDetail",
    "route": "/invoice-detail",
    "hasMobile": true,
    "purpose": "Full invoice — line items + totals + ZATCA"
  },
  {
    "name": "InvoicePreview",
    "route": "/invoice-preview",
    "hasMobile": true,
    "purpose": "PDF-style invoice preview"
  },
  {
    "name": "Invoices",
    "route": "/invoices",
    "hasMobile": true,
    "purpose": "Invoice ledger"
  },
  {
    "name": "JobCardDetail",
    "route": "/job-card-detail",
    "hasMobile": true,
    "purpose": "Alias for JobDetail"
  },
  {
    "name": "JobCards",
    "route": "/job-cards",
    "hasMobile": true,
    "purpose": "List of active job cards"
  },
  {
    "name": "JobDetail",
    "route": "/job-detail",
    "hasMobile": true,
    "purpose": "Deep-dive on a single job"
  },
  {
    "name": "JournalEntries",
    "route": "/journal-entries",
    "hasMobile": true,
    "purpose": "Accounting — journal entries"
  },
  {
    "name": "KioskCheckIn",
    "route": "/kiosk-check-in",
    "hasMobile": false,
    "purpose": "In-branch tablet for walk-ins"
  },
  {
    "name": "KnowledgeBase",
    "route": "/knowledge-base",
    "hasMobile": true,
    "purpose": "Knowledge base articles"
  },
  {
    "name": "LanguageSelection",
    "route": "/language-selection",
    "hasMobile": true,
    "purpose": "Pick UI language + notification opt-in"
  },
  {
    "name": "LeadDetail",
    "route": "/lead-detail",
    "hasMobile": true,
    "purpose": "CRM lead deep-dive"
  },
  {
    "name": "LeadPipeline",
    "route": "/lead-pipeline",
    "hasMobile": true,
    "purpose": "Kanban lead pipeline"
  },
  {
    "name": "LoanReports",
    "route": "/loan-reports",
    "hasMobile": true,
    "purpose": "Auto-loan / financing reports"
  },
  {
    "name": "Login",
    "route": "/login",
    "hasMobile": true,
    "purpose": "Sign in — 14 demo roles fill credentials"
  },
  {
    "name": "LogoutConfirmation",
    "route": "/logout-confirmation",
    "hasMobile": true,
    "purpose": "Confirm sign-out"
  },
  {
    "name": "Maintenance",
    "route": "/maintenance",
    "hasMobile": true,
    "purpose": "System maintenance banner"
  },
  {
    "name": "ML-Fraud-Detection",
    "route": "/ml-fraud-detection",
    "hasMobile": false,
    "purpose": "Machine-learning fraud detection on claims/transactions"
  },
  {
    "name": "ModelSettings",
    "route": "/model-settings",
    "hasMobile": true,
    "purpose": "AI model config"
  },
  {
    "name": "Native.Android",
    "route": "/native/android",
    "hasMobile": false,
    "purpose": "Native shell frame — Android"
  },
  {
    "name": "Native.iOS",
    "route": "/native/i-os",
    "hasMobile": false,
    "purpose": "Native shell frame — iOS"
  },
  {
    "name": "Neural-Network-Prediction",
    "route": "/neural-network-prediction",
    "hasMobile": false,
    "purpose": "Neural-network demand/failure prediction"
  },
  {
    "name": "NotificationCenter",
    "route": "/notification-center",
    "hasMobile": true,
    "purpose": "System notifications inbox"
  },
  {
    "name": "OBDDiagnostics",
    "route": "/obddiagnostics",
    "hasMobile": false,
    "purpose": "Live vehicle sensor stream + DTC lookup"
  },
  {
    "name": "OEMIntegrations",
    "route": "/oemintegrations",
    "hasMobile": false,
    "purpose": "OEM diagnostic tool integrations"
  },
  {
    "name": "Onboarding",
    "route": "/onboarding",
    "hasMobile": true,
    "purpose": "Multi-step onboarding"
  },
  {
    "name": "OperationalReports",
    "route": "/operational-reports",
    "hasMobile": true,
    "purpose": "Ops-level reports"
  },
  {
    "name": "Opportunities",
    "route": "/opportunities",
    "hasMobile": true,
    "purpose": "CRM opportunities"
  },
  {
    "name": "Organizations",
    "route": "/organizations",
    "hasMobile": true,
    "purpose": "Multi-tenant orgs list"
  },
  {
    "name": "OrganizationSelection",
    "route": "/organization-selection",
    "hasMobile": true,
    "purpose": "Pick which organization to enter"
  },
  {
    "name": "OTPVerification",
    "route": "/otpverification",
    "hasMobile": true,
    "purpose": "6-digit OTP verify (email or SMS)"
  },
  {
    "name": "PartsNetwork",
    "route": "/parts-network",
    "hasMobile": false,
    "purpose": "B2B parts marketplace (RFQ send, quotes in/out, members)"
  },
  {
    "name": "PartsNetwork.Incoming",
    "route": "/parts-network/incoming",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "PartsNetwork.Members",
    "route": "/parts-network/members",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "PartsNetwork.Orders",
    "route": "/parts-network/orders",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "PartsNetwork.Quotations",
    "route": "/parts-network/quotations",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "PartsNetwork.Requests",
    "route": "/parts-network/requests",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "PartsNetwork.SendRequest",
    "route": "/parts-network/send-request",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "PartsSupplyNetwork",
    "route": "/parts-supply-network",
    "hasMobile": false,
    "purpose": "Admin-side supply-chain view"
  },
  {
    "name": "Payments",
    "route": "/payments",
    "hasMobile": true,
    "purpose": "Payments received / recorded"
  },
  {
    "name": "PrivacyPolicy",
    "route": "/privacy-policy",
    "hasMobile": true,
    "purpose": "Legal — privacy policy"
  },
  {
    "name": "ProcurementPortal",
    "route": "/procurement-portal",
    "hasMobile": false,
    "purpose": "External procurement view (requisitions)"
  },
  {
    "name": "ProcurementPortal.Requisitions",
    "route": "/procurement-portal/requisitions",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "Profile",
    "route": "/profile",
    "hasMobile": true,
    "purpose": "User profile"
  },
  {
    "name": "ProfileCompletion",
    "route": "/profile-completion",
    "hasMobile": true,
    "purpose": "Complete missing profile fields"
  },
  {
    "name": "PromptLibrary",
    "route": "/prompt-library",
    "hasMobile": true,
    "purpose": "Curated prompts"
  },
  {
    "name": "PublicPortal.About",
    "route": "/public-portal/about",
    "hasMobile": false,
    "purpose": "Public website — About"
  },
  {
    "name": "PublicPortal.Accounting",
    "route": "/public-portal/accounting",
    "hasMobile": false,
    "purpose": "Public website — Accounting product page"
  },
  {
    "name": "PublicPortal.AI",
    "route": "/public-portal/ai",
    "hasMobile": false,
    "purpose": "Public website — AI & Automation product page"
  },
  {
    "name": "PublicPortal.Automation",
    "route": "/public-portal/automation",
    "hasMobile": false,
    "purpose": "Public website — Automation & Workflows"
  },
  {
    "name": "PublicPortal.Blog",
    "route": "/public-portal/blog",
    "hasMobile": false,
    "purpose": "Public website — Blog"
  },
  {
    "name": "PublicPortal.BookDemo",
    "route": "/public-portal/book-demo",
    "hasMobile": false,
    "purpose": "Public website — Book a demo form"
  },
  {
    "name": "PublicPortal.Careers",
    "route": "/public-portal/careers",
    "hasMobile": false,
    "purpose": "Public website — Careers"
  },
  {
    "name": "PublicPortal.CompanyStory",
    "route": "/public-portal/story",
    "hasMobile": false,
    "purpose": "Public website — Our Story (company origin, principles, dispatches)"
  },
  {
    "name": "PublicPortal.ComparePlans",
    "route": "/public-portal/compare-plans",
    "hasMobile": false,
    "purpose": "Public website — Compare plans in detail"
  },
  {
    "name": "PublicPortal.Contact",
    "route": "/public-portal/contact",
    "hasMobile": false,
    "purpose": "Public website — Contact"
  },
  {
    "name": "PublicPortal.FindGarage",
    "route": "/find-a-garage",
    "hasMobile": false,
    "purpose": "Public garage directory on a map, for car owners"
  },
  {
    "name": "PublicPortal.CRM",
    "route": "/public-portal/crm",
    "hasMobile": false,
    "purpose": "Public website — CRM product page"
  },
  {
    "name": "PublicPortal.CustomerPortal",
    "route": "/public-portal/customer-portal",
    "hasMobile": false,
    "purpose": "Public website — Customer Portal product page"
  },
  {
    "name": "PublicPortal.DealsOffers",
    "route": "/public-portal/deals-offers",
    "hasMobile": false,
    "purpose": "Public website — Deals & Offers"
  },
  {
    "name": "PublicPortal.FAQ",
    "route": "/public-portal/faq",
    "hasMobile": false,
    "purpose": "Public website — FAQ"
  },
  {
    "name": "PublicPortal.Features",
    "route": "/public-portal/features",
    "hasMobile": false,
    "purpose": "Public website — Features overview"
  },
  {
    "name": "PublicPortal.Fleet",
    "route": "/public-portal/fleet",
    "hasMobile": false,
    "purpose": "Public website — Fleet Management product page"
  },
  {
    "name": "PublicPortal.GettingStarted",
    "route": "/public-portal/getting-started",
    "hasMobile": false,
    "purpose": "Public website — Getting started, onboarding walkthrough"
  },
  {
    "name": "PublicPortal.Industries",
    "route": "/public-portal/industries",
    "hasMobile": false,
    "purpose": "Public website — Industries served"
  },
  {
    "name": "PublicPortal.Insurance",
    "route": "/public-portal/insurance",
    "hasMobile": false,
    "purpose": "Public website — Insurance"
  },
  {
    "name": "PublicPortal.Integrations",
    "route": "/public-portal/integrations",
    "hasMobile": false,
    "purpose": "Public website — Integration partners"
  },
  {
    "name": "PublicPortal.Landing",
    "route": "/public-portal/landing",
    "hasMobile": false,
    "purpose": "Public website — Landing"
  },
  {
    "name": "PublicPortal.Loans",
    "route": "/public-portal/loans",
    "hasMobile": false,
    "purpose": "Public website — Loans"
  },
  {
    "name": "PublicPortal.MiniERP",
    "route": "/public-portal/mini-erp",
    "hasMobile": false,
    "purpose": "Public website — Mini ERP product page"
  },
  {
    "name": "PublicPortal.PartsAccessories",
    "route": "/public-portal/parts-accessories",
    "hasMobile": false,
    "purpose": "Public website — Services, Parts & Accessories"
  },
  {
    "name": "PublicPortal.Platform",
    "route": "/public-portal/platform",
    "hasMobile": false,
    "purpose": "Public website — Platform architecture deep-dive"
  },
  {
    "name": "PublicPortal.Pricing",
    "route": "/public-portal/pricing",
    "hasMobile": false,
    "purpose": "Public website — Pricing plans"
  },
  {
    "name": "PublicPortal.Products",
    "route": "/public-portal/products",
    "hasMobile": false,
    "purpose": "Public website — Product suite overview"
  },
  {
    "name": "PublicPortal.RequestDemo",
    "route": "/public-portal/request-demo",
    "hasMobile": false,
    "purpose": "Public website — Request a demo form"
  },
  {
    "name": "PublicPortal.Resources",
    "route": "/public-portal/resources",
    "hasMobile": false,
    "purpose": "Public website — Resources & learning hub"
  },
  {
    "name": "PublicPortal.RoiCalculator",
    "route": "/public-portal/roi-calculator",
    "hasMobile": false,
    "purpose": "Public website — ROI calculator"
  },
  {
    "name": "PublicPortal.Security",
    "route": "/public-portal/security",
    "hasMobile": false,
    "purpose": "Public website — Security & data"
  },
  {
    "name": "PublicPortal.Services",
    "route": "/public-portal/services",
    "hasMobile": false,
    "purpose": "Public website — Services"
  },
  {
    "name": "PublicPortal.Solutions",
    "route": "/public-portal/solutions",
    "hasMobile": false,
    "purpose": "Public website — Solutions overview"
  },
  {
    "name": "PublicPortal.SpareParts",
    "route": "/public-portal/spare-parts",
    "hasMobile": false,
    "purpose": "Public website — Spare Parts product page"
  },
  {
    "name": "PublicPortal.SupplierPortal",
    "route": "/public-portal/supplier-portal",
    "hasMobile": false,
    "purpose": "Public website — Supplier Portal product page"
  },
  {
    "name": "PublicPortal.SupplyChain",
    "route": "/public-portal/supply-chain",
    "hasMobile": false,
    "purpose": "Public website — Supply chain, requisition to issue"
  },
  {
    "name": "PublicPortal.Support",
    "route": "/public-portal/support",
    "hasMobile": false,
    "purpose": "Public website — Support"
  },
  {
    "name": "PublicPortal.TechnicianPortal",
    "route": "/public-portal/technician-portal",
    "hasMobile": false,
    "purpose": "Public website — Technician Portal product page"
  },
  {
    "name": "PublicPortal.Workshop",
    "route": "/public-portal/workshop",
    "hasMobile": false,
    "purpose": "Public website — Workshop Management product page"
  },
  {
    "name": "PurchaseOrder",
    "route": "/purchase-order",
    "hasMobile": true,
    "purpose": "Purchase order detail"
  },
  {
    "name": "RBACSpec",
    "route": "/rbacspec",
    "hasMobile": false,
    "purpose": "Reference specification for the RBAC engine"
  },
  {
    "name": "Receipts",
    "route": "/receipts",
    "hasMobile": true,
    "purpose": "Payment receipts"
  },
  {
    "name": "RegionSelection",
    "route": "/region-selection",
    "hasMobile": true,
    "purpose": "Choose country / region"
  },
  {
    "name": "Register",
    "route": "/register",
    "hasMobile": true,
    "purpose": "Public sign-up (customer or supplier)"
  },
  {
    "name": "Reports",
    "route": "/reports",
    "hasMobile": true,
    "purpose": "Standard operational reports"
  },
  {
    "name": "ReportsAnalytics",
    "route": "/reports-analytics",
    "hasMobile": true,
    "purpose": "Analytics overview"
  },
  {
    "name": "ResetPassword",
    "route": "/reset-password",
    "hasMobile": true,
    "purpose": "Password recovery complete"
  },
  {
    "name": "RoleSelection",
    "route": "/role-selection",
    "hasMobile": true,
    "purpose": "Post-invite role picker"
  },
  {
    "name": "RolesPermissions",
    "route": "/roles-permissions",
    "hasMobile": true,
    "purpose": "Editable RBAC matrix (14 roles × 28 modules)"
  },
  {
    "name": "SalesReports",
    "route": "/sales-reports",
    "hasMobile": true,
    "purpose": "Revenue reports"
  },
  {
    "name": "SessionExpired",
    "route": "/session-expired",
    "hasMobile": true,
    "purpose": "Re-authenticate after idle"
  },
  {
    "name": "Settings",
    "route": "/settings",
    "hasMobile": true,
    "purpose": "General tenant settings"
  },
  {
    "name": "Smart-Damage-Assessment",
    "route": "/smart-damage-assessment",
    "hasMobile": false,
    "purpose": "AI vehicle damage assessment from photos"
  },
  {
    "name": "SMSCampaigns",
    "route": "/smscampaigns",
    "hasMobile": true,
    "purpose": "SMS campaign composer"
  },
  {
    "name": "SocialLogin",
    "route": "/social-login",
    "hasMobile": true,
    "purpose": "Google/Apple sign-in"
  },
  {
    "name": "Splash",
    "route": "/splash",
    "hasMobile": true,
    "purpose": "App launch — brand splash"
  },
  {
    "name": "SSOLogin",
    "route": "/ssologin",
    "hasMobile": true,
    "purpose": "Enterprise SSO handshake"
  },
  {
    "name": "Subscription",
    "route": "/subscription",
    "hasMobile": true,
    "purpose": "Tenant subscription & billing"
  },
  {
    "name": "SuperAdmin",
    "route": "/super-admin",
    "hasMobile": false,
    "purpose": "Platform control plane (multi-garage tenant admin)"
  },
  {
    "name": "SupplierPortal",
    "route": "/supplier-portal",
    "hasMobile": false,
    "purpose": "External supplier view (orders, quotes)"
  },
  {
    "name": "SupplierPortal.Orders",
    "route": "/supplier-portal/orders",
    "hasMobile": false,
    "purpose": null
  },
  {
    "name": "SystemIntegrations",
    "route": "/system-integrations",
    "hasMobile": false,
    "purpose": "ERP / accounting / SMS integrations"
  },
  {
    "name": "TaxManagement",
    "route": "/tax-management",
    "hasMobile": true,
    "purpose": "VAT / tax config (15% Saudi)"
  },
  {
    "name": "TechnicianKB",
    "route": "/technician-kb",
    "hasMobile": false,
    "purpose": "Technician knowledge base (procedures, torque, DTCs)"
  },
  {
    "name": "TechnicianPortal",
    "route": "/technician-portal",
    "hasMobile": false,
    "purpose": "Mobile-first workflow for on-floor techs"
  },
  {
    "name": "TechnicianPortal.JobDetail",
    "route": "/technician-portal/job-detail",
    "hasMobile": false,
    "purpose": "Deep-dive on a single job"
  },
  {
    "name": "Technicians",
    "route": "/technicians",
    "hasMobile": true,
    "purpose": "Technician directory"
  },
  {
    "name": "TechnicianSchedule",
    "route": "/technician-schedule",
    "hasMobile": true,
    "purpose": "Assign & schedule technicians"
  },
  {
    "name": "Templates",
    "route": "/templates",
    "hasMobile": true,
    "purpose": "Reusable message/document templates"
  },
  {
    "name": "TermsConditions",
    "route": "/terms-conditions",
    "hasMobile": true,
    "purpose": "Legal — terms & conditions"
  },
  {
    "name": "TwoFactorVerification",
    "route": "/two-factor-verification",
    "hasMobile": true,
    "purpose": "TOTP / SMS 2FA"
  },
  {
    "name": "UI.ActivityFeed",
    "route": "/ui/activity-feed",
    "hasMobile": false,
    "purpose": "UI pattern reference — ActivityFeed"
  },
  {
    "name": "UI.AdvancedFilters",
    "route": "/ui/advanced-filters",
    "hasMobile": false,
    "purpose": "UI pattern reference — AdvancedFilters"
  },
  {
    "name": "UI.Attachments",
    "route": "/ui/attachments",
    "hasMobile": false,
    "purpose": "UI pattern reference — Attachments"
  },
  {
    "name": "UI.CalendarView",
    "route": "/ui/calendar-view",
    "hasMobile": false,
    "purpose": "UI pattern reference — CalendarView"
  },
  {
    "name": "UI.CardView",
    "route": "/ui/card-view",
    "hasMobile": false,
    "purpose": "UI pattern reference — CardView"
  },
  {
    "name": "UI.Charts",
    "route": "/ui/charts",
    "hasMobile": false,
    "purpose": "UI pattern reference — Charts"
  },
  {
    "name": "UI.Comments",
    "route": "/ui/comments",
    "hasMobile": false,
    "purpose": "UI pattern reference — Comments"
  },
  {
    "name": "UI.EmptyStates",
    "route": "/ui/empty-states",
    "hasMobile": false,
    "purpose": "UI pattern reference — EmptyStates"
  },
  {
    "name": "UI.ExportCenter",
    "route": "/ui/export-center",
    "hasMobile": false,
    "purpose": "UI pattern reference — ExportCenter"
  },
  {
    "name": "UI.FormValidation",
    "route": "/ui/form-validation",
    "hasMobile": false,
    "purpose": "UI pattern reference — FormValidation"
  },
  {
    "name": "UI.ImportCenter",
    "route": "/ui/import-center",
    "hasMobile": false,
    "purpose": "UI pattern reference — ImportCenter"
  },
  {
    "name": "UI.KanbanView",
    "route": "/ui/kanban-view",
    "hasMobile": false,
    "purpose": "UI pattern reference — KanbanView"
  },
  {
    "name": "UI.ListView",
    "route": "/ui/list-view",
    "hasMobile": false,
    "purpose": "UI pattern reference — ListView"
  },
  {
    "name": "UI.LoadingStates",
    "route": "/ui/loading-states",
    "hasMobile": false,
    "purpose": "UI pattern reference — LoadingStates"
  },
  {
    "name": "UI.MapView",
    "route": "/ui/map-view",
    "hasMobile": false,
    "purpose": "UI pattern reference — MapView"
  },
  {
    "name": "UI.MediaGallery",
    "route": "/ui/media-gallery",
    "hasMobile": false,
    "purpose": "UI pattern reference — MediaGallery"
  },
  {
    "name": "UI.Messages",
    "route": "/ui/messages",
    "hasMobile": false,
    "purpose": "UI pattern reference — Messages"
  },
  {
    "name": "UI.Modals.Actions",
    "route": "/ui/modals/actions",
    "hasMobile": false,
    "purpose": "Modal pattern reference — Actions"
  },
  {
    "name": "UI.Modals.Capture",
    "route": "/ui/modals/capture",
    "hasMobile": false,
    "purpose": "Modal pattern reference — Capture"
  },
  {
    "name": "UI.Modals.CRUD",
    "route": "/ui/modals/crud",
    "hasMobile": false,
    "purpose": "Modal pattern reference — CRUD"
  },
  {
    "name": "UI.Modals.Data",
    "route": "/ui/modals/data",
    "hasMobile": false,
    "purpose": "Modal pattern reference — Data"
  },
  {
    "name": "UI.Modals.Lifecycle",
    "route": "/ui/modals/lifecycle",
    "hasMobile": false,
    "purpose": "Modal pattern reference — Lifecycle"
  },
  {
    "name": "UI.Modals.Status",
    "route": "/ui/modals/status",
    "hasMobile": false,
    "purpose": "Modal pattern reference — Status"
  },
  {
    "name": "UI.TableView",
    "route": "/ui/table-view",
    "hasMobile": false,
    "purpose": "UI pattern reference — TableView"
  },
  {
    "name": "UI.TimelineView",
    "route": "/ui/timeline-view",
    "hasMobile": false,
    "purpose": "UI pattern reference — TimelineView"
  },
  {
    "name": "Unauthorized",
    "route": "/unauthorized",
    "hasMobile": true,
    "purpose": "403 — access denied"
  },
  {
    "name": "UsersTeams",
    "route": "/users-teams",
    "hasMobile": true,
    "purpose": "Users & teams"
  },
  {
    "name": "VehicleDetail",
    "route": "/vehicle-detail",
    "hasMobile": true,
    "purpose": "Vehicle 360 (history, docs, insurance)"
  },
  {
    "name": "Vehicles",
    "route": "/vehicles",
    "hasMobile": true,
    "purpose": "Vehicle registry"
  },
  {
    "name": "Voice-Command-Interface",
    "route": "/voice-command-interface",
    "hasMobile": false,
    "purpose": "Voice recognition configuration and training"
  },
  {
    "name": "Voice-Commands",
    "route": "/voice-commands",
    "hasMobile": false,
    "purpose": "Voice-activated hands-free workshop controls"
  },
  {
    "name": "Welcome",
    "route": "/welcome",
    "hasMobile": true,
    "purpose": "First-run welcome"
  },
  {
    "name": "WhatsAppCampaigns",
    "route": "/whats-app-campaigns",
    "hasMobile": true,
    "purpose": "WhatsApp campaign composer"
  },
  {
    "name": "WorkflowBuilder",
    "route": "/workflow-builder",
    "hasMobile": true,
    "purpose": "Visual workflow designer"
  },
  {
    "name": "WorkshopCheckIn",
    "route": "/workshop-check-in",
    "hasMobile": true,
    "purpose": "Vehicle intake at the workshop"
  },
  {
    "name": "WorkshopDelivery",
    "route": "/workshop-delivery",
    "hasMobile": true,
    "purpose": "Handover & final invoice"
  },
  {
    "name": "WorkshopEstimate",
    "route": "/workshop-estimate",
    "hasMobile": true,
    "purpose": "Draft estimate for customer approval"
  },
  {
    "name": "WorkshopInspection",
    "route": "/workshop-inspection",
    "hasMobile": true,
    "purpose": "Multi-point inspection"
  },
  {
    "name": "WorkshopQC",
    "route": "/workshop-qc",
    "hasMobile": true,
    "purpose": "Quality-control checklist"
  },
  {
    "name": "WorkshopReports",
    "route": "/workshop-reports",
    "hasMobile": true,
    "purpose": "Workshop throughput reports"
  },
  {
    "name": "WorkshopSignature",
    "route": "/workshop-signature",
    "hasMobile": true,
    "purpose": "Customer signature on delivery"
  },
  {
    "name": "WorkspaceSelection",
    "route": "/workspace-selection",
    "hasMobile": true,
    "purpose": "Pick which workspace to enter"
  }
]
