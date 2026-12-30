/** The Control Room's destinations (غرفة التحكم — the SALIS AUTO platform
 *  operator's console, design: `SALIS AUTO — Control Room`, 20 boards).
 *
 *  One table for the whole area, read by four things that must agree: the
 *  router (`routes/index.tsx` builds each path from here), the navy sidebar and
 *  the tablet rail, the mobile tab bar, and the app bar's title. A screen agent
 *  never edits a second list to make its screen reachable.
 *
 *  The five groups are the five sections of the design canvas. A `detail`
 *  destination opens one record by its path parameter, so it is not a sidebar
 *  link: it is reached from its parent's list and lights that parent up.
 *
 *  **Only built destinations are links.** `CONTROL_ROOM_ROUTED` names the
 *  destinations whose screen exists and is routed; the shell draws nothing for
 *  the rest, because a link that lands on a placeholder is a dead end wearing
 *  chrome (the rule `PortalShell` already keeps). The orchestrator adds a key
 *  here in the same change that adds the screen to
 *  `screens/domains/control-room.ts` — screen agents do neither. */

export type CrKey =
  | 'home'
  | 'requests'
  | 'review'
  | 'tickets'
  | 'ticket'
  | 'comms'
  | 'help'
  | 'whatsapp'
  | 'support'
  | 'health'
  | 'incident'
  | 'releases'
  | 'security'
  | 'analytics'
  | 'audit'
  | 'tenants'
  | 'tenant'
  | 'billing'
  | 'partners'
  | 'staff'
  | 'more'
  | 'states'

export type CrGroupKey = 'ops' | 'support' | 'health' | 'business' | 'team'

export interface CrGroup {
  key: CrGroupKey
  /** English label — also the dictionary key. */
  en: string
  /** Arabic label as the design canvas names the section. */
  ar: string
}

export interface CrDestination {
  key: CrKey
  group: CrGroupKey
  /** Registry screen name: what `canScreen` and `RequireAccess` check, and the
   *  key in `screens/domains/control-room.ts`. */
  screen: string
  /** React Router path. A `detail` path carries `:id`. */
  route: string
  /** Registered icon name (`components/ui/icon-registry.ts`). */
  icon: string
  en: string
  ar: string
  /** The short label the 80 px tablet rail prints under the icon. */
  railAr: string
  railEn: string
  /** A record screen: never a sidebar link; lights `parent` instead. */
  detail?: { parent: CrKey }
}

export const CR_GROUPS: readonly CrGroup[] = [
  { key: 'ops', en: 'Control room & requests', ar: 'غرفة التحكم والطلبات' },
  { key: 'support', en: 'Tickets & communication', ar: 'التذاكر والتواصل' },
  { key: 'health', en: 'Platform health & incidents', ar: 'صحة المنصة والحوادث' },
  { key: 'business', en: 'Tenants & billing', ar: 'المنشآت والفوترة' },
  { key: 'team', en: 'Team & more', ar: 'الفريق والمزيد' },
]

/** The root of the area; every other route sits under it. */
export const CR_BASE = '/control-room'

