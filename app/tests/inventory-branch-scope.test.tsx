import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'

/** The inventory screen's branch scope (G7).
 *
 *  The scope line named the branch by its raw id, on the belief that
 *  nothing could name it: the design puts the store's name there, and the
 *  screen said so with an identifier instead. `GET /branches` serves the
 *  directory, so the name is read from it now - and a build with no server
 *  says the name needs one rather than printing the id as if it were a
 *  store. */
const h = vi.hoisted(() => ({ branchList: vi.fn() }))

const BRANCH = {
  _id: 'BR-1',
  name: 'Riyadh Main',
  nameAr: '\u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0631\u0626\u064a\u0633\u064a',
  city: 'Riyadh',
  isMain: true,
}

const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } })

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    repository: {
      ...actual.repository,
      branches: { ...actual.repository.branches, list: h.branchList },
    },
  }
})

/* The session carries the branch the screen is scoped to; in a demo build
 *  there is no account behind the picked role, so the scope has none either. */
vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return {
    ...actual,
    useSession: () => ({
      ...actual.useSession(),
      user: {
        id: 'U-1',
        email: 'owner@fixture.test',
        name: 'Fixture Owner',
        role: 'owner',
        baseRole: 'owner',
        orgId: 'ORG-1',
        branchId: 'BR-1',
      },
    }),
  }
})

const { Inventory } = await import('@/screens/feature/Inventory')

beforeEach(() => {
  h.branchList.mockReset()
  h.branchList.mockResolvedValue(page([BRANCH]))
})

describe('The inventory scope line', () => {
  it('names the branch instead of printing its id', async () => {
    renderWithProviders(<Inventory />, { role: 'owner' })

    expect(await screen.findByText('Riyadh Main')).toBeInTheDocument()
    expect(screen.queryByText('BR-1')).not.toBeInTheDocument()
  })

  it('names the branch in Arabic when the session is in Arabic', async () => {
    renderWithProviders(<Inventory />, { role: 'owner', language: 'ar' })

    expect(await screen.findByText(BRANCH.nameAr)).toBeInTheDocument()
    expect(screen.queryByText(BRANCH.name)).not.toBeInTheDocument()
  })

  it('says the name needs the server when there is no server to read it from', async () => {
    h.branchList.mockResolvedValue(page([]))
    renderWithProviders(<Inventory />, { role: 'owner' })

    expect(
      await screen.findByText(
        'Stock for the branch this session belongs to. Its name is read from the workshop server, which this build is not connected to.',
      ),
    ).toBeInTheDocument()
    /* No name is invented, and the id is not shown in its place. */
    expect(screen.queryByText('Riyadh Main')).not.toBeInTheDocument()
    expect(screen.queryByText('BR-1')).not.toBeInTheDocument()
  })

  it('says the same in Arabic', async () => {
    h.branchList.mockResolvedValue(page([]))
    renderWithProviders(<Inventory />, { role: 'owner', language: 'ar' })

    expect(
      await screen.findByText(
        arabic(
          'Stock for the branch this session belongs to. Its name is read from the workshop server, which this build is not connected to.',
        ),
      ),
    ).toBeInTheDocument()
  })
})
