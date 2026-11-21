import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, arabic } from '../helpers/render'
import { RepositoryError } from '@/data/repository'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { SuperAdmin } from '@/screens/admin/SuperAdmin'

/** SuperAdmin (BLK-013 pack Q). Was MOCK_ONLY, then an honest gap; now reads
 *  `GET /platform/organizations` and `GET /platform/audit` through
 *  `platformApi`, for the platform operator only.
 *
 *  `platformApi` is `null` on the fixture build: the demo case proves the
 *  screen shows an honest empty state and no invented tenant. The live cases
 *  mock the accessor through a hoisted getter, as `subscription.test.tsx`
 *  does, to prove the real reads are what render — and that a tenant-scoped
 *  role (owner, the switch-role `test` account) is refused without the API
 *  ever being asked. */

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

const ROW = {
  id: '01JBBBBBBBBBBBBBBBBBBBBBB2',
  name: 'Gulf Motors Garage',
  nameAr: 'مرآب موتورز الخليج',
  slug: 'gulf-motors',
  plan: 'starter',
  status: 'suspended',
  active: false,
  createdAt: '2026-09-01T08:00:00.000Z',
  statusChangedAt: '2026-09-20T08:00:00.000Z',
  statusReason: 'Unpaid invoice',
  version: 3,
  users: { total: 7, active: 5 },
  branches: 2,
  subscription: { plan: 'starter', pendingRequest: null, lastDecision: null },
}

function mockApi(overrides: Partial<NonNullable<typeof live.api>> = {}) {
  live.api = {
    listOrganizations: vi.fn().mockResolvedValue({
      rows: [ROW],
      page: { page: 1, pageSize: 5, total: 1, totalPages: 1 },
      summary: { organizations: 12, active: 11, suspended: 1, users: 340, activeUsers: 301 },
    }),
    listAudit: vi.fn().mockResolvedValue({
      rows: [
        {
          id: '01JAUDIT00000000000000000A',
          actorId: '01JUSER0000000000000000001',
          actorName: 'Platform Admin',
          actorRole: 'superadmin',
          action: 'transition',
          entity: 'organization',
          entityId: ROW.id,
          orgName: ROW.name,
          reason: 'Unpaid invoice',
          at: '2026-09-20T08:00:00.000Z',
        },
      ],
    }),
    getOrganization: vi.fn(),
    suspendOrganization: vi.fn(),
    activateOrganization: vi.fn(),
    ...overrides,
  }
  return live.api
}

beforeEach(() => {
  live.api = null
})

describe('SuperAdmin', () => {
  it('demo: shows the honest empty state, no invented tenant, and asks nothing', async () => {
    const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
    renderWithProviders(<SuperAdmin />, { role: 'superadmin' })

    expect(await screen.findByText('Platform administration needs the live API')).toBeInTheDocument()
    expect(screen.queryByText('Gulf Motors Garage')).not.toBeInTheDocument()
    expect(screen.queryByText('Platform activity')).not.toBeInTheDocument()
  })

  it('live superadmin: loading first, then the real KPIs, tenants and platform activity', async () => {
    let release!: (value: unknown) => void
    const api = mockApi({
      listOrganizations: vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            release = resolve
          }),
      ),
    })
    const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
    renderWithProviders(<SuperAdmin />, { role: 'superadmin' })

    expect(await screen.findByText('Reading platform data…')).toBeInTheDocument()
    release({
      rows: [ROW],
      page: { page: 1, pageSize: 5, total: 1, totalPages: 1 },
      summary: { organizations: 12, active: 11, suspended: 1, users: 340, activeUsers: 301 },
    })

    // Once in the newest-tenants list, once as the target of the audit row.
    expect(await screen.findAllByText('Gulf Motors Garage')).toHaveLength(2)
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('340')).toBeInTheDocument()
    expect(screen.getByText('Platform activity')).toBeInTheDocument()
    expect(screen.getByText('Platform Admin')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View all organizations' })).toHaveAttribute('href', '/organizations')
    expect(api.listOrganizations).toHaveBeenCalledWith({ pageSize: 5 })
    expect(api.listAudit).toHaveBeenCalledWith({ limit: 20 })
  })

  it('live superadmin: an error offers a retry that asks again', async () => {
    const api = mockApi({
      listOrganizations: vi.fn().mockRejectedValue(new RepositoryError('network', 'The server could not be reached.')),
    })
    const user = userEvent.setup()
    const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
    renderWithProviders(<SuperAdmin />, { role: 'superadmin' })

    expect(await screen.findByText('Could not read platform data')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(api.listOrganizations).toHaveBeenCalledTimes(2))
  })

  it('live superadmin: a server 403 renders the refusal, not an error', async () => {
    mockApi({
      listOrganizations: vi
        .fn()
        .mockRejectedValue(new RepositoryError('forbidden', 'Platform administration is limited to the platform operator.')),
    })
    const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
    renderWithProviders(<SuperAdmin />, { role: 'superadmin' })

    expect(await screen.findByText('Platform administration is limited to the platform operator.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  })

  it('live superadmin: empty lists say so rather than showing invented rows', async () => {
    mockApi({
      listOrganizations: vi.fn().mockResolvedValue({
        rows: [],
        page: { page: 1, pageSize: 5, total: 0, totalPages: 1 },
        summary: { organizations: 0, active: 0, suspended: 0, users: 0, activeUsers: 0 },
      }),
      listAudit: vi.fn().mockResolvedValue({ rows: [] }),
    })
    const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
    renderWithProviders(<SuperAdmin />, { role: 'superadmin' })

    expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
    expect(screen.getByText('No platform activity yet')).toBeInTheDocument()
  })

  for (const role of ['owner', 'test', 'manager'] as const) {
    it(`live ${role}: refused, and the API is never asked`, async () => {
      const api = mockApi()
      const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
      renderWithProviders(<SuperAdmin />, { role })

      expect(await screen.findByText('Platform administration is limited to the platform operator.')).toBeInTheDocument()
      expect(api.listOrganizations).not.toHaveBeenCalled()
      expect(api.listAudit).not.toHaveBeenCalled()
    })
  }

  it('Arabic: the console headings are translated', async () => {
    mockApi()
    const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
    renderWithProviders(<SuperAdmin />, { role: 'superadmin', language: 'ar' })

    expect(await screen.findByText(arabic('Platform activity'))).toBeInTheDocument()
    expect(arabic('Platform activity')).not.toBe('Platform activity')
    expect(screen.getByText('مرآب موتورز الخليج')).toBeInTheDocument()
  })
})
