import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import type { ComponentType } from 'react'
import { useRouteTables } from './routeTables'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import { RequireAccess } from './RequireAccess'
import { composeScreens, type DomainScreens, type Shell } from '@/screens/registry'
import { CustomerAppShell } from '@/components/shell/CustomerAppShell'
import { PortalShell } from '@/components/shell/PortalShell'
import { PublicShell } from '@/components/shell/PublicShell'
import { RouteLoader } from '@/components/shell/RouteLoader'
import { controlRoomRoutes } from '@/screens/control-room/nav'
import { FeatureScreenRoute } from './FeatureScreenRoute'
import { lazyBarrel, lazyNamed } from './lazyScreens'
import { partnerRouteElements, partnerScreenEntries } from './partnerPortals'
import { jobTimerRouteElements } from './jobTimerRoutes'

/** Everything below reaches its screen through `React.lazy(() => import(...))`
 *  rather than a static import. The routes, guards, shells and screen-name
 *  mapping are byte-for-byte what they were — only the loading strategy changed.
 *  Vite emits one chunk per dynamic-import target, so the auth chain and the
 *  operational shell are all the first paint needs, and each ERP domain, the
 *  marketing site and the customer portal arrive on the navigation that first
 *  reaches them. See `vite.config.ts` for how those chunks are grouped.
 *
 *  The barrel tables below mirror the screen names each domain declares in
 *  `screens/domains/*`. The barrel stays the module the code actually loads —
 *  these tables only say which lazy chunk a name resolves to, and the same
 *  `composeScreens` double-claim check still runs over them. A name added to a
 *  barrel needs a line here to route; that coupling is the price of splitting a
 *  file whose imports are the whole product. */

/** The Control Room's chrome loads with the area, not with the entry chunk. */
const ControlRoomShellChunk = lazy(() =>
  import('@/screens/control-room/ControlRoomShell').then((m) => ({ default: m.ControlRoomShell }))
)
const ControlRoomShell: Shell = ({ children }) => (
  <Suspense fallback={<RouteLoader />}>
    <ControlRoomShellChunk>{children}</ControlRoomShellChunk>
  </Suspense>
)

/** Lazy on purpose: `FeatureScreenRoute` already imports it dynamically, and a
 *  second static import here pinned it into the entry chunk and defeated that. */
const PendingScreen = lazy(() =>
  import('@/screens/PendingScreen').then((m) => ({ default: m.PendingScreen }))
)

// Print views — lazy loaded, rendered without the app shell.
const InvoicePrint = lazyNamed(
  () => import('@/screens/workshop/InvoicePrint'),
  'InvoicePrint'
)
const EstimatePrint = lazyNamed(
  () => import('@/screens/workshop/EstimatePrint'),
  'EstimatePrint'
)
const JobCardPrint = lazyNamed(
  () => import('@/screens/workshop/JobCardPrint'),
  'JobCardPrint'
)

// Also routed on its own below, so it gets a name of its own.
const LogoutConfirmation = lazyNamed(
  () => import('@/screens/auth/StatusScreens'),
  'LogoutConfirmation'
)

/** The customer-approval page. Reached from the one-time link in an SMS, so it
 *  renders with no shell and no role check: the token in the query string is
 *  the only credential, and the server decides whether it is good. */
const EstimateApproval = lazyNamed(
  () => import('@/screens/public/EstimateApproval'),
  'EstimateApproval'
)
const WaitingRoomBoard = lazyNamed(
  () => import('@/screens/public/WaitingRoomBoard'),
  'WaitingRoomBoard'
)
/** The shared vehicle-history page a buyer opens from an owner's link. Same
 *  footing as the approval page: no shell, no role check, the token in the
 *  query string is the only credential. */
const SharedVehicleHistory = lazyNamed(
  () => import('@/screens/public/SharedVehicleHistory'),
  'SharedVehicleHistory'
)

/** Screens that render without the app shell and without a role check —
 *  the auth chain and the terminal-state pages. */
const PUBLIC_SCREENS: Record<string, ComponentType> = {
  Splash: lazyNamed(() => import('@/screens/auth/Splash'), 'Splash'),
  Welcome: lazyNamed(() => import('@/screens/auth/Welcome'), 'Welcome'),
  LanguageSelection: lazyNamed(() => import('@/screens/auth/LanguageSelection'), 'LanguageSelection'),
  RegionSelection: lazyNamed(() => import('@/screens/auth/RegionSelection'), 'RegionSelection'),
  Login: lazyNamed(() => import('@/screens/auth/Login'), 'Login'),
  Unauthorized: lazyNamed(() => import('@/screens/auth/StatusScreens'), 'Unauthorized'),
  SessionExpired: lazyNamed(() => import('@/screens/auth/StatusScreens'), 'SessionExpired'),
  AccountLocked: lazyNamed(() => import('@/screens/auth/StatusScreens'), 'AccountLocked'),
  LogoutConfirmation,
  ForgotPassword: lazyNamed(() => import('@/screens/auth/PasswordScreens'), 'ForgotPassword'),
  /* Listed here, with the unauthenticated chain, rather than among the gated
   * screens: a session being forced to change its password may open no other
   * screen, so a role check on this one could only ever send it somewhere it
   * is also refused. The screen itself needs the session — `changePassword`
   * sends the access token — and a signed-out visitor is told so rather than
   * shown a form that cannot work. */
  ForcePasswordChange: lazyNamed(() => import('@/screens/auth/PasswordScreens'), 'ForcePasswordChange'),
  ResetPassword: lazyNamed(() => import('@/screens/auth/PasswordScreens'), 'ResetPassword'),
  OTPVerification: lazyNamed(() => import('@/screens/auth/VerificationScreens'), 'OTPVerification'),
  TwoFactorVerification: lazyNamed(() => import('@/screens/auth/VerificationScreens'), 'TwoFactorVerification'),
  CreatePIN: lazyNamed(() => import('@/screens/auth/VerificationScreens'), 'CreatePIN'),
  BiometricSetup: lazyNamed(() => import('@/screens/auth/VerificationScreens'), 'BiometricSetup'),
  Error404: lazyNamed(() => import('@/screens/auth/Error404'), 'Error404'),
  Maintenance: lazyNamed(() => import('@/screens/auth/Maintenance'), 'Maintenance'),
}

