import { REPORT_NEEDS } from './report-needs'

/** The lean sidebar (Sidebar Redesign, option B): eleven groups, thirty-two
 *  links, every one with its Arabic and English name.
 *
 *  Pages that used to be separate links are now `tabs` of the link that owns
 *  them: the shell draws them as a tab strip over the page, and the sidebar
 *  keeps the owning link lit while any of them is open. Approvals and
 *  notifications moved to the header bar.
 *
 *  This replaces the generated `NAV` (a dozen groups over ~100 links) as what
 *  the operational shell *shows*; `NAV` and `navFor` stay as they are, because
 *  the screen registry, the global search and the role tests read them.
 *
 *  Every `route` is one the router already serves (`SCREENS` or
 *  `SPEC_SCREENS`), and every `screen` is that route's registry name — the
 *  key `canScreen` and `featureOff` gate on, the same check `navFor` applies.
 *  So a role still never sees a link or a tab it cannot open: `RequireAccess`
 *  checks the same name when it is followed. */
export type DesignNavKey =
  | 'dashboard'
  | 'journey'
  | 'appointments'
  | 'callCenter'
  | 'jobs'
  | 'schedule'
  | 'blocked'
  | 'declined'
  | 'customers'
  | 'vehicles'
  | 'fleet'
  | 'insurance'
  | 'invoices'
  | 'expenses'
  | 'accounting'
  | 'vat'
  | 'statements'
  | 'inventory'
  | 'purchasing'
  | 'partsNetwork'
  | 'partsDesk'
  | 'partsReceiving'
  | 'leads'
  | 'campaigns'
  | 'followUps'
  | 'staff'
  | 'knowledge'
  | 'reports'
  | 'assistant'
  | 'automation'
  | 'users'
  | 'settings'

/** A page that used to be its own link and is now a tab of one. The first
 *  tab of an item is the item's own route. */
export interface DesignNavTab {
  en: string
  ar: string
  route: string
  screen: string
  /** Modules the page reads besides the one its screen is gated on. The tab
   *  shows only to a role that may view every one, so it never leads to a page
   *  that is refused halfway down. */
  alsoNeeds?: readonly string[]
}

/** Whether the session holds `action` on `module`. */
export type MayDo = (module: string, action: 'v' | 'e' | 'a') => boolean

export interface DesignNavItem {
  key: DesignNavKey
  /** English label — also the dictionary key. */
  en: string
  /** Arabic label, as the design names it. */
  ar: string
  /** Registered icon name (`components/ui/icon-registry.ts`). */
  icon: string
  route: string
  /** Registry screen name the role check runs against. */
  screen: string
  /** The pages folded into this link, own route first. Absent or a single
   *  tab: no tab strip. */
  tabs?: readonly DesignNavTab[]
  /** The tab this link opens for a session whose work on the item is that one
   *  page, and the name it then takes. The other tabs stay in the strip. */
  leadsWith?: { screen: string; when: (may: MayDo) => boolean }
  /** Query parameters a tab link keeps when moving between this item's tabs
   *  — the job journey's steps all act on the card in `?id=`, so switching
   *  step keeps that card. The sidebar link itself never carries them. */
  carries?: readonly string[]
  /** The orange open-count badge. Called as a React hook — once per render,
   *  from that item's own component — so it may use react-query. Return
   *  `undefined` while unknown; no badge is drawn for 0 or undefined. */
  count?: () => number | undefined
}

export type DesignNavGroupKey =
  | 'top'
  | 'front'
  | 'workshop'
  | 'customers'
  | 'finance'
  | 'parts'
  | 'partners'
  | 'marketing'
  | 'team'
  | 'insight'
  | 'settings'

export interface DesignNavGroup {
  key: DesignNavGroupKey
  /** Empty for the headless top group (the dashboard). */
  en: string
  ar: string
  items: readonly DesignNavItem[]
}

/** Where «استلام مركبة · New check-in» goes — the header's orange action and
 *  the mobile tab bar's third tab — and the screen name its role check uses. */
export const CHECK_IN_ROUTE = '/workshop-check-in'
export const CHECK_IN_SCREEN = 'WorkshopCheckIn'

/** The header bar's approvals control (it left the sidebar in option B). */
export const APPROVALS_ROUTE = '/approval-inbox'
export const APPROVALS_SCREEN = 'ApprovalInbox'

