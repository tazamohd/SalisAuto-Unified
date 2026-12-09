import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite. */
import { CreateLeaveRequest } from '@/screens/hr/leave-create'

/** Vercel review (PR 316): the leave-request form's employee select read one
 *  `useCollection` page — 25 rows on the live server — so HR could not file a
 *  request for anyone past the first page. The form now reads the whole staff
 *  list (`useWholeCollection`).
 *
 *  The employee list is mocked at the repository seam and pages exactly like
 *  the server (default pageSize 25, honoured when asked for more), so this
 *  fails against a page-1 read and passes only when every employee is
 *  fetched. */

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return { ...mod, isLive: true }
})

/** Thirty staff — five more than one server page holds. */
const STAFF = Array.from({ length: 30 }, (_, index) => ({
  _id: `01EMP${String(index + 1).padStart(4, '0')}`,
  employeeNumber: `EMP-${String(index + 1).padStart(4, '0')}`,
  name: `Employee ${String(index + 1).padStart(2, '0')}`,
  status: 'active',
}))

function pagedList(all: readonly Record<string, unknown>[]) {
  return async (query?: { page?: number; pageSize?: number }) => {
    const pageSize = query?.pageSize ?? 25
    const page = query?.page ?? 1
    const rows = all.slice((page - 1) * pageSize, page * pageSize)
    return {
      rows,
      page: { page, pageSize, total: all.length, totalPages: Math.ceil(all.length / pageSize) },
    }
  }
}

afterEach(() => vi.restoreAllMocks())

describe('CreateLeaveRequest — a staff list past one server page', () => {
  it('offers every employee, not only the first 25', async () => {
    vi.spyOn(repository.employees, 'list').mockImplementation(pagedList(STAFF) as never)
    const user = userEvent.setup()
    renderWithProviders(<CreateLeaveRequest onClose={() => {}} />, { role: 'hr' })

    const select = await screen.findByRole('combobox', { name: /Employee/ })
    // Employee 30 sits on page 2 of the server's 25-row pages; a page-1 read
    // simply never offers them.
    expect(await within(select).findByRole('option', { name: /Employee 30/ })).toBeInTheDocument()
    expect(within(select).getAllByRole('option')).toHaveLength(STAFF.length + 1) // + the placeholder

    await user.selectOptions(select, STAFF[29]._id)
    expect(select).toHaveValue(STAFF[29]._id)
  })
})
