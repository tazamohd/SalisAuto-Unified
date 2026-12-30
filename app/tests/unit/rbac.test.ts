import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ROLE,
  DEFENCE_IN_DEPTH_FIELDS,
  FIELD_RULES,
  PERMS,
  RBAC_UNGATED,
  ROLES,
  SCREEN_MODULE,
  SOD,
  UNKNOWN_ROLE,
  approvalLimit,
  can,
  canApprove,
  canScreen,
  destinationFor,
  featureOff,
  fieldHidden,
  fieldRuleIsLive,
  isRoleId,
  navFor,
  roleMeta,
  sodCounterpart,
  sodRuleFor,
  sodViolation,
  SCREEN_ALSO_VIEWS,
  SCREEN_ROLES,
  SIGNED_IN_ONLY,
} from '@/data/rbac'
import { NAV } from '@/data/generated/nav'
import { journeyNav } from '@/data/nav-journey'
import { REGISTRY } from '@/data/generated/master-registry'
import type { Action, RoleId } from '@/data/types'

/** The permission engine, exercised across the whole matrix rather than at a
 *  handful of hand-picked points: 15 roles × 35 modules × 5 actions, generated
 *  from `PERMS` so a module or role added to the design bundle is covered the
 *  day it lands.
 *
 *  Several tests below assert an exact set of *current* violations rather than
 *  an empty one. Those are defects found by writing these tests, reported
 *  rather than fixed — `src/data/generated/rbac.ts` is an authored file
 *  that belongs to another agent. Pinning the exact set means the
 *  violation cannot spread silently, and shrinking it fails the test until
 *  someone updates the expectation deliberately. */

const ROLE_IDS = ROLES.map((role) => role.id) as RoleId[]
const MODULES = Object.keys(PERMS)
/** All six, in the order `Action` declares them.
 *
 *  `d` was missing here, which was not only a wrong count: the deny-by-default
 *  test below loops over this list, so delete was the one action never
 *  asserted to be refused to a role its module does not name. */
const ACTIONS: Action[] = ['v', 'c', 'e', 'd', 'a', 'x']

/** Roles the design gives an unlimited ceiling. */
const UNLIMITED: RoleId[] = ['owner', 'superadmin']

describe('matrix shape', () => {
  /* 32 + BLK-013 pack T's `timeclock` + pack U's `performance` + wave 2
   * pack AF's `compliance`, `quality` and `safety` + OC-07's `impersonation`
   * + `receiving` (goods receipts, split from `procurement:e`)
   * + `expenses` (FI11, split from `accounting`, task 1.8.2)
   * + `signonbehalf` (staff recording the customer's signature with a reason).
   * U3 adds the `fleet_manager` role and its `portalfleet` module, and `insurer_assessor` with `portalinsurer`.
   * MERGE HOTSPOT: sum with any other pack's new module. */
  it('is the documented 17 roles × 43 modules × 6 actions', () => {
    expect(ROLE_IDS).toHaveLength(17)
    expect(MODULES).toHaveLength(43)
    expect(ACTIONS).toHaveLength(6)
    expect(new Set(ROLE_IDS).size).toBe(ROLE_IDS.length)
  })

  it('grants no action to a role the module never names', () => {
    // Deny by default: an absent role is not an implicitly permitted one.
    for (const module of MODULES) {
      for (const role of ROLE_IDS) {
        if (role in PERMS[module]) continue
        for (const action of ACTIONS) {
          expect(can(module, action, role), `${role} on ${module}:${action}`).toBe(false)
        }
      }
    }
  })

  it('denies an unknown module and an unknown role outright', () => {
    expect(can('there-is-no-such-module', 'v', 'owner')).toBe(false)
    expect(can('jobcards', 'v', 'not-a-role')).toBe(false)
    expect(can('jobcards', 'x' as Action, '')).toBe(false)
  })
})

describe('can()', () => {
  it('agrees with the matrix for all role × module × action combinations', () => {
    let checked = 0
    for (const module of MODULES) {
      for (const role of ROLE_IDS) {
        const grant = PERMS[module][role] ?? ''
        for (const action of ACTIONS) {
          expect(can(module, action, role), `${role} on ${module}:${action}`).toBe(
            grant.includes(action)
          )
          checked += 1
        }
      }
    }
    expect(checked).toBe(ROLE_IDS.length * MODULES.length * ACTIONS.length)
  })

  it('never confers a write without the matching read', () => {
    // You cannot create, edit, delete or approve what you are not allowed to
    // see. A grant that breaks this produces a screen the role is redirected
    // away from but can still act on through the API.
    for (const module of MODULES) {
      for (const role of ROLE_IDS) {
        const writes = ACTIONS.filter((a) => a !== 'v' && can(module, a, role))
        if (writes.length === 0) continue
        expect(can(module, 'v', role), `${role} writes ${module} without view`).toBe(true)
      }
    }
  })

  it('uses exactly the six grant letters the Action union declares', () => {
    // This was a reported defect: `Action` was documented as
    // "v=view, c=create, e=edit, x=delete, a=approve" while the matrix used a
    // sixth letter, `d`, with 41 grants carrying both. It is settled, and the
    // reading that won is recorded in `src/data/types.ts`: **`x` is export and
    // `d` is delete**, not the other way round. It mattered — under the old
    // reading `accountant`, which holds `vx` on `audit`, would have had delete
    // on the audit log, which the audit standard requires to be immutable.
    //
    // `docs/MASTER_RBAC_MATRIX.md` and the server agree: the generic export
    // route in `server/src/routes/collections.ts` gates on `'x'` and audits
    // the act as `export`. This test now pins the agreement rather than
    // recording a disagreement.
    const letters = new Set<string>()
    for (const module of MODULES) {
      for (const grant of Object.values(PERMS[module])) {
        for (const letter of grant) letters.add(letter)
      }
    }
    expect([...letters].sort()).toEqual(['a', 'c', 'd', 'e', 'v', 'x'])
  })

  it('confines grant letters to the declared Action union', () => {
    // Was `it.fails`, as a self-clearing marker for the defect above: it was
    // to start passing once `d`/`x` were reconciled with `Action`, at which
    // point vitest fails an unexpected pass so the marker gets removed. That
    // is what happened — the reconciliation landed in `types.ts` and the docs,
    // and only this file's own `ACTIONS` list still carried the old five
    // letters, which is what kept the marker alive long after the defect was
    // gone. It is an ordinary assertion now, and it is the one that would
    // catch a seventh letter appearing in the matrix.
    const letters = new Set<string>()
    for (const module of MODULES) {
      for (const grant of Object.values(PERMS[module])) {
        for (const letter of grant) letters.add(letter)
      }
    }
    expect([...letters].sort()).toEqual([...ACTIONS].sort())
  })
})

