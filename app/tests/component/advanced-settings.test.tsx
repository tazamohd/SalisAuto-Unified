import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
import { RepositoryError, type OrgSettingsRow } from '@/data/repository'

/** Advanced Settings (BLK-013, pack P). Previously an honest gap naming
 *  `workshopSettings`; now `org_settings` through `orgSettingsApi`.
 *
 *  Proves: the fixture build keeps the honest gap; an owner edits the org
 *  defaults (hours, prefixes) and only the change is sent, with its version; a
 *  server field error lands on the weekday it names; a manager is locked to
 *  their own branch, sees no org-only sections and can revert the override;
 *  the VAT rate is shown read-only as deployment configuration. */

type Api = {
  admin: ReturnType<typeof vi.fn>
  effective: ReturnType<typeof vi.fn>
  saveOrg: ReturnType<typeof vi.fn>
  saveBranch: ReturnType<typeof vi.fn>
  resetBranch: ReturnType<typeof vi.fn>
}

const live = vi.hoisted(() => ({
  api: null as Api | null,
  org: null as { taxProfile: ReturnType<typeof vi.fn> } | null,
  /** Rows for the `integrations` collection, or null to leave the real
   *  fixture seam alone (V5-03). */
  integrations: null as Record<string, unknown>[] | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get orgSettingsApi() {
      return live.api
    },
    get organizationApi() {
      return live.org
    },
    /** The repository the screen reads its collections through. Only
     *  `integrations` is replaced, and only when a test asks for it. */
    get repository() {
      if (!live.integrations) return mod.repository
      const rows = live.integrations
      return {
        ...mod.repository,
        integrations: {
          ...mod.repository.integrations,
          list: async () => ({
            rows,
            page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 },
          }),
        },
      }
    },
  }
})

const BRANCH = '01JAAAAAAAAAAAAAAAAAAABR01'

function row(overrides: Partial<OrgSettingsRow> = {}): OrgSettingsRow {
  return {
    _id: '01JSETTINGSORGROW000000001',
    _version: 2,
    branchId: null,
    updatedAt: '2026-09-20T10:00:00.000Z',
    updatedBy: null,
    contactPhone: null,
    businessHours: null,
    notifyEmail: null,
    notifySms: null,
    invoiceTerms: null,
    invoiceTermsAr: null,
    invoiceFooter: null,
    invoiceFooterAr: null,
    defaultLanguage: null,
    timezone: null,
    calendar: null,
    displayPrefixes: null,
    ...overrides,
  }
}

function api(admin: unknown, extra: Partial<Api> = {}): Api {
  return {
    admin: vi.fn().mockResolvedValue(admin),
    effective: vi.fn().mockResolvedValue({ settings: {}, sources: {}, branchId: BRANCH }),
    saveOrg: vi.fn().mockResolvedValue(row()),
    saveBranch: vi.fn().mockResolvedValue(row({ branchId: BRANCH })),
    resetBranch: vi.fn().mockResolvedValue(undefined),
    ...extra,
  }
}

beforeEach(() => {
  live.api = null
  live.integrations = null
  live.org = {
    taxProfile: vi.fn().mockResolvedValue({
      name: 'Real Workshop Co',
      nameAr: null,
      vatNumber: null,
      crNumber: null,
      vatRateBps: 1500,
      vatRateSource: 'deployment-configuration',
    }),
  }
})

async function mount(role: 'owner' | 'manager' = 'owner', language: 'en' | 'ar' = 'en') {
  const { AdvancedSettings } = await import('@/screens/admin/AdvancedSettings')
  return renderWithProviders(<AdvancedSettings />, { role, language })
}

