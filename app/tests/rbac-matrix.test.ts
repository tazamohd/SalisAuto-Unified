import { describe, expect, it } from 'vitest'
import {
  can,
  canScreen,
  navFor,
  fieldHidden,
  approvalLimit,
  canApprove,
  destinationFor,
  roleMeta,
  isRoleId,
  ROLES,
  PERMS,
  SCREEN_MODULE,
  RBAC_UNGATED,
  SIGNED_IN_ONLY,
  FIELD_RULES,
  SOD,
} from '../src/data/rbac'
import type { Action, RoleId } from '../src/data/types'
import { REGISTRY } from '../src/data/generated/master-registry'

const ALL_ROLE_IDS: RoleId[] = [
  'owner', 'superadmin', 'manager', 'advisor', 'technician', 'qc',
  'parts', 'accountant', 'hr', 'frontdesk', 'callcenter', 'procurement',
  'supplier', 'customer', 'fleet_manager', 'insurer_assessor', 'test',
]

const ALL_MODULES = [
  'dashboard', 'jobcards', 'appointments', 'estimates', 'customers',
  'vehicles', 'inventory', 'procurement', 'invoices', 'payments',
  'accounting', 'hr', 'technicians', 'crm', 'callcenter', 'reports',
  'approvals', 'kiosk', 'execreports', 'portaltech', 'portalcustomer',
  'portalsupplier', 'portalprocure', 'portalfleet', 'portalinsurer', 'insurance', 'ai', 'aiadmin', 'admin',
  'departments', 'settings', 'superadmin', 'audit', 'network',
  /* BLK-013 wave 2, pack AF — the compliance registers (D-072). */
  'compliance', 'quality', 'safety',
  /* ── BLK-013 pack T: time & attendance ── */
  'timeclock',
  /* ── end pack T ── */
  /* ── BLK-013 pack U ── */
  'performance',
  /* ── end pack U ── */
  /* ── OC-07: support impersonation ── */
  'impersonation',
  /* ── end OC-07 ── */
  'receiving',
  /* ── FI11: expenses, split from `accounting` (task 1.8.2) ── */
  'expenses',
  'signonbehalf',
]

const ACTIONS: Action[] = ['v', 'c', 'e', 'x', 'a']

// ---------------------------------------------------------------------------
// Data integrity
// ---------------------------------------------------------------------------

