/** The Workshop Flow sidebar (Sidebar.dc.html, MASTER §5): three groups,
 *  twenty links, every one with its Arabic and English name.
 *
 *  This replaces the generated `NAV` (a dozen groups over ~100 links) as what
 *  the operational shell *shows*; `NAV` and `navFor` stay as they are, because
 *  the screen registry, the global search and the role tests read them.
 *
 *  Every `route` is one the router already serves (`SCREENS` or
 *  `SPEC_SCREENS`), and every `screen` is that route's registry name — the
 *  key `canScreen` and `featureOff` gate on, the same check `navFor` applies.
 *  So a role still never sees a link it cannot open: `RequireAccess` checks
 *  the same name when the link is followed. */
export type DesignNavKey =
  | 'dashboard'
  | 'jobs'
  | 'appointments'
  | 'approvals'
  | 'technicians'
  | 'inventory'
  | 'customers'
  | 'fleet'
  | 'vehicles'
  | 'invoices'
  | 'insurance'
  | 'reports'
  | 'settings'
  | 'quotes'
  | 'inspections'
  | 'reviews'
  | 'inbox'
  | 'suppliers'
  | 'finance'
  | 'hr'

export interface DesignNavItem {
  key: DesignNavKey
  /** English label — also the dictionary key. */
  en: string
  /** Arabic label, as the design names it (not always the dictionary's word:
   *  the design says «الموافقات» where the dictionary has «الاعتمادات»). */
  ar: string
  /** Registered icon name (`components/ui/icon-registry.ts`). */
  icon: string
  route: string
  /** Registry screen name the role check runs against. */
  screen: string
  /** The orange open-count badge. Called as a React hook — once per render,
   *  from that item's own component — so it may use react-query. Return
   *  `undefined` while unknown; no badge is drawn for 0 or undefined. */
  count?: () => number | undefined
}

export interface DesignNavGroup {
  key: 'operations' | 'business' | 'more'
  en: string
  ar: string
  items: readonly DesignNavItem[]
}

/** Where «استلام مركبة · New check-in» goes — the header's orange action and
 *  the mobile tab bar's third tab — and the screen name its role check uses. */
export const CHECK_IN_ROUTE = '/workshop-check-in'
export const CHECK_IN_SCREEN = 'WorkshopCheckIn'

export const DESIGN_NAV: readonly DesignNavGroup[] = [
  {
    key: 'operations',
    en: 'Operations',
    ar: 'التشغيل',
    items: [
      { key: 'dashboard', en: 'Dashboard', ar: 'لوحة التحكم', icon: 'LayoutGrid', route: '/dashboard', screen: 'Dashboard' },
      { key: 'jobs', en: 'Job cards', ar: 'بطاقات العمل', icon: 'ClipboardList', route: '/job-cards', screen: 'JobCards' },
      { key: 'appointments', en: 'Appointments', ar: 'المواعيد', icon: 'Calendar', route: '/appointments', screen: 'Appointments' },
      { key: 'approvals', en: 'Approvals', ar: 'الموافقات', icon: 'CheckSquare', route: '/approval-inbox', screen: 'ApprovalInbox' },
      { key: 'technicians', en: 'Technicians & bays', ar: 'الفنيون والمنصات', icon: 'Wrench', route: '/floor-board', screen: 'Floor-Board' },
      { key: 'inventory', en: 'Inventory', ar: 'المخزون', icon: 'Package', route: '/inventory', screen: 'Inventory' },
    ],
  },
  {
    key: 'business',
    en: 'Business',
    ar: 'الأعمال',
    items: [
      { key: 'customers', en: 'Customers', ar: 'العملاء', icon: 'Users', route: '/customers', screen: 'Customers' },
      { key: 'fleet', en: 'Fleet accounts', ar: 'حسابات الأساطيل', icon: 'Truck', route: '/fleet-management', screen: 'FleetManagement' },
      { key: 'vehicles', en: 'Vehicles', ar: 'المركبات', icon: 'Car', route: '/vehicles', screen: 'Vehicles' },
      { key: 'invoices', en: 'Invoices', ar: 'الفواتير', icon: 'Receipt', route: '/invoices', screen: 'Invoices' },
      { key: 'insurance', en: 'Insurance claims', ar: 'مطالبات التأمين', icon: 'ShieldCheck', route: '/insurance-claims', screen: 'Insurance-Claims' },
      { key: 'reports', en: 'Reports', ar: 'التقارير', icon: 'BarChart3', route: '/reports', screen: 'Reports' },
      { key: 'settings', en: 'Settings', ar: 'الإعدادات', icon: 'SlidersHorizontal', route: '/settings', screen: 'Settings' },
    ],
  },
  {
    key: 'more',
    en: 'More',
    ar: 'المزيد',
    items: [
      { key: 'quotes', en: 'Quotations', ar: 'عروض الأسعار', icon: 'FileText', route: '/estimates', screen: 'Estimates' },
      { key: 'inspections', en: 'Inspections & guides', ar: 'الفحوص وأدلة الإصلاح', icon: 'ClipboardCheck', route: '/vehicle-inspections', screen: 'Vehicle-Inspections' },
      { key: 'reviews', en: 'Reviews & campaigns', ar: 'التقييمات والحملات', icon: 'Star', route: '/customer-reviews-ratings', screen: 'Customer-Reviews-Ratings' },
      { key: 'inbox', en: 'Inbox & calls', ar: 'المحادثات', icon: 'MessageCircle', route: '/call-center', screen: 'CallCenter' },
      { key: 'suppliers', en: 'Suppliers', ar: 'الموردون', icon: 'Boxes', route: '/suppliers', screen: 'Suppliers' },
      { key: 'finance', en: 'Finance', ar: 'المالية', icon: 'CreditCard', route: '/expenses', screen: 'Expenses' },
      { key: 'hr', en: 'People & HR', ar: 'الموارد البشرية', icon: 'IdCard', route: '/hrpayroll', screen: 'HRPayroll' },
    ],
  },
]