/** Rebuilt operational screens. Everything in SCREENS not listed here gets a
 *  PendingScreen, so the nav never dead-ends while the port is in progress. */
const APP_SCREENS: Record<string, ComponentType> = {
  ControlTracker: lazyNamed(() => import('@/screens/workshop/ControlTracker'), 'ControlTracker'),
  Dashboard: lazyNamed(() => import('@/screens/Dashboard'), 'Dashboard'),
  JobCards: lazyNamed(() => import('@/screens/workshop/JobCards'), 'JobCards'),
  JobDetail: lazyNamed(() => import('@/screens/workshop/JobDetail'), 'JobDetail'),
  WorkshopCheckIn: lazyNamed(() => import('@/screens/workshop/WorkshopCheckIn'), 'WorkshopCheckIn'),
  WorkshopInspection: lazyNamed(() => import('@/screens/workshop/WorkshopInspection'), 'WorkshopInspection'),
  WorkshopEstimate: lazyNamed(() => import('@/screens/workshop/WorkshopEstimate'), 'WorkshopEstimate'),
  WorkshopQC: lazyNamed(() => import('@/screens/workshop/WorkshopQC'), 'WorkshopQC'),
  WorkshopSignature: lazyNamed(() => import('@/screens/workshop/WorkshopSignature'), 'WorkshopSignature'),
  WorkshopDelivery: lazyNamed(() => import('@/screens/workshop/WorkshopDelivery'), 'WorkshopDelivery'),
  /* MM-09: the barrier — the guard scans a gate pass to release a vehicle. */
  GatePass: lazyNamed(() => import('@/screens/workshop/GatePass'), 'GatePass'),
  Invoices: lazyNamed(() => import('@/screens/finance/Invoices'), 'Invoices'),
  InvoiceDetail: lazyNamed(() => import('@/screens/finance/InvoiceDetail'), 'InvoiceDetail'),
  InvoiceCreate: lazyNamed(() => import('@/screens/finance/InvoiceCreate'), 'InvoiceCreate'),
  Payments: lazyNamed(() => import('@/screens/finance/Payments'), 'Payments'),
  Inventory: lazyNamed(() => import('@/screens/feature/Inventory'), 'Inventory'),
  Customers: lazyNamed(() => import('@/screens/registry/Customers'), 'Customers'),
  Vehicles: lazyNamed(() => import('@/screens/registry/Registries'), 'Vehicles'),
  Estimates: lazyNamed(() => import('@/screens/registry/Registries'), 'Estimates'),
  Technicians: lazyNamed(() => import('@/screens/registry/Registries'), 'Technicians'),
  FleetManagement: lazyNamed(() => import('@/screens/registry/Registries'), 'FleetManagement'),
  Appointments: lazyNamed(() => import('@/screens/registry/Appointments'), 'Appointments'),
  // Dotted design names map to sub-routes like /parts-network/requests.
  PartsNetwork: lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsNetworkDashboard'),
  'PartsNetwork.Requests': lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsNetworkRequests'),
  'PartsNetwork.Quotations': lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsNetworkQuotations'),
  'PartsNetwork.Orders': lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsNetworkOrders'),
  'PartsNetwork.Members': lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsNetworkMembers'),
  'PartsNetwork.Incoming': lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsNetworkIncoming'),
  'PartsNetwork.SendRequest': lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsNetworkSendRequest'),
  PartsSupplyNetwork: lazyNamed(() => import('@/screens/network/PartsNetwork'), 'PartsSupplyNetwork'),
  ChartOfAccounts: lazyNamed(() => import('@/screens/accounting/Accounting'), 'ChartOfAccounts'),
  JournalEntries: lazyNamed(() => import('@/screens/accounting/Accounting'), 'JournalEntries'),
  Expenses: lazyNamed(() => import('@/screens/accounting/Accounting'), 'Expenses'),
  Receipts: lazyNamed(() => import('@/screens/accounting/Accounting'), 'Receipts'),
  Departments: lazyNamed(() => import('@/screens/accounting/Accounting'), 'Departments'),
  FinancialReports: lazyNamed(() => import('@/screens/accounting/Reports'), 'FinancialReports'),
  FinancialStatements: lazyNamed(() => import('@/screens/accounting/Reports'), 'FinancialStatements'),
  ExecutiveReports: lazyNamed(() => import('@/screens/accounting/Reports'), 'ExecutiveReports'),
  OperationalReports: lazyNamed(() => import('@/screens/accounting/Reports'), 'OperationalReports'),
  BIDashboard: lazyNamed(() => import('@/screens/accounting/Reports'), 'BIDashboard'),
  LeadPipeline: lazyNamed(() => import('@/screens/crm/Crm'), 'LeadPipeline'),
  Opportunities: lazyNamed(() => import('@/screens/crm/Crm'), 'Opportunities'),
  Campaigns: lazyNamed(() => import('@/screens/crm/Crm'), 'Campaigns'),
  EmailMarketing: lazyNamed(() => import('@/screens/crm/Crm'), 'EmailMarketing'),
  SMSCampaigns: lazyNamed(() => import('@/screens/crm/Crm'), 'SMSCampaigns'),
  WhatsAppCampaigns: lazyNamed(() => import('@/screens/crm/Crm'), 'WhatsAppCampaigns'),
  CustomerSegments: lazyNamed(() => import('@/screens/crm/Crm'), 'CustomerSegments'),
  CRMTasks: lazyNamed(() => import('@/screens/crm/Crm'), 'CRMTasks'),
  AgentRegistry: lazyNamed(() => import('@/screens/crm/Crm'), 'AgentRegistry'),
  AgentDashboard: lazyNamed(() => import('@/screens/crm/Crm'), 'AgentDashboard'),
  ConversationHistory: lazyNamed(() => import('@/screens/crm/Crm'), 'ConversationHistory'),
  Integrations: lazyNamed(() => import('@/screens/crm/Crm'), 'Integrations'),
  Settings: lazyNamed(() => import('@/screens/admin/Settings'), 'Settings'),
  RolesPermissions: lazyNamed(() => import('@/screens/admin/RolesPermissions'), 'RolesPermissions'),
  Profile: lazyNamed(() => import('@/screens/admin/Profile'), 'Profile'),
  NotificationCenter: lazyNamed(() => import('@/screens/admin/NotificationCenter'), 'NotificationCenter'),
  GlobalSearch: lazyNamed(() => import('@/screens/admin/GlobalSearch'), 'GlobalSearch'),
  AuditLog: lazyNamed(() => import('@/screens/admin/AuditLog'), 'AuditLog'),
}

