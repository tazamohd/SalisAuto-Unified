// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { BottomTabBar } from '@/components/shell/BottomTabBar'
import { PortalShell } from '@/components/shell/PortalShell'
import { Sidebar } from '@/components/shell/Sidebar'
import { DESIGN_NAV, designNavFor } from '@/data/design-nav'
import { ROLES, can, canScreen } from '@/data/rbac'
import type { RoleId } from '@/data/types'
import { RequireAccess } from '@/routes/RequireAccess'
import { renderWithProviders } from '../helpers/render'

/** Each role's sidebar written out, so a change to the matrix or to the
 *  navigation shows up as a reviewed diff here. `design-nav-role-matrix`
 *  holds the sidebar equal to PERMS; this holds it equal to what was
 *  reviewed. Entry: "Item: screen screen" (the screens are its tabs). */
const EXPECTED: Record<string, readonly string[]> = {
  owner: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses Expenses-Management',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Parts desk: Parts-Desk',
    'Receiving & returns: Parts-Receiving',
    'Purchasing & suppliers: Purchase-Orders Suppliers ProcurementPortal.Requisitions',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Insurance claims: Insurance-Claims Insurance-Job-Claim Insurance-Settlement',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports HRReports BIDashboard',
    'AI assistant: AIAssistant ConversationHistory PromptLibrary',
    'Automation: WorkflowBuilder AutomationRules AgentDashboard',
    'Users & roles: UsersTeams RolesPermissions',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription Backup',
  ],
  superadmin: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses Expenses-Management',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Parts desk: Parts-Desk',
    'Receiving & returns: Parts-Receiving',
    'Purchasing & suppliers: Purchase-Orders Suppliers ProcurementPortal.Requisitions',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Insurance claims: Insurance-Claims Insurance-Job-Claim Insurance-Settlement',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports HRReports BIDashboard',
    'AI assistant: AIAssistant ConversationHistory PromptLibrary',
    'Automation: WorkflowBuilder AutomationRules AgentDashboard',
    'Users & roles: UsersTeams RolesPermissions',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription',
  ],
  manager: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses Expenses-Management',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Parts desk: Parts-Desk',
    'Receiving & returns: Parts-Receiving',
    'Purchasing & suppliers: Purchase-Orders Suppliers ProcurementPortal.Requisitions',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Insurance claims: Insurance-Claims Insurance-Job-Claim Insurance-Settlement',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports HRReports BIDashboard',
    'AI assistant: AIAssistant PromptLibrary',
    'Agents: AgentDashboard',
    'Users & roles: UsersTeams',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription',
  ],
  advisor: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices Payments Receipts',
    'Inventory: Inventory',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Insurance claims: Insurance-Claims Insurance-Job-Claim Insurance-Settlement',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Technicians: Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports InventoryReports',
    'AI assistant: AIAssistant PromptLibrary',
    'Agents: AgentDashboard',
  ],
  technician: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers',
    'Vehicles: Vehicles',
    'Inventory: Inventory',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release',
    'Technicians: Technicians',
    'Technician guides: TechnicianKB',
  ],
  qc: [
    'Dashboard: Dashboard',
    'Quality check: WorkshopCheckIn WorkshopInspection JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Repair-QC Fleet-Release',
    'Technicians: Technicians',
    'Technician guides: TechnicianKB',
    'Reports: Reports',
  ],
  parts: [
    'Dashboard: Dashboard',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Technicians & bays: Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Inventory: Inventory',
    'Parts desk: Parts-Desk',
    'Receiving & returns: Parts-Receiving',
    'Purchasing & suppliers: Purchase-Orders Suppliers ProcurementPortal.Requisitions',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Fleet accounts: Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release',
    'Reports: Reports InventoryReports',
  ],
  accountant: [
    'Dashboard: Dashboard',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Technicians & bays: Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses Expenses-Management',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Parts desk: Parts-Desk',
    'Receiving & returns: Parts-Receiving',
    'Purchasing & suppliers: Purchase-Orders Suppliers ProcurementPortal.Requisitions',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Insurance claims: Insurance-Claims Insurance-Job-Claim Insurance-Settlement',
    'Staff & payroll: HRPayroll',
    'Knowledge base: KnowledgeBase',
    'Reports: Reports ExecutiveReports SalesReports InventoryReports FinancialReports CustomReports HRReports BIDashboard',
    'AI assistant: AIAssistant PromptLibrary',
    'Agents: AgentDashboard',
    'Settings: Departments AuditLog',
  ],
  hr: [
    'Dashboard: Dashboard',
    'Workshop schedule: TechnicianSchedule',
    'Staff & payroll: HRPayroll Technicians',
    'Technician guides: TechnicianKB',
    'Reports: Reports HRReports',
    'Departments: Departments',
  ],
  frontdesk: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers Inbox',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices Payments Receipts',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Technicians: Technicians',
    'Technician guides: TechnicianKB',
  ],
  callcenter: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Technicians & bays: Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
  ],
  procurement: [
    'Dashboard: Dashboard',
    'Inventory: Inventory',
    'Parts desk: Parts-Desk',
    'Receiving & returns: Parts-Receiving',
    'Purchasing & suppliers: Purchase-Orders Suppliers ProcurementPortal.Requisitions',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Reports: Reports InventoryReports',
  ],
  supplier: [
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
  ],
  customer: [],
  fleet_manager: [],
  insurer_assessor: [],
  test: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar Reception-Queue',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Estimates Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Blocked work: Blocked-Work',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses Expenses-Management',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Parts desk: Parts-Desk',
    'Receiving & returns: Parts-Receiving',
    'Purchasing & suppliers: Purchase-Orders Suppliers ProcurementPortal.Requisitions',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Fleet accounts: FleetManagement FleetContract Fleet-Check-In Fleet-Estimate Fleet-Repair-QC Fleet-Release Fleet-Billing',
    'Insurance claims: Insurance-Claims Insurance-Job-Claim Insurance-Settlement',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports HRReports BIDashboard',
    'AI assistant: AIAssistant ConversationHistory PromptLibrary',
    'Automation: WorkflowBuilder AutomationRules AgentDashboard',
    'Users & roles: UsersTeams RolesPermissions',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription',
  ],
}