const tab = (en: string, ar: string, route: string, screen: string, alsoNeeds?: readonly string[]): DesignNavTab =>
  alsoNeeds ? { en, ar, route, screen, alsoNeeds } : { en, ar, route, screen }

export const DESIGN_NAV: readonly DesignNavGroup[] = [
  {
    key: 'top',
    en: '',
    ar: '',
    items: [
      { key: 'dashboard', en: 'Dashboard', ar: 'لوحة التحكم', icon: 'Home', route: '/dashboard', screen: 'Dashboard' },
    ],
  },
  {
    key: 'front',
    en: 'Front desk',
    ar: 'الاستقبال',
    items: [
      {
        key: 'appointments', en: 'Appointments', ar: 'المواعيد', icon: 'Calendar', route: '/appointments', screen: 'Appointments',
        tabs: [
          tab('List', 'القائمة', '/appointments', 'Appointments'),
          tab('Calendar', 'التقويم', '/appointment-calendar', 'AppointmentCalendar'),
          tab('Reception queue', 'طابور الاستقبال', '/reception-queue', 'Reception-Queue'),
        ],
      },
      {
        key: 'callCenter', en: 'Call center', ar: 'مركز الاتصال', icon: 'Phone', route: '/call-center', screen: 'CallCenter',
        tabs: [
          tab('Agent console', 'وحدة الوكيل', '/call-center', 'CallCenter'),
          tab('Call log', 'سجل المكالمات', '/call-center/logs', 'CallCenter.Logs'),
        ],
      },
    ],
  },
  {
    key: 'workshop',
    en: 'Workshop',
    ar: 'الورشة',
    items: [
      /* The job's journey, in the order the car moves through it. Each step
       * is its own screen with its own permission check, so a role sees only
       * the steps it may open — a technician without estimates loses that tab,
       * not the journey. The step screens act on the job card in `?id=`;
       * opened from here with none, each says so and points to the floor
       * board rather than acting on a card nobody chose. */
      {
        key: 'journey', en: 'Job journey', ar: 'رحلة العمل', icon: 'Route', route: CHECK_IN_ROUTE, screen: CHECK_IN_SCREEN,
        carries: ['id'],
        /* Whoever approves job cards and never edits them is here to pass the
         * quality check, so the link opens there and says so. */
        leadsWith: { screen: 'WorkshopQC', when: (may) => may('jobcards', 'a') && !may('jobcards', 'e') },
        tabs: [
          tab('Check-in', 'الاستلام', CHECK_IN_ROUTE, CHECK_IN_SCREEN),
          tab('Inspection', 'الفحص', '/workshop-inspection', 'WorkshopInspection'),
          tab('Estimate & approval', 'عرض السعر والموافقة', '/workshop-estimate', 'WorkshopEstimate'),
          tab('Repair', 'الإصلاح', '/job-card-detail', 'JobCardDetail'),
          tab('Quality check', 'فحص الجودة', '/workshop-qc', 'WorkshopQC'),
          tab('Delivery', 'التسليم', '/workshop-delivery', 'WorkshopDelivery'),
        ],
      },
      {
        key: 'jobs', en: 'Job cards', ar: 'بطاقات العمل', icon: 'ClipboardList', route: '/job-cards', screen: 'JobCards',
        tabs: [
          tab('Job cards', 'البطاقات', '/job-cards', 'JobCards'),
          tab('Estimates', 'عروض الأسعار', '/estimates', 'Estimates'),
          tab('Quotations', 'عروض قبل الاستلام', '/quotes', 'Quotes'),
          tab('Inspections & guides', 'الفحوص والأدلة', '/service-templates', 'Service-Templates'),
        ],
      },
      {
        key: 'schedule', en: 'Workshop schedule', ar: 'جدول الورشة', icon: 'Clock', route: '/technician-schedule', screen: 'TechnicianSchedule',
        tabs: [
          tab('Technician schedule', 'جدول الفنيين', '/technician-schedule', 'TechnicianSchedule'),
          tab('Technicians & bays', 'الفنيون والمنصات', '/floor-board', 'Floor-Board'),
        ],
      },
      { key: 'blocked', en: 'Blocked work', ar: 'الأعمال المتوقفة', icon: 'Hourglass', route: '/blocked-work', screen: 'Blocked-Work' },
      { key: 'declined', en: 'Declined work', ar: 'المهام المرفوضة', icon: 'CircleX', route: '/declined-jobs', screen: 'DeclinedJobs' },
    ],
  },
  {
    key: 'customers',
    en: 'Customers',
    ar: 'العملاء',
    items: [
      {
        key: 'customers', en: 'Customers', ar: 'العملاء', icon: 'Users', route: '/customers', screen: 'Customers',
        tabs: [
          tab('Customers', 'العملاء', '/customers', 'Customers'),
          tab('Reviews & ratings', 'الملاحظات والتقييمات', '/customer-reviews-ratings', 'Customer-Reviews-Ratings'),
          tab('Conversations', 'المحادثات', '/inbox', 'Inbox'),
        ],
      },
      { key: 'vehicles', en: 'Vehicles', ar: 'المركبات', icon: 'Car', route: '/vehicles', screen: 'Vehicles' },
    ],
  },
  {
    key: 'finance',
    en: 'Finance',
    ar: 'المالية',
    items: [
      {
        key: 'invoices', en: 'Invoices & payments', ar: 'الفواتير والمدفوعات', icon: 'Receipt', route: '/invoices', screen: 'Invoices',
        tabs: [
          tab('Invoices', 'الفواتير', '/invoices', 'Invoices'),
          tab('Payments', 'المدفوعات', '/payments', 'Payments'),
          tab('Receipts', 'الإيصالات', '/receipts', 'Receipts'),
        ],
      },
      {
        key: 'expenses', en: 'Expenses', ar: 'المصروفات', icon: 'Wallet', route: '/expenses', screen: 'Expenses',
        tabs: [
          tab('Expenses', 'المصروفات', '/expenses', 'Expenses'),
          tab('Review & approve', 'المراجعة والاعتماد', '/expenses-management', 'Expenses-Management'),
        ],
      },
      {
        key: 'accounting', en: 'Accounting', ar: 'المحاسبة', icon: 'FolderTree', route: '/chart-of-accounts', screen: 'ChartOfAccounts',
        tabs: [
          tab('Chart of accounts', 'دليل الحسابات', '/chart-of-accounts', 'ChartOfAccounts'),
          tab('Journal entries', 'القيود', '/journal-entries', 'JournalEntries'),
          tab('Bank reconciliation', 'التسوية البنكية', '/bank-reconciliation', 'BankReconciliation'),
        ],
      },
      { key: 'vat', en: 'VAT & ZATCA', ar: 'الضريبة وZATCA', icon: 'Percent', route: '/tax-management', screen: 'TaxManagement' },
      { key: 'statements', en: 'Financial statements', ar: 'القوائم المالية', icon: 'ScrollText', route: '/financial-statements', screen: 'FinancialStatements' },
    ],
  },
  {
    key: 'parts',
    en: 'Parts & purchasing',
    ar: 'القطع والمشتريات',
    items: [
      { key: 'inventory', en: 'Inventory', ar: 'المخزون', icon: 'Package', route: '/inventory', screen: 'Inventory' },
      { key: 'partsDesk', en: 'Parts desk', ar: 'مكتب القطع', icon: 'ClipboardList', route: '/parts-desk', screen: 'Parts-Desk' },
      { key: 'partsReceiving', en: 'Receiving & returns', ar: 'الاستلام والمرتجعات', icon: 'PackageCheck', route: '/parts-receiving', screen: 'Parts-Receiving' },
      {
        key: 'purchasing', en: 'Purchasing & suppliers', ar: 'المشتريات والموردون', icon: 'ShoppingCart', route: '/purchase-orders', screen: 'Purchase-Orders',
        tabs: [
          tab('Purchase orders', 'أوامر الشراء', '/purchase-orders', 'Purchase-Orders'),
          tab('Suppliers', 'الموردون', '/suppliers', 'Suppliers'),
          tab('Requisitions', 'طلبات الشراء', '/procurement-portal/requisitions', 'ProcurementPortal.Requisitions'),
        ],
      },
      {
        key: 'partsNetwork', en: 'Parts network', ar: 'شبكة القطع', icon: 'Network', route: '/parts-network', screen: 'PartsNetwork',
        tabs: [
          tab('Overview', 'نظرة عامة', '/parts-network', 'PartsNetwork'),
          tab('Sent', 'المرسلة', '/parts-network/requests', 'PartsNetwork.Requests'),
          tab('Incoming', 'الواردة', '/parts-network/incoming', 'PartsNetwork.Incoming'),
          tab('Quotations', 'العروض', '/parts-network/quotations', 'PartsNetwork.Quotations'),
          tab('Orders', 'الأوامر', '/parts-network/orders', 'PartsNetwork.Orders'),
        ],
      },
    ],
  },
  {
    key: 'partners',
    en: 'Partners',
    ar: 'الشركاء',
    items: [
      {
        key: 'fleet', en: 'Fleet accounts', ar: 'الأسطول', icon: 'Truck', route: '/fleet-management', screen: 'FleetManagement',
        tabs: [
          tab('Accounts', 'الحسابات', '/fleet-management', 'FleetManagement'),
          tab('Contracts', 'العقود', '/fleet-contract', 'FleetContract'),
          tab('Check-in', 'الاستلام', '/fleet-check-in', 'Fleet-Check-In'),
          tab('Estimate', 'التقدير', '/fleet-estimate', 'Fleet-Estimate'),
          tab('Repair and QC', 'الإصلاح والجودة', '/fleet-repair-qc', 'Fleet-Repair-QC'),
          tab('Release', 'التسليم', '/fleet-release', 'Fleet-Release'),
          tab('Fleet billing', 'فوترة الأسطول', '/fleet-billing', 'Fleet-Billing'),
        ],
      },
      {
        key: 'insurance', en: 'Insurance claims', ar: 'مطالبات التأمين', icon: 'Shield', route: '/insurance-claims', screen: 'Insurance-Claims',
        tabs: [
          tab('Claims', 'المطالبات', '/insurance-claims', 'Insurance-Claims'),
          tab('Claim on a job card', 'مطالبة على بطاقة العمل', '/insurance-claim', 'Insurance-Job-Claim'),
          tab('Insurer settlement', 'تسوية شركات التأمين', '/insurance-settlement', 'Insurance-Settlement'),
        ],
      },
    ],
  },
  {
    key: 'marketing',
    en: 'Marketing',
    ar: 'التسويق',
    items: [
      {
        key: 'leads', en: 'Leads', ar: 'العملاء المحتملون', icon: 'Target', route: '/lead-pipeline', screen: 'LeadPipeline',
        tabs: [
          tab('Pipeline', 'المسار', '/lead-pipeline', 'LeadPipeline'),
          tab('Opportunities', 'الفرص', '/opportunities', 'Opportunities'),
        ],
      },
      {
        key: 'campaigns', en: 'Campaigns', ar: 'الحملات', icon: 'Megaphone', route: '/campaigns', screen: 'Campaigns',
        tabs: [
          tab('Campaigns', 'الحملات', '/campaigns', 'Campaigns'),
          tab('Segments', 'الشرائح', '/customer-segments', 'CustomerSegments'),
          tab('Email', 'البريد', '/email-marketing', 'EmailMarketing'),
          tab('SMS', 'الرسائل', '/smscampaigns', 'SMSCampaigns'),
          tab('WhatsApp', 'واتساب', '/whats-app-campaigns', 'WhatsAppCampaigns'),
        ],
      },
      {
        key: 'followUps', en: 'Follow-ups', ar: 'المتابعات', icon: 'ListTodo', route: '/crmtasks', screen: 'CRMTasks',
        tabs: [
          tab('Tasks', 'المهام', '/crmtasks', 'CRMTasks'),
          tab('Calendar', 'التقويم', '/crmcalendar', 'CRMCalendar'),
        ],
      },
    ],
  },
  {
    key: 'team',
    en: 'Team',
    ar: 'الفريق',
    items: [
      {
        key: 'staff', en: 'Staff & payroll', ar: 'الموظفون والرواتب', icon: 'Banknote', route: '/hrpayroll', screen: 'HRPayroll',
        tabs: [
          tab('Staff & payroll', 'الموظفون والرواتب', '/hrpayroll', 'HRPayroll'),
          tab('Technicians', 'الفنيون', '/technicians', 'Technicians'),
        ],
      },
      {
        key: 'knowledge', en: 'Knowledge base', ar: 'قاعدة المعرفة', icon: 'BookOpen', route: '/knowledge-base', screen: 'KnowledgeBase',
        tabs: [
          tab('Articles', 'المقالات', '/knowledge-base', 'KnowledgeBase'),
          tab('Technician guides', 'أدلة الفنيين', '/technician-kb', 'TechnicianKB'),
        ],
      },
    ],
  },
  {
    key: 'insight',
    en: 'Reports & AI',
    ar: 'التقارير والذكاء',
    items: [
      {
        key: 'reports', en: 'Reports', ar: 'التقارير', icon: 'BarChart3', route: '/reports', screen: 'Reports',
        tabs: [
          tab('Overview', 'نظرة عامة', '/reports', 'Reports'),
          tab('Executive', 'التنفيذية', '/executive-reports', 'ExecutiveReports'),
          tab('Operational', 'التشغيلية', '/operational-reports', 'OperationalReports', REPORT_NEEDS.OperationalReports),
          tab('Sales', 'المبيعات', '/sales-reports', 'SalesReports'),
          tab('Inventory', 'المخزون', '/inventory-reports', 'InventoryReports', REPORT_NEEDS.InventoryReports),
          tab('Financial', 'المالية', '/financial-reports', 'FinancialReports'),
          tab('Custom', 'مخصصة', '/custom-reports', 'CustomReports', REPORT_NEEDS.CustomReports),
          tab('Staff', 'الموظفون', '/hr-reports', 'HRReports'),
          tab('Business indicators', 'مؤشرات الأعمال', '/bidashboard', 'BIDashboard'),
        ],
      },
      {
        key: 'assistant', en: 'AI assistant', ar: 'المساعد الذكي', icon: 'Sparkles', route: '/aiassistant', screen: 'AIAssistant',
        tabs: [
          tab('Chat', 'المحادثة', '/aiassistant', 'AIAssistant'),
          tab('History', 'السجل', '/conversation-history', 'ConversationHistory'),
          tab('Prompt library', 'مكتبة الأوامر', '/prompt-library', 'PromptLibrary'),
        ],
      },
      {
        key: 'automation', en: 'Automation', ar: 'الأتمتة', icon: 'Workflow', route: '/workflow-builder', screen: 'WorkflowBuilder',
        tabs: [
          tab('Workflows', 'سير العمل', '/workflow-builder', 'WorkflowBuilder'),
          tab('Rules', 'القواعد', '/automation-rules', 'AutomationRules'),
          tab('Agents', 'الوكلاء', '/agent-dashboard', 'AgentDashboard'),
        ],
      },
    ],
  },
  {
    key: 'settings',
    en: 'Settings',
    ar: 'الإعدادات',
    items: [
      {
        key: 'users', en: 'Users & roles', ar: 'المستخدمون والصلاحيات', icon: 'Shield', route: '/users-teams', screen: 'UsersTeams',
        tabs: [
          tab('Users & teams', 'المستخدمون والفرق', '/users-teams', 'UsersTeams'),
          tab('Roles', 'الأدوار', '/roles-permissions', 'RolesPermissions'),
        ],
      },
      {
        key: 'settings', en: 'Settings', ar: 'الإعدادات', icon: 'Settings', route: '/settings', screen: 'Settings',
        tabs: [
          tab('General', 'عام', '/settings', 'Settings'),
          tab('Branches', 'الفروع', '/branches', 'Branches'),
          tab('Departments', 'الأقسام', '/departments', 'Departments'),
          tab('Integrations', 'التكاملات', '/integrations', 'Integrations'),
          tab('Templates', 'القوالب', '/templates', 'Templates'),
          tab('Audit log', 'سجل التدقيق', '/audit-log', 'AuditLog'),
          tab('Subscription', 'الاشتراك', '/subscription', 'Subscription'),
          tab('Backup', 'النسخ الاحتياطي', '/backup', 'Backup'),
        ],
      },
    ],
  },
]