/** F-024: implemented in `network/Procurement.tsx` (not a `screens/domains/`
 *  file `portals.ts` owns), but PortalShell — a single-audience door with a
 *  narrow nav — is the correct chrome, the same as the customer/technician/
 *  supplier portals. Split out of `APP_SCREENS` so this pair can carry a
 *  shell the rest of that map does not, rather than adding a per-screen
 *  override to `asDomain`. */
const PROCUREMENT_PORTAL_SCREENS: Record<string, ComponentType> = {
  ProcurementPortal: lazyNamed(() => import('@/screens/network/Procurement'), 'ProcurementPortal'),
  'ProcurementPortal.Requisitions': lazyNamed(() => import('@/screens/network/Procurement'), 'ProcurementRequisitions'),
}

/** Customer-app screens. Rendered in `CustomerAppShell`, not `AppShell`. */
const CUSTOMER_APP_SCREENS: Record<string, ComponentType> = {
  'CustomerApp.Home': lazyNamed(() => import('@/screens/customer-app/CustomerApp'), 'CustomerAppHome'),
  'CustomerApp.Garage': lazyNamed(() => import('@/screens/customer-app/CustomerApp'), 'CustomerAppGarage'),
  'CustomerApp.Appointments': lazyNamed(() => import('@/screens/customer-app/CustomerApp'), 'CustomerAppAppointments'),
  'CustomerApp.ServiceTracking': lazyNamed(() => import('@/screens/customer-app/CustomerApp'), 'CustomerAppServiceTracking'),
  'CustomerApp.Wallet': lazyNamed(() => import('@/screens/customer-app/CustomerAppWallet'), 'CustomerAppWallet'),
  'CustomerApp.Orders': lazyNamed(() => import('@/screens/customer-app/CustomerAppOrders'), 'CustomerAppOrders'),
  'CustomerApp.Marketplace': lazyNamed(() => import('@/screens/customer-app/CustomerAppMarketplace'), 'CustomerAppMarketplace'),
  'CustomerApp.Notifications': lazyNamed(() => import('@/screens/customer-app/CustomerAppNotifications'), 'CustomerAppNotifications'),
  'CustomerApp.Insurance': lazyNamed(() => import('@/screens/customer-app/CustomerAppInsurance'), 'CustomerAppInsurance'),
  'CustomerApp.Loans': lazyNamed(() => import('@/screens/customer-app/CustomerAppLoans'), 'CustomerAppLoans'),
  'CustomerApp.Profile': lazyNamed(() => import('@/screens/customer-app/CustomerApp'), 'CustomerAppProfile'),
}

/** The three maps above predate the domain barrels and stay where they are —
 *  moving 80 working screens to prove a point is the kind of churn §57 warns
 *  about. They are folded in as three more domains, so the same double-claim
 *  check covers them: a W2 agent that re-declares `JobCards` in its own barrel
 *  gets an error naming both sides, not a silent overwrite. */
const asDomain = (
  screens: Record<string, ComponentType>,
  shell: Shell | null | undefined,
  ungated = false
): DomainScreens =>
  Object.fromEntries(
    Object.entries(screens).map(([name, component]) => [name, { component, shell, ungated }])
  )

// ── Control Room ──
/** The platform operator's console (`screens/control-room/`): its screen
 *  names and paths come from the one nav table there, which lists only the
 *  destinations whose screen is built (`CONTROL_ROOM_ROUTED`). Each is a
 *  domain screen behind `RequireAccess`, in `ControlRoomShell`. */
const CONTROL_ROOM_ROUTES = controlRoomRoutes()

/** Every screen's resolved entry — the chrome and gating each route actually
 *  gets. Exported for `tests/unit/route-shells.test.ts`, which compares it
 *  against what the domain barrels declare. */
