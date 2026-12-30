import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderScreen } from './helpers/render'

/** Timesheets (`Timesheet-Management` / `Timeclock-Payroll`) on a live build.
 *
 *  The records grouped by employee — date, clock in/out, worked hours, status —
 *  with a status filter, and the review the screen owes: a submitted sheet is
 *  approved or rejected, a rejected one goes back, an approved one is final.
 *
 *  The repository here pages like the live API — 25 rows a page unless the
 *  caller asks for more — so a screen that read one page would total 25 of the
 *  thirty sheets this suite seeds, and the figures below would catch it.
 */

const h = vi.hoisted(() => ({
  timesheets: [] as Record<string, unknown>[],
  refuse: null as { code: string; message: string } | null,
  calls: { update: 0 },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      let rows = key === 'timesheets' ? h.timesheets : []
      const filter = query.filter as Record<string, unknown> | undefined
      if (filter) {
        for (const [field, value] of Object.entries(filter)) {
          rows = rows.filter((row) => String(row[field]) === String(value))
        }
      }
      if (query.sort) {
        const [field, dir] = String(query.sort).split(':')
        rows = [...rows].sort((a, b) => {
          const left = String(a[field] ?? '')
          const right = String(b[field] ?? '')
          const order = left === right ? 0 : left > right ? 1 : -1
          return dir === 'desc' ? -order : order
        })
      }
      const pageSize = (query.pageSize as number | undefined) ?? 25
      const page = (query.page as number | undefined) ?? 1
      const start = (page - 1) * pageSize
      return {
        rows: rows.slice(start, start + pageSize),
        page: {
          page,
          pageSize,
          total: rows.length,
          totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
        },
      }
    },
    async get(id: string) {
      const row = h.timesheets.find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async update(id: string, patch: Record<string, unknown>) {
      h.calls.update += 1
      if (h.refuse) throw new actual.RepositoryError(h.refuse.code, h.refuse.message)
      const row = h.timesheets.find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      const merged = { ...row, ...patch, _version: Number(row._version ?? 1) + 1 }
      Object.assign(row, merged)
      return merged
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const { Timesheets } = await import('@/screens/hr/Timesheets')

function sheet(over: Record<string, unknown> = {}) {
  return {
    _id: '01TS0001',
    _version: 1,
    employeeId: '01EMP0001',
    employeeName: 'Yousef Al-Otaibi',
    workDate: '2026-08-12',
    clockIn: '08:00',
    clockOut: '16:30',
    minutes: 510,
    hours: 8.5,
    status: 'submitted',
    ...over,
  }
}

/** Thirty sheets for one employee: more than the API's default page. */
function period(count: number): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, index) =>
    sheet({
      _id: `01TS${String(index + 1).padStart(4, '0')}`,
      workDate: `2026-08-${String(index + 1).padStart(2, '0')}`,
      minutes: 60,
      hours: 1,
    }),
  )
}

beforeEach(() => {
  h.timesheets = [sheet()]
  h.refuse = null
  h.calls = { update: 0 }
})

afterEach(() => vi.clearAllMocks())

describe('the live timesheets', () => {
  it('groups records by employee with date, clock and hours', async () => {
    renderScreen(Timesheets, { role: 'hr' })
    const table = await screen.findByRole('table')
    expect(within(table).getByText('2026-08-12')).toBeInTheDocument()
    expect(within(table).getByText('08:00')).toBeInTheDocument()
    expect(within(table).getByText('16:30')).toBeInTheDocument()
    expect(within(table).getByText('8.50')).toBeInTheDocument()
  })

  it('filters by status', async () => {
    renderScreen(Timesheets, { role: 'hr' })
    await screen.findByRole('table')
    fireEvent.click(screen.getByRole('radio', { name: 'approved' }))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('No records match the current search and filter.')).toBeInTheDocument()
  })

  it('translates the table caption instead of leaving an English literal', async () => {
    renderScreen(Timesheets, { role: 'hr', language: 'ar' })
    await screen.findByRole('table')
    const caption = screen.getByText(`${arabic('Timesheet records for')} Yousef Al-Otaibi`)
    expect(caption).toBeInTheDocument()
    expect(screen.queryByText(/Timesheet records for/)).not.toBeInTheDocument()
  })
})

describe('the timesheet review', () => {
  it('offers the decision the server allows, to the role that may decide', async () => {
    renderScreen(Timesheets, { role: 'hr' })
    await screen.findByRole('table')

    const approve = await screen.findByRole('button', { name: /Approve/ })
    const reject = screen.getByRole('button', { name: /Reject/ })
    expect(approve).toBeInTheDocument()
    expect(reject).toBeInTheDocument()
  })

  it('offers no decision to a role that may only read the sheet', async () => {
    // `hr` is `vx` for a manager: view and export, never edit.
    renderScreen(Timesheets, { role: 'manager' })
    await screen.findByRole('table')
    expect(screen.queryByRole('button', { name: /Approve/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Reject/ })).not.toBeInTheDocument()
  })

  it('leaves one persisted status after the decision, and the sheet final', async () => {
    renderScreen(Timesheets, { role: 'hr' })
    await screen.findByRole('table')

    fireEvent.click(await screen.findByRole('button', { name: /Approve/ }))

    await waitFor(() => expect(h.calls.update).toBe(1))
    expect(h.timesheets[0]!.status).toBe('approved')
    // The sheet is approved: the server's lifecycle ends there, so the
    // screen offers no further decision on it.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Approve/ })).not.toBeInTheDocument(),
    )
    expect(screen.queryByRole('button', { name: /Reject/ })).not.toBeInTheDocument()
  })

  it('reports a decision the server refuses instead of showing it as made', async () => {
    h.refuse = { code: 'forbidden', message: 'Your role may not approve this sheet.' }
    renderScreen(Timesheets, { role: 'hr' })
    await screen.findByRole('table')

    fireEvent.click(await screen.findByRole('button', { name: /Approve/ }))

    expect(await screen.findByText('Could not update the timesheet')).toBeInTheDocument()
    expect(screen.getByText('Your role may not approve this sheet.')).toBeInTheDocument()
    expect(h.timesheets[0]!.status).toBe('submitted')
  })
})

describe('the timesheet figures', () => {
  it('totals the whole period, not the first page of it', async () => {
    h.timesheets = period(30)
    renderScreen(Timesheets, { role: 'hr' })
    await screen.findByRole('table')

    // Thirty sheets, one hour each: the hours figure covers all thirty, not
    // the twenty-five the API's default page holds.
    expect(screen.getByText('30.0')).toBeInTheDocument()
    expect(screen.getByText('Awaiting review')).toBeInTheDocument()
    expect(screen.getByText('Records shown')).toBeInTheDocument()
    // Both the record count and the review queue are the period's: thirty,
    // not the twenty-five the API's default page holds.
    expect(screen.getAllByText('30')).toHaveLength(2)
  })
})