/** Links whose route is the nearest existing screen rather than the one the
 *  design draws. Each still opens a real, working screen.
 *
 *  - `purchasing` — `/purchase-orders` stands in for a purchasing home over
 *    requisitions, orders and suppliers.
 *  - `fleet` — `/fleet-management` is the fleet vehicle list; per-account
 *    terms and billing are its Contracts tab. */
export const PENDING_ROUTES: readonly { key: DesignNavKey; route: string; wants: string }[] = [
  { key: 'purchasing', route: '/purchase-orders', wants: 'Purchasing home over requisitions, orders and suppliers' },
  { key: 'fleet', route: '/fleet-management', wants: 'Fleet accounts: one row per fleet customer' },
]

/** The design nav as this session may see it: items and tabs the role cannot
 *  open, or whose feature the tenant switched off, are gone (not disabled),
 *  and a group left empty goes with them — the same rule as `navFor`.
 *
 *  Tabs are checked on their own, not through their item: a role that may
 *  not open an item's first page but may open one of its tabs keeps the item,
 *  and the link opens the first tab it may open. Folding pages into tabs must
 *  not take away a destination the role had as a link of its own. When only
 *  one tab is left, the link takes that tab's name, so the label says where
 *  it goes.
 *
 *  `may` answers the grants a page needs beyond its own screen (`alsoNeeds`)
 *  and which tab the link leads with (`leadsWith`). */