export const SCREEN_ENTRIES = composeScreens({
  'legacy:auth': asDomain(PUBLIC_SCREENS, null, true),
  'legacy:customer-app': asDomain(CUSTOMER_APP_SCREENS, CustomerAppShell),
  'legacy:app': asDomain(APP_SCREENS, undefined),
  'legacy:procurement-portal': asDomain(PROCUREMENT_PORTAL_SCREENS, PortalShell),
  'auth-extra': lazyBarrel(
    () => import('@/screens/domains/auth-extra'),
    ['Register', 'CustomerRegister', 'SSOLogin', 'SocialLogin', 'RoleSelection', 'WorkspaceSelection', 'OrganizationSelection', 'ProfileCompletion', 'InviteAcceptance', 'Onboarding'],
    { ungated: true }
  ),
  dashboard: lazyBarrel(() => import('@/screens/domains/dashboard'), [
    'Dashboard-Home',
    'Dashboard-Main',
    'Calendar',
    'Welcome-Page',
  ]),
  workshop: lazyBarrel(() => import('@/screens/domains/workshop'), [
    'Vehicle-Cost-Report',
    'JobCardDetail',
    'ApprovalInbox',
    'DeclinedJobs',
    'CannedJobs',
    'EstimateDetail',
    'AppointmentCalendar',
    'TechnicianSchedule',
    'TechnicianKB',
    'OBDDiagnostics',
    'DiagnosticReport',
    'WorkshopReports',
    'CustomerApproval',
    'Workshop-Calendar',
    'Vehicles-List',
    'Vehicle-History',
    'Vehicle-Inspections',
    'Fleet-Tracking',
    'Towing-Assistance',
    'Loaner-Vehicles',
    'Towing-Services',
    // ── MM-04: the fuel log ──
    'Fuel-Log',
    // ── MM-05: the per-vehicle cost report ──
    'Vehicle-Cost-Report',
    // ── BLK-013 wave 2 · pack AD ──
    'VIN-Decoder',
    'Vehicle-Health-Monitoring',
    'Diagnostics-OBD-Hub',
    'Video-Estimates',
    'Routing-Optimizer',
    'OEM-Software-Subscriptions',
    // ── BLK-013 wave 2 · pack AC ──
    'Service-Bay-Dashboard',
    'Computer-Vision-QC',
    'Quality-Control',
    'Vehicle-Checklist',
    'Digital-Vehicle-Walkaround',
    'Service-Templates',
    'Tire-Management',
    'Vehicle-Storage',
    'Live-Service-Tracking',
    // ── BLK-013 wave 2 · pack AH1 ──
    // Quality-Control graduated from the feature kit to its real screen.
    'Quality-Control',
    // ── CC-10 · workshop floor (routed below, in FLOOR_ROUTES) ──
    'Blocked-Work',
    'Reception-Queue',
    'Floor-Board',
    'BookAppointment',
  ]),
  crm: lazyBarrel(() => import('@/screens/domains/crm'), [
    'CustomerDetail',
    'VehicleDetail',
    'CustomerFeedback',
    'FleetContract',
    'FleetPlan',
    'FleetInvoice',
    'FleetPortal',
    'NewCustomer',
    'LeadDetail',
    'CRMCalendar',
    'Customers-List',
    'Customer-Reviews-Ratings',
    'Customer-LTV-Analysis',
    // ── BLK-013 wave 2 · pack AG ──
    'Appointment-Reminders',
  ]),
  parts: lazyBarrel(() => import('@/screens/domains/parts'), [
    'InventoryReports',
    'Inventory-Management',
    'Internal-Warehouse',
    'Spare-Parts',
    'Parts-Marketplace',
    'Dynamic-Pricing',
    'Suppliers',
    'Automated-Reordering',
    'Parts-Auto-Reorder',
    'Parts-Availability',
    'Barcode-Scanner',
    'Interactive-3D-Parts',
    'Purchase-Orders',
    'Parts-Catalogue',
    'Parts-Network-Dashboard',
    'Parts-Network-My-Requests',
    'Parts-Network-Incoming-Requests',
    // ── Workshop Flow · parts ── (routed below, in PARTS_FLOW_ROUTES)
    'Part-Detail',
    'Parts-Quotes',
  ]),
  procurement: lazyBarrel(() => import('@/screens/domains/procurement'), [
    'PurchaseOrder',
    // ── Workshop Flow · parts ── (routed below, in PARTS_FLOW_ROUTES)
    'Goods-Receipt',
  ]),
  accounting: lazyBarrel(() => import('@/screens/domains/accounting'), [
    'InvoicePreview',
    'TaxManagement',
    'BankReconciliation',
    'Reports',
    'ReportsAnalytics',
    'SalesReports',
    'CustomReports',
    'InsuranceReports',
    'LoanReports',
    'General-Ledger',
    'Trial-Balance',
    'Balance-Sheet',
    'Income-Statement',
    'Cash-Flow-Statement',
    'Accounts-Receivable',
    'Accounts-Payable',
    'Bank-Account-Management',
    'Budget-Management',
    'Capital-Management',
    'Assets-Management',
    'Liabilities-Management',
    'Equity-Management',
    'Retained-Earnings',
    'Close-The-Month',
    'Cost-Centers',
    'Loss-Account',
    'Partners-Current-Account',
    'Expense-Tracking',
    'Expenses-Management',
    'Sales-Management',
    'Accounting-Integration',
    'Warranty-Management',
    'Contract-Management',
    'Accounting-Config',
    'Odoo-Import',
    /* ── BLK-013 pack S: accounts payable & refunds ── */
    'Refund-Management',
    /* ── end pack S ── */
    /* The supplier bill's own document (routed below, in FLOOR_ROUTES). */
    'Supplier-Bill-Detail',
    /* The purchase order's own document (routed below, in FLOOR_ROUTES). */
    'Purchase-Order-Detail',
    // ── Workshop Flow · finance ── (routed below, in FINANCE_ROUTES)
    'RecordPayment',
    'Quotes',
    'Quote-New',
    'Daily-Close',
    'Report-Export',
    'Accounting-Dashboard',
  ]),
  insurance: lazyBarrel(() => import('@/screens/domains/insurance'), [
    'Insurance-Claims',
    // ── Workshop Flow · fleet & insurance ──
    'Claim-Settlement',
    'ClaimDetail',
    'ClaimSubmit',
  ]),
  // ── MM-01: the driver master record ──
  drivers: lazyBarrel(() => import('@/screens/domains/drivers'), [
    'Drivers-List',
    'DriverDetail',
  ]),
  ai: lazyBarrel(() => import('@/screens/domains/ai'), [
    'AIAssistant',
    'AIAnalytics',
    'PromptLibrary',
    'ModelSettings',
    'KnowledgeBase',
    'AI-Automation',
    'Smart-Damage-Assessment',
    'ML-Fraud-Detection',
    'Neural-Network-Prediction',
    'Smart-Parts-Recommendations',
    'Smart-Parts-Recommender',
    'AI-Scheduling',
    'Smart-Assignment',
    'Predictive-Maintenance',
    'Predictive-Diagnostics',
    'Smart-Inventory-Forecasting',
    'Intelligent-Price-Optimizer',
    'Voice-Commands',
    'Voice-Command-Interface',
    'AI-Scheduling',
    'Smart-Assignment',
    'Predictive-Diagnostics',
    'Predictive-Maintenance',
    'Smart-Parts-Recommender',
    'Smart-Inventory-Forecasting',
  ]),
  'call-center': lazyBarrel(() => import('@/screens/domains/call-center'), [
    'CallCenter',
    'CallCenter.Logs',
    // ── Workshop Flow · inbox & reviews ── (routed below, in INBOX_ROUTES)
    'Inbox',
  ]),
  admin: lazyBarrel(() => import('@/screens/domains/admin'), [
    // ── Workshop Flow · settings & HR ──
    'System-Status',
    'AdvancedSettings',
    'AutomationRules',
    'Backup',
    'Branches',
    'Organizations',
    'Subscription',
    'SuperAdmin',
    'Templates',
    // ── V5-02 · brand identity and the branded document engine ──
    'Brand-Identity',
    'UsersTeams',
    'WorkflowBuilder',
    'Data-Import-Export',
    'Document-Management',
    'OEMIntegrations',
    'SystemIntegrations',
    'Mobile-Device-Management',
    'Document-OCR',
    'Data-Backup',
    'Tools',
    'Dashboard-Widgets',
    'Data-Retention',
    'Data-Subject-Requests',
    'SMS-Integration',
    'Sales-Guide',
    /* MVP-26 · C050: the monitoring posture. */
    'Observability',
  ]),
  hr: lazyBarrel(() => import('@/screens/domains/hr'), [
    'HRPayroll',
    'Staff-Directory',
    'HR-Management',
    'Payroll-Management',
    'Timesheet-Management',
    'Timeclock-Payroll',
    'Leave-Requests',
    'Staff-Scheduling',
    'Staff-Performance-Review',
    'Technician-Management',
    'Technician-Leaderboards',
    'Technician-Performance',
    'Training-LMS',
    'Productivity-Tracker',
  ]),
  portals: lazyBarrel(
    () => import('@/screens/domains/portals'),
    [
      'TechnicianPortal', 'TechnicianPortal.JobDetail', 'CustomerPortal', 'CustomerPortal.Booking',
      'CustomerPortal.Vehicles',
      'HealthCheckReport',
      'SupplierPortal', 'SupplierPortal.Orders',
      'Client-Portal-Dashboard', 'Client-Portal-Vehicles', 'Client-Portal-Appointments',
      'Client-Portal-Invoices', 'Client-Portal-Profile', 'Client-Portal-Service-History',
      'Client-Portal-Live-Tracking', 'Client-Portal-Reminders', 'Client-Portal-Review-Chat',
      'Client-Portal-Notification-Preferences',
      /* ── OC-03: the data subject's own privacy requests ── */
      'Client-Portal-Privacy-Requests',
      'Client-Portal-Approvals',
      'Technician-Portal-Dashboard', 'Technician-Portal-My-Jobs', 'Technician-Portal-Time-Clock',
      'Technician-Portal-Job-Timer', 'Supervisor-Job-Timer-Approvals',
      'Technician-Portal-Parts', 'Technician-Portal-Documentation', 'Technician-Portal-Profile',
      'Technician-Portal-Attendance', 'Technician-Portal-Guides', 'Technician-Portal-Software',
      'Technician-App-Home',
      'Technician-App-Clock', 'Technician-App-Lookup', 'Technician-App-Profile',
      'Purchase-Agent-Dashboard', 'Purchase-Agent-Tasks', 'Purchase-Agent-Quotations',
      'Purchase-Agent-Payments', 'Purchase-Agent-Delivery', 'Purchase-Agent-Orders',
      'Purchase-Agent-Suppliers', 'Purchase-Agent-Inventory', 'Purchase-Agent-Price-Compare',
      'Purchase-Agent-Tracking', 'Purchase-Agent-Reports',
      'Vendor-Supplier-Portal', 'Portal-Dashboard', 'Portal-Appointments',
      'Portal-Invoices', 'Portal-Vehicles', 'Portal-Communications',
      'Customer-App-Booking', 'Customer-App-Vehicles', 'Customer-App-Payments',
    ],
    { shell: PortalShell }
  ),
  /* The kiosk is the one screen in this barrel that is not a portal.
   *
   *  `domains/portals.ts` already declares it `shell: null`, and its own
   *  docstring says it "renders fullscreen with no sidebar or topbar" — but
   *  `lazyBarrel` reads only `.component` from a barrel and applies its own
   *  `meta` to every name, so that declaration was discarded and the kiosk drew
   *  `PortalShell`. On a terminal in the reception area that shell puts the
   *  signed-in receptionist's name, their role and a Logout button in front of
   *  whoever walks up to it.
   *
   *  A separate call rather than a per-screen override in `lazyBarrel`: the
   *  barrel is loaded lazily and its shell cannot be read at route-build time
   *  without giving up the code split. `tests/unit/route-shells.test.ts` is what
   *  keeps the two declarations from drifting apart again. */
  kiosk: lazyBarrel(() => import('@/screens/domains/portals'), ['KioskCheckIn'], { shell: null }),
  website: lazyBarrel(
    () => import('@/screens/domains/website'),
    [
      'PublicPortal.Landing',
      'PublicPortal.About',
      'PublicPortal.Accounting',
      'PublicPortal.AI',
      'PublicPortal.Automation',
      'PublicPortal.Blog',
      'PublicPortal.BookDemo',
      'PublicPortal.Careers',
      'PublicPortal.CompanyStory',
      'PublicPortal.ComparePlans',
      'PublicPortal.Contact',
      'PublicPortal.FindGarage',
      'PublicPortal.CRM',
      'PublicPortal.CustomerPortal',
      'PublicPortal.FAQ',
      'PublicPortal.Features',
      'PublicPortal.Fleet',
      'PublicPortal.GettingStarted',
      'PublicPortal.Industries',
      'PublicPortal.Insurance',
      'PublicPortal.Integrations',
      'PublicPortal.Loans',
      'PublicPortal.MiniERP',
      'PublicPortal.PartsAccessories',
      'PublicPortal.DealsOffers',
      'PublicPortal.Platform',
      'PublicPortal.Pricing',
      'PublicPortal.Products',
      'PublicPortal.RequestDemo',
      'PublicPortal.Resources',
      'PublicPortal.RoiCalculator',
      'PublicPortal.Security',
      'PublicPortal.Services',
      'PublicPortal.Solutions',
      'PublicPortal.SpareParts',
      'PublicPortal.SupplierPortal',
      'PublicPortal.SupplyChain',
      'PublicPortal.Support',
      'PublicPortal.TechnicianPortal',
      'PublicPortal.Workshop',
      'PrivacyPolicy',
      'TermsConditions',
      'CookiePolicy',
    ],
    { shell: PublicShell, ungated: true }
  ),
  compliance: lazyBarrel(() => import('@/screens/domains/compliance'), [
    'Compliance-Management',
    'ZATCA-Settings',
    'VAT-Settings',
    'Zakat-Settings',
    'Safety-Incidents',
    'Environmental-Compliance',
    'ISO-Quality-Management',
    'Equipment-Calibration',
    /* ── OC-03: PDPL consent register and data-subject requests ── */
    'Privacy-Requests',
  ]),
  settings: lazyBarrel(() => import('@/screens/domains/settings'), [
    'System-Settings',
    'Security-Settings',
    'User-Settings',
    'User-Profile',
    'Financial-Settings',
    'Role-Management',
    // ── Workshop Flow · settings & HR ──
    'Notification-Settings',
  ]),
  marketing: lazyBarrel(() => import('@/screens/domains/marketing'), [
    'Marketing-Hub',
    'Marketing-Automation',
    'Loyalty-Program',
    'Google-My-Business',
    'Social-Media-Integration',
    'Social-Media-Monitoring',
    'Email-Marketing-Campaigns',
    // ── BLK-013 wave 2 · pack AG ──
    'Customer-Loyalty',
    'Referral-Program',
    // ── MM-11 · N32 · promotions and discount codes ──
    'Discount-Codes',
  ]),
  notifications: lazyBarrel(() => import('@/screens/domains/notifications'), ['Notifications']),
  tasks: lazyBarrel(() => import('@/screens/domains/tasks'), ['Tasks', 'Task-Management']),
  bi: lazyBarrel(() => import('@/screens/domains/bi'), [
    'Business-Intelligence',
    'Business-Intelligence-Dashboard',
    'Business-Heatmaps',
    'Profit-Analysis',
    'KPI-Dashboard',
  ]),
  emerging: lazyBarrel(() => import('@/screens/domains/emerging'), [
    'Emerging-Technologies',
    'NextGen-Technologies',
    'IoT-Dashboard',
    'Edge-Computing',
    'Digital-Twin-Viewer',
    'Sustainable-Energy-Monitoring',
  ]),
  support: lazyBarrel(() => import('@/screens/domains/support'), ['Chat', 'Support-Chat-Dashboard']),
  enterprise: lazyBarrel(() => import('@/screens/domains/enterprise'), [
    'Franchise-Management',
    'Globalization-Layer',
    'Multi-Location-Dashboard',
  ]),
  native: lazyBarrel(() => import('@/screens/domains/native'), ['Native.iOS', 'Native.Android']),
  'control-room': lazyBarrel(
    () => import('@/screens/domains/control-room'),
    CONTROL_ROOM_ROUTES.map((route) => route.name),
    { shell: ControlRoomShell }
  ),
  ...partnerScreenEntries(),
  reference: lazyBarrel(() => import('@/screens/domains/reference'), [
    'UI.ListView', 'UI.TableView', 'UI.CardView', 'UI.TimelineView',
    'UI.CalendarView', 'UI.KanbanView', 'UI.MapView', 'UI.Charts',
    'UI.ActivityFeed', 'UI.Comments', 'UI.Attachments', 'UI.MediaGallery',
    'UI.Messages', 'UI.AdvancedFilters', 'UI.ImportCenter', 'UI.ExportCenter',
    'UI.FormValidation', 'UI.EmptyStates', 'UI.LoadingStates',
    'UI.Modals.CRUD', 'UI.Modals.Lifecycle', 'UI.Modals.Status',
    'UI.Modals.Actions', 'UI.Modals.Data', 'UI.Modals.Capture',
    'FlowSpec', 'Index', 'RBACSpec',
  ]),
})