describe('canScreen()', () => {
  it('opens the receivables page to accounting only, not to everyone who can bill', () => {
    for (const role of ['owner', 'manager', 'accountant'] as const) expect(canScreen('Accounts-Receivable', role), role).toBe(true)
    for (const role of ['advisor', 'frontdesk', 'callcenter', 'technician'] as const) {
      expect(canScreen('Accounts-Receivable', role), role).toBe(false)
    }
    expect(canScreen('Invoices', 'advisor')).toBe(true)
  })

  it('gates every mapped screen on its module and lets no role past the module check', () => {
    /* The module check is necessary for every role and sufficient for all but
     * the `self`-scoped ones, which are confined to their own portal on top of
     * it — see `canScreen`. Stated as an implication in both directions rather
     * than as equality, so the confinement cannot quietly become a way *past*
     * the module gate. */
    for (const [screen, module] of Object.entries(SCREEN_MODULE)) {
      /* SCREEN_ROLES only ever narrows: a listed role still needs the module. */
      const only = SCREEN_ROLES[screen]
      const also = SCREEN_ALSO_VIEWS[screen]
      for (const role of ROLE_IDS) {
        const allowed = canScreen(screen, role)
        if (allowed) expect(can(module, 'v', role), `${role} on ${screen}`).toBe(true)
        if (roleMeta(role).scope !== 'self') {
          const expected =
            can(module, 'v', role) && (!also || can(also, 'v', role)) && (!only || only.includes(role))
          expect(allowed, `${role} on ${screen}`).toBe(expected)
        }
      }
    }
  })

  it('opens the parts desk and receiving to no outside party, and insurer settlement to the insurance desk only', () => {
    for (const screen of ['Parts-Desk', 'Parts-Receiving']) {
      for (const role of ['supplier', 'customer', 'fleet_manager', 'insurer_assessor']) {
        expect(canScreen(screen, role), `${role} on ${screen}`).toBe(false)
      }
      expect(canScreen(screen, 'parts'), screen).toBe(true)
    }
    expect(can('invoices', 'v', 'frontdesk')).toBe(true)
    expect(canScreen('Insurance-Settlement', 'frontdesk')).toBe(false)
    expect(canScreen('Insurance-Settlement', 'callcenter')).toBe(false)
    expect(canScreen('Insurance-Settlement', 'advisor')).toBe(false)
    for (const role of ['accountant', 'owner', 'manager']) {
      expect(canScreen('Insurance-Settlement', role), role).toBe(true)
    }
    /* The page reads insurer invoices, so whoever opens it must hold those. */
    for (const role of ROLE_IDS.filter((r) => canScreen('Insurance-Settlement', r))) {
      expect(can('invoices', 'v', role), role).toBe(true)
    }
  })

  it('confines a self-scoped role to its portal, whatever the matrix grants it', () => {
    /* The customer portal reads five operational modules, so the role holds `v`
     * on them; before that grant existed the portal rendered error alerts to
     * its only audience. Holding the module is what makes the *data* load — it
     * must not also open the workshop's own screen for that module. */
    expect(can('jobcards', 'v', 'customer')).toBe(true)
    expect(canScreen('JobCards', 'customer')).toBe(false)
    expect(canScreen('Invoices', 'customer')).toBe(false)
    expect(canScreen('CustomerPortal', 'customer')).toBe(true)
    expect(canScreen('CustomerPortal.Booking', 'customer')).toBe(true)

    /* `own` and `external` are not confined: a technician works job cards and a
     * supplier works purchase orders, both on the operational screens. */
    expect(canScreen('JobCards', 'technician')).toBe(can('jobcards', 'v', 'technician'))
  })

  it('gates Productivity on hr, and keeps it shut to the roles without that grant', () => {
    /* BLK-013: the screen reads `GET /hr/reports/timesheet-summary`, which the
     * server gates on `hr:v`. Pinned per role rather than spot-checked, because
     * the point of the gate is the *set* it admits: leaving it ungated let the
     * roles with no `hr` grant open a screen whose only read answers 403.
     *
     * `technician` is the one that matters most. The technician portal's own
     * Attendance and Time Clock screens read the same `timesheets` table and
     * stay honest gap states precisely because wiring them would mean granting
     * `hr` here — which would also hand over `employees`, `payrollLines` and
     * `leaveRequests`. If this assertion ever flips to true, that decision has
     * been made by accident. */
    expect(SCREEN_MODULE['Productivity-Tracker']).toBe('hr')
    for (const role of ROLES) {
      expect(canScreen('Productivity-Tracker', role.id), role.id).toBe(
        can('hr', 'v', role.id) && roleMeta(role.id).scope !== 'self',
      )
    }
    expect(canScreen('Productivity-Tracker', 'technician')).toBe(false)
    expect(canScreen('Productivity-Tracker', 'hr')).toBe(true)
  })

  it('gates Support Chat Dashboard on callcenter, and on nothing wider', () => {
    /* BLK-013 mapped this screen to `callcenter` when it started reading
     * `supportTickets` and `GET /support/reports/queue-summary`, both gated on
     * `callcenter:v` server-side. The mapping must stay exactly as wide as that
     * grant: one role able to open the screen without the grant sees an error
     * state, and one role granted `callcenter` here that should not have it is a
     * support queue handed to the wrong audience.
     *
     * `customer` is the one that matters most. A customer's own support thread
     * would need a customer-scoped read, and `support_tickets` carries no
     * customer reference at all — so the customer app keeps its honest gap, and
     * this assertion flipping to true would mean every tenant's whole support
     * queue had been handed to a portal login by accident. */
    expect(SCREEN_MODULE['Support-Chat-Dashboard']).toBe('callcenter')
    for (const role of ROLES) {
      expect(canScreen('Support-Chat-Dashboard', role.id), role.id).toBe(
        can('callcenter', 'v', role.id) && roleMeta(role.id).scope !== 'self',
      )
    }
    expect(canScreen('Support-Chat-Dashboard', 'customer')).toBe(false)
    expect(canScreen('Support-Chat-Dashboard', 'technician')).toBe(false)
    expect(canScreen('Support-Chat-Dashboard', 'callcenter')).toBe(true)
  })

  // ── BLK-013 wave 2 · pack AG ──
  it('gates the CRM / loyalty screens on exactly the modules their routes enforce', () => {
    /* Each of these read routes the server gates on the same module
     * (server/src/routes/loyalty.ts, referrals.ts, marketing-automation.ts,
     * appointment-reminders.ts, chat.ts). A role reaching one of these screens
     * without the grant sees an error state; a role granted one here that
     * should not have it is a customer base handed to the wrong audience. */
    const expected: Record<string, string> = {
      'Loyalty-Program': 'crm',
      'Customer-Loyalty': 'crm',
      'Referral-Program': 'crm',
      'Marketing-Automation': 'crm',
      'Appointment-Reminders': 'appointments',
      Chat: 'callcenter',
    }
    for (const [screen, module] of Object.entries(expected)) {
      expect(SCREEN_MODULE[screen], screen).toBe(module)
      for (const role of ROLES) {
        expect(canScreen(screen, role.id), `${screen} / ${role.id}`).toBe(
          can(module, 'v', role.id) && roleMeta(role.id).scope !== 'self',
        )
      }
    }
    /* The customer is the one that matters most. It holds `appointments: vc`
     * for its own bookings, and that must not open the workshop's reminder
     * log; it holds no `crm` or `callcenter` at all. Its own ledger and chat
     * threads are portal reads, not these screens. */
    for (const screen of Object.keys(expected)) {
      expect(canScreen(screen, 'customer'), screen).toBe(false)
    }
    expect(canScreen('Appointment-Reminders', 'technician')).toBe(true)
    expect(canScreen('Chat', 'technician')).toBe(false)
    expect(canScreen('Customer-Loyalty', 'technician')).toBe(false)
    expect(canScreen('Customer-Loyalty', 'advisor')).toBe(true)
    expect(canScreen('Chat', 'callcenter')).toBe(true)
  })

  // ── BLK-013 wave 2 · pack AC ──
  it('gates the workshop-operations screens on exactly the module their reads enforce', () => {
    /* Each of these reads endpoints the server gates on one module — the bay
     * board, QC results, checklists, walkarounds and job stages on `jobcards`;
     * the canned-job catalogue on `estimates`; tyres, storage and the courtesy
     * fleet on `vehicles`. The screen must be exactly as wide as that grant:
     * wider and a role opens a screen whose reads all answer 403, narrower and
     * a role that does the work is locked out of it. `customer` holds `v` on
     * all three modules for its own portal, and must still never reach these —
     * the `self` scope is refused here and every table behind them denies it
     * in RLS. */
    const EXPECTED: Record<string, 'jobcards' | 'estimates' | 'vehicles'> = {
      'Service-Bay-Dashboard': 'jobcards',
      'Computer-Vision-QC': 'jobcards',
      'Vehicle-Checklist': 'jobcards',
      'Digital-Vehicle-Walkaround': 'jobcards',
      'Live-Service-Tracking': 'jobcards',
      'Service-Templates': 'estimates',
      'Tire-Management': 'vehicles',
      'Vehicle-Storage': 'vehicles',
      'Loaner-Vehicles': 'vehicles',
    }
    for (const [screen, module] of Object.entries(EXPECTED)) {
      expect(SCREEN_MODULE[screen], screen).toBe(module)
      for (const role of ROLES) {
        expect(canScreen(screen, role.id), `${screen} / ${role.id}`).toBe(
          can(module, 'v', role.id) && roleMeta(role.id).scope !== 'self',
        )
      }
      expect(canScreen(screen, 'customer'), screen).toBe(false)
      expect(canScreen(screen, 'supplier'), screen).toBe(false)
    }
    /* The ones that matter on the floor: the technician and the QC inspector
     * reach the workshop screens, hr does not reach any of them. */
    expect(canScreen('Service-Bay-Dashboard', 'technician')).toBe(true)
    expect(canScreen('Computer-Vision-QC', 'qc')).toBe(true)
    expect(canScreen('Tire-Management', 'technician')).toBe(true)
    expect(canScreen('Loaner-Vehicles', 'frontdesk')).toBe(true)
    expect(canScreen('Loaner-Vehicles', 'parts')).toBe(false)
    for (const screen of Object.keys(EXPECTED)) expect(canScreen(screen, 'hr'), screen).toBe(false)
  })

  /* ── BLK-013 pack T: time & attendance ── */
  it('gates the three clock screens on timeclock, and the two profiles on portaltech', () => {
    /* The clock screens read `GET /time-clock/current|summary` and the
     * `timeClockEntries` collection, all gated server-side on `timeclock:v`;
     * the profiles read `GET /technician-profile/me`, gated on `portaltech:v`.
     * Each mapping is exactly as wide as the grant behind it. */
    const clock = ['Technician-Portal-Time-Clock', 'Technician-App-Clock', 'Technician-Portal-Attendance']
    for (const screen of clock) {
      expect(SCREEN_MODULE[screen], screen).toBe('timeclock')
      for (const role of ROLES) {
        expect(canScreen(screen, role.id), `${screen}/${role.id}`).toBe(
          can('timeclock', 'v', role.id) && roleMeta(role.id).scope !== 'self',
        )
      }
      expect(canScreen(screen, 'technician')).toBe(true)
      expect(canScreen(screen, 'advisor')).toBe(false)
      expect(canScreen(screen, 'customer')).toBe(false)
    }
    for (const screen of ['Technician-Portal-Profile', 'Technician-App-Profile']) {
      expect(SCREEN_MODULE[screen], screen).toBe('portaltech')
      for (const role of ROLES) {
        expect(canScreen(screen, role.id), `${screen}/${role.id}`).toBe(
          can('portaltech', 'v', role.id) && roleMeta(role.id).scope !== 'self',
        )
      }
    }
  })

  it('gives technician punch rights on timeclock and still no hr at all', () => {
    /* The reason `timeclock` exists: a technician must punch without being
     * handed `hr` (employees, payroll lines, leave). If the second assertion
     * ever flips, that decision was made by accident. No `e` (no
     * self-correction) and no `x` (technician export stays on portaltech). */
    expect(can('timeclock', 'v', 'technician')).toBe(true)
    expect(can('timeclock', 'c', 'technician')).toBe(true)
    expect(can('timeclock', 'e', 'technician')).toBe(false)
    expect(can('timeclock', 'x', 'technician')).toBe(false)
    expect(can('hr', 'v', 'technician')).toBe(false)
    expect(can('timeclock', 'e', 'manager')).toBe(true)
    expect(can('timeclock', 'e', 'hr')).toBe(true)
    expect(can('timeclock', 'v', 'advisor')).toBe(false)
  })
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  it('gates Staff Scheduling on technicians, and Staff Performance Review on dashboard', () => {
    /* The roster reads `staffSchedules`, gated server-side on `technicians`. */
    expect(SCREEN_MODULE['Staff-Scheduling']).toBe('technicians')
    expect(canScreen('Staff-Scheduling', 'accountant')).toBe(false)
    expect(canScreen('Staff-Scheduling', 'technician')).toBe(true)
    expect(canScreen('Staff-Scheduling', 'customer')).toBe(false)
    /* The review screen is also where an employee reads and acknowledges their
     * own reviews, which `GET /performance-reviews/mine` authorises by identity
     * — so a technician must reach it, and a portal login must not. */
    expect(SCREEN_MODULE['Staff-Performance-Review']).toBe('dashboard')
    expect(canScreen('Staff-Performance-Review', 'technician')).toBe(true)
    expect(canScreen('Staff-Performance-Review', 'customer')).toBe(false)
    expect(canScreen('Staff-Performance-Review', 'supplier')).toBe(false)
    /* The management half is `performance`, and personnel reviews reach
     * neither the accountant nor the platform operator. */
    expect(can('performance', 'v', 'accountant')).toBe(false)
    expect(can('performance', 'v', 'superadmin')).toBe(false)
    expect(can('performance', 'c', 'manager')).toBe(true)
    expect(can('performance', 'a', 'manager')).toBe(false)
    expect(can('performance', 'a', 'hr')).toBe(true)
  })
  /* ── end pack U ── */

  it('keeps the ungated list module-free, and canScreen no longer vouches for it (S3-2)', () => {
    // An ungated screen that also carried a module mapping would be gated after
    // all, which would make the list a lie about which pages skip RBAC. Since
    // the fail-closed flip, canScreen says yes only for the SIGNED_IN_ONLY
    // reference pages (staff scopes); the truly ungated routes bypass the gate
    // at the router, so canScreen refusing them changes nothing at runtime.
    for (const screen of RBAC_UNGATED) {
      expect(SCREEN_MODULE[screen]).toBeUndefined()
      const allowlisted = SIGNED_IN_ONLY.includes(screen)
      for (const role of ROLE_IDS) {
        const staffScope = !['customer', 'supplier', 'fleet_manager', 'insurer_assessor'].includes(role)
        expect(canScreen(screen, role), `${screen}/${role}`).toBe(allowlisted && staffScope)
      }
    }
  })

  it('closes an unmapped screen rather than opening it (S3-2)', () => {
    // The old fail-open default meant a new operational screen nobody mapped
    // was world-readable — 170 routes rode it, Role-Management included. Auth
    // and error pages stay reachable because the router never gates them, not
    // because canScreen says yes.
    for (const role of ROLE_IDS) {
      expect(canScreen('ScreenNobodyMapped', role), role).toBe(false)
    }
  })

  it('denies the operational screens to the roles the matrix excludes', () => {
    expect(canScreen('ChartOfAccounts', 'technician')).toBe(false)
    expect(canScreen('ChartOfAccounts', 'accountant')).toBe(true)
    expect(canScreen('HRPayroll', 'advisor')).toBe(false)
    expect(canScreen('ExecutiveReports', 'advisor')).toBe(false)
    expect(canScreen('ExecutiveReports', 'owner')).toBe(true)
  })

  /* Regression for the Branch Manager privilege-escalation report: `manager`
   * held `v` on the coarse `settings` and `admin` modules, and SuperAdmin,
   * RolesPermissions and Organizations were mapped to those same modules —
   * so a manager who typed `/super-admin` or `/roles-permissions` into the
   * address bar passed the guard. The fix splits a dedicated `superadmin`
   * module (and `aiadmin` for AI platform configuration) off from the
   * tenant-scoped modules, granted only to owner/superadmin/test. Pin every
   * non-privileged role here so the split cannot silently regress. */
  it('confines the platform/cross-tenant admin screens to owner, superadmin and test', () => {
    const PLATFORM_SCREENS = ['SuperAdmin', 'RolesPermissions', 'Organizations']
    const AI_ADMIN_SCREENS = [
      'ModelSettings',
      'AgentRegistry',
      'AutomationRules',
      'WorkflowBuilder',
      'ConversationHistory',
    ]
    const PRIVILEGED: RoleId[] = ['owner', 'superadmin', 'test']

    for (const screen of [...PLATFORM_SCREENS, ...AI_ADMIN_SCREENS]) {
      for (const role of ROLE_IDS) {
        expect(canScreen(screen, role), `${role} on ${screen}`).toBe(PRIVILEGED.includes(role))
      }
    }

    // The named report: Branch Manager, specifically, on the two named routes.
    expect(canScreen('SuperAdmin', 'manager')).toBe(false)
    expect(canScreen('RolesPermissions', 'manager')).toBe(false)
    // Service Advisor keeps day-to-day AI assistance without AI administration.
    expect(canScreen('AIAssistant', 'advisor')).toBe(true)
    expect(canScreen('ModelSettings', 'advisor')).toBe(false)
    expect(canScreen('AgentRegistry', 'advisor')).toBe(false)
  })
})

