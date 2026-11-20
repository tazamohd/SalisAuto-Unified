import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, arabic } from '../helpers/render'
import { RepositoryError } from '@/data/repository'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { Organizations } from '@/screens/admin/Organizations'

/** Organizations (BLK-013 pack Q). Was MOCK_ONLY (an invented org tree), then
 *  an honest gap; now the platform operator's tenant directory over
 *  `/platform/organizations`, with Suspend (reason required) and Activate.
 *
 *  `platformApi` is mocked through a hoisted getter, as in
 *  `subscription.test.tsx`; `null` is the fixture build. */

const live = vi.hoisted(() => ({
  api: null as {
    listOrganizations: ReturnType<typeof vi.fn>
    listAudit: ReturnType<typeof vi.fn>
    getOrganization: ReturnType<typeof vi.fn>
    suspendOrganization: ReturnType<typeof vi.fn>
    activateOrganization: ReturnType<typeof vi.fn>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get platformApi() {
      return live.api
    },
  }
})

const base = {
  nameAr: null,
  plan: 'starter',
  createdAt: '2026-09-01T08:00:00.000Z',
  statusChangedAt: null,
  statusReason: null,
  users: { total: 7, active: 5 },
  branches: 2,
  subscription: { plan: 'starter', pendingRequest: null, lastDecision: null },
}
const ACTIVE = {
  ...base,
  id: '01JBBBBBBBBBBBBBBBBBBBBBB2',
  name: 'Gulf Motors Garage',
  slug: 'gulf-motors',
  status: 'active',
  active: true,
  version: 4,
  subscription: {
    plan: 'starter',
    pendingRequest: {
      id: '01JREQ00000000000000000001',
      fromPlan: 'starter',
      toPlan: 'pro',
      direction: 'upgrade',
      createdAt: '2026-09-10T08:00:00.000Z',
    },
    lastDecision: null,
  },
}
const SUSPENDED = {
  ...base,
  id: '01JCCCCCCCCCCCCCCCCCCCCCC3',
  name: 'Najd Auto Care',
  slug: 'najd-auto',
  status: 'suspended',
  active: false,
  version: 2,
  statusReason: 'Unpaid invoice',
}

function mockApi(rows: unknown[] = [ACTIVE, SUSPENDED]) {
  live.api = {
    listOrganizations: vi.fn().mockResolvedValue({
      rows,
      page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
      summary: { organizations: rows.length, active: 1, suspended: 1, users: 14, activeUsers: 10 },
    }),
    listAudit: vi.fn(),
    getOrganization: vi.fn().mockResolvedValue({
      organization: { ...ACTIVE, crNumber: '1010123456', vatNumber: '300000000000003' },
      subscriptionRequests: [],
      platformActivity: [],
    }),
    suspendOrganization: vi.fn().mockResolvedValue({ ...ACTIVE, status: 'suspended', active: false, version: 5 }),
    activateOrganization: vi.fn().mockResolvedValue({ ...SUSPENDED, status: 'active', active: true, version: 3 }),
  }
  return live.api
}

beforeEach(() => {
  live.api = null
})

describe('Organizations', () => {
  it('demo: shows the honest empty state and no invented organization', async () => {
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    expect(await screen.findByText('Platform administration needs the live API')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  for (const role of ['owner', 'test'] as const) {
    it(`live ${role}: refused, and the API is never asked`, async () => {
      const api = mockApi()
      const { Organizations } = await import('@/screens/admin/Organizations')
      renderWithProviders(<Organizations />, { role })

      expect(await screen.findByText('Platform administration is limited to the platform operator.')).toBeInTheDocument()
      expect(api.listOrganizations).not.toHaveBeenCalled()
    })
  }

  it('live superadmin: lists the real tenants with status, plan change and counts', async () => {
    const api = mockApi()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    expect(await screen.findByText('Gulf Motors Garage')).toBeInTheDocument()
    expect(screen.getByText('Najd Auto Care')).toBeInTheDocument()
    expect(screen.getAllByText(/Pending plan change/)).toHaveLength(1)
    expect(screen.getAllByText('5/7').length).toBeGreaterThan(0)
    expect(api.listOrganizations).toHaveBeenCalledWith({ q: undefined, status: undefined, page: 1, pageSize: 25 })
    // Suspend on the active row, Activate on the suspended one.
    expect(screen.getByRole('button', { name: 'Suspend organization: Gulf Motors Garage' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Activate organization: Najd Auto Care' })).toBeInTheDocument()
  })

  it('live superadmin: filtering by status asks the server with that filter', async () => {
    const api = mockApi()
    const user = userEvent.setup()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    await screen.findByText('Gulf Motors Garage')
    await user.selectOptions(screen.getByLabelText('Status'), 'suspended')
    await waitFor(() =>
      expect(api.listOrganizations).toHaveBeenLastCalledWith({ q: undefined, status: 'suspended', page: 1, pageSize: 25 }),
    )
  })

  it('live superadmin: an empty directory says so', async () => {
    mockApi([])
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
  })

  it('live superadmin: an error offers a retry', async () => {
    const api = mockApi()
    api.listOrganizations.mockRejectedValue(new RepositoryError('network', 'The server could not be reached.'))
    const user = userEvent.setup()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    expect(await screen.findByText('Could not read the organizations')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(api.listOrganizations).toHaveBeenCalledTimes(2))
  })

  it('suspend: the reason is required, then the real endpoint is called with reason and version', async () => {
    const api = mockApi()
    const user = userEvent.setup()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    await user.click(await screen.findByRole('button', { name: 'Suspend organization: Gulf Motors Garage' }))
    const dialog = await screen.findByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: 'Suspend' })
    expect(confirm).toBeDisabled()

    await user.type(within(dialog).getByLabelText('Reason'), 'no')
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Reason'), 't paid')
    expect(confirm).toBeEnabled()
    await user.click(confirm)

    await waitFor(() =>
      expect(api.suspendOrganization).toHaveBeenCalledWith(ACTIVE.id, { reason: 'not paid', version: 4 }),
    )
    expect(await screen.findByText('Organization suspended')).toBeInTheDocument()
    // The list is read again after the change.
    await waitFor(() => expect(api.listOrganizations.mock.calls.length).toBeGreaterThan(1))
  })

  it('suspend: a server refusal shows as an error toast in the user’s words', async () => {
    const api = mockApi()
    api.suspendOrganization.mockRejectedValue(
      new RepositoryError('conflict', 'The organization is already suspended.', { status: 409 }),
    )
    const user = userEvent.setup()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    await user.click(await screen.findByRole('button', { name: 'Suspend organization: Gulf Motors Garage' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Reason'), 'duplicate click')
    await user.click(within(dialog).getByRole('button', { name: 'Suspend' }))

    expect(await screen.findByText('Could not suspend the organization')).toBeInTheDocument()
    expect(screen.getByText('The organization is already suspended.')).toBeInTheDocument()
  })

  it('activate: a suspended tenant is activated through the real endpoint', async () => {
    const api = mockApi()
    const user = userEvent.setup()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    await user.click(await screen.findByRole('button', { name: 'Activate organization: Najd Auto Care' }))
    await waitFor(() => expect(api.activateOrganization).toHaveBeenCalledWith(SUSPENDED.id, { version: 2 }))
    expect(await screen.findByText('Organization activated')).toBeInTheDocument()
  })

  it('detail: opening a row reads that tenant and shows its registration numbers', async () => {
    const api = mockApi()
    const user = userEvent.setup()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })

    await user.click(await screen.findByText('Gulf Motors Garage'))
    await waitFor(() => expect(api.getOrganization).toHaveBeenCalledWith(ACTIVE.id))
    expect(await screen.findByText('1010123456')).toBeInTheDocument()
    expect(screen.getByText('No status changes yet.')).toBeInTheDocument()
  })

  it('Arabic: the directory is translated', async () => {
    mockApi()
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin', language: 'ar' })

    await screen.findByText('Gulf Motors Garage')
    expect(screen.getAllByText(arabic('Suspend')).length).toBeGreaterThan(0)
    expect(arabic('Suspend')).not.toBe('Suspend')
  })
})
