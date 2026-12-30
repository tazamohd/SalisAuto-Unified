import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AuditLogEntry, AuditLogQuery } from '@/data/repository'
import { Settings } from '@/screens/admin/Settings'
import { Profile } from '@/screens/admin/Profile'
import { AuditLog } from '@/screens/admin/AuditLog'
import { renderWithProviders } from '../helpers/render'

/** The settings family, mounted through the shared harness (English, an owner
 *  signed in to the fixture build).
 *
 *  Settings and Profile run on the fixture build: no API, so each says so
 *  rather than inventing a form or an account. The audit trail is only ever
 *  recorded server-side, so its cases stand in a live audit read — the same
 *  seam `ux-states-live.test.tsx` uses — answering per category as the
 *  server's `category` filter does. The session stays a fixture one: it keys
 *  off `API_URL`, which this mock leaves alone. */

const auditList = vi.hoisted(() => vi.fn())
const auditExport = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, auditLogApi: { list: auditList, exportCsv: auditExport } }
})

function entry(overrides: Partial<AuditLogEntry> & Pick<AuditLogEntry, 'id' | 'action' | 'entity' | 'category'>): AuditLogEntry {
  return {
    actorId: 'u-1',
    actorName: 'Abdullah',
    actorRole: 'owner',
    entityId: null,
    reason: null,
    source: 'api',
    ip: null,
    at: '2026-11-10T08:00:00.000Z',
    ...overrides,
  }
}

/* Three workshop days, newest first as the server returns them. The last is
 * 23:30 UTC, which is already the next morning in Riyadh: it heads its own day
 * rather than joining the 7 November entries. */
const TRAIL: AuditLogEntry[] = [
  entry({ id: 'a-1', action: 'create', entity: 'session', category: 'auth', ip: '192.168.1.45' }),
  entry({ id: 'a-2', action: 'create', entity: 'job_card', category: 'data', entityId: 'JC-1042', ip: '10.0.0.7', at: '2026-11-09T10:15:00.000Z' }),
  entry({ id: 'a-3', action: 'update', entity: 'org_settings', category: 'system', at: '2026-11-07T23:30:00.000Z' }),
]

beforeEach(() => {
  auditList.mockImplementation(async ({ category }: AuditLogQuery = {}) =>
    category ? TRAIL.filter((row) => row.category === category) : TRAIL,
  )
})

afterEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('Settings (workshop)', () => {
  it('keeps the smoke contract: the Settings H1 and the category hub over the form', () => {
    renderWithProviders(<Settings />, { role: 'owner', route: '/settings' })
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()

    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')

    const hub = screen.getByRole('region', { name: 'Settings categories' })
    for (const [name, href] of [
      [/^Branches/, '/branches'],
      [/^Bays/, '/service-bay-dashboard'],
      [/E-invoicing/, '/zatca-settings'],
      [/Message templates/, '/templates'],
      [/Tax/, '/vat-settings'],
    ] as const) {
      expect(within(hub).getByRole('link', { name })).toHaveAttribute('href', href)
    }
  })

  it('with no API says so instead of rendering an invented settings form', () => {
    renderWithProviders(<Settings />, { role: 'owner', route: '/settings' })
    /* The hub's own words for the gap — the `NotAvailable` panel the whole
     *  repo uses, not a bespoke sentence. */
    expect(
      screen.getByText(/kept on the workshop's server, which this build is not connected to/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save Changes' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('Manage subscription links to the subscription page', () => {
    renderWithProviders(<Settings />, { role: 'owner', route: '/settings' })
    expect(screen.getByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', '/subscription')
    expect(screen.getByRole('link', { name: 'All integrations' })).toHaveAttribute('href', '/integrations')
    expect(screen.getByRole('link', { name: 'Open audit log' })).toHaveAttribute('href', '/audit-log')
    // Nothing is read on a build with no API, and each card says so — in the
    // words the aside renders.
    expect(
      screen.getAllByText("Read from the workshop's server, which this build is not connected to, so nothing is shown."),
    ).toHaveLength(2)
  })
})

describe('Profile', () => {
  it('renders the header, the Change Password form with the right autocomplete hints', () => {
    renderWithProviders(<Profile />, { role: 'owner', route: '/profile' })
    expect(screen.getByRole('heading', { level: 1, name: 'Profile' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Change Password' })).toBeInTheDocument()
    expect(screen.getByLabelText('Current Password')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByLabelText('New Password')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText('Confirm Password')).toHaveAttribute('autocomplete', 'new-password')
  })

  it('validates the confirmation on blur, before any submit, and clears it once it matches', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Profile />, { role: 'owner', route: '/profile' })
    await user.type(screen.getByLabelText('New Password'), 'correct-horse-1')
    const confirm = screen.getByLabelText('Confirm Password')
    await user.type(confirm, 'wrong')
    await user.tab()
    expect(confirm).toHaveAttribute('aria-invalid', 'true')
    expect(confirm).toHaveAccessibleDescription('Passwords do not match')

    await user.clear(confirm)
    await user.type(confirm, 'correct-horse-1')
    await user.tab()
    expect(confirm).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText('Passwords do not match')).not.toBeInTheDocument()
  })
})

describe('AuditLog', () => {
  it('lists what the server recorded, groups entries by day, and pins IPs LTR', async () => {
    renderWithProviders(<AuditLog />, { role: 'owner', route: '/audit-log' })
    expect(screen.getByRole('heading', { level: 1, name: 'Audit Log' })).toBeInTheDocument()
    expect(await screen.findByText('logged in')).toBeInTheDocument()
    expect(screen.getByText('created job card')).toBeInTheDocument()
    // Three distinct workshop days, newest first, each a heading over its own entries.
    const days = screen.getAllByRole('heading', { level: 2 })
    expect(days.map((day) => day.textContent)).toEqual([
      'Tuesday, Nov 10, 2026',
      'Monday, Nov 9, 2026',
      'Sunday, Nov 8, 2026',
    ])
    const tuesday = days[0]!.closest('section') as HTMLElement
    expect(within(tuesday).getByText('logged in')).toBeInTheDocument()
    expect(within(tuesday).queryByText('created job card')).toBeNull()
    // Row times read in the same zone as the headings: 23:30 UTC is 02:30 on
    // the Riyadh Sunday, whatever zone the browser runs in.
    const sunday = days[2]!.closest('section') as HTMLElement
    expect(within(sunday).getByText('02:30 AM')).toBeInTheDocument()
    expect(screen.getAllByText('192.168.1.45')[0]).toHaveAttribute('dir', 'ltr')
  })

  it('filters by category chip and reports an honest empty state', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AuditLog />, { role: 'owner', route: '/audit-log' })
    await screen.findByText('created job card')

    // Chips are real radios to assistive tech, not buttons.
    const auth = screen.getByRole('radio', { name: 'Auth' })
    await user.click(auth)
    expect(auth).toHaveAttribute('aria-checked', 'true')
    await waitFor(() => expect(screen.queryByText('created job card')).not.toBeInTheDocument())
    expect(screen.getByText('logged in')).toBeInTheDocument()
    expect(auditList).toHaveBeenLastCalledWith({ category: 'auth' })

    /* The server searches the whole trail, not the page already read. */
    auditList.mockResolvedValue([])
    await user.type(screen.getByRole('textbox', { name: 'Search audit log' }), 'nothing-matches-this')
    expect(await screen.findByText('No audit entries')).toBeInTheDocument()
    expect(auditList).toHaveBeenLastCalledWith({ category: 'auth', q: 'nothing-matches-this' })
    expect(screen.getByText('No entries match the current search and filter.')).toBeInTheDocument()
  })

  it('exports the chosen category as a CSV file the browser saves', async () => {
    auditExport.mockResolvedValue('at,action\r\n2026-11-10T08:00:00.000Z,create\r\n')
    /* jsdom has no object URLs; stand them in and put back what was there. */
    const saved = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL }
    const createObjectURL = vi.fn(() => 'blob:audit')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    onTestFinished(() => {
      Object.assign(URL, saved)
    })
    const user = userEvent.setup()
    renderWithProviders(<AuditLog />, { role: 'owner', route: '/audit-log' })
    await screen.findByText('created job card')

    await user.click(screen.getByRole('radio', { name: 'Data' }))
    await user.click(screen.getByRole('button', { name: 'Export' }))

    await waitFor(() => expect(auditExport).toHaveBeenCalledWith({ category: 'data' }))
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1))
  })

  it('asks for session renewals only when told to, and exports what the screen is filtered to', async () => {
    auditExport.mockResolvedValue('at,action\r\n')
    const user = userEvent.setup()
    renderWithProviders(<AuditLog />, { role: 'owner', route: '/audit-log' })
    await screen.findByText('created job card')
    expect(auditList).toHaveBeenLastCalledWith({})

    await user.click(screen.getByRole('checkbox', { name: 'Show session renewals' }))
    await waitFor(() => expect(auditList).toHaveBeenLastCalledWith({ sessionRenewals: true }))
    await user.type(screen.getByRole('textbox', { name: 'Search audit log' }), 'JC-1')
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(auditExport).toHaveBeenCalledWith({ q: 'JC-1', sessionRenewals: true }))
  })

  it('says so when the export is refused, rather than doing nothing', async () => {
    auditExport.mockRejectedValue(new Error('Export failed with status 500.'))
    const user = userEvent.setup()
    renderWithProviders(<AuditLog />, { role: 'owner', route: '/audit-log' })
    await screen.findByText('created job card')

    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(await screen.findByText('Could not export the audit log')).toBeInTheDocument()
    expect(screen.getByText('Export failed with status 500.')).toBeInTheDocument()
  })

  it('offers no Export to a role without the audit export grant', async () => {
    renderWithProviders(<AuditLog />, { role: 'advisor', route: '/audit-log' })
    await screen.findByText('created job card')
    expect(screen.queryByRole('button', { name: 'Export' })).toBeNull()
  })
})
