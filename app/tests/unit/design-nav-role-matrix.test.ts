import { describe, expect, it } from 'vitest'
import { PERMS, ROLES, SCREEN_ALSO_VIEWS, SCREEN_MODULE, SCREEN_ROLES, can, canScreen } from '@/data/rbac'
import { DESIGN_NAV, designNavFor } from '@/data/design-nav'

/** Audit RM1/RA1/RD1/RQ1/RP1/RH1/RAC1: every role's sidebar, built from the
 *  shipped PERMS, must show a link or tab exactly when the matrix gives that
 *  role the view right (`v`) on the module that screen is gated by. */
const mayView = (role: string, screen: string): boolean => {
  const mod = SCREEN_MODULE[screen]
  const only = SCREEN_ROLES[screen]
  if (only && !only.includes(role)) return false
  if (!mod || !(PERMS[mod]?.[role] ?? '').includes('v')) return false
  const also = SCREEN_ALSO_VIEWS[screen]
  if (also && !(PERMS[also]?.[role] ?? '').includes('v')) return false
  return (NEEDS.get(screen) ?? []).every((need) => (PERMS[need]?.[role] ?? '').includes('v'))
}

/** The modules a tab's page reads besides its own: without every one of them
 *  the page opens on a refusal, so the tab must be absent. */
const NEEDS = new Map(
  DESIGN_NAV.flatMap((g) => g.items.flatMap((i) => i.tabs ?? [])).map((t) => [t.screen, t.alsoNeeds ?? []] as const),
)

const ALL_SCREENS = DESIGN_NAV.flatMap((g) =>
  g.items.flatMap((i) => [i.screen, ...(i.tabs ?? []).map((t) => t.screen)]),
)

describe('sidebar against the role matrix', () => {
  it('maps Departments to the departments module, not hr', () => {
    expect(SCREEN_MODULE.Departments).toBe('departments')
  })

  for (const role of ROLES.map((r) => r.id)) {
    it(`${role}: shows exactly the screens the matrix allows`, () => {
      const groups = designNavFor(
        (screen) => canScreen(screen, role),
        () => false,
        (module, action) => can(module, action, role),
      )
      const shown = new Set(groups.flatMap((g) => g.items.flatMap((i) => (i.tabs?.length ? i.tabs.map((t) => t.screen) : [i.screen]))))
      for (const group of groups)
        for (const item of group.items) {
          expect(mayView(role, item.screen), `${role} sees ${item.en} but may not open ${item.screen}`).toBe(true)
          for (const tab of item.tabs ?? [])
            expect(mayView(role, tab.screen), `${role} sees tab ${tab.en} of ${item.en} but may not open ${tab.screen}`).toBe(true)
        }
      for (const screen of ALL_SCREENS) {
        if (!mayView(role, screen) || roleIsPortalOnly(role)) continue
        expect(shown.has(screen), `${role} may open ${screen} but it is not in the sidebar`).toBe(true)
      }
    })
  }
})

/** A self-service role (customer) reaches only the portal surface, whatever the matrix says. */
function roleIsPortalOnly(role: string): boolean {
  return ALL_SCREENS.every((s) => !canScreen(s, role))
}
