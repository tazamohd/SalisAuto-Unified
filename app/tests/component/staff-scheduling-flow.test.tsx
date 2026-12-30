import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { StaffScheduling } from '@/screens/hr/StaffScheduling'
import { renderScreen } from '../helpers/render'

/** Staff Scheduling (F-137) end to end, on a live build.
 *
 *  The collection hooks are NOT mocked here: the screen runs against a
 *  repository that behaves like the live API, so a create really creates, a
 *  publish really publishes, and the list really is read again afterwards.
 *  That is the part the earlier suite skipped — it asserted the call the
 *  screen made, not what the roster looked like afterwards.
 *
 *  Two server rules are stood in for by the repository, because they are the
 *  server's and not the screen's: a technician reads published shifts only
 *  (RLS, `r_published`), and a write the principal may not make is refused
 *  with the server's own error.
 */

/** Minutes from midnight as the server formats them: `08:00`. */
function label(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`
}

/** Today, as the screen's own day picker holds it. */
function today(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const h = vi.hoisted(() => ({
  shifts: [] as Record<string, unknown>[],
  employees: [] as Record<string, unknown>[],
  refuse: null as { code: string; message: string } | null,
  calls: { create: 0, update: 0, list: 0 },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rowsOf = (key: string) =>
    (key === 'staffSchedules' ? h.shifts : key === 'employees' ? h.employees : []) as Record<string, unknown>[]
  const role = () => window.localStorage.getItem('salis-role')

  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      h.calls.list += 1
      let rows = rowsOf(key)
      /* The technician's roster is the published one — the server's own scope
       * rule, so the screen is never asked to trim anything. */
      if (key === 'staffSchedules' && role() === 'technician') {
        rows = rows.filter((row) => row.published === true)
      }
      const filter = query.filter as Record<string, unknown> | undefined
      if (filter) {
        for (const [field, value] of Object.entries(filter)) {
          rows = rows.filter((row) => String(row[field]) === String(value))
        }
      }
      if (query.q) {
        const needle = String(query.q).toLowerCase()
        rows = rows.filter((row) =>
          [row.employeeName, row.roleLabel, row.bay]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(needle)),
        )
      }
      if (query.sort) {
        const [field, dir] = String(query.sort).split(':')
        rows = [...rows].sort((a, b) => {
          const left = a[field] ?? ''
          const right = b[field] ?? ''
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
      const row = rowsOf(key).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      h.calls.create += 1
      if (h.refuse) throw new actual.RepositoryError(h.refuse.code, h.refuse.message)
      /* The server derives the employee's name from the id and formats the
       * minutes into the two time labels the roster shows; a draft is
       * unpublished until a manager publishes it. */
      const employee = h.employees.find((e) => e._id === input.employeeId)
      const startMinute = Number(input.startMinute)
      const endMinute = Number(input.endMinute)
      const row = {
        _id: `SHIFT${h.calls.create}`,
        _version: 1,
        employeeName: employee?.name ?? '',
        published: false,
        publishedAt: null,
        overnight: endMinute > 1440,
        startTime: label(startMinute),
        endTime: label(endMinute),
        ...input,
      }
      h.shifts.push(row)
      return row
    },
    async update(id: string, patch: Record<string, unknown>) {
      h.calls.update += 1
      if (h.refuse) throw new actual.RepositoryError(h.refuse.code, h.refuse.message)
      const row = h.shifts.find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      /* The server derives `publishedAt` from the flag it was sent. */
      const merged = {
        ...row,
        ...patch,
        publishedAt: patch.published === true ? '2026-07-24T12:00:00.000Z' : null,
        _version: Number(row._version ?? 1) + 1,
      }
      Object.assign(row, merged)
      return merged
    },
    async delete(id: string) {
      const index = h.shifts.findIndex((r) => r._id === id)
      if (index >= 0) h.shifts.splice(index, 1)
    },
    async bulkCreate() {
      return []
    },
    async bulkUpdate(ids: string[], patch: Record<string, unknown>) {
      const updated = h.shifts.filter((r) => ids.includes(String(r._id))).map((r) => Object.assign(r, patch))
      return updated
    },
    async bulkDelete() {},
  })

  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

function shift(over: Record<string, unknown> = {}) {
  return {
    _id: '01SHIFT0001',
    _version: 1,
    employeeId: '01EMP0001',
    employeeName: 'Fatima Al-Zahrani',
    workDate: today(),
    startMinute: 480,
    endMinute: 960,
    /* The server formats the minutes; the screen shows these strings. */
    startTime: '08:00',
    endTime: '16:00',
    overnight: false,
    roleLabel: 'Service Advisor',
    bay: null,
    published: true,
    publishedAt: '2026-07-24T12:00:00.000Z',
    notes: null,
    ...over,
  }
}

beforeEach(() => {
  h.shifts = [shift()]
  h.employees = [{ _id: '01EMP0001', employeeNumber: 'EMP-0001', name: 'Fatima Al-Zahrani', status: 'active' }]
  h.refuse = null
  h.calls = { create: 0, update: 0, list: 0 }
})

afterEach(() => vi.clearAllMocks())

describe('the roster, start to finish', () => {
  it('adds a shift and shows it on the roster after the write', async () => {
    renderScreen(StaffScheduling, { role: 'manager' })

    // The picker lists the workshop's active people once they are read.
    await screen.findByRole('option', { name: /Fatima Al-Zahrani/ })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '01EMP0001' } })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '17:00' } })
    fireEvent.change(screen.getByLabelText('Bay'), { target: { value: 'Bay 4' } })
    fireEvent.click(screen.getAllByRole('button', { name: /Add shift/ }).at(-1)!)

    await waitFor(() => expect(h.calls.create).toBe(1))
    const created = h.shifts.find((row) => row._id === 'SHIFT1')
    expect(created).toMatchObject({
      employeeId: '01EMP0001',
      workDate: today(),
      startMinute: 540,
      endMinute: 1020,
      bay: 'Bay 4',
    })

    // The list is read again after the write, so the new shift is on the
    // roster — not only in the collection behind it.
    await waitFor(() => expect(screen.getAllByText('Fatima Al-Zahrani').length).toBeGreaterThan(1))
    expect(screen.getAllByText(/09:00–17:00/).length).toBeGreaterThan(0)
  })

  it('publishes a draft and the roster shows it as published', async () => {
    h.shifts = [shift({ published: false, publishedAt: null })]
    renderScreen(StaffScheduling, { role: 'manager' })

    // The day's table is read before the row carries an action.
    const publish = await screen.findByRole('button', { name: /^Publish$/ })
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0)
    fireEvent.click(publish)

    await waitFor(() => expect(h.calls.update).toBe(1))
    expect(h.shifts[0]!.published).toBe(true)
    await waitFor(() => expect(screen.getAllByText('Published').length).toBeGreaterThan(0))
  })

  it('shows the technician the published time the server sent, and offers no write', async () => {
    h.shifts = [shift({ published: true })]
    renderScreen(StaffScheduling, { role: 'technician' })

    // The server formatted the shift in the workshop's own clock; the screen
    // shows that string and never re-derives it from the browser's zone.
    expect((await screen.findAllByText(/08:00–16:00/)).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Published').length).toBeGreaterThan(0)

    // A technician holds `technicians: v` — no create, no edit, no delete.
    expect(screen.queryByRole('button', { name: /Publish/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add shift/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete shift/ })).not.toBeInTheDocument()
  })

  it('reports a write the server refuses instead of showing it as done', async () => {
    h.shifts = [shift({ published: false, publishedAt: null })]
    h.refuse = { code: 'forbidden', message: 'Your role may not publish this roster.' }
    renderScreen(StaffScheduling, { role: 'manager' })

    fireEvent.click(await screen.findByRole('button', { name: /^Publish$/ }))

    expect(await screen.findByText('Could not update shift')).toBeInTheDocument()
    expect(screen.getByText('Your role may not publish this roster.')).toBeInTheDocument()
    // The roster did not change: the refusal was not written.
    expect(h.shifts[0]!.published).toBe(false)
  })
})
