import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VehicleInspections } from '@/screens/workshop/VehicleInspections'
import { FindingReviewModal } from '@/screens/workshop/FindingReviewModal'
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import { repository, type InspectionFindingRow, type Query } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Lists that used to read page 1 of the server's paged API.
 *
 *  The fixture repository returns every row when no `pageSize` is sent, which
 *  is exactly why the bug never showed in the demo build. These tests stand a
 *  server in front of each collection that behaves like the real one — default
 *  page of 25, `createdAt` ascending unless told otherwise, equality filters,
 *  `filter[id]` as a comma list, `q` search — so a screen that still reads
 *  "page 1" cannot reach row 26 and fails here. */
type Row = Record<string, unknown> & { _id: string; createdAt: string }

function serverFor(all: readonly Row[], seen: Query[]) {
  return async (query: Query = {}) => {
    seen.push(query)
    let rows = all.slice()
    for (const [field, value] of Object.entries(query.filter ?? {})) {
      rows = rows.filter((row) =>
        field === 'id' ? String(value).split(',').includes(row._id) : String(row[field]) === String(value),
      )
    }
    if (query.q) {
      const needle = query.q.toLowerCase()
      rows = rows.filter((row) =>
        Object.values(row).some((v) => typeof v === 'string' && v.toLowerCase().includes(needle)),
      )
    }
    const [, dir = 'asc'] = (query.sort ?? 'createdAt:asc').split(':')
    rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt) * (dir === 'desc' ? -1 : 1))
    const pageSize = query.pageSize ?? 25
    const page = query.page ?? 1
    return {
      rows: rows.slice((page - 1) * pageSize, page * pageSize) as never[],
      page: {
        page,
        pageSize,
        total: rows.length,
        totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
        totalIsLowerBound: false,
      },
    }
  }
}

const at = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString()
const pad = (n: number) => String(n).padStart(2, '0')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Vehicle Inspections past 25 findings', () => {
  const jobs: Row[] = Array.from({ length: 40 }, (_, i) => ({
    _id: `JOB${pad(i + 1)}`,
    id: `CODE${pad(i + 1)}`,
    veh: `Vehicle ${pad(i + 1)}`,
    createdAt: at(i),
  }))
  const findings: Row[] = Array.from({ length: 30 }, (_, i) => ({
    _id: `FND${pad(i + 1)}`,
    jobCardId: `JOB${pad(i + 11)}`,
    category: 'Brakes',
    item: `Finding ${pad(i + 1)}`,
    severity: i % 2 === 0 ? 'ok' : 'unsafe',
    reviewStatus: 'recorded',
    createdAt: at(i),
  }))

  it('shows the newest finding first, labels it with its vehicle, and reaches the oldest on page 2', async () => {
    const jobQueries: Query[] = []
    const findingQueries: Query[] = []
    vi.spyOn(repository.jobs, 'list').mockImplementation(serverFor(jobs, jobQueries))
    vi.spyOn(repository.inspectionFindings, 'list').mockImplementation(serverFor(findings, findingQueries))

    renderWithProviders(<VehicleInspections />, { role: 'technician' })

    /* Finding 30 is past row 25 in the default order; newest-first puts it on page 1. */
    expect(await screen.findByText('Finding 30')).toBeInTheDocument()
    expect(screen.queryByText('Finding 01')).toBeNull()
    /* Its job is row 40 of 40 — nowhere near page 1 of `jobs` — yet it is named. */
    expect(await screen.findAllByText('Vehicle 40')).not.toHaveLength(0)
    /* The job read asked for exactly the jobs on the visible page. */
    const labelled = jobQueries.find((q) => q.filter?.id)
    expect(String(labelled?.filter?.id).split(',')).toHaveLength(25)
    expect(String(labelled?.filter?.id).split(',')).toContain('JOB40')
    /* The tiles count the whole log (30), not the 25 on screen. */
    expect(await screen.findByText('30')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(await screen.findByText('Finding 01')).toBeInTheDocument()
    expect(screen.queryByText('Finding 30')).toBeNull()
    expect((await screen.findAllByText('Vehicle 11')).length).toBeGreaterThan(0)
  })
})

describe('Releasing a finding past 25 estimates', () => {
  it('finds the job estimate on the server instead of in page 1', async () => {
    const queries: Query[] = []
    const estimates: Row[] = [
      ...Array.from({ length: 30 }, (_, i) => ({
        _id: `EST-OTHER-${pad(i + 1)}`,
        id: `EST-OTHER-${pad(i + 1)}`,
        jobCardId: `OTHERJOB${pad(i + 1)}`,
        status: 'draft',
        createdAt: at(i),
      })),
      { _id: 'EST-MINE', id: 'EST-MINE', jobCardId: 'MYJOB', status: 'draft', createdAt: at(99) },
    ]
    vi.spyOn(repository.estimates, 'list').mockImplementation(serverFor(estimates, queries))
    const finding = {
      _id: 'FND1',
      jobCardId: 'MYJOB',
      category: 'Brakes',
      item: 'Pads',
      severity: 'attention',
      reviewStatus: 'supervisor_approved',
    } as unknown as InspectionFindingRow

    renderWithProviders(<FindingReviewModal finding={finding} onClose={() => {}} />, { role: 'advisor' })

    const select = await screen.findByLabelText('Estimate')
    await waitFor(() => expect(within(select).getByRole('option', { name: 'EST-MINE' })).toBeInTheDocument())
    expect(queries.every((q) => q.filter?.jobCardId === 'MYJOB')).toBe(true)
  })
})

describe('New job card vehicle picker past 25 vehicles', () => {
  it('searches the server so the 30th vehicle (neither on page 1 nor among the newest) can be picked', async () => {
    const queries: Query[] = []
    const vehicles: Row[] = Array.from({ length: 60 }, (_, i) => ({
      _id: `VEH${pad(i + 1)}`,
      plate: `PLT ${pad(i + 1)}`,
      make: `Make ${pad(i + 1)}`,
      createdAt: at(i),
    }))
    vi.spyOn(repository.vehicles, 'list').mockImplementation(serverFor(vehicles, queries))

    renderWithProviders(<JobCardForm open onClose={() => {}} />, { role: 'manager' })

    await userEvent.click(await screen.findByRole('button', { name: /Not in the vehicle register/ }))
    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'PLT 30' } })
    const option = await within(screen.getByRole('listbox')).findByRole('option', { name: /PLT 30 · Make 30/ })
    expect(queries.some((q) => q.q === 'PLT 30')).toBe(true)
    await userEvent.click(option)
    await waitFor(() => expect(screen.getByRole('button', { name: /PLT 30 · Make 30/ })).toBeInTheDocument())
  })
})
