import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ORGANIZATION_KINDS, ORGANIZATION_KIND_META, organizationKind } from '@contract'
import {
  ORGANIZATION_KINDS as APP_ORGANIZATION_KINDS,
  ORGANIZATION_KIND_HOME,
  isOrganizationKind,
} from '@/data/organization-kinds'
import {
  PERMS,
  ROLES,
  SCREEN_MODULE,
  SCREEN_ROLES,
  FIELD_RULES,
  approvalLimit,
  can,
  canApprove,
  canScreen,
  destinationFor,
  navFor,
  roleMeta,
} from '@/data/rbac'
import { NAV } from '@/data/generated/nav'
import { journeyNav } from '@/data/nav-journey'
import { useSession } from '@/providers/SessionProvider'
import { TestRoleBar } from '@/components/shell/TestRoleBar'
import { REGISTRATION_KIND_COPY, Register } from '@/screens/auth/Register'
import { Login } from '@/screens/auth/Login'
import { STORAGE_KEYS } from '@/lib/storage'
import type { Action } from '@/data/types'
import { arabic, renderWithProviders } from './helpers/render'

/** The `test` identity: the account added so one login can walk the whole
 *  product, plus the two things that makes it worth having — a role switcher
 *  that takes it into the portals, and a registration flow that creates an
 *  account from scratch instead of apologising for not existing.
 *
 *  Everything here is the *client's* half. It hides and offers; the server
 *  re-checks the switch against the account's own row and re-checks every
 *  permission on every request (`server/tests/auth-test-account.test.ts`), so a
 *  passing test on this side is not a security claim and is not written as one.
 */

const ACTIONS: Action[] = ['v', 'c', 'e', 'd', 'a', 'x']

/** Renders whether anyone is signed in, so a refusal is observable rather than
 *  inferred. The acting role is no use for this: `DEFAULT_ROLE` is `owner`, so
 *  an anonymous fixture session already reads `base:owner`. */
function SignedInProbe() {
  const { signedIn, status } = useSession()
  return (
    <p>
      signedIn:{String(signedIn)} status:{status}
    </p>
  )
}

