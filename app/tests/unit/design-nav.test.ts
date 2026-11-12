import { describe, expect, it } from 'vitest'
import { canScreen, featureOff } from '@/data/rbac'
import { NAV } from '@/data/generated/nav'
import { SCREENS } from '@/data/generated/screens'
import { SPEC_SCREENS } from '@/data/generated/spec-screens'
import {
  CHECK_IN_ROUTE,
  CHECK_IN_SCREEN,
  DESIGN_NAV,
  PENDING_ROUTES,
  designNavFor,
  designNavItemFor,
} from '@/data/design-nav'
import { ICONS } from '@/components/ui/icon-registry'

/** The route each registry screen name is served at, from every list the
 *  router builds from. */
const REGISTERED = new Map<string, string>()
for (const s of SCREENS) REGISTERED.set(s.name, s.route)
for (const s of SPEC_SCREENS) if (!REGISTERED.has(s.name)) REGISTERED.set(s.name, s.route)
for (const g of NAV) for (const i of g.items) if (i.screen && i.route && !REGISTERED.has(i.screen)) REGISTERED.set(i.screen, i.route)

const ITEMS = DESIGN_NAV.flatMap((g) => g.items)

describe('design nav', () => {
  it('draws the canvas: three groups, six · seven · seven links', () => {
    expect(DESIGN_NAV.map((g) => [g.key, g.items.length])).toEqual([
      ['operations', 6],
      ['business', 7],
      ['more', 7],
    ])
  })

  it('points every link at a registered screen on its own route', () => {
    for (const item of [...ITEMS, { screen: CHECK_IN_SCREEN, route: CHECK_IN_ROUTE }]) {
      expect(REGISTERED.get(item.screen), item.screen).toBe(item.route)
    }
  })

  it('names every link in both languages with a registered icon', () => {
    for (const item of ITEMS) {
      expect(item.ar).toMatch(/[؀-ۿ]/)
      expect(item.en).not.toMatch(/[؀-ۿ]/)
      expect(ICONS[item.icon], item.icon).toBeDefined()
    }
  })

  it('lists each stand-in route against the item that uses it', () => {
    for (const pending of PENDING_ROUTES) {
      expect(ITEMS.find((item) => item.key === pending.key)?.route).toBe(pending.route)
    }
  })

  it('drops links a role cannot open and the groups they empty, as navFor does', () => {
    const forRole = (role: string) =>
      designNavFor((screen) => canScreen(screen, role), (screen) => featureOff(screen))
    const owner = forRole('owner').flatMap((g) => g.items.map((i) => i.key))
    const technician = forRole('technician').flatMap((g) => g.items.map((i) => i.key))
    expect(owner).toHaveLength(ITEMS.length)
    expect(technician).toContain('jobs')
    expect(technician).not.toContain('invoices')
    expect(technician).not.toContain('settings')
    expect(forRole('customer')).toEqual([])
  })

  it('drops links whose feature the tenant switched off', () => {
    const keys = designNavFor(() => true, (screen) => screen === 'Inventory').flatMap((g) => g.items.map((i) => i.key))
    expect(keys).not.toContain('inventory')
    expect(keys).toContain('jobs')
  })

  it('resolves a nested path to the nav item that owns it', () => {
    expect(designNavItemFor('/job-cards')?.key).toBe('jobs')
    expect(designNavItemFor('/job-cards/JC-1042')?.key).toBe('jobs')
    expect(designNavItemFor('/job-cardsx')).toBeUndefined()
    expect(designNavItemFor('/nowhere')).toBeUndefined()
  })
})