export const CR_DESTINATIONS: readonly CrDestination[] = [
  { key: 'home', group: 'ops', screen: 'Control-Room', route: CR_BASE, icon: 'Home', en: 'Control room', ar: 'غرفة التحكم', railEn: 'Room', railAr: 'غرفة' },
  { key: 'requests', group: 'ops', screen: 'Control-Room-Requests', route: `${CR_BASE}/requests`, icon: 'ListChecks', en: 'Requests', ar: 'الطلبات', railEn: 'Requests', railAr: 'الطلبات' },
  { key: 'review', group: 'ops', screen: 'Control-Room-Review', route: `${CR_BASE}/requests/:id`, icon: 'ClipboardCheck', en: 'Subscription review', ar: 'مراجعة طلب اشتراك', railEn: 'Review', railAr: 'مراجعة', detail: { parent: 'requests' } },
  { key: 'tickets', group: 'support', screen: 'Control-Room-Tickets', route: `${CR_BASE}/tickets`, icon: 'MessageCircle', en: 'Tickets', ar: 'التذاكر', railEn: 'Tickets', railAr: 'التذاكر' },
  { key: 'ticket', group: 'support', screen: 'Control-Room-Ticket', route: `${CR_BASE}/tickets/:id`, icon: 'MessageCircle', en: 'Ticket', ar: 'التذكرة', railEn: 'Ticket', railAr: 'تذكرة', detail: { parent: 'tickets' } },
  { key: 'comms', group: 'support', screen: 'Control-Room-Comms', route: `${CR_BASE}/comms`, icon: 'Phone', en: 'Communication centre', ar: 'مركز التواصل', railEn: 'Comms', railAr: 'مركز' },
  { key: 'help', group: 'support', screen: 'Control-Room-Help', route: `${CR_BASE}/help`, icon: 'LifeBuoy', en: 'Help centre', ar: 'مركز المساعدة', railEn: 'Help', railAr: 'المساعدة' },
  { key: 'whatsapp', group: 'support', screen: 'Control-Room-WhatsApp', route: `${CR_BASE}/whatsapp-templates`, icon: 'MessageSquareText', en: 'WhatsApp templates', ar: 'قوالب واتساب', railEn: 'WhatsApp', railAr: 'واتساب' },
  { key: 'support', group: 'support', screen: 'Control-Room-Support', route: `${CR_BASE}/support`, icon: 'Headset', en: 'Support sessions', ar: 'جلسات الدعم', railEn: 'Sessions', railAr: 'الجلسات' },
  { key: 'health', group: 'health', screen: 'Control-Room-Health', route: `${CR_BASE}/health`, icon: 'BarChart2', en: 'Platform health', ar: 'صحة المنصة', railEn: 'Health', railAr: 'صحة' },
  { key: 'incident', group: 'health', screen: 'Control-Room-Incident', route: `${CR_BASE}/incidents/:id`, icon: 'AlertTriangle', en: 'Incident', ar: 'الحادثة', railEn: 'Incident', railAr: 'حادثة', detail: { parent: 'health' } },
  { key: 'releases', group: 'health', screen: 'Control-Room-Releases', route: `${CR_BASE}/releases`, icon: 'Rocket', en: 'Releases & features', ar: 'الإصدارات والميزات', railEn: 'Releases', railAr: 'الإصدارات' },
  { key: 'security', group: 'health', screen: 'Control-Room-Security', route: `${CR_BASE}/security`, icon: 'ShieldCheck', en: 'Security', ar: 'الأمان', railEn: 'Security', railAr: 'الأمان' },
  { key: 'analytics', group: 'health', screen: 'Control-Room-Analytics', route: `${CR_BASE}/analytics`, icon: 'LineChart', en: 'Platform analytics', ar: 'تحليلات المنصة', railEn: 'Analytics', railAr: 'تحليلات' },
  { key: 'audit', group: 'health', screen: 'Control-Room-Audit', route: `${CR_BASE}/audit`, icon: 'ScrollText', en: 'Audit log', ar: 'سجل التدقيق', railEn: 'Audit', railAr: 'التدقيق' },
  { key: 'tenants', group: 'business', screen: 'Control-Room-Tenants', route: `${CR_BASE}/tenants`, icon: 'Building2', en: 'Tenants', ar: 'المنشآت', railEn: 'Tenants', railAr: 'المنشآت' },
  { key: 'tenant', group: 'business', screen: 'Control-Room-Tenant', route: `${CR_BASE}/tenants/:id`, icon: 'Store', en: 'Tenant', ar: 'المنشأة', railEn: 'Tenant', railAr: 'منشأة', detail: { parent: 'tenants' } },
  { key: 'billing', group: 'business', screen: 'Control-Room-Billing', route: `${CR_BASE}/billing`, icon: 'ReceiptText', en: 'Subscriptions & billing', ar: 'الاشتراكات والفوترة', railEn: 'Billing', railAr: 'الاشتراكات' },
  { key: 'partners', group: 'business', screen: 'Control-Room-Partners', route: `${CR_BASE}/partners`, icon: 'Network', en: 'Partners & resellers', ar: 'الشركاء والوكلاء', railEn: 'Partners', railAr: 'الشركاء' },
  { key: 'staff', group: 'team', screen: 'Control-Room-Staff', route: `${CR_BASE}/staff`, icon: 'Users', en: 'SALIS team', ar: 'فريق سلس', railEn: 'Team', railAr: 'فريق' },
  { key: 'more', group: 'team', screen: 'Control-Room-More', route: `${CR_BASE}/more`, icon: 'MoreHorizontal', en: 'More', ar: 'المزيد', railEn: 'More', railAr: 'المزيد' },
  { key: 'states', group: 'team', screen: 'Control-Room-States', route: `${CR_BASE}/states`, icon: 'Layers', en: 'Screen states', ar: 'حالات الشاشات', railEn: 'States', railAr: 'الحالات' },
]