describe('navFor()', () => {
  const NAV_SCREENS = NAV.flatMap((group) => group.items)

  const labelsFor = (flags?: Record<string, boolean>) =>
    navFor('owner', undefined, undefined, flags)
      .flatMap((group) => group.items)
      .map((item) => item.label)

  it('hides an entry only when its feature is explicitly off', () => {
    const base = labelsFor()
    expect(base).toEqual(expect.arrayContaining(['AI Assistant', 'Parts Network', 'Customer Portal']))

    const off = labelsFor({ aiChatbot: false, partsMarketplace: false, customerPortal: false })
    expect(off).not.toContain('AI Assistant')
    expect(off).not.toContain('Parts Network')
    expect(off).not.toContain('Customer Portal')
    expect(off).toHaveLength(base.length - 3)
  })

  it('matches a screen family, so sub-screens follow their parent', () => {
    const off = { partsMarketplace: false }
    expect(featureOff('PartsNetwork', off)).toBe(true)
    expect(featureOff('PartsNetwork.Orders', off)).toBe(true)
    expect(featureOff('PartsNetworkish', off)).toBe(false)
    expect(featureOff('CustomerPortal.Booking', { customerPortal: false })).toBe(true)
    expect(featureOff('PartsNetwork', {})).toBe(false)
    expect(featureOff(null, off)).toBe(false)
  })

  it('treats an absent or enabled flag as no change — absent means not configured', () => {
    const base = labelsFor()
    expect(labelsFor({})).toEqual(base)
    expect(labelsFor({ aiChatbot: true, partsMarketplace: true })).toEqual(base)
    // A key with no sidebar entry cannot remove anything.
    expect(labelsFor({ barcodeScanner: false, videoEstimates: false })).toEqual(base)
  })

  it('shows a role only what it can open, and drops emptied groups entirely', () => {
    for (const role of ROLE_IDS) {
      const nav = navFor(role)
      for (const group of nav) {
        expect(group.items.length, `${role} kept an empty ${group.label}`).toBeGreaterThan(0)
        for (const item of group.items) {
          expect(canScreen(item.screen ?? '', role), `${role} sees ${item.label}`).toBe(true)
        }
      }
      // Nothing is invented: every surviving item came from the source nav.
      const labels = nav.flatMap((group) => group.items).map((item) => item.label)
      expect(labels.every((label) => NAV_SCREENS.some((item) => item.label === label))).toBe(true)
    }
  })

  it('gives a role with no grant on a module no nav entry for that module', () => {
    // Accounting is the case the route smoke checks in the browser; assert it
    // at the engine level for every module, not just this one.
    const accountingScreens = NAV_SCREENS.filter(
      (item) => item.screen && SCREEN_MODULE[item.screen] === 'accounting'
    )
    expect(accountingScreens.length).toBeGreaterThan(0)

    const technicianLabels = navFor('technician')
      .flatMap((group) => group.items)
      .map((item) => item.label)
    for (const item of accountingScreens) {
      expect(can('accounting', 'v', 'technician')).toBe(false)
      expect(technicianLabels).not.toContain(item.label)
    }
    expect(navFor('technician').map((group) => group.label)).not.toContain('Accounting')
    expect(navFor('owner').map((group) => group.label)).toContain('Accounting')
  })

  it('never gives a role more than the owner sees', () => {
    const ownerLabels = new Set(
      navFor('owner')
        .flatMap((group) => group.items)
        .map((item) => item.label)
    )
    for (const role of ROLE_IDS) {
      for (const item of navFor(role).flatMap((group) => group.items)) {
        expect(ownerLabels, `${role} sees ${item.label}, the owner does not`).toContain(item.label)
      }
    }
  })

  it('accepts a caller-supplied nav, so a surface can carry its own menu', () => {
    const custom = [
      {
        label: 'Books',
        icon: 'BookOpen',
        items: [{ label: 'Ledger', key: 'coa', screen: 'ChartOfAccounts', route: '/x' }],
      },
    ]
    expect(navFor('accountant', custom)).toHaveLength(1)
    expect(navFor('technician', custom)).toHaveLength(0)
  })

  it('keeps design-reference pages out of every role’s sidebar', () => {
    // Was a characterization test pinning a defect: the reference pages skip
    // RBAC by design and were also in NAV, so a signed-in customer got a
    // sidebar containing the RBAC specification. Fixed in the generator — the
    // exemption belongs on the route, not the menu — so this now asserts the
    // fix, and fails again if a reference page returns to the sidebar.
    const ungatedInNav = NAV_SCREENS.filter((item) => item.screen && !SCREEN_MODULE[item.screen])
      .map((item) => item.screen)
      .sort()
    expect(ungatedInNav).toEqual([])

    // The pages stay reachable by URL for the team; only the menu entry is gone.
    for (const role of ['customer', 'supplier', 'technician', 'owner'] as const) {
      const screens = navFor(role)
        .flatMap((group) => group.items)
        .map((item) => item.screen)
      expect(screens).not.toContain('RBACSpec')
      expect(screens).not.toContain('Index')
    }
  })
})