/** CC-10: staff screens with no design or feature-map entry, so neither
 *  `SCREENS` nor `SPEC_SCREENS` gives them a route. Each is still a domain
 *  screen (`screens/domains/workshop.ts`) behind `RequireAccess`.
 *
 *  `Supplier-Bill-Detail` joins them for the same reason: the design bundle
 *  has no supplier-bill form — a bill was only ever a row in a list — so
 *  there is nothing for the screen generator to port a route from. It is
 *  reached by opening a row in Accounts Payable, and it is gated on
 *  `accounting` like the list it is opened from. */
const FLOOR_ROUTES = [
  { name: 'Blocked-Work', path: '/blocked-work' },
  { name: 'Reception-Queue', path: '/reception-queue' },
  { name: 'Supplier-Bill-Detail', path: '/supplier-bill-detail' },
  { name: 'Purchase-Order-Detail', path: '/purchase-order-detail' },
  /* BookAppointment.dc.html: the booking form as a page of its own. */
  { name: 'BookAppointment', path: '/book-appointment' },
  { name: 'Floor-Board', path: '/floor-board' },
  /* Workshop flow phase 6: the guard's barrier scanner (MM-09), built with
   * the gate-pass routes but never given a path until now. */
  { name: 'GatePass', path: '/gate-pass' },
  /* Finance F1-08, screen 09: no design or feature-map entry of its own. */
  { name: 'Odoo-Import', path: '/accounting/configuration/import-odoo' },
  /* Finance F1-09 (H6): the Configuration tab's landing page. */
  { name: 'Accounting-Config', path: '/accounting/configuration' },
] as const