/** Links whose route is the nearest existing screen rather than the one the
 *  design draws. Each still opens a real, working screen; wave 2 gives these
 *  their own route and repoints the item.
 *
 *  - `inspections` — `/vehicle-inspections` covers inspections; the repair
 *    guides half has no screen in the workshop shell.
 *  - `reviews` — `/customer-reviews-ratings` covers reviews; campaigns live
 *    separately at `/campaigns`.
 *  - `inbox` — `/call-center` covers calls; there is no unified
 *    WhatsApp/SMS/call inbox.
 *  - `finance` — `/expenses` stands in for a finance home that groups
 *    expenses, receipts, bank reconciliation and the ledger.
 *  - `fleet` — `/fleet-management` is the fleet vehicle list; per-account
 *    terms and billing are `/fleet-contract`. */
export const PENDING_ROUTES: readonly { key: DesignNavKey; route: string; wants: string }[] = [
  { key: 'inspections', route: '/vehicle-inspections', wants: 'Inspections and repair guides in one screen' },
  { key: 'reviews', route: '/customer-reviews-ratings', wants: 'Reviews and campaigns in one screen' },
  { key: 'inbox', route: '/call-center', wants: 'Unified inbox: calls, WhatsApp and SMS' },
  { key: 'finance', route: '/expenses', wants: 'Finance home over expenses, receipts and the ledger' },
  { key: 'fleet', route: '/fleet-management', wants: 'Fleet accounts: one row per fleet customer' },
]

/** The design nav as this session may see it: items the role cannot open, or
 *  whose feature the tenant switched off, are gone (not disabled), and a group
 *  left empty goes with them — the same rule as `navFor`. */
export function designNavFor(
  canScreen: (screen: string) => boolean,
  featureOff: (screen: string) => boolean
): DesignNavGroup[] {
  return DESIGN_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => canScreen(item.screen) && !featureOff(item.screen)),
  })).filter((group) => group.items.length > 0)
}

/** The route-to-label lookup the mobile app bar uses for its title: the
 *  longest nav route that prefixes `pathname`, so `/job-cards/123` resolves to
 *  Job cards. */
export function designNavItemFor(pathname: string): DesignNavItem | undefined {
  let best: DesignNavItem | undefined
  for (const group of DESIGN_NAV) {
    for (const item of group.items) {
      const hit = pathname === item.route || pathname.startsWith(`${item.route}/`)
      if (hit && (!best || item.route.length > best.route.length)) best = item
    }
  }
  return best
}