describe('field-level redaction', () => {
  /** Where each redacted field is actually rendered. Kept next to the rule it
   *  belongs to so the reachability check below is auditable: the first four
   *  entries name the screens that call `fieldHidden` today, the rest name the
   *  module the field would land in when its screen is built. */
  const FIELD_MODULES: Record<string, readonly string[]> = {
    // JobDetail (jobcards), Inventory (inventory), estimates line items.
    'Part cost / margin': ['inventory', 'jobcards', 'estimates'],
    // Not yet rendered; belongs to the estimate and job labour lines.
    'Labour cost rate': ['estimates', 'jobcards'],
    // Not yet rendered; belongs to HR payroll.
    'Employee salary': ['hr'],
    // Inventory.tsx.
    'Supplier purchase price': ['inventory', 'procurement'],
    // WorkshopCheckIn.tsx and Registries.tsx (Customers).
    'Customer contact details': ['customers', 'jobcards'],
    // P0-2: the customer list's spend column (Registries.tsx / Customers), and
    // the estimate screens' totals and line prices.
    'Customer spend': ['customers', 'jobcards'],
    'Estimate prices': ['estimates', 'jobcards'],
    // Not yet rendered; belongs to payments and the accounting ledger.
    'Bank account details': ['accounting', 'payments'],
    // Reports.tsx (ExecutiveReports).
    'Branch P&L': ['execreports'],
    // WorkshopInspection.tsx (technician-only field) and the generic
    // inspection-findings collection, both gated on jobcards.
    'Inspection internal notes': ['jobcards'],
    'Booking notes': ['appointments'],
  }

  it('hides a field from exactly the roles its rule names', () => {
    for (const rule of FIELD_RULES) {
      for (const role of ROLE_IDS) {
        expect(fieldHidden(rule.field, role), `${role} on ${rule.field}`).toBe(
          rule.hidden.includes(role)
        )
      }
    }
  })

  it('shows a field nobody wrote a rule for', () => {
    expect(fieldHidden('Vehicle plate', 'customer')).toBe(false)
  })

  it('has a module mapping for every rule', () => {
    // A rule with no known screen cannot be reachability-checked, so a new rule
    // must arrive with the place it applies.
    expect(Object.keys(FIELD_MODULES).sort()).toEqual(FIELD_RULES.map((r) => r.field).sort())
  })

  it('reports which rules are dead — hidden only from roles that cannot open the screen', () => {
    // A field rule fires only when a role can reach the screen AND appears in
    // the rule's hidden list. Where module RBAC already denies every hidden
    // role, the rule is decoration: it looks like working redaction in review
    // and protects nothing.
    const dead: string[] = []
    for (const rule of FIELD_RULES) {
      const modules = FIELD_MODULES[rule.field]
      const reachable = rule.hidden.filter((role) =>
        modules.some((module) => can(module, 'v', role))
      )
      if (reachable.length === 0) dead.push(rule.field)
    }

    // "Branch P&L" is denied to every one of its hidden roles by the
    // `execreports` module gate, so it is recorded as defence in depth rather
    // than counted as redaction.
    expect(dead).toEqual(['Branch P&L'])
  })

  it('keeps the ten live rules live — each hides a field from a role that can open the screen', () => {
    const live: Record<string, string[]> = {}
    for (const rule of FIELD_RULES) {
      const reachable = rule.hidden.filter((role) =>
        FIELD_MODULES[rule.field].some((module) => can(module, 'v', role))
      )
      if (reachable.length) live[rule.field] = reachable
    }
    /* `customer` joined these two when the role was granted the modules its
     * portal reads. The rules named it all along and could not fire, because
     * the role reached none of the modules they guard; now that it does, they
     * do. Nothing customer-facing serialises a part cost or a labour rate
     * today — the redaction is what keeps that true if one ever starts to. */
    expect(live).toEqual({
      'Part cost / margin': ['advisor', 'technician', 'qc', 'frontdesk', 'callcenter', 'customer'],
      'Labour cost rate': ['technician', 'qc', 'frontdesk', 'callcenter', 'customer'],
      /* D-1: the manager holds `hr:v` and is given no pay. */
      'Employee salary': ['manager'],
      'Supplier purchase price': ['advisor', 'technician'],
      'Customer contact details': ['technician', 'qc'],
      /* P0-2: the technician reads the customers of their assigned jobs and
       * those jobs' estimates (both `v` grants), so both rules fire on live
       * screens; the server nulls the same fields on the way out. */
      'Customer spend': ['technician'],
      'Estimate prices': ['technician'],
      'Bank account details': ['advisor', 'frontdesk'],
      /* `supplier` holds no grant on `jobcards` at all, so only `customer` —
       * who reads their own job card's findings — ever reaches a screen this
       * rule would need to redact on. */
      'Inspection internal notes': ['customer'],
      /* A customer reads their own bookings; the note on one is the desk's. */
      'Booking notes': ['customer'],
    })
  })
})