// ── Workshop Flow · fleet & insurance ──
/** Staff screens with no design or feature-map entry of their own, routed like
 *  FLOOR_ROUTES: a domain screen behind `RequireAccess`. */
const FLEET_INSURANCE_ROUTES = [
  { name: 'Claim-Settlement', path: '/claims/settlements' },
  /* The claim's own page (`?id=`) and the new-claim form, carved out of the
   * drawer and modal of `/insurance-claims` (PLAN.md §2, class B′). */
  { name: 'ClaimDetail', path: '/claims/detail' },
  { name: 'ClaimSubmit', path: '/claims/new' },
  /* The fleet account's two pages (FleetPlan, FleetInvoice boards), both
   * keyed by `?id=` like `/fleet-contract`. */
  { name: 'FleetPlan', path: '/fleet-plan' },
  { name: 'FleetInvoice', path: '/fleet-invoice' },
  /* The fleet manager's portal (FleetPortal board): a customer-role login whose
   * customer row is a fleet portal manager. Gated on `portalcustomer`. */
  { name: 'FleetPortal', path: '/fleet-portal' },
  /* The new customer & vehicle page (NewCustomer board), carved out of the
   * customer and vehicle modals `Customers` opens (PLAN.md §2, class B′). A
   * `crm` screen like the two fleet pages above, routed the same way. */
  { name: 'NewCustomer', path: '/customers/new' },
] as const

