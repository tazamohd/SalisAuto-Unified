import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
import { RepositoryError, type OrgSettingsRow } from '@/data/repository'

/** Settings (BLK-013, pack P). Previously an honest gap naming
 *  `workshopSettings`; now `org_settings` through `orgSettingsApi`
 *  (`server/src/routes/org-settings.ts`).
 *
 *  `orgSettingsApi` is null on the fixture build, like `subscriptionApi`: the
 *  fixture case proves the gap stays honest (no invented phone, no Save), the
 *  live cases mock the api to prove the read, the minimal-patch write with its
 *  version, the 409 reload, the inline field error, and the owner/manager/
 *  read-only split the server enforces. */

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
  }
})

const BRANCH = '01JAAAAAAAAAAAAAAAAAAABR01'

function row(overrides: Partial<OrgSettingsRow> = {}): OrgSettingsRow {
  return {
    _id: '01JSETTINGSORGROW000000001',
    _version: 3,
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

async function mount(role: 'owner' | 'manager' | 'advisor' = 'owner', language: 'en' | 'ar' = 'en') {
  const { Settings } = await import('@/screens/admin/Settings')
  return renderWithProviders(<Settings />, { role, language })
}

describe('Settings', () => {
  it('fixture: shows the honest gap — no invented phone, no Save', async () => {
    live.org = null
    await mount()
    /* The collection exists now (org_settings, BLK-013 pack P); what a fixture
     * build lacks is the server, and the copy says exactly that — as a headed
     * `NotAvailable` region in the user's words, with no environment variable,
     * endpoint or collection identifier printed (SettingsHome.dc.html). */
    const region = await screen.findByRole('group', { name: 'Workshop settings · Not available yet' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Workshop settings' })).toBeInTheDocument()
    expect(within(region).getByText(/which this build is not connected to\.$/)).toBeInTheDocument()
    expect(screen.queryByText(/VITE_API_URL/)).not.toBeInTheDocument()
    expect(screen.queryByText('org-settings')).not.toBeInTheDocument()
    expect(screen.queryByText(/no data source yet/)).not.toBeInTheDocument()
    expect(screen.queryByText(/no collection this API serves/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Workshop phone number')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Save Changes/ })).not.toBeInTheDocument()
  })

  it('live, loading: says it is reading', async () => {
    live.api = api(null, { admin: vi.fn(() => new Promise(() => {})) })
    await mount()
    expect(await screen.findByText('Reading settings…')).toBeInTheDocument()
  })

  it('live, error: offers a retry', async () => {
    live.api = api(null, { admin: vi.fn().mockRejectedValue(new RepositoryError('internal', 'boom', { status: 500 })) })
    await mount()
    expect(await screen.findByText('Could not read settings')).toBeInTheDocument()
  })

  it('live, 403: permission denied rather than an error', async () => {
    live.api = api(null, { admin: vi.fn().mockRejectedValue(new RepositoryError('forbidden', 'no', { status: 403 })) })
    await mount()
    expect(await screen.findByText('Permission Denied')).toBeInTheDocument()
  })

  it('hub: links each category to the screen that owns it, and draws no price or upgrade', async () => {
    live.api = api({ org: null, branches: [] })
    await mount()
    await screen.findByText('No settings recorded yet. Fields show Not set until saved.')
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    for (const to of ['/branches', '/zatca-settings', '/templates', '/vat-settings', '/integrations', '/subscription', '/audit-log']) {
      expect(hrefs).toContain(to)
    }
    expect(screen.queryByText(/Upgrade|Users & roles|Price list/)).not.toBeInTheDocument()
  })

  it('live, empty: says nothing is recorded and the first save sends no version', async () => {
    live.api = api({ org: null, branches: [] })
    const user = userEvent.setup()
    await mount()
    expect(await screen.findByText('No settings recorded yet. Fields show Not set until saved.')).toBeInTheDocument()
    /* Twice: the hub's header subtitle and the workshop profile. */
    expect(await screen.findAllByText('Real Workshop Co')).toHaveLength(2)
    expect(screen.getAllByText('Not set').length).toBeGreaterThan(0)

    const save = screen.getByRole('button', { name: /Save Changes/ })
    expect(save).toBeDisabled()
    await user.type(screen.getByLabelText('Workshop phone number'), '+966 11 234 5678')
    await user.click(save)
    await waitFor(() => expect(live.api!.saveOrg).toHaveBeenCalledWith({ contactPhone: '+966 11 234 5678' }, undefined))
    expect(await screen.findByText('Settings saved')).toBeInTheDocument()
  })

  it('live, populated: renders the recorded values and saves only the change with its version', async () => {
    live.api = api({ org: row({ contactPhone: '+966 11 000 0000', notifyEmail: true }), branches: [] })
    const user = userEvent.setup()
    await mount()
    const input = await screen.findByLabelText('Workshop phone number')
    expect(input).toHaveValue('+966 11 000 0000')
    expect(screen.getByRole('switch', { name: 'Email notifications' })).toHaveAttribute('aria-checked', 'true')

    await user.clear(input)
    await user.type(input, '+966 11 999 9999')
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    await waitFor(() => expect(live.api!.saveOrg).toHaveBeenCalledWith({ contactPhone: '+966 11 999 9999' }, 3))
  })

  it('live: the efficiency target is a whole percent up to 200, and blank clears it', async () => {
    live.api = api({ org: row({ technicianEfficiencyTargetPct: 85 }), branches: [] })
    await mount()
    const target = await screen.findByLabelText('Billed hours as a share of clocked hours (%)')
    expect(target).toHaveValue('85')

    const user = userEvent.setup()
    await user.clear(target)
    await user.type(target, '201')
    expect(screen.getByText('Enter a whole number from 1 to 200.')).toBeInTheDocument()
    expect(target).toHaveAccessibleDescription('Enter a whole number from 1 to 200.')

    await user.clear(target)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(live.api!.saveOrg).toHaveBeenCalledWith({ technicianEfficiencyTargetPct: null }, 3))
  })

  it('live, 409: says it reloaded and reads again', async () => {
    live.api = api(
      { org: row(), branches: [] },
      { saveOrg: vi.fn().mockRejectedValue(new RepositoryError('version_conflict', 'changed', { status: 409 })) },
    )
    const user = userEvent.setup()
    await mount()
    await user.click(await screen.findByRole('switch', { name: 'SMS notifications' }))
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    expect(await screen.findByText('Settings changed since you loaded them — reloaded')).toBeInTheDocument()
    await waitFor(() => expect(live.api!.admin.mock.calls.length).toBeGreaterThanOrEqual(2))
  })

  it('live, field error: lands inline on the control', async () => {
    live.api = api(
      { org: null, branches: [] },
      {
        saveOrg: vi
          .fn()
          .mockRejectedValue(new RepositoryError('bad_request', 'not a phone number', { status: 400, field: 'contactPhone' })),
      },
    )
    const user = userEvent.setup()
    await mount()
    await user.type(await screen.findByLabelText('Workshop phone number'), 'abc')
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    expect(await screen.findByText('not a phone number')).toBeInTheDocument()
    expect(screen.getByLabelText('Workshop phone number')).toHaveAttribute('aria-invalid', 'true')
  })

  it("manager: edits their own branch's override, showing what is inherited", async () => {
    live.api = api({ org: row({ contactPhone: '+966 11 000 0000' }), branches: [] })
    const user = userEvent.setup()
    await mount('manager')
    expect(
      await screen.findByText('You are editing your branch. Organization-wide settings are changed by an owner.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Inherited from organization')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Workshop phone number'), '+966 12 888 7777')
    await user.click(screen.getByRole('button', { name: /Save Changes/ }))
    await waitFor(() =>
      expect(live.api!.saveBranch).toHaveBeenCalledWith(BRANCH, { contactPhone: '+966 12 888 7777' }, undefined),
    )
    expect(live.api!.saveOrg).not.toHaveBeenCalled()
  })

  it('a role without settings:e sees a read-only form', async () => {
    live.api = api({ org: row({ contactPhone: '+966 11 000 0000' }), branches: [] })
    await mount('advisor')
    expect(
      await screen.findByText('Read-only — your role can view these settings but not change them.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Workshop phone number')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Save Changes/ })).not.toBeInTheDocument()
  })

  it('renders in Arabic', async () => {
    live.api = api({ org: null, branches: [] })
    await mount('owner', 'ar')
    expect(await screen.findByText(arabic('Workshop profile'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Notification preferences'))).toBeInTheDocument()
  })
})
