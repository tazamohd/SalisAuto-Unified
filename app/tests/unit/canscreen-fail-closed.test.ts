/** S3-2: `canScreen` fails closed.
 *
 *  Before this sprint a screen with no `SCREEN_MODULE` entry returned `true`
 *  for any signed-in role — 170 routes rode that default, Role-Management and
 *  General-Ledger among them. Now an unmapped screen is refused outright
 *  unless it is one of the enumerated design-reference pages, and even those
 *  are staff-only: `self` and `external` principals are turned away, because
 *  RBACSpec renders the entire permission matrix and a customer or supplier
 *  has no business reading it. Loosening that is a one-line change to the
 *  scope check — a decision, not an accident.
 */
import { describe, expect, it } from 'vitest'
import { canScreen, SIGNED_IN_ONLY } from '../../src/data/rbac'
import { ROLES } from '../../src/data/generated/rbac'

const ALL_ROLES = ROLES.map((r) => r.id)
const STAFF_SCOPED = ALL_ROLES.filter((r) => !['customer', 'supplier', 'fleet_manager', 'insurer_assessor'].includes(r))

describe('canScreen fails closed for unmapped screens', () => {
  it('refuses a screen nobody mapped, for every role', () => {
    for (const role of ALL_ROLES) {
      expect(canScreen('Screen-That-Does-Not-Exist', role), role).toBe(false)
    }
  })

  it('keeps the reference pages open to staff scopes only', () => {
    for (const screen of ['RBACSpec', 'Index', 'UI.TableView']) {
      for (const role of STAFF_SCOPED) {
        expect(canScreen(screen, role), `${screen} for ${role}`).toBe(true)
      }
      // self (customer) and external (supplier) are refused — RBACSpec shows
      // the whole permission matrix.
      expect(canScreen(screen, 'customer'), screen).toBe(false)
      expect(canScreen(screen, 'supplier'), screen).toBe(false)
    }
  })

  it('the allowlist is exactly the 28 design-reference pages', () => {
    expect(SIGNED_IN_ONLY).toHaveLength(28)
    expect(SIGNED_IN_ONLY).toContain('RBACSpec')
    expect(SIGNED_IN_ONLY.filter((s) => s.startsWith('UI.'))).toHaveLength(25)
  })

  it('leaves mapped-screen behaviour alone', () => {
    // Owner-only screens stay owner-only; module gates stay module gates.
    expect(canScreen('Backup', 'owner')).toBe(true)
    expect(canScreen('Backup', 'manager')).toBe(false)
    expect(canScreen('CustomerPortal', 'customer')).toBe(true)
  })
})