// ── Workshop Flow · finance ──
/** Finance screens with no feature-map entry of their own, routed like
 *  FLOOR_ROUTES: a domain screen (`screens/domains/accounting.ts`) behind
 *  `RequireAccess`. `/quotes/new` is a static segment, so it never matches as
 *  a quote id. */
const FINANCE_ROUTES = [
  { name: 'Quotes', path: '/quotes' },
  { name: 'Quote-New', path: '/quotes/new' },
  { name: 'Daily-Close', path: '/daily-close' },
  { name: 'RecordPayment', path: '/invoice-payment' },
  { name: 'Report-Export', path: '/report-export' },
  { name: 'Accounting-Dashboard', path: '/accounting' },
] as const
// ── end Workshop Flow · finance ──

// ── Workshop Flow · settings & HR ──
/** Staff screens with no design or feature-map entry of their own, routed like
 *  FLOOR_ROUTES: a domain screen behind `RequireAccess`. */
const SETTINGS_HR_ROUTES = [
  { name: 'Notification-Settings', path: '/notification-settings' },
  { name: 'System-Status', path: '/system-status' },
] as const

// ── Workshop Flow · inbox & reviews ──
/** The Inbox (Inbox.dc.html): `/inbox` is the conversation list and
 *  `/inbox/<channel>:<id>` one conversation, so on a phone the thread is a
 *  screen of its own and the app bar's back arrow returns to the list. Both
 *  paths are the one `Inbox` screen behind `RequireAccess`. */
const INBOX_ROUTES = ['/inbox', '/inbox/:conversation'] as const
// ── end Workshop Flow · inbox & reviews ──

// ── Workshop Flow · parts ──
/** The parts flow's record screens (PartDetail, PartsQuotes, GoodsReceipt
 *  .dc.html): each opens one part, one parts request or one purchase order by
 *  its path parameter, so none fits the flat `SCREENS` table. Each is a domain
 *  screen behind `RequireAccess`, like FLOOR_ROUTES. */
const PARTS_FLOW_ROUTES = [
  { name: 'Part-Detail', path: '/parts/:id' },
  { name: 'Parts-Quotes', path: '/parts-quotes/:requestId' },
  { name: 'Goods-Receipt', path: '/goods-receipt/:poId' },
  /* The same two screens on static paths that read `?id=` / `?po=`, like
   * `/claims/detail`: a `:param` route cannot be registered or swept, and
   * with no id each shows the real records to choose from. */
  { name: 'Part-Detail', path: '/part-detail' },
  { name: 'Goods-Receipt', path: '/goods-receipt' },
] as const
// ── end Workshop Flow · parts ──

const RETIRED_AI_ROUTES = ['/ai-chatbot', '/ai-chatbot-assistant', '/ai-service-advisor'] as const

/** The technician's one job list, and the two retired lists that redirect to it. */
const TECHNICIAN_JOBS_ROUTE = '/technician-portal-my-jobs'
const RETIRED_TECHNICIAN_JOB_ROUTES = ['/technician-app-jobs', '/technician-mobile'] as const

/** One boundary for the whole table: the route tables and each lazy screen
 *  suspend here to the linear loading bar until their chunk lands. */
export function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteLoader />}>
        <AppRouteTable />
      </Suspense>
    </ErrorBoundary>
  )
}