describe('AdvancedSettings', () => {
  it('fixture: shows the honest gap — no invented hours, prefixes or Save', async () => {
    live.org = null
    await mount()
    /* The collection exists now (org_settings, BLK-013 pack P); what a fixture
     * build lacks is the API, and the copy says exactly that (A6 minor). */
    expect(await screen.findByText('Advanced Settings needs the API')).toBeInTheDocument()
    expect(screen.getByText(/Set VITE_API_URL to manage settings/)).toBeInTheDocument()
    expect(screen.queryByText(/no data source yet/)).not.toBeInTheDocument()
    expect(screen.queryByText(/no collection this API serves/)).not.toBeInTheDocument()
    expect(screen.queryByText('Business hours')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Save Changes/ })).not.toBeInTheDocument()
  })

  it('live, loading and error states', async () => {
    live.api = api(null, { admin: vi.fn(() => new Promise(() => {})) })
    const first = await mount()
    expect(await screen.findByText('Reading settings…')).toBeInTheDocument()
    first.unmount()

    live.api = api(null, { admin: vi.fn().mockRejectedValue(new RepositoryError('internal', 'boom', { status: 500 })) })
    await mount()
    expect(await screen.findByText('Could not read settings')).toBeInTheDocument()
  })

  it('owner, empty: opening Saturday sends the whole week once, with no version', async () => {
    live.api = api({ org: null, branches: [] })
    const user = userEvent.setup()
    await mount()
    expect(await screen.findByText('Business hours')).toBeInTheDocument()
    expect(screen.getByText('Invoice text')).toBeInTheDocument()

    await user.click(screen.getByRole('switch', { name: 'Closed — Saturday' }))
    fireEvent.change(screen.getByLabelText('Opens — Saturday'), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText('Closes — Saturday'), { target: { value: '17:30' } })
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))

    await waitFor(() => expect(live.api!.saveOrg).toHaveBeenCalledTimes(1))
    const [patch, version] = live.api!.saveOrg.mock.calls[0]!
    expect(version).toBeUndefined()
    expect(Object.keys(patch)).toEqual(['businessHours'])
    expect(patch.businessHours).toHaveLength(7)
    expect(patch.businessHours[6]).toEqual({ day: 6, closed: false, opensAt: '08:00', closesAt: '17:30' })
    expect(patch.businessHours[0]).toEqual({ day: 0, closed: true, opensAt: null, closesAt: null })
  })

  it('owner, populated: a display prefix is upper-cased and saved with the version', async () => {
    live.api = api({ org: row({ displayPrefixes: { receipt: 'RCT' } }), branches: [] })
    const user = userEvent.setup()
    await mount()
    expect(await screen.findByLabelText('Receipt')).toHaveValue('RCT')
    await user.type(screen.getByLabelText('Invoice'), 'inv')
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    await waitFor(() =>
      expect(live.api!.saveOrg).toHaveBeenCalledWith({ displayPrefixes: { invoice: 'INV', receipt: 'RCT' } }, 2),
    )
  })

  it('a server error on one weekday lands on that row', async () => {
    live.api = api(
      { org: null, branches: [] },
      {
        saveOrg: vi.fn().mockRejectedValue(
          new RepositoryError('bad_request', 'closing time must be after opening time', {
            status: 400,
            field: 'businessHours.6.closesAt',
          }),
        ),
      },
    )
    const user = userEvent.setup()
    await mount()
    await user.click(await screen.findByRole('switch', { name: 'Closed — Saturday' }))
    fireEvent.change(screen.getByLabelText('Opens — Saturday'), { target: { value: '18:00' } })
    fireEvent.change(screen.getByLabelText('Closes — Saturday'), { target: { value: '08:00' } })
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    expect(await screen.findByText('closing time must be after opening time')).toBeInTheDocument()
    expect(screen.getByLabelText('Closes — Saturday')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows the VAT rate read-only, as deployment configuration', async () => {
    live.api = api({ org: null, branches: [] })
    await mount()
    expect(await screen.findByText('15%')).toBeInTheDocument()
    expect(screen.getByText('Set by deployment configuration')).toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: /VAT/ })).not.toBeInTheDocument()
  })

  it('manager: locked to their branch, no org-only sections, can revert the override', async () => {
    live.api = api({
      org: row({ contactPhone: '+966 11 000 0000' }),
      branches: [row({ _id: '01JSETTINGSBRANCHROW000001', _version: 4, branchId: BRANCH, contactPhone: '+966 12 111 2222' })],
    })
    const user = userEvent.setup()
    await mount('manager')
    expect(await screen.findByText('Branch contact')).toBeInTheDocument()
    expect(screen.queryByText('Invoice text')).not.toBeInTheDocument()
    expect(screen.queryByText('Display prefixes')).not.toBeInTheDocument()
    expect(screen.queryByText('Organization default')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Workshop phone number')).toHaveValue('+966 12 111 2222')

    await user.click(screen.getByRole('button', { name: /Reset to organization default/ }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(live.api!.resetBranch).toHaveBeenCalledWith(BRANCH, 4))
  })

  it('manager: saving hours writes the branch override, never the org row', async () => {
    live.api = api({ org: null, branches: [] })
    const user = userEvent.setup()
    await mount('manager')
    await user.click(await screen.findByRole('switch', { name: 'Closed — Sunday' }))
    fireEvent.change(screen.getByLabelText('Opens — Sunday'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Closes — Sunday'), { target: { value: '21:00' } })
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    await waitFor(() => expect(live.api!.saveBranch).toHaveBeenCalledTimes(1))
    expect(live.api!.saveBranch.mock.calls[0]![0]).toBe(BRANCH)
    expect(live.api!.saveOrg).not.toHaveBeenCalled()
  })

  it('translates the reset dialog, description included, in Arabic', async () => {
    live.api = api({
      org: row({ contactPhone: '+966 11 000 0000' }),
      branches: [row({ _id: '01JSETTINGSBRANCHROW000001', _version: 4, branchId: BRANCH, contactPhone: '+966 12 111 2222' })],
    })
    const user = userEvent.setup()
    await mount('manager', 'ar')
    await user.click(await screen.findByRole('button', { name: new RegExp(arabic('Reset to organization default')) }))
    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByText(
        arabic("This branch's own hours, phone and notification choices are removed; the organization values apply again."),
      ),
    ).toBeInTheDocument()
    expect(within(dialog).queryByText(/organization values apply again/)).not.toBeInTheDocument()
  })

  it('renders in Arabic', async () => {
    live.api = api({ org: null, branches: [] })
    await mount('owner', 'ar')
    expect(await screen.findByText(arabic('Business hours'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Display prefixes'))).toBeInTheDocument()
  })

  /** V5-03: this summary is the *other* consumer of `integrations.status`.
   *
   *  It compared against `'connected'`, a value migration 0104 removed from
   *  the column's CHECK, so every provider the Integration Center had
   *  successfully checked would have read **Not connected** here — a second,
   *  disagreeing answer to the one question that work exists to answer once.
   *  Codex review raised it; this pins the four-state vocabulary. */
  it('reads the Integration Center’s four statuses, not the removed “connected”', async () => {
    live.api = api({ row: row(), branches: [] })
    live.integrations = [
      { _id: '01JINTEG0000000000000LIVE1', name: 'Card payment gateway', ar: '', status: 'live' },
      { _id: '01JINTEG0000000000000SAND1', name: 'SMS and WhatsApp messaging', ar: '', status: 'sandbox' },
      { _id: '01JINTEG0000000000000NEED1', name: 'Accounting ledger export', ar: '', status: 'needs_credentials' },
      { _id: '01JINTEG00000000000000NOT1', name: 'Maps and geocoding', ar: '', status: 'not_connected' },
    ]
    await mount()

    const gateway = await screen.findByText('Card payment gateway')
    const integrations = gateway.closest('div')?.parentElement as HTMLElement
    expect(within(integrations).getByText('Live')).toBeInTheDocument()

    expect(await screen.findByText('Sandbox')).toBeInTheDocument()
    expect(screen.getByText('Needs credentials')).toBeInTheDocument()
    expect(screen.getByText('Not connected')).toBeInTheDocument()
    /* And never the word the database no longer allows. */
    expect(screen.queryByText('Connected')).not.toBeInTheDocument()
  })
})