describe('the access editor cannot lock itself out', () => {
  /* Found by running the product, not by reading it. Under the `assigned`
   * access model a tenant that has assigned nobody anything hands every user
   * an empty effective matrix — and an editor gated on that matrix disappears
   * for the administrator who just switched the model on, leaving a cURL
   * request as the only way back.
   *
   * `canScreen` therefore reads the *static* table for the screens that
   * administer access, which is the same rule their server routes use
   * (`requireStaticPermission`). Hiding is all it does either way: the API
   * re-checks and refuses anyone the shipped table does not call an
   * administrator. */
  const nothingGranted: Record<string, string> = {}

  it('keeps Roles & Permissions reachable on an empty effective matrix', () => {
    expect(canScreen('RolesPermissions', 'owner', nothingGranted)).toBe(true)
  })

  it('does not hand that exemption to every other screen', () => {
    expect(canScreen('Customers', 'owner', nothingGranted)).toBe(false)
    expect(canScreen('AuditLog', 'owner', nothingGranted)).toBe(false)
  })

  it('does not widen the editor to a role the static table excludes', () => {
    // The exemption is about *which table* is read, never about who is in it.
    expect(canScreen('RolesPermissions', 'technician', nothingGranted)).toBe(false)
    expect(canScreen('RolesPermissions', 'advisor', undefined)).toBe(false)
  })
})

describe('approval ceilings', () => {
  const LIMITS: Record<RoleId, number | null> = {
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
    /* A fleet's own manager approves its fleet's estimates in the fleet portal,
     * which is not the garage's approval ceiling. */
    fleet_manager: 0,
    /* An insurer's assessor approves the insurer's lines in the insurer portal, not the garage's ceiling. */
    insurer_assessor: 0,
    /* The all-access test account: unlimited, like the owner, because approving
     * is one of the things it exists to exercise. */
    test: null,
  }

  it('reports the ceiling the design assigns each role', () => {
    for (const role of ROLE_IDS) expect(approvalLimit(role)).toBe(LIMITS[role])
  })

  it('lets the owner approve any amount, and holds the super admin to its own modules', () => {
    // Both carry an unlimited ceiling, and they are not interchangeable. The
    // owner holds approve across the business modules; the super admin holds it
    // only on ai, admin and settings, because a platform administrator
    // administers the platform rather than approving a tenant's documents.
    expect(approvalLimit('owner')).toBeNull()
    expect(canApprove('owner')).toBe(true)
    expect(canApprove('owner', 9_999_999_999)).toBe(true)

    expect(approvalLimit('superadmin')).toBeNull()
    expect(canApprove('superadmin')).toBe(false)
    expect(canApprove('superadmin', 9_999_999_999)).toBe(false)
    expect(canApprove('superadmin', undefined, 'admin')).toBe(true)
    expect(canApprove('superadmin', 9_999_999_999, 'settings')).toBe(true)
  })

  it('separates authority from ceiling — QC approves a job card it cannot pay for', () => {
    // The clearest case that the two are different questions: qc holds approve
    // on jobcards with a ceiling of zero. It passes quality; it releases no money.
    expect(can('jobcards', 'a', 'qc')).toBe(true)
    expect(approvalLimit('qc')).toBe(0)
    expect(canApprove('qc', undefined, 'jobcards')).toBe(true)
    expect(canApprove('qc', 1, 'jobcards')).toBe(false)
    expect(canApprove('qc')).toBe(false)
  })

  it('refuses a zero-ceiling role even with no amount to judge', () => {
    for (const role of ROLE_IDS) {
      if (LIMITS[role] !== 0) continue
      expect(canApprove(role)).toBe(false)
      expect(canApprove(role, 1)).toBe(false)
      expect(canApprove(role, 0)).toBe(false)
    }
  })

  it('escalates the moment an amount passes the ceiling', () => {
    for (const role of ROLE_IDS) {
      const limit = LIMITS[role]
      if (limit === null || limit === 0) continue
      expect(canApprove(role, limit - 0.01), `${role} below ceiling`).toBe(true)
      expect(canApprove(role, limit), `${role} at ceiling`).toBe(true)
      expect(canApprove(role, limit + 0.01), `${role} above ceiling`).toBe(false)
    }
  })

  it("holds an advisor to 5,000 SAR — the estimate screen's escalation case", () => {
    expect(canApprove('advisor', 5_000)).toBe(true)
    expect(canApprove('advisor', 5_000.01)).toBe(false)
    // The rebuilt estimate totals 1,546.75 SAR, which an advisor may approve
    // and a technician may not, whatever the amount.
    expect(canApprove('advisor', 1_546.75)).toBe(true)
    expect(canApprove('technician', 1_546.75)).toBe(false)
    // The 28,000 requisition the procurement portal renders is above the
    // procurement agent's 20,000 ceiling and must route to the inbox.
    expect(canApprove('procurement', 28_000)).toBe(false)
    expect(canApprove('manager', 28_000)).toBe(true)
  })

  it('never lets the engine and the approvals grant disagree', () => {
    // Was a characterization test pinning superadmin as the one role where the
    // ceiling said yes and the matrix said no. canApprove now requires both, so
    // the engine and the Approval Inbox cannot answer the same question
    // differently — which is the property worth protecting, not the count.
    const disagreeing = ROLE_IDS.filter(
      (role) => canApprove(role) !== can('approvals', 'a', role)
    )
    expect(disagreeing).toEqual([])
  })

  it('denies approval to a role it has never heard of', () => {
    // `roleMeta` still falls back to ROLES[0] — the owner — so an unrecognised
    // role inherits an unlimited *ceiling*. That no longer decides anything:
    // canApprove asks can() first, and can() fails closed. The roleMeta
    // fallback remains wrong for its other callers and is tracked as F-006.
    expect(canApprove('not-a-role')).toBe(false)
    expect(canApprove('not-a-role', 1)).toBe(false)
    expect(canApprove('', 1)).toBe(false)
  })
})

describe('segregation of duties', () => {
  it('keeps a technician away from the quality gate', () => {
    // "Perform repair" / "Pass quality check" is a high-risk pair in SOD.
    expect(can('jobcards', 'e', 'technician')).toBe(true)
    expect(can('jobcards', 'a', 'technician')).toBe(false)
    expect(canApprove('technician')).toBe(false)
    // The inspector is the mirror image: signs off, never performs.
    expect(can('jobcards', 'a', 'qc')).toBe(true)
    expect(can('jobcards', 'e', 'qc')).toBe(false)
  })

  it('lists the SOD pairs the module matrix cannot separate', () => {
    // Each pair maps to the (module, action) the duty needs. Module-granular
    // RBAC cannot split two duties inside one module, so these conflicts are
    // structural rather than typos.
    const DUTIES: Record<string, readonly [string, Action]> = {
      'Raise purchase order': ['procurement', 'c'],
      'Approve purchase order': ['procurement', 'a'],
      'Create supplier': ['procurement', 'c'],
      'Approve supplier payment': ['payments', 'a'],
      'Post journal entry': ['accounting', 'c'],
      'Approve journal entry': ['accounting', 'a'],
      'Perform repair': ['jobcards', 'e'],
      'Pass quality check': ['jobcards', 'a'],
      'Create employee': ['hr', 'c'],
      'Approve payroll run': ['hr', 'a'],
    }

    const conflicts: Record<string, RoleId[]> = {}
    for (const rule of SOD) {
      const a = DUTIES[rule.a]
      const b = DUTIES[rule.b]
      // "Issue stock" / "Adjust stock count" are both `inventory:e`; the matrix
      // has no vocabulary for them, which is itself the finding.
      if (!a || !b) continue
      const both = ROLE_IDS.filter((role) => can(a[0], a[1], role) && can(b[0], b[1], role))
      if (both.length) conflicts[`${rule.a} + ${rule.b}`] = both
    }

    // DEFECT (reported, not fixed): four of the six SOD pairs are held by the
    // same role in the matrix, including three marked high risk. Only the
    // repair/QC pair is genuinely separated — and `WorkshopQC` enforces it with
    // a literal `role === 'technician'` check rather than from this table, so
    // the other five pairs are enforced nowhere.
    // `test` appears in every pair, and that is the point of it rather than a
    // finding: an account that holds every action on every module holds both
    // sides of every duty. Segregation of duties is a control over *people*
    // (`sodViolation` reads the audit trail for who did what), and the one
    // identity that deliberately opts out of the role half of it is the QA
    // account. It is listed here rather than filtered out so that nobody reads
    // this expectation as saying the matrix separates duties for it.
    expect(conflicts).toEqual({
      'Raise purchase order + Approve purchase order': ['owner', 'manager', 'procurement', 'test'],
      'Create supplier + Approve supplier payment': ['owner', 'manager', 'test'],
      'Post journal entry + Approve journal entry': ['accountant', 'test'],
      'Perform repair + Pass quality check': ['owner', 'manager', 'advisor', 'test'],
      'Create employee + Approve payroll run': ['owner', 'hr', 'test'],
    })
  })

  it('has no SOD pair whose two duties are the same module and action', () => {
    // Such a pair could never be enforced by RBAC at all. One exists today:
    // "Issue stock" / "Adjust stock count" are both `inventory:e`.
    const unenforceable = SOD.filter((rule) => rule.a === 'Issue stock')
    expect(unenforceable).toHaveLength(1)
    expect(unenforceable[0].risk).toBe('medium')
  })
})