function AppRouteTable() {
  const { SCREENS, SPEC_SCREENS } = useRouteTables()
  const ASSISTANT_ROUTE = SCREENS.find((screen) => screen.name === 'AIAssistant')?.route ?? '/aiassistant'
  /* The job card detail that replaced the old job screen, read from the same
   * table the screen itself is routed from. */
  const JOB_CARD_DETAIL_ROUTE = SCREENS.find((screen) => screen.name === 'JobCardDetail')?.route ?? '/job-card-detail'
  /* The URL the old job screen answered on. Its own location is read here so
   * the id the link carries (`?id=`) travels with the redirect — a redirect
   * that drops the id lands on the job card list instead of the card the
   * caller asked for. */
  const location = useLocation()
  return (
      <Routes>
        <Route path="/" element={<Navigate to="/public-portal/landing" replace />} />

        {/* The old job screen's URL, retired (4.1.1). It answers with the job
            card detail that replaced it rather than a 404: the URL is in old
            bookmarks, in printed job cards and in messages already sent, and a
            card the reader can open is more use than a dead end. It is routed
            before the screen table so it wins over the old screen while that
            screen is still in the tree (4.1.3 removes it). */}
        <Route
          path="/job-detail"
          element={<Navigate to={`${JOB_CARD_DETAIL_ROUTE}${location.search}`} replace />}
        />

        {SCREENS.map((screen) => {
          const entry = SCREEN_ENTRIES[screen.name]

          // Ungated screens render outside RequireAccess entirely rather than
          // passing a flag through it: the guard redirects anyone without a
          // session to /login, and /login is one of these screens.
          if (entry?.ungated) {
            const Ungated = entry.component
            const UngatedShell = entry.shell
            return (
              <Route
                key={screen.name}
                path={screen.route}
                element={
                  UngatedShell ? (
                    <UngatedShell>
                      <Ungated />
                    </UngatedShell>
                  ) : (
                    <Ungated />
                  )
                }
              />
            )
          }

          const Implemented = entry?.component
          return (
            <Route
              key={screen.name}
              path={screen.route}
              element={
                <RequireAccess screen={screen.name} shell={entry?.shell}>
                  {Implemented ? <Implemented /> : <PendingScreen screen={screen} />}
                </RequireAccess>
              }
            />
          )
        })}

        {/* Feature-map screens with no `.dc.html` design. They carry a spec and
            a reference screenshot under project/spec-shots/, so the route and nav
            entry exist and PendingScreen names what to build from. Screens that
            do have a design are already routed above. */}
        {SPEC_SCREENS.filter((spec) => !spec.designScreen).map((spec) => {
          // A domain that has built the real screen outranks both the kit and the
          // placeholder — that is how a feature-map route graduates.
          const owned = SCREEN_ENTRIES[spec.name]
          const Owned = owned?.component
          return (
            <Route
              key={spec.id}
              path={spec.route}
              element={
                <RequireAccess screen={spec.name} shell={owned?.shell}>
                  {Owned ? <Owned /> : <FeatureScreenRoute spec={spec} />}
                </RequireAccess>
              }
            />
          )
        })}

        {/* Print views — clean A4 layouts triggered from detail screens. */}
        <Route
          path="/invoice-print"
          element={
            <RequireAccess screen="InvoiceDetail">
              <InvoicePrint />
            </RequireAccess>
          }
        />
        <Route
          path="/estimate-print"
          element={
            <RequireAccess screen="EstimateDetail">
              <EstimatePrint />
            </RequireAccess>
          }
        />
        <Route
          path="/job-card-print"
          element={
            <RequireAccess screen="JobDetail">
              <JobCardPrint />
            </RequireAccess>
          }
        />

        {/* The customer-approval link target. Ungated by design — a customer
            opening it from an SMS has no session, and `RequireAccess` would
            bounce them to /login. The token is the credential; an absent,
            unknown, expired or spent one renders its own honest state. */}
        <Route path="/estimate-approval" element={<EstimateApproval />} />

        {FLOOR_ROUTES.map(({ name, path }) => {
          const Floor = SCREEN_ENTRIES[name]?.component
          return (
            <Route
              key={name}
              path={path}
              element={<RequireAccess screen={name}>{Floor ? <Floor /> : null}</RequireAccess>}
            />
          )
        })}

        {/* ── Workshop Flow · parts ── */}
        {PARTS_FLOW_ROUTES.map(({ name, path }) => {
          const Screen = SCREEN_ENTRIES[name]?.component
          return (
            <Route
              key={path}
              path={path}
              element={<RequireAccess screen={name}>{Screen ? <Screen /> : null}</RequireAccess>}
            />
          )
        })}

        {/* ── Workshop Flow · finance ── */}
        {FINANCE_ROUTES.map(({ name, path }) => {
          const Screen = SCREEN_ENTRIES[name]?.component
          return (
            <Route
              key={name}
              path={path}
              element={<RequireAccess screen={name}>{Screen ? <Screen /> : null}</RequireAccess>}
            />
          )
        })}

        {/* ── Workshop Flow · settings & HR ── */}
        {SETTINGS_HR_ROUTES.map(({ name, path }) => {
          const Screen = SCREEN_ENTRIES[name]?.component
          return (
            <Route
              key={name}
              path={path}
              element={<RequireAccess screen={name}>{Screen ? <Screen /> : null}</RequireAccess>}
            />
          )
        })}

        {/* ── Control Room ── */}
        {CONTROL_ROOM_ROUTES.map(({ name, path }) => {
          const entry = SCREEN_ENTRIES[name]
          const Screen = entry?.component
          return (
            <Route
              key={name}
              path={path}
              element={
                <RequireAccess screen={name} shell={entry?.shell}>
                  {Screen ? <Screen /> : null}
                </RequireAccess>
              }
            />
          )
        })}

        {partnerRouteElements(SCREEN_ENTRIES)}

        {/* ── Workshop Flow · fleet & insurance ── */}
        {FLEET_INSURANCE_ROUTES.map(({ name, path }) => {
          const Screen = SCREEN_ENTRIES[name]?.component
          return (
            <Route
              key={name}
              path={path}
              element={<RequireAccess screen={name}>{Screen ? <Screen /> : null}</RequireAccess>}
            />
          )
        })}

        {/* ── Workshop Flow · inbox & reviews ── */}
        {INBOX_ROUTES.map((path) => {
          const InboxScreen = SCREEN_ENTRIES.Inbox?.component
          return (
            <Route
              key={path}
              path={path}
              element={<RequireAccess screen="Inbox">{InboxScreen ? <InboxScreen /> : null}</RequireAccess>}
            />
          )
        })}

        {jobTimerRouteElements(SCREEN_ENTRIES)}

        {/* The waiting-room board (CC-10). Ungated for the same reason as the
            approval page: a lobby screen has no session. The display token is
            the credential, and an unknown or revoked one renders "not active". */}
        <Route path="/waiting-room" element={<WaitingRoomBoard />} />

        {/* The shared vehicle-history link target (Brief 4). Ungated like the
            two above: a buyer opening an owner's link has no session. It has
            its own path because `/vehicle-history` is the staff timeline, and
            sending a buyer there would only ever show them the login screen. */}
        <Route path="/shared-vehicle-history" element={<SharedVehicleHistory />} />

        {/* Routes the design references but SCREEN_MAP doesn't list. */}
        <Route path="/customer-app" element={<Navigate to="/customer-app/home" replace />} />
        <Route path="/logout-confirmation" element={<LogoutConfirmation />} />
        <Route path="/support" element={<Navigate to="/call-center" replace />} />
        {/* Batch 8 (AI4): three chatbot screens retired into the one assistant
            surface. Their old URLs still land somewhere real. */}
        {RETIRED_AI_ROUTES.map((path) => (
          <Route key={path} path={path} element={<Navigate to={ASSISTANT_ROUTE} replace />} />
        ))}
        {/* Three technician job lists folded into My Jobs; old links and
            installed-app shortcuts still land on the real one. */}
        {RETIRED_TECHNICIAN_JOB_ROUTES.map((path) => (
          <Route key={path} path={path} element={<Navigate to={TECHNICIAN_JOBS_ROUTE} replace />} />
        ))}
        <Route path="*" element={<Navigate to="/error404" replace />} />
      </Routes>
  )
}