const menuOf = (role: string): string[] =>
  designNavFor((s) => canScreen(s, role as RoleId), () => false, (module, action) => can(module, action, role)).flatMap((group) =>
    group.items.map((item) => `${item.en}: ${(item.tabs?.length ? item.tabs.map((tab) => tab.screen) : [item.screen]).join(' ')}`),
  )

const ALL_SCREENS = DESIGN_NAV.flatMap((g) => g.items.flatMap((i) => (i.tabs?.length ? i.tabs.map((t) => t.screen) : [i.screen])))

/** The modules a tab's page reads besides its own. */
const NEEDS = new Map(DESIGN_NAV.flatMap((g) => g.items.flatMap((i) => i.tabs ?? [])).map((t) => [t.screen, t.alsoNeeds ?? []] as const))

/** The route guard alone, with no chrome and a marker for each outcome. */
function visit(screenName: string, role: RoleId) {
  return renderWithProviders(
    <Routes>
      <Route path="/unauthorized" element={<p>refused</p>} />
      <Route path="/x" element={<RequireAccess screen={screenName} shell={null}><p>opened</p></RequireAccess>} />
    </Routes>,
    { route: '/x', role },
  )
}

describe("each role's menu", () => {
  it('has an expectation for every role', () => {
    expect(Object.keys(EXPECTED).sort()).toEqual(ROLES.map((r) => r.id).sort())
  })

  for (const role of ROLES.map((r) => r.id)) {
    it(`${role}: is exactly the reviewed list`, () => {
      expect(menuOf(role)).toEqual(EXPECTED[role])
    })

    it(`${role}: a typed address for a screen outside the menu is refused`, async () => {
      const shown = new Set((EXPECTED[role] ?? []).flatMap((line) => line.slice(line.indexOf(': ') + 2).split(' ')))
      const absent = ALL_SCREENS.filter((s) => !shown.has(s))
      /* A report the role may open but whose figures it may not read has no
       * tab: the server refuses the figures. Everything else is refused at
       * the address too. */
      const unreadable = absent.filter((s) => (NEEDS.get(s) ?? []).some((mod) => !can(mod, 'v', role)))
      for (const s of unreadable) expect(['OperationalReports', 'InventoryReports', 'CustomReports']).toContain(s)
      const hidden = absent.filter((s) => !unreadable.includes(s))
      for (const name of hidden) {
        expect(canScreen(name, role), `${role} must not open ${name}`).toBe(false)
      }
      if (hidden.length === 0) return
      visit(hidden[0]!, role)
      expect(await screen.findByText('refused')).toBeInTheDocument()
      expect(screen.queryByText('opened')).toBeNull()
    })
  }
})

