// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { BottomTabBar } from '@/components/shell/BottomTabBar'
import { DESIGN_NAV, designNavFor } from '@/data/design-nav'
import { ROLES, canScreen } from '@/data/rbac'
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
    'Appointments: Appointments AppointmentCalendar',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates Insurance-Claims',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports BIDashboard',
    'AI assistant: AIAssistant ConversationHistory PromptLibrary',
    'Automation: WorkflowBuilder AutomationRules AgentDashboard',
    'Users & roles: UsersTeams RolesPermissions',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription Backup',
  ],
  superadmin: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates Insurance-Claims',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports BIDashboard',
    'AI assistant: AIAssistant ConversationHistory PromptLibrary',
    'Automation: WorkflowBuilder AutomationRules AgentDashboard',
    'Users & roles: UsersTeams RolesPermissions',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription',
  ],
  manager: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates Insurance-Claims',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports BIDashboard',
    'AI assistant: AIAssistant PromptLibrary',
    'Agents: AgentDashboard',
    'Users & roles: UsersTeams',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription',
  ],
  advisor: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices Payments Receipts',
    'Inventory: Inventory',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Technicians: Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports OperationalReports InventoryReports CustomReports',
    'AI assistant: AIAssistant PromptLibrary',
    'Agents: AgentDashboard',
  ],
  technician: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Inventory: Inventory',
    'Technicians: Technicians',
    'Technician guides: TechnicianKB',
  ],
  qc: [
    'Dashboard: Dashboard',
    'Job journey: WorkshopCheckIn WorkshopInspection JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Technicians: Technicians',
    'Technician guides: TechnicianKB',
    'Reports: Reports OperationalReports InventoryReports CustomReports',
  ],
  parts: [
    'Dashboard: Dashboard',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates',
    'Technicians & bays: Floor-Board',
    'Declined work: DeclinedJobs',
    'Inventory: Inventory',
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Reports: Reports OperationalReports InventoryReports CustomReports',
  ],
  accountant: [
    'Dashboard: Dashboard',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates Insurance-Claims',
    'Technicians & bays: Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Staff & payroll: HRPayroll',
    'Knowledge base: KnowledgeBase',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports BIDashboard',
    'AI assistant: AIAssistant PromptLibrary',
    'Agents: AgentDashboard',
    'Settings: Departments AuditLog',
  ],
  hr: [
    'Dashboard: Dashboard',
    'Workshop schedule: TechnicianSchedule',
    'Staff & payroll: HRPayroll Technicians',
    'Technician guides: TechnicianKB',
    'Reports: Reports OperationalReports InventoryReports CustomReports',
    'Departments: Departments',
  ],
  frontdesk: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers Inbox',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices Payments Receipts',
    'Technicians: Technicians',
    'Technician guides: TechnicianKB',
  ],
  callcenter: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates',
    'Technicians & bays: Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
  ],
  procurement: [
    'Dashboard: Dashboard',
    'Inventory: Inventory',
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Reports: Reports OperationalReports InventoryReports CustomReports',
  ],
  supplier: [
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
  ],
  customer: [],
  test: [
    'Dashboard: Dashboard',
    'Appointments: Appointments AppointmentCalendar',
    'Call center: CallCenter CallCenter.Logs',
    'Job journey: WorkshopCheckIn WorkshopInspection WorkshopEstimate JobCardDetail WorkshopQC WorkshopDelivery',
    'Job cards: JobCards Quotes Service-Templates Insurance-Claims',
    'Workshop schedule: TechnicianSchedule Floor-Board',
    'Declined work: DeclinedJobs',
    'Customers: Customers Customer-Reviews-Ratings Inbox',
    'Vehicles: Vehicles',
    'Fleet accounts: FleetManagement FleetContract',
    'Invoices & payments: Invoices Payments Receipts',
    'Expenses: Expenses',
    'Accounting: ChartOfAccounts JournalEntries BankReconciliation',
    'VAT & ZATCA: TaxManagement',
    'Financial statements: FinancialStatements',
    'Inventory: Inventory',
    'Purchasing & suppliers: Purchase-Orders Suppliers',
    'Parts network: PartsNetwork PartsNetwork.Requests PartsNetwork.Incoming PartsNetwork.Quotations PartsNetwork.Orders',
    'Leads: LeadPipeline Opportunities',
    'Campaigns: Campaigns CustomerSegments EmailMarketing SMSCampaigns WhatsAppCampaigns',
    'Follow-ups: CRMTasks CRMCalendar',
    'Staff & payroll: HRPayroll Technicians',
    'Knowledge base: KnowledgeBase TechnicianKB',
    'Reports: Reports ExecutiveReports OperationalReports SalesReports InventoryReports FinancialReports CustomReports BIDashboard',
    'AI assistant: AIAssistant ConversationHistory PromptLibrary',
    'Automation: WorkflowBuilder AutomationRules AgentDashboard',
    'Users & roles: UsersTeams RolesPermissions',
    'Settings: Settings Branches Departments Integrations Templates AuditLog Subscription',
  ],
}

const menuOf = (role: string): string[] =>
  designNavFor((s) => canScreen(s, role as RoleId), () => false).flatMap((group) =>
    group.items.map((item) => `${item.en}: ${(item.tabs?.length ? item.tabs.map((tab) => tab.screen) : [item.screen]).join(' ')}`),
  )

const ALL_SCREENS = DESIGN_NAV.flatMap((g) => g.items.flatMap((i) => (i.tabs?.length ? i.tabs.map((t) => t.screen) : [i.screen])))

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
      const hidden = ALL_SCREENS.filter((s) => !shown.has(s))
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
