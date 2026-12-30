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
 *  store.
 *
 *  The branch is read by its id (`GET /branches/:id`), not found in the
 *  list: the list is one page of a paged API, so a branch past the first
 *  page was never in it and the line said the name needed the server. */
const h = vi.hoisted(() => ({ branchList: vi.fn(), branchGet: vi.fn() }))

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
      branches: { ...actual.repository.branches, list: h.branchList, get: h.branchGet },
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
const { RepositoryError } = await import('@/data/repository')

/** The server's answer for a branch it does not serve: there is none to read
 *  the name from. */
const noSuchBranch = () => Promise.reject(new RepositoryError('not_found', 'Not found', { status: 404 }))

beforeEach(() => {
  h.branchList.mockReset()
  h.branchGet.mockReset()
  h.branchList.mockResolvedValue(page([BRANCH]))
  h.branchGet.mockImplementation((id: string) => (id === BRANCH._id ? Promise.resolve(BRANCH) : noSuchBranch()))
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

  it('names a branch that is not on the first page of the directory', async () => {
    /* A full first page of other branches, and the session's branch is not
     * among them - what a workshop with more branches than a page holds gets
     * for every branch past the first few. The name is still read. */
    const others = Array.from({ length: 25 }, (_, index) => ({
      _id: `BR-OTHER-${index + 1}`,
      name: `Other Branch ${index + 1}`,
      nameAr: '',
      city: 'Jeddah',
      isMain: false,
    }))
    h.branchList.mockResolvedValue({ rows: others, page: { page: 1, pageSize: 25, total: 26, totalPages: 2 } })
    renderWithProviders(<Inventory />, { role: 'owner' })

    expect(await screen.findByText('Riyadh Main')).toBeInTheDocument()
    expect(h.branchGet).toHaveBeenCalledWith('BR-1')
    expect(screen.queryByText('BR-1')).not.toBeInTheDocument()
  })

  it('says the name needs the server when there is no server to read it from', async () => {
    h.branchList.mockResolvedValue(page([]))
    h.branchGet.mockImplementation(noSuchBranch)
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
    h.branchGet.mockImplementation(noSuchBranch)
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