describe('the phone tab bar', () => {
  const hrefs = () => screen.queryAllByRole('link').map((a) => a.getAttribute('href'))

  for (const role of ['owner', 'manager', 'advisor', 'frontdesk'] as const) {
    it(`${role}: offers the new check-in action`, () => {
      renderWithProviders(<BottomTabBar />, { role })
      expect(hrefs()).toContain('/workshop-check-in')
    })
  }

  for (const role of ['technician', 'qc', 'parts', 'accountant', 'callcenter'] as const) {
    it(`${role}: has no create action it could not complete`, () => {
      renderWithProviders(<BottomTabBar />, { role })
      expect(hrefs()).toContain('/job-cards')
      expect(hrefs()).not.toContain('/workshop-check-in')
    })
  }
})

/** The technician sees two menus: the operational sidebar on workshop screens
 *  (the `EXPECTED` list above) and the portal's own on portal screens. Both are
 *  checked as drawn, not only as computed. */
const TECHNICIAN_PORTAL_MENU = [
  '/technician-portal', '/technician-portal-my-jobs', '/technician-portal-time-clock', '/technician-portal-job-timer',
  '/technician-portal-parts', '/technician-portal-dashboard', '/technician-portal-attendance', '/my-training',
  '/technician-portal-guides', '/technician-schedule', '/technician-kb', '/technician-portal-software',
  '/technician-portal-documentation', '/technician-portal-profile',
]

/** The sidebar's own links, top to bottom; see `EXPECTED.technician` for names. */
const TECHNICIAN_SIDEBAR = [
  '/dashboard', '/appointments', '/workshop-check-in', '/job-cards', '/technician-schedule', '/blocked-work', '/declined-jobs',
  '/customers', '/vehicles', '/inventory', '/fleet-management', '/technicians', '/technician-kb',
]

describe('what the technician is actually shown', () => {
  const linksIn = (name: string) =>
    [...new Set(screen.getAllByRole('navigation', { name }).flatMap((nav) => [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))))]

  it('draws the reviewed list in the operational sidebar', () => {
    renderWithProviders(<Sidebar />, { role: 'technician', route: '/dashboard' })
    expect(TECHNICIAN_SIDEBAR).toHaveLength(EXPECTED.technician!.length)
    const drawn = linksIn('Main navigation · التنقل الرئيسي')
    expect(drawn.filter((href) => TECHNICIAN_SIDEBAR.includes(href!))).toEqual(TECHNICIAN_SIDEBAR)
    const named = new Set(DESIGN_NAV.flatMap((g) => g.items.flatMap((i) => [i.route, ...(i.tabs ?? []).map((t) => t.route)])))
    expect(drawn.filter((href) => named.has(href!) && !TECHNICIAN_SIDEBAR.includes(href!))).toEqual([])
  })

  it('draws the portal menu on a portal screen', () => {
    renderWithProviders(<PortalShell><p>body</p></PortalShell>, { role: 'technician', route: '/technician-portal' })
    expect(linksIn('Technician Portal')).toEqual(TECHNICIAN_PORTAL_MENU)
  })
})