describe('RBAC data integrity', () => {
  it('defines exactly 17 roles', () => {
    expect(ROLES).toHaveLength(17)
  })

  /* 32 + BLK-013 pack T's `timeclock` + pack U's `performance` + wave 2
   * pack AF's `compliance`, `quality` and `safety` + OC-07's `impersonation`
   * + `receiving` (goods receipts, split from `procurement:e`)
   * + `expenses` (FI11, split from `accounting`, task 1.8.2)
   * + `signonbehalf` (staff recording the customer's signature with a reason).
   * MERGE HOTSPOT: a parallel pack adding its own module adds its own one
   * here too. U3 adds the fleet manager's own `portalfleet`, and the insurer assessor's own `portalinsurer`. */
  it('defines exactly 43 modules', () => {
    expect(Object.keys(PERMS)).toHaveLength(43)
  })

  it('ROLES ids match the expected list', () => {
    const ids = ROLES.map((r) => r.id)
    expect(ids).toEqual(ALL_ROLE_IDS)
  })

  it('PERMS keys match the expected module list', () => {
    expect(Object.keys(PERMS).sort()).toEqual([...ALL_MODULES].sort())
  })

  it('every role has required metadata fields', () => {
    for (const role of ROLES) {
      expect(role.id).toBeTruthy()
      expect(role.label).toBeTruthy()
      expect(role.ar).toBeTruthy()
      expect(role.icon).toBeTruthy()
      expect(role.demo).toBeDefined()
      expect(role.demo.email).toBeTruthy()
      expect(role.scope).toBeTruthy()
      expect(role.color).toBeTruthy()
      expect(typeof role.limit === 'number' || role.limit === null).toBe(true)
    }
  })

  it('permission strings contain only valid action characters (v, c, e, d, x, a)', () => {
    for (const [mod, roles] of Object.entries(PERMS)) {
      for (const [role, actions] of Object.entries(roles)) {
        for (const ch of actions) {
          expect(
            'vcedxa'.includes(ch),
            `invalid action char "${ch}" in PERMS["${mod}"]["${role}"]="${actions}"`,
          ).toBe(true)
        }
      }
    }
  })

  it('every role mentioned in PERMS is a valid role id', () => {
    const validIds = new Set(ALL_ROLE_IDS as string[])
    for (const [mod, roles] of Object.entries(PERMS)) {
      for (const role of Object.keys(roles)) {
        expect(validIds.has(role), `unknown role "${role}" in PERMS["${mod}"]`).toBe(true)
      }
    }
  })

  it('every module in SCREEN_MODULE values is a valid module', () => {
    const validModules = new Set(ALL_MODULES)
    for (const [screen, mod] of Object.entries(SCREEN_MODULE)) {
      expect(validModules.has(mod), `SCREEN_MODULE["${screen}"] = "${mod}" is not a valid module`).toBe(true)
    }
  })

  /** F-230 Tasks (BLK-004). The screen reads `crmTasks`, which the server gates
   *  on `crm:v`, so the screen is mapped to `crm` — otherwise a role without
   *  that grant opens it and gets an error state from a 403. This pins the
   *  narrowing from both sides: every role that can see it, and every role that
   *  now cannot. */
  it('gates Tasks on crm, matching the collection its read is gated on', () => {
    expect(SCREEN_MODULE['Tasks']).toBe('crm')

    for (const role of ['owner', 'superadmin', 'manager', 'advisor', 'callcenter', 'test'] as const) {
      expect(can('crm', 'v', role), `${role} should reach Tasks`).toBe(true)
    }
    for (const role of [
      'technician',
      'qc',
      'parts',
      'accountant',
      'hr',
      'frontdesk',
      'procurement',
      'supplier',
      'customer',
    ] as const) {
      expect(can('crm', 'v', role), `${role} should not reach Tasks`).toBe(false)
    }
  })
})

// ---------------------------------------------------------------------------
// can() — positive tests (granted permissions)
// ---------------------------------------------------------------------------

describe('can() — positive: each role gets exactly the granted actions', () => {
  for (const mod of ALL_MODULES) {
    for (const roleId of ALL_ROLE_IDS) {
      const granted = PERMS[mod]?.[roleId] ?? ''
      if (!granted) continue
      for (const action of ACTIONS) {
        if (granted.includes(action)) {
          it(`${roleId} CAN ${action} on ${mod}`, () => {
            expect(can(mod, action, roleId)).toBe(true)
          })
        }
      }
    }
  }
})

// ---------------------------------------------------------------------------
// can() — negative tests (denied permissions)
// ---------------------------------------------------------------------------

describe('can() — negative: each role is denied actions not in its grant', () => {
  for (const mod of ALL_MODULES) {
    for (const roleId of ALL_ROLE_IDS) {
      const granted = PERMS[mod]?.[roleId] ?? ''
      for (const action of ACTIONS) {
        if (!granted.includes(action)) {
          it(`${roleId} CANNOT ${action} on ${mod}`, () => {
            expect(can(mod, action, roleId)).toBe(false)
          })
        }
      }
    }
  }
})

// ---------------------------------------------------------------------------
// can() — edge cases
// ---------------------------------------------------------------------------