/** The phone tab bar: الغرفة · الطلبات · التذاكر · الصحة · المزيد, in the
 *  design's short forms rather than the full nav names. */
export const CR_TABS: readonly { key: CrKey; en: string; ar: string }[] = [
  { key: 'home', en: 'Room', ar: 'الغرفة' },
  { key: 'requests', en: 'Requests', ar: 'الطلبات' },
  { key: 'tickets', en: 'Tickets', ar: 'التذاكر' },
  { key: 'health', en: 'Health', ar: 'الصحة' },
  { key: 'more', en: 'More', ar: 'المزيد' },
]

/** Destinations whose screen is built and routed. Extended by the
 *  orchestrator only, together with the barrel — see the note at the top. */
export const CONTROL_ROOM_ROUTED: ReadonlySet<CrKey> = new Set<CrKey>([
  'home',
  // Control Room · staff group
  'staff',
  'security',
  'help',
  'more',
  // Control Room · requests group
  'requests',
  'review',
  'states',
  // end Control Room · requests group
  // Control Room · tickets group
  'tickets',
  'ticket',
  'comms',
  'whatsapp',
  // ── end tickets group
  // Control Room · tenants group
  'tenants',
  'tenant',
  'billing',
  'partners',
  // Control Room · health group
  'health',
  'incident',
  'releases',
  'analytics',
  // Control Room · support sessions and audit log (Control Center E2E canvas)
  'support',
  'audit',
])

const BY_KEY = new Map(CR_DESTINATIONS.map((d) => [d.key, d]))

export function crDestination(key: CrKey): CrDestination {
  const found = BY_KEY.get(key)
  if (!found) throw new Error(`Unknown Control Room destination "${key}".`)
  return found
}

/** The routed destinations as the router wants them: screen name and path. */
export function controlRoomRoutes(): { name: string; path: string }[] {
  return CR_DESTINATIONS.filter((d) => CONTROL_ROOM_ROUTED.has(d.key)).map((d) => ({ name: d.screen, path: d.route }))
}

/** The path to a destination, with its `:id` filled for a record screen.
 *  `null` while the destination is not routed, so a caller links only to a
 *  screen that exists. */
export function crHref(key: CrKey, id?: string): string | null {
  if (!CONTROL_ROOM_ROUTED.has(key)) return null
  const { route } = crDestination(key)
  if (!route.includes(':id')) return route
  return id ? route.replace(':id', encodeURIComponent(id)) : null
}

/** The destination a pathname belongs to: the most specific route that
 *  matches it, a `:id` segment matching any one segment. */
export function crDestinationFor(pathname: string): CrDestination | undefined {
  const path = pathname.replace(/\/+$/, '') || '/'
  let best: CrDestination | undefined
  for (const d of CR_DESTINATIONS) {
    const pattern = new RegExp(`^${d.route.replace(/:id/g, '[^/]+')}$`)
    if (pattern.test(path) && (!best || d.route.length > best.route.length)) best = d
  }
  return best
}

/** The sidebar item a pathname lights: the destination itself, or the parent
 *  of a record screen. */
export function crActiveKey(pathname: string): CrKey | undefined {
  const d = crDestinationFor(pathname)
  return d?.detail?.parent ?? d?.key
}