/** Renders the acting role, so a switch is observable rather than inferred. */
function RoleProbe() {
  const { role, baseRole, canSwitchRole } = useSession()
  return (
    <p>
      acting:{role} base:{baseRole} switchable:{String(canSwitchRole)}
    </p>
  )
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('the test role in the matrix', () => {
  it('is one of the demo identities, with its own credentials and persona', () => {
    const meta = roleMeta('test')
    expect(meta.id).toBe('test')
    expect(meta.demo.email).toBe('test@salisauto.sa')
    expect(meta.demo.name).toBe('Test User')
    expect(meta.ar).toBeTruthy()
  })

  it('holds every action on every module — that is what "do everything" means', () => {
    for (const module of Object.keys(PERMS)) {
      for (const action of ACTIONS) {
        expect(can(module, action, 'test'), `test on ${module}:${action}`).toBe(true)
      }
    }
  })

  it('covers the garage roles, the customer portal and the supplier portal alike', () => {
    // Named explicitly rather than left to the sweep above, because these three
    // are the ask: the workshop floor, and both external portals.
    expect(can('jobcards', 'e', 'test')).toBe(true)
    expect(can('inventory', 'e', 'test')).toBe(true)
    expect(can('portalcustomer', 'v', 'test')).toBe(true)
    expect(can('portalsupplier', 'v', 'test')).toBe(true)
    expect(can('portaltech', 'v', 'test')).toBe(true)
    expect(can('portalprocure', 'v', 'test')).toBe(true)
  })

  it('can open every screen the app maps to a module, except the owner-only ones', () => {
    /* All-access means every module, not every person's evidence: restore-drill
     * results are the tenant's own owner's (SCREEN_ROLES). Pinned by name so a
     * new exception has to be added here on purpose. */
    expect(Object.keys(SCREEN_ROLES).sort()).toEqual([
      'Backup',
      'Customer-Claim-Tracker',
      'Data-Backup',
      'Fleet-Manager-Approvals',
      'Fleet-Manager-Home',
      'Fleet-Manager-Statement',
      'Insurer-Review',
      'Parts-Approval',
      'Parts-Desk',
      'Parts-Receiving',
    ])
    for (const screenName of Object.keys(SCREEN_MODULE)) {
      expect(canScreen(screenName, 'test'), `test on ${screenName}`).toBe(!SCREEN_ROLES[screenName] || SCREEN_ROLES[screenName]!.includes('test'))
    }
  })

  it('sees the whole sidebar but the owner-only items — no group is filtered away', () => {
    expect(navFor('test')).toHaveLength(journeyNav(NAV).length)
    const items = navFor('test').flatMap((group) => group.items)
    const ownerOnly = NAV.flatMap((group) => group.items).filter((item) => item.screen && item.screen in SCREEN_ROLES)
    expect(ownerOnly.length).toBeGreaterThan(0)
    expect(items).toHaveLength(NAV.flatMap((group) => group.items).length - ownerOnly.length)
  })

  it('approves without a ceiling, and is not redacted anywhere', () => {
    expect(approvalLimit('test')).toBeNull()
    expect(canApprove('test')).toBe(true)
    expect(canApprove('test', 9_999_999_999)).toBe(true)
    for (const rule of FIELD_RULES) {
      expect(rule.hidden).not.toContain('test')
    }
  })

  it('stays inside its own organization: scope is `all`, never `platform`', () => {
    // The one thing an all-access account must *not* have. `platform` is the
    // super admin's, and it crosses the tenant boundary.
    expect(roleMeta('test').scope).toBe('all')
    expect(roleMeta('superadmin').scope).toBe('platform')
  })

  it('lands on the dashboard after signing in', () => {
    expect(destinationFor('test')).toBe('/dashboard')
  })
})

describe('TestRoleBar', () => {
  it('renders nothing for an ordinary account', () => {
    renderWithProviders(<TestRoleBar />, { role: 'owner' })
    expect(screen.queryByTestId('test-role-bar')).toBeNull()
  })

  it('offers every tenant-scoped role, and never the platform one', async () => {
    // The server refuses a `platform`-scope target (and `superadmin` by name)
    // with a 403 — SWITCHABLE_TARGET_ROLES in server/src/auth/service.ts. The
    // bar offers exactly what the server would accept, no more.
    const user = userEvent.setup()
    renderWithProviders(<TestRoleBar />, { role: 'test' })
    await user.click(screen.getByRole('button', { expanded: false }))
    const options = await screen.findAllByRole('option')
    const switchable = ROLES.filter((r) => r.scope !== 'platform' && r.id !== 'superadmin')
    expect(options).toHaveLength(switchable.length)
    expect(screen.queryByRole('option', { name: /Super Admin/ })).toBeNull()
    for (const name of [/Test/, /Customer/, /Supplier/, /Technician/]) {
      expect(screen.getByRole('option', { name })).toBeInTheDocument()
    }

    // Pinned as a literal as well as derived, so the client list cannot drift
    // from the server's (server/tests/security-hardening.test.ts) without an
    // edit someone has to look at.
    const offered = options
      .map((option) => ROLES.find((r) => r.label === option.textContent?.trim())?.id)
      .sort()
    expect(offered).toEqual(
      [
        'owner',
        'manager',
        'advisor',
        'technician',
        'qc',
        'parts',
        'accountant',
        'hr',
        'frontdesk',
        'callcenter',
        'procurement',
        'supplier',
        'customer',
        'fleet_manager',
        'insurer_assessor',
        'test',
      ].sort()
    )
  })

  it('switches the acting role while the account stays the test one', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <TestRoleBar />
        <RoleProbe />
      </>,
      { role: 'test' }
    )
    expect(screen.getByText(/acting:test base:test switchable:true/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { expanded: false }))
    await user.click(await screen.findByRole('option', { name: /Supplier/ }))

    await waitFor(() =>
      expect(screen.getByText(/acting:supplier base:test switchable:true/)).toBeInTheDocument()
    )
    // Still switchable: the way back out of an external portal is the point.
    expect(window.localStorage.getItem(STORAGE_KEYS.role)).toBe('supplier')
  })

  it('does not offer the switcher to a role the test account switched into', async () => {
    // The base role is what decides, so a session that signed in *as* the
    // supplier gets no switcher even though the test account acting as one
    // does.
    renderWithProviders(<TestRoleBar />, { role: 'supplier' })
    expect(screen.queryByTestId('test-role-bar')).toBeNull()
  })
})