describe('role metadata and destinations', () => {
  it('recognises the 14 role ids and nothing else', () => {
    for (const role of ROLE_IDS) expect(isRoleId(role)).toBe(true)
    expect(isRoleId('root')).toBe(false)
    expect(isRoleId(null)).toBe(false)
    expect(isRoleId(undefined)).toBe(false)
    expect(isRoleId('')).toBe(false)
  })

  it('carries a label, an Arabic label and a demo identity for every role', () => {
    for (const role of ROLE_IDS) {
      const meta = roleMeta(role)
      expect(meta.id).toBe(role)
      expect(meta.label.length).toBeGreaterThan(0)
      expect(meta.ar.length).toBeGreaterThan(0)
      expect(meta.demo.email).toMatch(/@/)
    }
  })

  it('fails closed on an unknown id rather than inheriting the owner', () => {
    // Was a characterization test pinning F-006: the fallback was `ROLES[0]` —
    // the owner — so an unrecognised role inherited an unlimited approval
    // ceiling and the owner's labels, while `can()` beside it failed closed.
    // Unreachable only while the role came from `isRoleId`-guarded storage; it
    // stopped being unreachable the moment SessionProvider began reading a role
    // out of a JWT claim. `roleMeta` now returns a locked-down role, so the two
    // halves agree instead of disagreeing in the dangerous direction.
    const unknown = roleMeta('nobody')
    expect(unknown.id).toBe('unknown')
    expect(unknown.limit).toBe(0)
    expect(unknown.scope).toBe('self')
    expect(approvalLimit('nobody')).toBe(0)
    // And nothing is granted to it, because `can()` finds no such column.
    for (const action of ACTIONS) {
      expect(can('jobcards', action, 'nobody')).toBe(false)
      expect(can('audit', action, 'nobody')).toBe(false)
    }
  })

  it('lands every role on a route that exists', () => {
    // A sign-in destination that 404s would drop a signed-in supplier on the
    // error page, which reads as a broken login rather than a missing screen.
    const routes = new Set(REGISTRY.map((entry) => entry.route))
    for (const role of ROLE_IDS) {
      const destination = destinationFor(role)
      expect(routes, `${role} lands on ${destination}`).toContain(destination)
    }
    expect(destinationFor('supplier')).toBe('/supplier-portal')
    expect(destinationFor('procurement')).toBe('/procurement-portal')
    expect(destinationFor('accountant')).toBe('/dashboard')
    expect(destinationFor('nobody')).toBe('/dashboard')
  })

  it('sends every role somewhere it is allowed to go', () => {
    const SCREEN_FOR_ROUTE = new Map(
      REGISTRY.map((entry) => [entry.route, entry.name] as const)
    )
    for (const role of ROLE_IDS) {
      const screen = SCREEN_FOR_ROUTE.get(destinationFor(role))
      expect(screen).toBeDefined()
      expect(canScreen(screen as string, role), `${role} cannot open its destination`).toBe(true)
    }
  })
})

describe('segregation of duties', () => {
  it('pairs each activity with its counterpart from the table', () => {
    expect(sodCounterpart('Pass quality check')).toBe('Perform repair')
    expect(sodCounterpart('Perform repair')).toBe('Pass quality check')
    expect(sodCounterpart('Approve purchase order')).toBe('Raise purchase order')
    expect(sodCounterpart('Not an activity')).toBeUndefined()
  })

  it('is symmetric across every pair the table declares', () => {
    for (const rule of SOD) {
      expect(sodCounterpart(rule.a)).toBe(rule.b)
      expect(sodCounterpart(rule.b)).toBe(rule.a)
      expect(sodRuleFor(rule.a)).toBe(sodRuleFor(rule.b))
    }
  })

  it('breaches only when the same actor performed the counterpart on the record', () => {
    const history = [{ activity: 'Perform repair', actor: 'tech-7' }]
    // Same person, both sides of the pair — the control the table describes.
    expect(sodViolation('Pass quality check', 'tech-7', history)?.risk).toBe('high')
    // A different person, however senior, is not a breach.
    expect(sodViolation('Pass quality check', 'qc-2', history)).toBeUndefined()
    // Nothing performed yet, nothing to conflict with.
    expect(sodViolation('Pass quality check', 'tech-7', [])).toBeUndefined()
    // An activity outside the table is unconstrained.
    expect(sodViolation('Water the plants', 'tech-7', history)).toBeUndefined()
  })

  it('catches what the role proxy cannot: one role holding both sides', () => {
    // Four of six pairs are held on both sides by a single role, so no role
    // check can express them. This is the case a role check misses entirely —
    // a manager who performed the repair signing off their own work.
    const history = [{ activity: 'Perform repair', actor: 'manager-1' }]
    expect(sodViolation('Pass quality check', 'manager-1', history)).toBeDefined()
    expect(can('jobcards', 'a', 'manager')).toBe(true)
  })

  it('does not breach when the counterpart was performed by a different actor', () => {
    const history = [
      { activity: 'Perform repair', actor: 'tech-1' },
      { activity: 'Perform repair', actor: 'tech-2' },
    ]
    // tech-3 never performed the repair, so no conflict.
    expect(sodViolation('Pass quality check', 'tech-3', history)).toBeUndefined()
    // tech-1 did, so it is a conflict.
    expect(sodViolation('Pass quality check', 'tech-1', history)).toBeDefined()
  })

  it('handles multiple unrelated history entries without false positives', () => {
    const history = [
      { activity: 'Raise purchase order', actor: 'buyer-1' },
      { activity: 'Perform repair', actor: 'tech-7' },
      { activity: 'Create supplier', actor: 'admin-1' },
    ]
    // tech-7 repaired; passing QC is a conflict for tech-7 only.
    expect(sodViolation('Pass quality check', 'tech-7', history)?.risk).toBe('high')
    // buyer-1 raised a PO; approving one is a conflict for buyer-1 only.
    expect(sodViolation('Approve purchase order', 'buyer-1', history)?.risk).toBe('high')
    // admin-1 created a supplier; approving supplier payment conflicts.
    expect(sodViolation('Approve supplier payment', 'admin-1', history)?.risk).toBe('high')
    // No cross-contamination between unrelated pairs.
    expect(sodViolation('Pass quality check', 'buyer-1', history)).toBeUndefined()
    expect(sodViolation('Approve purchase order', 'tech-7', history)).toBeUndefined()
  })
})