export function designNavFor(
  canScreen: (screen: string) => boolean,
  featureOff: (screen: string) => boolean,
  may: MayDo
): DesignNavGroup[] {
  const open = (screen: string) => canScreen(screen) && !featureOff(screen)
  return DESIGN_NAV.map((group) => ({
    ...group,
    items: group.items.flatMap((item): DesignNavItem[] => {
      if (!item.tabs) return open(item.screen) ? [item] : []
      const tabs = item.tabs.filter((t) => open(t.screen) && (t.alsoNeeds ?? []).every((mod) => may(mod, 'v')))
      const lead = item.leadsWith?.when(may) ? tabs.find((t) => t.screen === item.leadsWith?.screen) : undefined
      if (lead) return [{ ...item, en: lead.en, ar: lead.ar, route: lead.route, screen: lead.screen, tabs }]
      if (open(item.screen)) return [{ ...item, tabs }]
      const first = tabs[0]
      if (!first) return []
      // With one tab left the link is that page alone, so it carries that
      // page's name: an advisor who may open only Technicians sees
      // "Technicians", not "Staff & payroll" (audit RA1, RD1, RQ1, RH1, RAC1).
      const named = tabs.length === 1 ? { en: first.en, ar: first.ar } : {}
      return [{ ...item, ...named, route: first.route, screen: first.screen, tabs }]
    }),
  })).filter((group) => group.items.length > 0)
}

