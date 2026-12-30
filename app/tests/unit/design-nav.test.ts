import { describe, expect, it } from 'vitest'
import { can, canScreen, featureOff } from '@/data/rbac'
import { NAV } from '@/data/generated/nav'
import { SCREENS } from '@/data/generated/screens'
import { SPEC_SCREENS } from '@/data/generated/spec-screens'
import { REGISTRY } from '@/data/generated/master-registry'
import {
  CHECK_IN_ROUTE,
  CHECK_IN_SCREEN,
  DESIGN_NAV,
  PENDING_ROUTES,
  APPROVALS_ROUTE,
  APPROVALS_SCREEN,
  designNavFor,
  designNavItemFor,
  designNavMatches,
  designNavTabFor,
  isDesignNavRoot,
  type MayDo,
} from '@/data/design-nav'
import { ICONS } from '@/components/ui/icon-registry'

/** The route each registry screen name is served at, from every list the
 *  router builds from. */
const REGISTERED = new Map<string, string>()
for (const s of SCREENS) REGISTERED.set(s.name, s.route)
for (const s of SPEC_SCREENS) if (!REGISTERED.has(s.name)) REGISTERED.set(s.name, s.route)
/* Screens routed from the domain barrels (the parts flow) are in the registry only. */
for (const r of REGISTRY) if (!REGISTERED.has(r.name)) REGISTERED.set(r.name, r.route)
for (const g of NAV) for (const i of g.items) if (i.screen && i.route && !REGISTERED.has(i.screen)) REGISTERED.set(i.screen, i.route)

const ALL_GRANTS = () => true
const mayOf = (role: string): MayDo => (module, action) => can(module, action, role)
const ITEMS = DESIGN_NAV.flatMap((g) => g.items)
const TABS = ITEMS.flatMap((i) => i.tabs ?? [])