describe('registration, from scratch', () => {
  async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, email: string) {
    await user.type(screen.getByLabelText('Full Name'), 'Sara Al-Harbi')
    await user.type(screen.getByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Phone'), '+966 55 000 1111')
    await user.type(screen.getByLabelText('Password'), 'a-perfectly-fine-password')
    await user.type(screen.getByLabelText('Confirm Password'), 'a-perfectly-fine-password')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Register' }))
  }

  /* These specs run with no `VITE_API_URL`, which is the suite's configuration
   * and no longer any deployment's. An account is the server's to create, so
   * what is asserted here is the client's half: the validation that runs
   * before the request, and the refusal when there is no server to ask.
   * The created-account path belongs to `server/tests` and the live e2e run. */

  it('refuses to create an account when no API is configured', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <Register />
        <SignedInProbe />
      </>,
      { route: '/register' }
    )
    await fillAndSubmit(user, 'sara@example.sa')

    expect(await screen.findByText(/no API configured/)).toBeInTheDocument()
    /* Nobody is signed in: the refusal is a refusal, not a half-session. */
    expect(screen.getByText(/signedIn:/).textContent).toBe('signedIn:false status:anonymous')
  })

  it('holds the password to the length the server would demand', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Register />, { route: '/register' })
    await user.type(screen.getByLabelText('Full Name'), 'Short')
    await user.type(screen.getByLabelText('Email'), 'short@example.sa')
    await user.type(screen.getByLabelText('Phone'), '+966 55 000 1111')
    await user.type(screen.getByLabelText('Password'), 'shortish')
    await user.type(screen.getByLabelText('Confirm Password'), 'shortish')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Register' }))

    /* Rejected on the field, before any request is attempted — which is why
     * this one still passes with no server. */
    expect(await screen.findByText(/at least 12 characters/)).toBeInTheDocument()
  })

  it('says the empty-field messages in Arabic', async () => {
    /* The messages the dictionary carries are read in Arabic. The ones it does
     * not carry yet fall back to the English source, which the Arabic audit
     * reports separately. */
    const user = userEvent.setup()
    renderWithProviders(<Register />, { route: '/register', language: 'ar' })

    await user.click(screen.getByRole('button', { name: arabic('Register') }))

    /* Guard against the assertion passing on the English fallback. */
    expect(arabic('Please enter your email address.')).not.toBe(
      'Please enter your email address.'
    )
    expect(arabic('Please enter a password.')).not.toBe('Please enter a password.')
    expect(
      await screen.findByText(arabic('Please enter your email address.'))
    ).toBeInTheDocument()
    expect(screen.getByText(arabic('Please enter a password.'))).toBeInTheDocument()
  })

  it('says a password mismatch in Arabic', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Register />, { route: '/register', language: 'ar' })

    await user.type(screen.getByLabelText(arabic('Full Name')), 'Sara Al-Harbi')
    await user.type(screen.getByLabelText(arabic('Email')), 'sara@example.sa')
    await user.type(screen.getByLabelText(arabic('Phone')), '+966 55 000 1111')
    await user.type(screen.getByLabelText(arabic('Password')), 'a-perfectly-fine-password')
    await user.type(screen.getByLabelText(arabic('Confirm Password')), 'a-different-password')
    await user.click(screen.getByRole('button', { name: arabic('Register') }))

    expect(arabic('Passwords do not match.')).not.toBe('Passwords do not match.')
    expect(await screen.findByText(arabic('Passwords do not match.'))).toBeInTheDocument()
  })
})

describe('sign-in, with the demo credentials gone', () => {
  it('offers no role cards and no shared password', () => {
    renderWithProviders(<Login />, { route: '/login' })
    expect(screen.queryByText(/Quick access/)).toBeNull()
    expect(screen.queryByText(/shared password/)).toBeNull()
    /* The one built-in demo address must not be reachable from this screen. */
    expect(screen.queryByText(/owner@salisauto\.sa/)).toBeNull()
  })

  it('refuses to sign in when no API is configured', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <Login />
        <SignedInProbe />
      </>,
      { route: '/login' }
    )
    await user.type(screen.getByLabelText('Email'), 'owner@salisauto.sa')
    await user.type(screen.getByLabelText('Password'), 'Salis-Demo-2026')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(await screen.findByText(/This build is not connected to it, so there is no account to sign in to/)).toBeInTheDocument()
    /* The built-in fixture address and its old shared password get you
     * nowhere: that credential path is gone, not merely hidden. */
    expect(screen.getByText(/signedIn:/).textContent).toBe('signedIn:false status:anonymous')
  })
})


