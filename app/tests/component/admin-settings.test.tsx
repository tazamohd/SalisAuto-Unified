import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import type { AuditLogEntry } from '@/data/repository'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { ModalProvider } from '@/components/ui/Modal'
import { Settings } from '@/screens/admin/Settings'
import { Profile } from '@/screens/admin/Profile'
import { AuditLog } from '@/screens/admin/AuditLog'

/** The audit log reads `GET /audit-log` and shows a gap on a build with no
 *  API. Its live describe below switches the read on for that block only, so
 *  Settings and Profile still render the demo (no-API) build the rest of this
 *  file asserts. `vi.mock` is hoisted above the static imports at the top, which
 *  stay static so the registry generator counts these screens as tested. */
const audit = vi.hoisted(() => ({ live: false, list: vi.fn() }))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    get isLive() {
      return audit.live || actual.isLive
    },
    get auditLogApi() {
      return audit.live ? { list: audit.list } : actual.auditLogApi
    },
  }
})

/** The settings family, mounted the way the app mounts it: session, toasts
 *  and the modal queue present, an owner signed in to the fixture build. */
function renderAdmin(ui: ReactElement, route = '/settings') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <SessionProvider>
          <RepositoryProvider>
            <ToastProvider>
              <ModalProvider>
                <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
              </ModalProvider>
            </ToastProvider>
          </RepositoryProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  localStorage.setItem('salis-role', 'owner')
  // The app defaults to Arabic with no stored preference; these assert English copy.
  localStorage.setItem('salis-lang', 'en')
})

afterEach(() => {
  audit.live = false
  audit.list.mockReset()
  localStorage.clear()
  cleanup()
})

describe('Settings (workshop hub, demo build)', () => {
  it('keeps the smoke contract: the Settings H1, the breadcrumb and the category cards', () => {
    renderAdmin(<Settings />)
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()

    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')

    const categories = screen.getByRole('region', { name: 'Settings categories' })
    const hrefs = within(categories)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'))
    expect(hrefs).toEqual(['/branches', '/zatca-settings', '/templates', '/vat-settings'])
  })

  it('with no API says so instead of rendering an invented settings form', () => {
    renderAdmin(<Settings />)
    /* The hub's own words for the gap — the `NotAvailable` panel the whole
     *  repo uses, not a bespoke sentence. */
    expect(
      screen.getByText(/kept on the workshop's server, which this build is not connected to/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save Changes' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('the aside links plan, integrations and audit log to the screens that own them', () => {
    renderAdmin(<Settings />)
    expect(screen.getByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', '/subscription')
    expect(screen.getByRole('link', { name: 'All integrations' })).toHaveAttribute('href', '/integrations')
    expect(screen.getByRole('link', { name: 'Open audit log' })).toHaveAttribute('href', '/audit-log')
    // Nothing is read on a build with no API, and each card says so — in the
    // words the aside renders.
    expect(
      screen.getAllByText("Read from the workshop's server, which this build is not connected to, so nothing is shown."),
    ).toHaveLength(3)
  })
})

describe('Profile (demo build)', () => {
  it('renders the header and the Change Password form with three masked fields and autocomplete hints', () => {
    renderAdmin(<Profile />, '/profile')
    expect(screen.getByRole('heading', { level: 1, name: 'Profile' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Change Password' })).toBeInTheDocument()
    for (const label of ['Current Password', 'New Password', 'Confirm Password']) {
      expect(screen.getByLabelText(label)).toHaveAttribute('type', 'password')
    }
    /* Password managers and WCAG 1.3.5 read these to offer the stored password
     * and to generate the new one. */
    expect(screen.getByLabelText('Current Password')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByLabelText('New Password')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText('Confirm Password')).toHaveAttribute('autocomplete', 'new-password')
  })

  it('says up front that there is no account to edit on this deployment', () => {
    renderAdmin(<Profile />, '/profile')
    expect(screen.getByText('No account on this deployment')).toBeInTheDocument()
  })

  it('refuses a save with a stated reason rather than pretending, and keeps what was typed', async () => {
    const user = userEvent.setup()
    renderAdmin(<Profile />, '/profile')
    await user.type(screen.getByLabelText('Current Password'), 'old-password-1')
    await user.type(screen.getByLabelText('New Password'), 'correct-horse-1')
    await user.type(screen.getByLabelText('Confirm Password'), 'correct-horse-1')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    expect(await screen.findByText('Not available on this deployment')).toBeInTheDocument()
    expect(screen.queryByText('Password changed')).toBeNull()
    expect(screen.getByLabelText('New Password')).toHaveValue('correct-horse-1')
  })
})

describe('AuditLog', () => {
  it('on a build with no API shows the gap, not an invented trail', () => {
    renderAdmin(<AuditLog />, '/audit-log')
    expect(screen.getByRole('heading', { level: 1, name: 'Audit Log' })).toBeInTheDocument()
    expect(screen.getByText('Audit log requires a live API')).toBeInTheDocument()
  })

  describe('live', () => {
    const ENTRIES: AuditLogEntry[] = [
      {
        id: 'a1', actorId: 'u1', actorName: 'Ahmed', actorRole: 'owner', action: 'create', entity: 'session',
        entityId: null, reason: null, source: 'api', ip: '192.168.1.45', category: 'auth', at: '2026-11-16T09:00:00.000Z',
      },
      {
        id: 'a2', actorId: 'u1', actorName: 'Ahmed', actorRole: 'owner', action: 'create', entity: 'job_card',
        entityId: 'JC-1001', reason: null, source: 'api', ip: '192.168.1.45', category: 'data', at: '2026-11-15T09:00:00.000Z',
      },
    ]

    beforeEach(() => {
      audit.live = true
      audit.list.mockImplementation(async ({ category }: { category?: AuditLogEntry['category'] } = {}) =>
        ENTRIES.filter((entry) => !category || entry.category === category)
      )
    })

    it('lists the trail and pins IPs LTR', async () => {
      renderAdmin(<AuditLog />, '/audit-log')
      expect(await screen.findByText('logged in')).toBeInTheDocument()
      expect(screen.getByText('created job card')).toBeInTheDocument()
      expect(screen.getAllByText('192.168.1.45')[0]).toHaveAttribute('dir', 'ltr')
    })

    it('filters by category chip and reports an honest empty state', async () => {
      const user = userEvent.setup()
      renderAdmin(<AuditLog />, '/audit-log')
      await screen.findByText('created job card')
      // Chips are real radios to assistive tech, not buttons.
      await user.click(screen.getByRole('radio', { name: 'Auth' }))
      expect(audit.list).toHaveBeenLastCalledWith({ category: 'auth' })
      expect(await screen.findByText('logged in')).toBeInTheDocument()
      expect(screen.queryByText('created job card')).not.toBeInTheDocument()

      await user.type(screen.getByRole('textbox', { name: 'Search audit log' }), 'nothing-matches-this')
      expect(screen.getByText('No audit entries')).toBeInTheDocument()
    })
  })
})