describe('design nav', () => {
  it('draws option B: eleven groups, thirty-two links', () => {
    expect(DESIGN_NAV.map((g) => [g.key, g.items.length])).toEqual([
      ['top', 1],
      ['front', 2],
      ['workshop', 5],
      ['customers', 2],
      ['finance', 5],
      ['parts', 5],
      ['partners', 2],
      ['marketing', 3],
      ['team', 2],
      ['insight', 3],
      ['settings', 2],
    ])
    expect(ITEMS).toHaveLength(32)
  })

  it('leads the Workshop group with the job journey, one tab per stage in order', () => {
    const workshop = DESIGN_NAV.find((g) => g.key === 'workshop')
    const journey = workshop?.items[0]
    expect(journey?.key).toBe('journey')
    expect(journey?.tabs?.map((t) => t.en)).toEqual([
      'Check-in',
      'Inspection',
      'Estimate & approval',
      'Repair',
      'Quality check',
      'Delivery',
    ])
    // Each stage keeps its own screen, so its own permission check.
    expect(journey?.tabs?.map((t) => t.screen)).toEqual([
      CHECK_IN_SCREEN,
      'WorkshopInspection',
      'WorkshopEstimate',
      'JobCardDetail',
      'WorkshopQC',
      'WorkshopDelivery',
    ])
  })

  it('drops a journey stage a role may not open and keeps the rest in order', () => {
    const journeyFor = (allowed: (screen: string) => boolean) =>
      designNavFor(allowed, () => false, ALL_GRANTS).flatMap((g) => g.items).find((i) => i.key === 'journey')
    const noEstimates = journeyFor((screen) => screen !== 'WorkshopEstimate')
    expect(noEstimates?.tabs?.map((t) => t.route)).toEqual([
      CHECK_IN_ROUTE,
      '/workshop-inspection',
      '/job-card-detail',
      '/workshop-qc',
      '/workshop-delivery',
    ])
    expect(designNavItemFor('/workshop-qc', designNavFor(() => true, () => false, ALL_GRANTS))?.key).toBe('journey')
  })

  it('points every link and tab at a registered screen on its own route', () => {
    for (const item of [
      ...ITEMS,
      ...TABS,
      { screen: CHECK_IN_SCREEN, route: CHECK_IN_ROUTE },
      { screen: APPROVALS_SCREEN, route: APPROVALS_ROUTE },
    ]) {
      expect(REGISTERED.get(item.screen), item.screen).toBe(item.route)
    }
  })

  it('opens each item on its first tab, and no route belongs to two items', () => {
    for (const item of ITEMS) if (item.tabs) expect(item.tabs[0].route, item.key).toBe(item.route)
    const owners = new Map<string, string>()
    for (const item of ITEMS) {
      for (const route of new Set([item.route, ...(item.tabs ?? []).map((t) => t.route)])) {
        expect(owners.get(route), route).toBeUndefined()
        owners.set(route, item.key)
      }
    }
  })

  it('names every link in both languages with a registered icon', () => {
    for (const item of ITEMS) {
      expect(item.ar).toMatch(/[؀-ۿ]/)
      expect(item.en).not.toMatch(/[؀-ۿ]/)
      expect(ICONS[item.icon], item.icon).toBeDefined()
    }
    for (const tab of TABS) {
      expect(tab.ar).toMatch(/[؀-ۿ]/)
      expect(tab.en).not.toMatch(/[؀-ۿ]/)
    }
  })

  it('lists each stand-in route against the item that uses it', () => {
    for (const pending of PENDING_ROUTES) {
      expect(ITEMS.find((item) => item.key === pending.key)?.route).toBe(pending.route)
    }
  })

  it('drops links a role cannot open and the groups they empty, as navFor does', () => {
    const forRole = (role: string) =>
      designNavFor((screen) => canScreen(screen, role), (screen) => featureOff(screen), mayOf(role))
    const owner = forRole('owner').flatMap((g) => g.items.map((i) => i.key))
    const technician = forRole('technician').flatMap((g) => g.items.map((i) => i.key))
    expect(owner).toHaveLength(ITEMS.length)
    expect(technician).toContain('jobs')
    expect(technician).not.toContain('invoices')
    expect(technician).not.toContain('settings')
    expect(forRole('customer')).toEqual([])
  })

  it('keeps an item whose own page is denied when one of its tabs is allowed', () => {
    const scheduleFor = (role: string) =>
      designNavFor((screen) => canScreen(screen, role), (screen) => featureOff(screen), mayOf(role))
        .flatMap((g) => g.items)
        .find((i) => i.key === 'schedule')
    // `parts` may open Technicians & bays but not the technician schedule.
    expect(canScreen('TechnicianSchedule', 'parts')).toBe(false)
    expect(canScreen('Floor-Board', 'parts')).toBe(true)
    const schedule = scheduleFor('parts')
    expect(schedule?.route).toBe('/floor-board')
    expect(schedule?.screen).toBe('Floor-Board')
    expect(schedule?.tabs?.map((t) => t.route)).toEqual(['/floor-board'])
    expect(designNavItemFor('/floor-board', designNavFor((s) => canScreen(s, 'parts'), () => false, mayOf('parts')))?.key).toBe('schedule')
  })

  it('never takes away a destination a role may open', () => {
    for (const role of ['owner', 'manager', 'advisor', 'technician', 'parts', 'accountant', 'callcenter', 'frontdesk']) {
      const seen = new Set(
        designNavFor((s) => canScreen(s, role), () => false, mayOf(role)).flatMap((g) =>
          g.items.flatMap((i) => [i.screen, ...(i.tabs ?? []).map((t) => t.screen)])
        )
      )
      const needs = new Map(TABS.map((t) => [t.screen, t.alsoNeeds ?? []]))
      for (const screen of [...ITEMS.map((i) => i.screen), ...TABS.map((t) => t.screen)]) {
        /* A page that needs more grants than its own screen is not a
         * destination without them: it opens on a refusal. */
        if (!(needs.get(screen) ?? []).every((mod) => can(mod, 'v', role))) continue
        if (canScreen(screen, role)) expect(seen.has(screen), `${role} ${screen}`).toBe(true)
      }
    }
  })

  it('drops tabs a role cannot open', () => {
    const onlyInvoices = designNavFor((screen) => screen !== 'Receipts', () => false, ALL_GRANTS)
    const invoices = onlyInvoices.flatMap((g) => g.items).find((i) => i.key === 'invoices')
    expect(invoices?.tabs?.map((t) => t.route)).toEqual(['/invoices', '/payments'])
  })

  it('drops links whose feature the tenant switched off', () => {
    const keys = designNavFor(() => true, (screen) => screen === 'Inventory', ALL_GRANTS).flatMap((g) => g.items.map((i) => i.key))
    expect(keys).not.toContain('inventory')
    expect(keys).toContain('jobs')
  })

  it('resolves a nested path to the nav item that owns it', () => {
    expect(designNavItemFor('/job-cards')?.key).toBe('jobs')
    expect(designNavItemFor('/job-cards/JC-1042')?.key).toBe('jobs')
    expect(designNavItemFor('/job-cardsx')).toBeUndefined()
    expect(designNavItemFor('/nowhere')).toBeUndefined()
    expect(designNavItemFor('/payments')?.key).toBe('invoices')
    expect(designNavItemFor('/call-center/logs')?.key).toBe('callCenter')
  })

  it('finds the tab a path is on and tells nav roots from records', () => {
    const callCenter = ITEMS.find((i) => i.key === 'callCenter')!
    expect(designNavTabFor(callCenter, '/call-center/logs')?.route).toBe('/call-center/logs')
    expect(designNavTabFor(callCenter, '/call-center')?.route).toBe('/call-center')
    expect(isDesignNavRoot('/payments')).toBe(true)
    expect(isDesignNavRoot('/job-cards/JC-1042')).toBe(false)
  })

  it('matches a menu search against names and folded-in tabs', () => {
    const invoices = ITEMS.find((i) => i.key === 'invoices')!
    expect(designNavMatches(invoices, '')).toBe(true)
    expect(designNavMatches(invoices, 'receipts')).toBe(true)
    expect(designNavMatches(invoices, 'الإيصالات')).toBe(true)
    expect(designNavMatches(invoices, 'campaign')).toBe(false)
  })

  it('reaches each daily screen from a tab of an existing link, never a new link', () => {
    const owner = (route: string) => ITEMS.find((i) => i.tabs?.some((t) => t.route === route))?.key
    expect(owner('/expenses-management')).toBe('expenses')
    expect(owner('/reception-queue')).toBe('appointments')
    expect(owner('/estimates')).toBe('jobs')
    expect(owner('/procurement-portal/requisitions')).toBe('purchasing')
    expect(owner('/hr-reports')).toBe('reports')
    expect(owner('/workshop-qc')).toBe('journey')
  })

  it('gives Blocked work a workshop link of its own, for the roles that can open it and no other', () => {
    const blocked = DESIGN_NAV.find((g) => g.key === 'workshop')?.items.find((i) => i.route === '/blocked-work')
    expect(blocked).toMatchObject({ en: 'Blocked work', ar: 'الأعمال المتوقفة', screen: 'Blocked-Work' })
    for (const role of ['owner', 'manager', 'advisor', 'technician', 'parts', 'hr', 'procurement', 'accountant']) {
      expect(navOf(role).some((i) => i.key === 'blocked'), role).toBe(canScreen('Blocked-Work', role))
    }
    expect(navOf('hr').some((i) => i.key === 'blocked')).toBe(false)
  })

  const navOf = (role: string) =>
    designNavFor((s) => canScreen(s, role), () => false, mayOf(role)).flatMap((g) => g.items)

  it('opens the job journey on Quality check for QC, and on Check-in for everyone who edits a card', () => {
    const qc = navOf('qc').find((i) => i.key === 'journey')
    expect(qc).toMatchObject({ en: 'Quality check', ar: 'فحص الجودة', route: '/workshop-qc', screen: 'WorkshopQC' })
    expect(qc?.tabs?.map((t) => t.route)).toContain('/job-card-detail')
    for (const role of ['owner', 'manager', 'advisor']) {
      expect(navOf(role).find((i) => i.key === 'journey')?.route, role).toBe(CHECK_IN_ROUTE)
    }
  })

  it('offers no report tab whose figures the role cannot read', () => {
    const reports = (role: string) => navOf(role).find((i) => i.key === 'reports')?.tabs?.map((t) => t.screen) ?? []
    for (const role of ['qc', 'hr']) {
      for (const screen of ['OperationalReports', 'InventoryReports', 'CustomReports']) {
        expect(canScreen(screen, role), `${role} ${screen}`).toBe(true)
        expect(reports(role), role).not.toContain(screen)
      }
    }
    expect(reports('hr')).toContain('HRReports')
    expect(reports('owner')).toEqual(TABS.filter((t) => ITEMS.find((i) => i.key === 'reports')?.tabs?.includes(t)).map((t) => t.screen))
  })

  it('gives Estimates and Quotations different names in both languages', () => {
    const named = (route: string) => TABS.find((t) => t.route === route)!
    expect(named('/quotes').ar).toBe('عروض قبل الاستلام')
    expect(named('/estimates').ar).not.toBe(named('/quotes').ar)
    expect(named('/estimates').en).not.toBe(named('/quotes').en)
  })
})