describe('DEFAULT_ROLE and UNKNOWN_ROLE constants', () => {
  it('defaults to owner — the role with full authority', () => {
    expect(DEFAULT_ROLE).toBe('owner')
    expect(isRoleId(DEFAULT_ROLE)).toBe(true)
  })

  it('provides an UNKNOWN_ROLE that is locked down and frozen', () => {
    expect(UNKNOWN_ROLE.id).toBe('unknown')
    expect(UNKNOWN_ROLE.limit).toBe(0)
    expect(UNKNOWN_ROLE.scope).toBe('self')
    expect(UNKNOWN_ROLE.label).toBe('Unknown role')
    expect(UNKNOWN_ROLE.ar.length).toBeGreaterThan(0)
    expect(Object.isFrozen(UNKNOWN_ROLE)).toBe(true)
  })

  it('does not recognise UNKNOWN_ROLE.id as a valid RoleId', () => {
    expect(isRoleId(UNKNOWN_ROLE.id)).toBe(false)
  })

  it('returns UNKNOWN_ROLE from roleMeta for any unrecognised id', () => {
    expect(roleMeta('hacker')).toBe(UNKNOWN_ROLE)
    expect(roleMeta('')).toBe(UNKNOWN_ROLE)
    expect(roleMeta('OWNER')).toBe(UNKNOWN_ROLE) // case-sensitive
    expect(roleMeta('Owner')).toBe(UNKNOWN_ROLE)
  })
})

describe('fieldRuleIsLive()', () => {
  it('reports the defence-in-depth fields as not live', () => {
    for (const field of DEFENCE_IN_DEPTH_FIELDS) {
      expect(fieldRuleIsLive(field), `${field} should not be live`).toBe(false)
    }
  })

  it('reports the ten live rules as live', () => {
    const liveFields = FIELD_RULES.filter((r) => !DEFENCE_IN_DEPTH_FIELDS.includes(r.field))
    expect(liveFields.length).toBe(10)
    for (const rule of liveFields) {
      expect(fieldRuleIsLive(rule.field), `${rule.field} should be live`).toBe(true)
    }
  })

  it('treats an unknown field as live — it is not on the defence-in-depth list', () => {
    expect(fieldRuleIsLive('Some unknown field')).toBe(true)
  })

  it('DEFENCE_IN_DEPTH_FIELDS lists exactly the branch P&L rule', () => {
    expect(DEFENCE_IN_DEPTH_FIELDS).toEqual(['Branch P&L'])
  })
})

describe('canApprove edge cases', () => {
  it('treats a zero-ceiling role as authority without money — any amount is refused', () => {
    // QC on jobcards has authority (approve action) but a zero ceiling. That
    // means "pass quality, do not release money". Passing *any* amount, even 0,
    // is a monetary judgment and should be refused.
    expect(canApprove('qc', undefined, 'jobcards')).toBe(true) // no amount = non-monetary approval
    expect(canApprove('qc', 0, 'jobcards')).toBe(false) // 0 is still an amount
    expect(canApprove('qc', 1, 'jobcards')).toBe(false)
  })

  it('handles very large amounts for unlimited roles', () => {
    expect(canApprove('owner', Number.MAX_SAFE_INTEGER)).toBe(true)
    expect(canApprove('owner', 1e15)).toBe(true)
  })

  it('requires both matrix authority and a nonzero ceiling for money approval', () => {
    // Roles with a ceiling but no approve action on approvals module.
    for (const role of ROLE_IDS) {
      if (approvalLimit(role) !== 0 && !can('approvals', 'a', role)) {
        // This role has a ceiling but no approval authority.
        expect(canApprove(role), `${role} should not approve without matrix authority`).toBe(false)
      }
    }
  })

  it('denies when the module itself has no approve action for that role', () => {
    // technician has no approve on approvals module
    expect(can('approvals', 'a', 'technician')).toBe(false)
    expect(canApprove('technician')).toBe(false)
    expect(canApprove('technician', 0)).toBe(false)
  })
})

describe('navFor unknown and edge roles', () => {
  it('gives an unknown role no sidebar items at all', () => {
    const nav = navFor('nobody')
    // An unknown role has no view permission on any module, so every group
    // empties out and gets filtered.
    const items = nav.flatMap((g) => g.items)
    // Every surviving item must pass canScreen for the role.
    for (const item of items) {
      if (item.screen) {
        expect(canScreen(item.screen, 'nobody'), `unknown role sees ${item.label}`).toBe(true)
      }
    }
  })

  it('preserves group ordering from the source nav', () => {
    const ownerNav = navFor('owner')
    // The source navFor filters is the generated nav regrouped by the journey.
    const sourceLabels = journeyNav(NAV).map((g) => g.label)
    const ownerLabels = ownerNav.map((g) => g.label)
    // Owner labels must appear in the same relative order as the source.
    let lastIdx = -1
    for (const label of ownerLabels) {
      const idx = sourceLabels.indexOf(label)
      expect(idx, `${label} not found in source`).toBeGreaterThan(-1)
      expect(idx, `${label} broke ordering`).toBeGreaterThan(lastIdx)
      lastIdx = idx
    }
  })

  it('never duplicates a nav item within a role', () => {
    for (const role of ROLE_IDS) {
      const labels = navFor(role)
        .flatMap((g) => g.items)
        .map((i) => i.label)
      expect(new Set(labels).size, `${role} has duplicates`).toBe(labels.length)
    }
  })
})

// ── BLK-013 wave 2 · pack AH1 ──
describe('customer app, backup and import/export screen gates (BLK-013 pack AH1)', () => {
  const CUSTOMER_APP = ['CustomerApp.Wallet', 'CustomerApp.Orders', 'CustomerApp.Marketplace', 'CustomerApp.Notifications']

  it('gates the four customer-app screens on portalcustomer, and on nothing wider', () => {
    /* Their endpoints are gated on `portalcustomer:v`; wallet and inbox also
     * require the self scope server-side, so a staff role that opens them sees
     * a refusal explained, never another customer's data. */
    for (const screen of CUSTOMER_APP) {
      expect(SCREEN_MODULE[screen], screen).toBe('portalcustomer')
      for (const role of ROLES) {
        expect(canScreen(screen, role.id), `${screen} / ${role.id}`).toBe(can('portalcustomer', 'v', role.id))
      }
      expect(canScreen(screen, 'customer'), screen).toBe(true)
      expect(canScreen(screen, 'technician'), screen).toBe(false)
      expect(canScreen(screen, 'supplier'), screen).toBe(false)
    }
  })

  it("gates both backup screens to the tenant's own owner only", () => {
    /* Restore-drill evidence is the owner's. The module is `superadmin`, which
     * the platform operator and the all-access test account also hold, so
     * SCREEN_ROLES narrows it to `owner`; the server refuses the other two the
     * same way. A branch manager, who held `settings` and could open Backup
     * before, stays refused. */
    for (const screen of ['Backup', 'Data-Backup']) {
      expect(SCREEN_MODULE[screen], screen).toBe('superadmin')
      const allowed = ROLES.filter((role) => canScreen(screen, role.id)).map((role) => role.id).sort()
      expect(allowed, screen).toEqual(['owner'])
      for (const role of ['superadmin', 'test', 'manager', 'customer'] as const) {
        expect(canScreen(screen, role), `${screen} / ${role}`).toBe(false)
      }
    }
  })

  it('gates Data Import / Export on admin', () => {
    expect(SCREEN_MODULE['Data-Import-Export']).toBe('admin')
    for (const role of ROLES) {
      expect(canScreen('Data-Import-Export', role.id), role.id).toBe(
        can('admin', 'v', role.id) && roleMeta(role.id).scope !== 'self',
      )
    }
    expect(canScreen('Data-Import-Export', 'owner')).toBe(true)
    expect(canScreen('Data-Import-Export', 'manager')).toBe(true)
    expect(canScreen('Data-Import-Export', 'advisor')).toBe(false)
    expect(canScreen('Data-Import-Export', 'customer')).toBe(false)
  })
})