describe('registration, by kind of business', () => {
  async function fillIdentity(user: ReturnType<typeof userEvent.setup>, email: string) {
    await user.type(screen.getByLabelText('Full Name'), 'Noura Al-Qahtani')
    await user.type(screen.getByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Phone'), '+966 55 000 2222')
    await user.type(screen.getByLabelText('Password'), 'a-perfectly-fine-password')
    await user.type(screen.getByLabelText('Confirm Password'), 'a-perfectly-fine-password')
    await user.click(screen.getByRole('checkbox'))
  }

  it('names the five kinds the contract does, and nothing else', () => {
    expect([...ORGANIZATION_KINDS]).toEqual(['garage', 'fleet', 'insurer', 'parts_store', 'supplier'])
    expect(organizationKind.safeParse('bank').success).toBe(false)
    // The entry-chunk copy (`data/organization-kinds.ts`) is the contract's,
    // id for id and home for home — the bundle budget is why it exists.
    expect([...APP_ORGANIZATION_KINDS]).toEqual([...ORGANIZATION_KINDS])
    expect(isOrganizationKind('fleet')).toBe(true)
    expect(isOrganizationKind('bank')).toBe(false)
    for (const kind of ORGANIZATION_KINDS) {
      expect(ORGANIZATION_KIND_META[kind].home.startsWith('/')).toBe(true)
      expect(ORGANIZATION_KIND_HOME[kind]).toBe(ORGANIZATION_KIND_META[kind].home)
      // The screen's copy names each kind exactly as the contract does.
      expect(REGISTRATION_KIND_COPY[kind].label).toBe(ORGANIZATION_KIND_META[kind].label)
    }
  })

  it('offers the five kinds, with garage chosen until the registrant says otherwise', () => {
    renderWithProviders(<Register />, { route: '/register' })
    const group = screen.getByRole('radiogroup', { name: 'What are you registering?' })
    expect(within(group).getAllByRole('radio').map((radio) => radio.textContent)).toEqual([
      'Garage',
      'Fleet operator',
      'Insurance company',
      'Spare parts store',
      'Supplier',
    ])
    expect(screen.getByRole('radio', { name: 'Garage' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Garage name')).toBeInTheDocument()
    // A car owner is pointed at the directory rather than offered a tenant.
    expect(screen.getByRole('link', { name: 'Find a garage and register with it' })).toHaveAttribute(
      'href',
      '/find-a-garage'
    )
  })

  /* What the kind changes about the *form* is the client's, and is asserted
   * here. What it changes about the stored organization is the server's
   * (`POST /auth/register` echoes the kind it stored), so the round trip is
   * covered against a real database rather than re-stated against a fixture. */
  it('asks a fleet operator for its own name, and drops the garage field', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Register />, { route: '/register' })
    await user.click(screen.getByRole('radio', { name: 'Fleet operator' }))
    expect(screen.getByRole('radio', { name: 'Fleet operator' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByLabelText('Garage name')).toBeNull()
    expect(screen.getByLabelText('Fleet company name')).toBeInTheDocument()
  })

  it('keeps garage as the kind when the chooser is left alone', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Register />, { route: '/register' })
    await fillIdentity(user, 'garage@example.sa')
    expect(screen.getByRole('radio', { name: 'Garage' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Garage name')).toBeInTheDocument()
  })

  it('sends an owner to the screen its kind of business exists for', () => {
    expect(destinationFor('owner')).toBe('/dashboard')
    expect(destinationFor('owner', 'garage')).toBe('/dashboard')
    expect(destinationFor('owner', 'fleet')).toBe('/fleet-management')
    expect(destinationFor('owner', 'insurer')).toBe('/insurance-claims')
    expect(destinationFor('owner', 'parts_store')).toBe('/spare-parts')
    expect(destinationFor('owner', 'supplier')).toBe('/supplier-portal')
    // The portal roles keep their own doors whatever the organization is.
    expect(destinationFor('customer', 'fleet')).toBe('/customer-portal')
    expect(destinationFor('technician', 'insurer')).toBe('/technician-portal')
  })
})
