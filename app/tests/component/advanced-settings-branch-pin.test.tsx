/** A6 minor: the superadmin's "Settings for" branch picker pins its own org.
 *
 *  AdvancedSettings lets an org-wide role pick which branch's override it edits.
 *  `superadmin` is org-wide too, and its platform scope lets `GET /branches`
 *  answer with every tenant's branches — so the picker offered another tenant's
 *  branch, which would pair it with this org's settings (the server refuses
 *  the save with 404, but the picker should never offer it). The repository is
 *  mocked the way the server behaves for a platform principal: every tenant's
 *  branches, narrowed only by an explicit `filter[orgId]`. */
import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { AdvancedSettings } from '@/screens/admin/AdvancedSettings'

const HOME_ORG = '01JAAAAAAAAAAAAAAAAAAAAAA1'
const OTHER_ORG = '01JBBBBBBBBBBBBBBBBBBBBBB2'

const h = vi.hoisted(() => ({
  listCalls: [] as { key: string; query: Record<string, unknown> }[],
}))

const BRANCHES = [
  { _id: '01JAAAAAAAAAAAAAAAAAAABR01', _version: 1, orgId: HOME_ORG, name: 'Home Main', nameAr: '', city: '', isMain: true },
  { _id: '01JAAAAAAAAAAAAAAAAAAABR02', _version: 1, orgId: HOME_ORG, name: 'Home East', nameAr: '', city: '', isMain: false },
  { _id: '01JBBBBBBBBBBBBBBBBBBBBBR1', _version: 1, orgId: OTHER_ORG, name: 'Neighbour Main', nameAr: '', city: '', isMain: true },
]

vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return {
    ...actual,
    useSession: () => ({
      ...actual.useSession(),
      user: {
        id: '01JUSERSUPERADMINXXXXXXXXX',
        email: 'admin@salisauto.com',
        name: 'Platform Admin',
        role: 'superadmin' as const,
        orgId: HOME_ORG,
        branchId: null,
      },
    }),
  }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      h.listCalls.push({ key, query })
      let rows = key === 'branches' ? BRANCHES.slice() : []
      for (const [field, value] of Object.entries((query.filter ?? {}) as Record<string, unknown>)) {
        rows = rows.filter((row) => (row as Record<string, unknown>)[field] === value)
      }
      return { rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } }
    },
    async get() {
      throw new actual.RepositoryError('not_found', 'none')
    },
  })
  return {
    ...actual,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    orgSettingsApi: {
      /* Plain functions: the suite resets vi.fn implementations between tests. */
      admin: async () => ({ org: null, branches: [] }),
      effective: async () => ({ settings: {}, sources: {}, branchId: null }),
      saveOrg: async () => null,
      saveBranch: async () => null,
      resetBranch: async () => undefined,
    },
    organizationApi: null,
  }
})

beforeEach(() => {
  h.listCalls = []
})

describe('AdvancedSettings branch picker', () => {
  it('offers a superadmin only its own org’s branches, asking the server for exactly those', async () => {
    const { AdvancedSettings } = await import('@/screens/admin/AdvancedSettings')
    renderWithProviders(<AdvancedSettings />, { role: 'superadmin' })

    const picker = await screen.findByRole('combobox', { name: /Settings for/ })
    await within(picker).findByRole('option', { name: 'Home East' })
    const options = within(picker).getAllByRole('option').map((option) => option.textContent)
    expect(options).toContain('Home Main')
    expect(options).not.toContain('Neighbour Main')

    const branchReads = h.listCalls.filter((call) => call.key === 'branches')
    expect(branchReads.length).toBeGreaterThan(0)
    for (const call of branchReads) expect(call.query).toMatchObject({ filter: { orgId: HOME_ORG } })
  })
})