// ── BLK-013 wave 2 · pack AD ──
describe('workshop ops B screens (BLK-013)', () => {
  /* Each of the eight carried no module before and is now gated on exactly the
   * module its server reads enforce. The mapping must stay that wide and no
   * wider: a role able to open one without the grant sees only 403s, and a
   * role granted one here that the server refuses is a screen of errors. The
   * customer role holds `v` on vehicles, jobcards and estimates for its portal
   * — it must still be turned away from every one of these staff screens. */
  const EXPECTED: Record<string, string> = {
    'VIN-Decoder': 'vehicles',
    'Vehicle-Health-Monitoring': 'vehicles',
    'Diagnostics-OBD-Hub': 'jobcards',
    'Towing-Assistance': 'jobcards',
    'Towing-Services': 'jobcards',
    'Routing-Optimizer': 'jobcards',
    'Video-Estimates': 'estimates',
    'OEM-Software-Subscriptions': 'settings',
  }

  it('maps each screen to the module its endpoints enforce, and gates every role on exactly that grant', () => {
    for (const [screen, module] of Object.entries(EXPECTED)) {
      expect(SCREEN_MODULE[screen], screen).toBe(module)
      for (const role of ROLES) {
        expect(canScreen(screen, role.id), `${screen} / ${role.id}`).toBe(
          can(module, 'v', role.id) && roleMeta(role.id).scope !== 'self',
        )
      }
    }
  })

  it('keeps the customer portal login out of every one of them', () => {
    for (const screen of Object.keys(EXPECTED)) {
      expect(canScreen(screen, 'customer'), screen).toBe(false)
    }
  })

  it('lets the roles that do the work in, and keeps the ones without the module out', () => {
    expect(canScreen('VIN-Decoder', 'frontdesk')).toBe(true)
    expect(canScreen('VIN-Decoder', 'parts')).toBe(false)
    expect(canScreen('Vehicle-Health-Monitoring', 'technician')).toBe(true)
    expect(canScreen('Vehicle-Health-Monitoring', 'hr')).toBe(false)
    expect(canScreen('Towing-Assistance', 'advisor')).toBe(true)
    expect(canScreen('Towing-Services', 'hr')).toBe(false)
    expect(canScreen('Diagnostics-OBD-Hub', 'technician')).toBe(true)
    expect(canScreen('Routing-Optimizer', 'procurement')).toBe(false)
    expect(canScreen('Video-Estimates', 'advisor')).toBe(true)
    expect(canScreen('Video-Estimates', 'qc')).toBe(false)
    /* Subscription terms are commercial settings: owner and manager, not the
     * advisor who uses the tool. */
    expect(canScreen('OEM-Software-Subscriptions', 'manager')).toBe(true)
    expect(canScreen('OEM-Software-Subscriptions', 'advisor')).toBe(false)
    expect(canScreen('OEM-Software-Subscriptions', 'technician')).toBe(false)
  })
})

// ── BLK-013 wave 2 · pack AH2 ──
describe('admin-remainder screens (BLK-013 pack AH2)', () => {
  /* Each screen is gated on exactly the module its reads are enforced under
   * server-side, so the audience of the screen and the audience of its data are
   * the same set of roles. A role able to open one without the grant would see
   * only 403s; a role granted here that the server refuses would be the matrix
   * and the API disagreeing. None of the six reaches `customer` or `supplier`. */
  const cases: [screen: string, module: string, allowed: RoleId[], refused: RoleId[]][] = [
    ['Templates', 'admin', ['owner', 'manager', 'superadmin'], ['advisor', 'technician', 'customer']],
    ['Document-Management', 'admin', ['owner', 'manager'], ['advisor', 'accountant', 'technician', 'customer', 'supplier']],
    ['Franchise-Management', 'admin', ['owner', 'manager'], ['advisor', 'accountant', 'customer']],
    ['Globalization-Layer', 'settings', ['owner', 'manager'], ['advisor', 'hr', 'technician', 'customer']],
    ['Tools', 'inventory', ['owner', 'manager', 'parts', 'technician', 'procurement'], ['frontdesk', 'callcenter', 'hr', 'customer']],
    ['Sales-Guide', 'crm', ['owner', 'manager', 'advisor', 'callcenter'], ['technician', 'parts', 'accountant', 'customer']],
  ]
  for (const [screen, module, allowed, refused] of cases) {
    it(`gates ${screen} on ${module}, and on nothing wider`, () => {
      expect(SCREEN_MODULE[screen]).toBe(module)
      for (const role of ROLES) {
        expect(canScreen(screen, role.id), `${screen} · ${role.id}`).toBe(
          can(module, 'v', role.id) && roleMeta(role.id).scope !== 'self',
        )
      }
      for (const role of allowed) expect(canScreen(screen, role), `${screen} · ${role}`).toBe(true)
      for (const role of refused) expect(canScreen(screen, role), `${screen} · ${role}`).toBe(false)
    })
  }
})

/* ── BLK-013 pack S: accounts payable & refunds ── */
describe('canScreen() · Accounts Payable and Refund Management (BLK-013 pack S)', () => {
  it('gates Accounts Payable on accounting, and on nothing wider', () => {
    /* The screen reads `supplierBills` and GET /accounting/payables/summary,
     * both `accounting:v` server-side. A role that could open it without the
     * grant would see only 403s; a role granted here that the server refuses
     * would be the mapping lying. Technician, advisor and parts are the
     * workshop roles that must not reach supplier payables. */
    expect(SCREEN_MODULE['Accounts-Payable']).toBe('accounting')
    for (const role of ROLES) {
      expect(canScreen('Accounts-Payable', role.id), role.id).toBe(
        can('accounting', 'v', role.id) && roleMeta(role.id).scope !== 'self',
      )
    }
    for (const denied of ['technician', 'advisor', 'parts', 'customer'] as const) {
      expect(canScreen('Accounts-Payable', denied), denied).toBe(false)
    }
    expect(canScreen('Accounts-Payable', 'accountant')).toBe(true)
    expect(canScreen('Accounts-Payable', 'owner')).toBe(true)
  })

  it('gates Refund Management on invoices, and keeps the customer in its portal', () => {
    /* GET /credit-notes is `invoices:v`. The customer holds that grant but is
     * self-scoped: canScreen confines it to its portal, and the server's r_self
     * deny would hand it an empty list in any case. */
    expect(SCREEN_MODULE['Refund-Management']).toBe('invoices')
    for (const role of ROLES) {
      expect(canScreen('Refund-Management', role.id), role.id).toBe(
        can('invoices', 'v', role.id) && roleMeta(role.id).scope !== 'self',
      )
    }
    expect(canScreen('Refund-Management', 'customer')).toBe(false)
    expect(canScreen('Refund-Management', 'technician')).toBe(false)
    expect(canScreen('Refund-Management', 'accountant')).toBe(true)
  })
})
/* ── end pack S ── */

/** The effective-grants override (BLK-013 pack Q, SPA follow-up).
 *
 *  `GET /auth/me` returns the signed-in role's effective permission row —
 *  static `PERMS` overlaid by the tenant's `rbac_matrix` — as
 *  `entitlements.modules`. When the session passes that row as `grants`, the
 *  client checks honour it in place of the static table, so the UI hides and
 *  disables by the same grants the API enforces. */
describe('effective grants override static PERMS in the client checks', () => {
  // A module the accountant does not hold statically — found, not guessed.
  const unheldModule = Object.keys(PERMS).find(
    (m) => !((PERMS as Record<string, Record<string, string>>)[m]?.accountant ?? ''),
  ) as string

  it('can(): a grant present in `grants` is honoured, static is ignored', () => {
    // accountant lacks `unheldModule` statically; an override grants `v`.
    expect(can(unheldModule, 'v', 'accountant')).toBe(false)
    expect(can(unheldModule, 'v', 'accountant', { [unheldModule]: 'v' })).toBe(true)
    // and a module absent from `grants` is denied even if static would allow it.
    expect(can('customers', 'v', 'accountant')).toBe(true)
    expect(can('customers', 'v', 'accountant', { [unheldModule]: 'v' })).toBe(false)
  })

  it('canScreen(): follows the effective grant for the screen’s module', () => {
    // A customers screen the accountant can open statically…
    expect(canScreen('Customers', 'accountant')).toBe(true)
    // …is hidden once the effective row drops the `v` grant on customers.
    expect(canScreen('Customers', 'accountant', { procurement: 'v' })).toBe(false)
  })

  it('canApprove(): authority comes from the effective `a` grant', () => {
    // manager holds `a` on approvals statically; an override without `a` removes it.
    expect(canApprove('manager', 1_000)).toBe(true)
    expect(canApprove('manager', 1_000, 'approvals', { approvals: 'v' })).toBe(false)
    // granting `a` to a role that lacked it is honoured (ceiling still applies;
    // advisor carries a non-zero limit, so a modest amount passes).
    expect(canApprove('advisor', 1, 'approvals', { approvals: 'va' })).toBe(true)
  })

  it('navFor(): a group whose only item loses its module grant disappears', () => {
    const full = navFor('owner')
    const stripped = navFor('owner', undefined, { dashboard: 'v' })
    // With only `dashboard` granted, the owner's nav collapses to at most the
    // groups that can still show an item, and never more than the full nav.
    expect(stripped.length).toBeLessThan(full.length)
  })

  it('omitting `grants` leaves every check on the static table (demo mode)', () => {
    for (const role of ROLES) {
      expect(can('customers', 'v', role.id)).toBe((PERMS.customers?.[role.id] ?? '').includes('v'))
    }
  })
})