const covers = (route: string, pathname: string) => pathname === route || pathname.startsWith(`${route}/`)

/** The nav item that owns `pathname`: the longest item or tab route that
 *  prefixes it, so `/job-cards/123` resolves to Job cards and `/payments` to
 *  Invoices & payments. Pass the role-filtered groups to resolve only within
 *  what the session can see. */
export function designNavItemFor(
  pathname: string,
  groups: readonly DesignNavGroup[] = DESIGN_NAV
): DesignNavItem | undefined {
  let best: DesignNavItem | undefined
  let bestLength = -1
  for (const group of groups) {
    for (const item of group.items) {
      for (const route of [item.route, ...(item.tabs ?? []).map((t) => t.route)]) {
        if (covers(route, pathname) && route.length > bestLength) {
          best = item
          bestLength = route.length
        }
      }
    }
  }
  return best
}

/** The tab of `item` that `pathname` is on: the longest tab route that
 *  prefixes it. */
export function designNavTabFor(item: DesignNavItem, pathname: string): DesignNavTab | undefined {
  let best: DesignNavTab | undefined
  for (const t of item.tabs ?? []) {
    if (covers(t.route, pathname) && (!best || t.route.length > best.route.length)) best = t
  }
  return best
}

/** True when `pathname` is one of the nav's own destinations — an item's or a
 *  tab's route — rather than a record a level below one. */
export function isDesignNavRoot(pathname: string): boolean {
  return DESIGN_NAV.some((g) =>
    g.items.some((i) => i.route === pathname || (i.tabs ?? []).some((t) => t.route === pathname))
  )
}

/** Case-folded match of a menu search against an item's names and its tabs'. */
export function designNavMatches(item: DesignNavItem, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const names = [item.ar, item.en, ...(item.tabs ?? []).flatMap((t) => [t.ar, t.en])]
  return names.some((n) => n.toLowerCase().includes(q))
}