describe('can() — edge cases', () => {
  it('returns false for an unknown module', () => {
    expect(can('nonexistent', 'v', 'owner')).toBe(false)
  })

  it('returns false for an unknown role', () => {
    expect(can('dashboard', 'v', 'ghost')).toBe(false)
  })

  it('returns false for an unknown module and role', () => {
    expect(can('nonexistent', 'v', 'ghost')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// canScreen()
// ---------------------------------------------------------------------------

describe('canScreen()', () => {
  it('ungated screens never grant through canScreen — the router skips the gate instead', () => {
    /* S3-2 flipped canScreen to fail closed. RBAC_UNGATED routes render with
     * no <RequireAccess> at all, so canScreen's answer for them is moot at
     * runtime — but the function must no longer say "yes" for anything
     * unmapped. The six design-reference names in the list sit on the
     * SIGNED_IN_ONLY allowlist (staff scopes only); the rest are refused. */
    for (const screen of RBAC_UNGATED) {
      const allowlisted = SIGNED_IN_ONLY.includes(screen)
      for (const roleId of ALL_ROLE_IDS) {
        const staffScope = !['customer', 'supplier', 'fleet_manager', 'insurer_assessor'].includes(roleId)
        expect(
          canScreen(screen, roleId),
          `${roleId} on ungated "${screen}" (allowlisted: ${allowlisted})`,
        ).toBe(allowlisted && staffScope)
      }
    }
  })

  it('screens with no SCREEN_MODULE entry are closed to every role (S3-2)', () => {
    for (const roleId of ALL_ROLE_IDS) {
      expect(canScreen('CompletelyMadeUpScreen', roleId), roleId).toBe(false)
    }
  })

  it('gated screens follow module view permission', () => {
    const samples: [string, string, boolean][] = [
      ['Dashboard', 'owner', true],
      ['Dashboard', 'customer', false],
      ['JobCards', 'advisor', true],
      ['JobCards', 'supplier', false],
      ['Appointments', 'frontdesk', true],
      ['Appointments', 'qc', false],
      ['ExecutiveReports', 'owner', true],
      ['ExecutiveReports', 'technician', false],
      ['TechnicianPortal', 'technician', true],
      ['TechnicianPortal', 'customer', false],
      ['CustomerPortal', 'customer', true],
      ['CustomerPortal', 'technician', false],
      ['SupplierPortal', 'supplier', true],
      ['SupplierPortal', 'advisor', false],
      ['ProcurementPortal', 'procurement', true],
      ['ProcurementPortal', 'hr', false],
      ['AuditLog', 'accountant', true],
      ['AuditLog', 'advisor', false],
      ['Organizations', 'superadmin', true],
      ['Organizations', 'technician', false],
      ['Settings', 'owner', true],
      ['Settings', 'advisor', false],
    ]
    for (const [screen, role, expected] of samples) {
      expect(
        canScreen(screen, role),
        `canScreen("${screen}", "${role}") should be ${expected}`,
      ).toBe(expected)
    }
  })

  it('every registered screen has a module or is named ungated — none is open by omission', () => {
    // Batch 9 (UX6): 190 screens had neither, and `canScreen` opens a screen
    // with no module, so any signed-in role — a customer included — could
    // reach /general-ledger. Omission is not a decision; this pins that there
    // is none left.
    const unclassified = REGISTRY.map((e) => e.name).filter(
      (name) => !SCREEN_MODULE[name] && !RBAC_UNGATED.includes(name),
    )
    expect(unclassified).toEqual([])
  })

  it('feature-map screens follow the module of the data they read', () => {
    const samples: [string, string, boolean][] = [
      ['General-Ledger', 'accountant', true],
      ['General-Ledger', 'customer', false],
      ['General-Ledger', 'technician', false],
      ['Client-Portal-Dashboard', 'customer', true],
      ['Client-Portal-Dashboard', 'technician', false],
      ['Technician-Portal-Time-Clock', 'technician', true],
      ['Technician-Portal-Time-Clock', 'customer', false],
      ['CustomerApp.Home', 'customer', true],
      ['CustomerApp.Home', 'supplier', false],
      ['PartsNetwork.Requests', 'parts', true],
      ['PartsNetwork.Requests', 'customer', false],
      ['Purchase-Agent-Orders', 'procurement', true],
      ['Purchase-Agent-Orders', 'frontdesk', false],
      ['Security-Settings', 'owner', true],
      ['Security-Settings', 'advisor', false],
    ]
    for (const [screen, role, expected] of samples) {
      expect(canScreen(screen, role), `canScreen("${screen}", "${role}")`).toBe(expected)
    }
  })

  it('all SCREEN_MODULE entries map to a module with at least one role that can view', () => {
    for (const [screen, mod] of Object.entries(SCREEN_MODULE)) {
      const anyCanView = ALL_ROLE_IDS.some((r) => can(mod, 'v', r))
      expect(anyCanView, `no role can view module "${mod}" (screen "${screen}")`).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------
// navFor()
// ---------------------------------------------------------------------------

describe('navFor()', () => {
  it('returns non-empty nav for every role', () => {
    /* The fleet manager signs in to the fleet portal, whose own shell carries
     * its three tabs; the staff sidebar has nothing for an external payer. */
    for (const roleId of ALL_ROLE_IDS.filter((role) => role !== 'fleet_manager' && role !== 'insurer_assessor')) {
      const nav = navFor(roleId)
      expect(nav.length, `${roleId} nav should not be empty`).toBeGreaterThan(0)
    }
    expect(navFor('fleet_manager')).toEqual([])
    expect(navFor('insurer_assessor')).toEqual([])
  })

  it('every item in the filtered nav is viewable by that role', () => {
    for (const roleId of ALL_ROLE_IDS) {
      const nav = navFor(roleId)
      for (const group of nav) {
        for (const item of group.items) {
          if (item.screen) {
            expect(
              canScreen(item.screen, roleId),
              `${roleId} nav has "${item.screen}" but canScreen is false`,
            ).toBe(true)
          }
        }
      }
    }
  })

  it('no empty groups in the result', () => {
    for (const roleId of ALL_ROLE_IDS) {
      const nav = navFor(roleId)
      for (const group of nav) {
        expect(group.items.length, `${roleId} nav group "${group.label}" is empty`).toBeGreaterThan(0)
      }
    }
  })

  it('owner sees the most nav groups', () => {
    const ownerGroups = navFor('owner').length
    for (const roleId of ALL_ROLE_IDS) {
      if (roleId === 'owner') continue
      expect(navFor(roleId).length).toBeLessThanOrEqual(ownerGroups)
    }
  })

  it('customer gets a minimal nav (no operational modules)', () => {
    const customerNav = navFor('customer')
    const labels = customerNav.flatMap((g) => g.items.map((i) => i.screen).filter(Boolean))
    expect(labels).not.toContain('JobCards')
    expect(labels).not.toContain('Invoices')
    expect(labels).not.toContain('Inventory')
  })
})

// ---------------------------------------------------------------------------
// fieldHidden()
// ---------------------------------------------------------------------------

describe('fieldHidden()', () => {
  it('each FIELD_RULES entry hides for the listed roles', () => {
    for (const rule of FIELD_RULES) {
      for (const hiddenRole of rule.hidden) {
        expect(
          fieldHidden(rule.field, hiddenRole),
          `"${rule.field}" should be hidden from ${hiddenRole}`,
        ).toBe(true)
      }
    }
  })

  it('each FIELD_RULES entry is visible to roles NOT in hidden list', () => {
    for (const rule of FIELD_RULES) {
      const hiddenSet = new Set(rule.hidden)
      for (const roleId of ALL_ROLE_IDS) {
        if (!hiddenSet.has(roleId)) {
          expect(
            fieldHidden(rule.field, roleId),
            `"${rule.field}" should be visible to ${roleId}`,
          ).toBe(false)
        }
      }
    }
  })

  it('unknown field is visible to all', () => {
    for (const roleId of ALL_ROLE_IDS) {
      expect(fieldHidden('totally made up field', roleId)).toBe(false)
    }
  })

  it('Employee salary is hidden from 10 roles, visible to owner/accountant/hr/superadmin and the test account', () => {
    /* The redaction list names the roles a field is hidden *from*, so a role it
     * never names sees the value. `test` is not on any of the seven lists,
     * deliberately: an account that exists to check what a screen renders is
     * useless if the screens redact for it. */
    const visible = ['owner', 'accountant', 'hr', 'superadmin', 'test']
    const hidden = ALL_ROLE_IDS.filter((r) => !visible.includes(r))
    for (const r of visible) {
      expect(fieldHidden('Employee salary', r), `should be visible to ${r}`).toBe(false)
    }
    for (const r of hidden) {
      expect(fieldHidden('Employee salary', r), `should be hidden from ${r}`).toBe(true)
    }
  })

  it('Bank account details is the most restricted field', () => {
    const bankRule = FIELD_RULES.find((r) => r.field === 'Bank account details')!
    expect(bankRule.hidden.length).toBe(12)
    expect(bankRule.hidden).not.toContain('owner')
    expect(bankRule.hidden).not.toContain('manager')
    expect(bankRule.hidden).not.toContain('accountant')
    expect(bankRule.hidden).not.toContain('superadmin')
  })
})

// ---------------------------------------------------------------------------
// approvalLimit() and canApprove()
// ---------------------------------------------------------------------------

describe('approvalLimit()', () => {
  const EXPECTED_LIMITS: Record<string, number | null> = {
    owner: null,
    superadmin: null,
    manager: 50_000,
    advisor: 5_000,
    technician: 0,
    qc: 0,
    parts: 10_000,
    accountant: 25_000,
    hr: 15_000,
    frontdesk: 0,
    callcenter: 0,
    procurement: 20_000,
    supplier: 0,
    customer: 0,
  }

  for (const [roleId, expected] of Object.entries(EXPECTED_LIMITS)) {
    it(`${roleId} has limit ${expected === null ? 'unlimited' : expected}`, () => {
      expect(approvalLimit(roleId)).toBe(expected)
    })
  }
})

describe('canApprove()', () => {
  it('owner can approve any amount (unlimited)', () => {
    expect(canApprove('owner')).toBe(true)
    expect(canApprove('owner', 999_999_999)).toBe(true)
  })

  it('superadmin cannot approve business documents (platform admin only)', () => {
    expect(canApprove('superadmin')).toBe(false)
    expect(canApprove('superadmin', 999_999_999)).toBe(false)
  })

  it('manager can approve up to 50,000 SAR', () => {
    expect(canApprove('manager')).toBe(true)
    expect(canApprove('manager', 50_000)).toBe(true)
    expect(canApprove('manager', 50_001)).toBe(false)
  })

  it('advisor can approve up to 5,000 SAR', () => {
    expect(canApprove('advisor')).toBe(true)
    expect(canApprove('advisor', 5_000)).toBe(true)
    expect(canApprove('advisor', 5_001)).toBe(false)
  })

  it('technician cannot approve at all (limit 0)', () => {
    expect(canApprove('technician')).toBe(false)
    expect(canApprove('technician', 0)).toBe(false)
    expect(canApprove('technician', 1)).toBe(false)
  })

  it('qc cannot approve at all (limit 0)', () => {
    expect(canApprove('qc')).toBe(false)
  })

  it('parts can approve up to 10,000 SAR', () => {
    expect(canApprove('parts', 10_000)).toBe(true)
    expect(canApprove('parts', 10_001)).toBe(false)
  })

  it('accountant can approve up to 25,000 SAR', () => {
    expect(canApprove('accountant', 25_000)).toBe(true)
    expect(canApprove('accountant', 25_001)).toBe(false)
  })

  it('procurement can approve up to 20,000 SAR', () => {
    expect(canApprove('procurement', 20_000)).toBe(true)
    expect(canApprove('procurement', 20_001)).toBe(false)
  })

  it('hr can approve up to 15,000 SAR', () => {
    expect(canApprove('hr', 15_000)).toBe(true)
    expect(canApprove('hr', 15_001)).toBe(false)
  })

  it('customer cannot approve', () => {
    expect(canApprove('customer')).toBe(false)
  })

  it('supplier cannot approve', () => {
    expect(canApprove('supplier')).toBe(false)
  })

  it('frontdesk cannot approve', () => {
    expect(canApprove('frontdesk')).toBe(false)
  })

  it('callcenter cannot approve', () => {
    expect(canApprove('callcenter')).toBe(false)
  })

  it('canApprove without amount is true for roles with non-zero limit and approve action', () => {
    const nonZeroLimitRoles = ALL_ROLE_IDS.filter((r) => approvalLimit(r) !== 0 && can('approvals', 'a', r))
    for (const r of nonZeroLimitRoles) {
      expect(canApprove(r), `canApprove("${r}") without amount`).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------
// destinationFor()
// ---------------------------------------------------------------------------

describe('destinationFor()', () => {
  const EXPECTED: Record<string, string> = {
    owner: '/dashboard',
    superadmin: '/super-admin',
    manager: '/dashboard',
    advisor: '/dashboard',
    technician: '/technician-portal',
    qc: '/dashboard',
    parts: '/dashboard',
    accountant: '/dashboard',
    hr: '/dashboard',
    frontdesk: '/dashboard',
    callcenter: '/call-center',
    procurement: '/procurement-portal',
    supplier: '/supplier-portal',
    customer: '/customer-portal',
  }

  for (const [roleId, dest] of Object.entries(EXPECTED)) {
    it(`${roleId} lands at ${dest}`, () => {
      expect(destinationFor(roleId)).toBe(dest)
    })
  }

  it('unknown role defaults to /dashboard', () => {
    expect(destinationFor('ghost')).toBe('/dashboard')
  })
})

// ---------------------------------------------------------------------------
// roleMeta()
// ---------------------------------------------------------------------------

describe('roleMeta()', () => {
  it('returns correct metadata for each role', () => {
    for (const role of ROLES) {
      const meta = roleMeta(role.id)
      expect(meta.id).toBe(role.id)
      expect(meta.label).toBe(role.label)
      expect(meta.scope).toBe(role.scope)
      expect(meta.limit).toBe(role.limit)
    }
  })

  it('falls back to UNKNOWN_ROLE for unknown id (fail closed)', () => {
    const meta = roleMeta('nonexistent')
    expect(meta.id).toBe('unknown')
  })
})

// ---------------------------------------------------------------------------
// isRoleId()
// ---------------------------------------------------------------------------

describe('isRoleId()', () => {
  it('returns true for all valid role ids', () => {
    for (const roleId of ALL_ROLE_IDS) {
      expect(isRoleId(roleId)).toBe(true)
    }
  })

  it('returns false for invalid strings', () => {
    expect(isRoleId('ghost')).toBe(false)
    expect(isRoleId('')).toBe(false)
    expect(isRoleId('OWNER')).toBe(false)
  })

  it('returns false for null and undefined', () => {
    expect(isRoleId(null)).toBe(false)
    expect(isRoleId(undefined)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// SOD rules
// ---------------------------------------------------------------------------

describe('SOD (Separation of Duties)', () => {
  it('defines exactly 6 rules', () => {
    expect(SOD).toHaveLength(6)
  })

  it('every rule has duty pair and risk level', () => {
    for (const rule of SOD) {
      expect(rule.a).toBeTruthy()
      expect(rule.b).toBeTruthy()
      expect(['high', 'medium', 'low']).toContain(rule.risk)
      expect(rule.ar).toHaveLength(2)
    }
  })

  it('4 high-risk and 2 medium-risk rules', () => {
    const high = SOD.filter((r) => r.risk === 'high')
    const medium = SOD.filter((r) => r.risk === 'medium')
    expect(high).toHaveLength(4)
    expect(medium).toHaveLength(2)
  })

  it('duty pairs are distinct (a !== b)', () => {
    for (const rule of SOD) {
      expect(rule.a).not.toBe(rule.b)
    }
  })
})

// ---------------------------------------------------------------------------
// No role inheritance — flat matrix
// ---------------------------------------------------------------------------

describe('no role inheritance', () => {
  it('roles with fewer privileges do NOT inherit from broader roles', () => {
    expect(can('admin', 'c', 'manager')).toBe(false)
    expect(can('admin', 'c', 'owner')).toBe(true)

    expect(can('settings', 'c', 'manager')).toBe(false)
    expect(can('settings', 'c', 'owner')).toBe(true)

    expect(can('accounting', 'c', 'manager')).toBe(false)
    expect(can('accounting', 'c', 'accountant')).toBe(true)
  })

  it('technician does NOT inherit advisor permissions', () => {
    expect(can('jobcards', 'c', 'advisor')).toBe(true)
    expect(can('jobcards', 'c', 'technician')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Specific high-value permission assertions
// ---------------------------------------------------------------------------

describe('critical permission boundaries', () => {
  it('only owner, superadmin and the test account can fully administer admin module', () => {
    for (const action of ['c', 'e', 'x'] as Action[]) {
      for (const roleId of ALL_ROLE_IDS) {
        if (roleId === 'owner' || roleId === 'superadmin' || roleId === 'test') {
          expect(can('admin', action, roleId), `${roleId} should ${action} admin`).toBe(true)
        } else {
          expect(can('admin', action, roleId), `${roleId} should not ${action} admin`).toBe(false)
        }
      }
    }
  })

  it('only owner and superadmin can fully administer settings module', () => {
    for (const action of ['c', 'x', 'a'] as Action[]) {
      expect(can('settings', action, 'owner')).toBe(true)
      expect(can('settings', action, 'superadmin')).toBe(true)
      expect(can('settings', action, 'manager')).toBe(false)
    }
  })

  it('external roles (supplier, customer) have minimal access', () => {
    const external = ['supplier', 'customer'] as const
    for (const role of external) {
      let totalActions = 0
      for (const mod of ALL_MODULES) {
        const grant = PERMS[mod]?.[role] ?? ''
        totalActions += grant.length
      }
      expect(totalActions, `${role} should have very few actions`).toBeLessThan(15)
    }
  })

  it('technician can only delete on portaltech (own portal)', () => {
    for (const mod of ALL_MODULES) {
      if (mod === 'portaltech') {
        expect(can(mod, 'x', 'technician')).toBe(true)
      } else {
        expect(can(mod, 'x', 'technician'), `technician should not delete ${mod}`).toBe(false)
      }
    }
  })

  it('customer holds exactly the modules its portal reads, and nothing more', () => {
    /* `portalcustomer` is the portal itself. The other five are the collections
     * `CustomerPortal` and `CustomerPortal.Booking` fetch — vehicles,
     * appointments, invoices, jobs (and the service catalogue, also `jobcards`)
     * and estimates. Until these grants existed each of those reads answered
     * 403 and the portal rendered error alerts to the only audience it has.
     *
     * The grant says which module, never which rows: `drizzle/0014`'s `r_self`
     * policies are what keep a customer to their own, and `canScreen` is what
     * keeps them off the workshop's screens for the same modules. Adding a
     * module here without checking both is how this becomes a leak. */
    const expected = new Set([
      'portalcustomer',
      'vehicles',
      'appointments',
      'invoices',
      'jobcards',
      'estimates',
    ])
    for (const mod of ALL_MODULES) {
      const grant = PERMS[mod]?.['customer'] ?? ''
      if (grant) {
        expect(expected.has(mod), `customer has unexpected access to "${mod}"`).toBe(true)
      }
    }
    /* Read-only on every operational module but for the two things the
     * portal creates: a booking, and the customer's own car (`vehicles: c` —
     * the row is theirs by construction, see the grant's note in the
     * contract). Never an edit or a delete there: the garage corrects a plate
     * or a VIN, since its records hang off them. The portal module itself
     * carries `c` and `e` since BLK-013 wave 2 (pack AE): the customer rates
     * their own finished job, writes to the service desk and edits their own
     * phone and preferences. No collection route is gated on `portalcustomer`
     * — only `server/src/routes/portal.ts`, which also requires the `self`
     * scope and whose rows `r_self` narrows — so these letters reach nothing
     * but the customer's own records. Still no `d` and no `a` anywhere. */
    for (const mod of expected) {
      const grant = PERMS[mod]?.['customer'] ?? ''
      expect(grant, `customer grant on "${mod}"`).not.toBe('')
      const writes = [...grant].filter((letter) => 'ceda'.includes(letter))
      expect(writes, `customer write actions on "${mod}"`).toEqual(
        mod === 'appointments' || mod === 'vehicles' ? ['c'] : mod === 'portalcustomer' ? ['c', 'e'] : [],
      )
    }
  })

  it('audit module is limited to owner, manager, accountant, superadmin — and the test account', () => {
    const auditRoles = Object.keys(PERMS['audit']!)
    /* `test` reads the audit log because reading it is part of what the account
     * is for: the log is where its own activity shows up. */
    expect(auditRoles.sort()).toEqual(['accountant', 'manager', 'owner', 'superadmin', 'test'])
  })
})

// ---------------------------------------------------------------------------
// Client ↔ server data consistency is covered by
// server/tests/rbac-parity.test.ts, which compares this same client file
// (app/src/data/generated/rbac.ts) against the canonical @salis/contract
// PERMS/ROLES/SOD/FIELD_RULES the server actually enforces with — the real
// second source of truth. A "client ↔ server" block here used to import
// server/src/auth/rbac-data.ts, a duplicated, buggy copy of the permission
// engine deleted in 694845f ("Remove the dead server RBAC copy that dropped
// the delete action") specifically because it could drift from the real
// one; keeping a test pointed at its corpse would just reintroduce the
// two-copies risk that commit removed. There is nothing left for this file
// to compare against that server/tests/rbac-parity.test.ts doesn't already
// check from the correct source.
// ---------------------------------------------------------------------------
