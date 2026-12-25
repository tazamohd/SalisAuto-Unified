import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { JobCardDetail } from '@/screens/workshop/JobCardDetail'
import { repository, type InvoiceRow, type JobRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** 4.2.2 — the parts a job card shows are the parts the workshop was issued.
 *
 *  An invoice line is what was *billed*: it may carry a markup and it may sit
 *  on another job. A part request the storekeeper issued is what the workshop
 *  was handed, and that is what the card shows.
 *
 *  This suite gives the card both: an invoice with a part line of its own, and
 *  the issued requests the server answers with. The card must show the second
 *  and never the first. */

const issued = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  error: null as unknown,
}))

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchIssuedParts: async () => {
      if (issued.error) throw issued.error
      return { jobCardId: 'JC-ISSUED-01', jobCode: 'JC-ISSUED-01', rows: issued.rows }
    },
  }
})

const SEEDED_JOBS: JobRow[] = []
const SEEDED_INVOICES: InvoiceRow[] = []

function partRequest(overrides: Record<string, unknown> = {}) {
  return {
    id: 'JPR-ISSUED-01',
    code: 'JPR-ISSUED01',
    status: 'issued',
    jobCardId: 'JC-ISSUED-01',
    jobCode: 'JC-ISSUED-01',
    vehicle: 'Toyota Camry 2022',
    technicianName: 'Saeed Al-Zahrani',
    requestedBy: 'u-tech',
    description: 'Issued brake pads — front',
    partSku: 'BP-FF-220',
    qty: 2,
    reason: 'Worn below limit',
    decidedBy: 'u-manager',
    decidedAt: '2026-12-20T08:00:00.000Z',
    decisionNote: 'Go ahead',
    issuedBy: 'u-storekeeper',
    issuedAt: '2026-12-20T09:00:00.000Z',
    issuedPartSku: 'BP-FF-220',
    createdAt: '2026-12-20T07:00:00.000Z',
    ...overrides,
  }
}

afterEach(() => {
  removeFixtureRows(repository.jobs, (row) => SEEDED_JOBS.some((s) => s.id === row.id))
  removeFixtureRows(repository.invoices, (row) => SEEDED_INVOICES.some((s) => s.id === row.id))
  SEEDED_JOBS.length = 0
  SEEDED_INVOICES.length = 0
  issued.rows = []
  issued.error = null
})

describe('the job card\'s parts', () => {
  it('shows the parts issued to the workshop, not the invoice\'s lines', async () => {
    issued.rows = [partRequest()]

    /* The card carries an invoice with a part line of its own. That line is
     * billed work, not stock handed over, so it is not a part of the job. */
    const [job] = seedFixtureRows(repository.jobs, [
      {
        id: 'JC-ISSUED-01',
        cust: 'Ahmed Al-Rashid',
        veh: 'Toyota Camry 2022',
        svc: 'repair',
        st: 'in_progress',
        pr: 'medium',
        stage: 'repair',
      } as JobRow,
    ])
    SEEDED_JOBS.push(job)
    const [invoice] = seedFixtureRows(repository.invoices, [
      {
        id: 'INV-ISSUED-01',
        cust: 'Ahmed Al-Rashid',
        veh: 'Toyota Camry 2022',
        amount: '368.00 SAR',
        status: 'draft',
        jobCardId: job._id,
      } as InvoiceRow,
    ])
    SEEDED_INVOICES.push(invoice)
    seedFixtureRows(repository.invoiceLines, [
      {
        invoiceId: invoice._id,
        desc: 'Billed brake pads — front',
        kind: 'part',
        qty: 1,
        unit: 320,
        part: 'BP-FF-220',
      } as never,
    ])

    renderWithProviders(<JobCardDetail />, { role: 'owner', route: '/job-card-detail?id=JC-ISSUED-01' })
    await screen.findByRole('heading', { level: 1, name: 'JC-ISSUED-01' })

    expect(await screen.findByText('Issued brake pads — front')).toBeInTheDocument()
    expect(screen.getByText('BP-FF-220')).toBeInTheDocument()
    expect(screen.getByText('×2')).toBeInTheDocument()
    // The billed line is not a part of the job.
    expect(screen.queryByText('Billed brake pads — front')).not.toBeInTheDocument()
  })

  it('shows them to the technician, who may not read the invoice', async () => {
    issued.rows = [partRequest()]
    const [job] = seedFixtureRows(repository.jobs, [
      {
        id: 'JC-ISSUED-03',
        cust: 'Ahmed Al-Rashid',
        veh: 'Toyota Camry 2022',
        svc: 'repair',
        st: 'in_progress',
        pr: 'medium',
        stage: 'repair',
      } as JobRow,
    ])
    SEEDED_JOBS.push(job)

    renderWithProviders(<JobCardDetail />, { role: 'technician', route: '/job-card-detail?id=JC-ISSUED-03' })
    const parts = await screen.findByText('Issued brake pads — front')
    expect(parts).toBeInTheDocument()
    // The money stays closed to them.
    expect(screen.getAllByText('Permission Denied').length).toBeGreaterThan(0)
  })

  it('says the parts are not there yet, in both languages', async () => {
    issued.rows = []
    const [job] = seedFixtureRows(repository.jobs, [
      {
        id: 'JC-ISSUED-02',
        cust: 'Ahmed Al-Rashid',
        veh: 'Toyota Camry 2022',
        svc: 'repair',
        st: 'in_progress',
        pr: 'medium',
        stage: 'repair',
      } as JobRow,
    ])
    SEEDED_JOBS.push(job)

    const english = renderWithProviders(<JobCardDetail />, { role: 'owner', route: '/job-card-detail?id=JC-ISSUED-02' })
    expect(await screen.findByText('Parts appear here once they are issued to this job card.')).toBeInTheDocument()
    english.unmount()

    renderWithProviders(<JobCardDetail />, { role: 'owner', route: '/job-card-detail?id=JC-ISSUED-02', language: 'ar' })
    expect(
      await screen.findByText('تظهر القطع هنا بمجرد إصدارها إلى بطاقة العمل هذه.'),
    ).toBeInTheDocument()
  })
})
