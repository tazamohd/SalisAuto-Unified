import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Replaced parts on the job card (API-044): what is typed reaches the server,
 *  and what the server would refuse is said before the press. The server's own
 *  rules are proved in `server/tests/part-warranties.test.ts`. */
const { api, reads } = vi.hoisted(() => ({
  api: {
    partWarrantySettings: vi.fn(),
    createPartWarranty: vi.fn(),
    uploadPartPhoto: vi.fn(),
    closePartWarranty: vi.fn(),
    raisePartWarrantyClaim: vi.fn(),
    movePartWarrantyClaim: vi.fn(),
  },
  reads: { partWarranties: vi.fn(), workshopPhotos: vi.fn(), partWarrantyClaims: vi.fn(), suppliers: vi.fn() },
}))

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()),
  opsApi: api,
}))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const with_ = (key: keyof typeof reads) => ({ ...actual.repository[key], list: reads[key] })
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      partWarranties: with_('partWarranties'),
      workshopPhotos: with_('workshopPhotos'),
      partWarrantyClaims: with_('partWarrantyClaims'),
      suppliers: with_('suppliers'),
    },
  }
})

const { PartWarrantyPanel } = await import('@/screens/workshop/PartWarrantyPanel')

const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } })
const part = (over: object = {}) => ({
  _id: 'PW1', partName: 'Alternator', partNumber: 'ALT-1', status: 'pending', supplierId: null,
  warrantyStart: '2026-01-01', warrantyEnd: '2036-01-01', labourWarrantyEnd: null, ...over,
})
const LINES = [{ _id: 'LINE1', kind: 'part', part: 'BRK-9', desc: 'Front brake pads' }] as never

const show = (props: { closed?: boolean; role?: string } = {}) =>
  renderWithProviders(<PartWarrantyPanel jobCardId="JOB1" lines={LINES} closed={props.closed ?? false} />, {
    role: (props.role ?? 'owner') as never,
  })
const type = async (label: string, value: string) => {
  const field = screen.getByLabelText(label)
  await userEvent.clear(field)
  await userEvent.type(field, value)
}

beforeEach(() => {
  for (const fn of Object.values(reads)) fn.mockReset().mockResolvedValue(page([]))
  for (const fn of Object.values(api)) fn.mockReset().mockResolvedValue({ _id: 'X' })
  api.partWarrantySettings.mockResolvedValue({ photosRequired: false, configured: true })
})

describe('recording a replaced part', () => {
  it('says what is missing until the part can be saved, then sends it', async () => {
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Record a part' }))
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    expect(save).toHaveAccessibleDescription('Enter the part number as invoiced.')

    await type('Part number as invoiced', ' ALT-1 ')
    expect(save).toHaveAccessibleDescription('Name the part.')
    await type('Part', 'Alternator')
    expect(save).toHaveAccessibleDescription('Enter the warranty start and end dates.')
    await type('Warranty start', '2026-02-01')
    await type('Warranty end', '2026-01-01')
    expect(save).toHaveAccessibleDescription('The warranty cannot end before it starts.')
    await type('Warranty end', '2027-02-01')
    await type('Labour warranty end (optional)', '2026-01-15')
    expect(save).toHaveAccessibleDescription('The labour warranty cannot end before the warranty starts.')
    await type('Labour warranty end (optional)', '2026-05-01')
    await type('Manufacture date', '2026-03-01')
    expect(save).toHaveAccessibleDescription('A part cannot be manufactured after its warranty starts.')
    await type('Manufacture date', '2025-12-01')

    expect(save).toBeEnabled()
    await userEvent.click(save)
    await waitFor(() =>
      expect(api.createPartWarranty).toHaveBeenCalledWith('JOB1', {
        partNumber: 'ALT-1', partName: 'Alternator', manufactureDate: '2025-12-01',
        warrantyStart: '2026-02-01', warrantyEnd: '2027-02-01', labourWarrantyEnd: '2026-05-01',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
  })

  it('takes the number and name from the invoice line', async () => {
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Record a part' }))
    await userEvent.selectOptions(screen.getByLabelText('Invoice part line'), 'LINE1')
    await type('Warranty start', '2026-02-01')
    await type('Warranty end', '2027-02-01')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(api.createPartWarranty).toHaveBeenCalledWith('JOB1', {
        invoiceLineId: 'LINE1', warrantyStart: '2026-02-01', warrantyEnd: '2027-02-01',
      }),
    )
  })

  it('keeps what was typed when the server refuses it', async () => {
    api.createPartWarranty.mockRejectedValue(new Error('refused'))
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Record a part' }))
    await userEvent.selectOptions(screen.getByLabelText('Invoice part line'), 'LINE1')
    await type('Warranty end', '2099-02-01')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('That did not go through')).toBeInTheDocument()
    expect(screen.getByLabelText('Warranty end')).toHaveValue('2099-02-01')
  })

  it.each([
    ['a closed card', { closed: true }],
    ['a role that may only read the card', { role: 'accountant' }],
  ])('offers no new part on %s', async (_, props) => {
    show(props)
    expect(await screen.findByText('No replaced parts recorded')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Record a part' })).toBeNull()
  })

  it('reads past the first 25 parts, and reports a failed read as a failure', async () => {
    reads.partWarranties.mockRejectedValueOnce(new Error('The server could not be reached.'))
    show()
    expect(await screen.findByText('The server could not be reached.')).toBeInTheDocument()
    expect(screen.queryByText('No replaced parts recorded')).toBeNull()
    expect(reads.partWarranties).toHaveBeenCalledWith(
      expect.objectContaining({ filter: { jobCardId: 'JOB1' }, pageSize: 200 }),
    )
  })
})

describe('photos and closing', () => {
  it('uploads each photo as the side it shows', async () => {
    reads.partWarranties.mockResolvedValue(page([part()]))
    show()
    const file = new File(['x'], 'old.png', { type: 'image/png' })
    await userEvent.upload(await screen.findByLabelText('Old part removed'), file)
    const [forNew, forOld] = screen.getAllByRole('button', { name: 'Upload' })
    expect(forNew).toBeDisabled()
    await userEvent.click(forOld)
    await waitFor(() => expect(api.uploadPartPhoto).toHaveBeenCalledWith('PW1', 'old', file))
  })

  it('holds the close until both photos are there where the garage requires them', async () => {
    api.partWarrantySettings.mockResolvedValue({ photosRequired: true, configured: true })
    reads.partWarranties.mockResolvedValue(page([part()]))
    reads.workshopPhotos.mockResolvedValue(page([{ _id: 'P1', purpose: 'part_new' }]))
    show()
    expect(await screen.findByText('Add both photos to close this part line.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close part line' })).toBeDisabled()
  })

  it('closes the line', async () => {
    reads.partWarranties.mockResolvedValue(page([part()]))
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Close part line' }))
    await waitFor(() => expect(api.closePartWarranty).toHaveBeenCalledWith('PW1'))
  })
})

describe('claims', () => {
  beforeEach(() => {
    reads.partWarranties.mockResolvedValue(page([part({ status: 'fitted' })]))
    reads.suppliers.mockResolvedValue(
      page([
        { _id: 'SUP1', name: 'Gulf Parts', status: 'active' },
        { _id: 'SUP2', name: 'Old Traders', status: 'inactive' },
      ]),
    )
  })

  it('claims against the supplier chosen', async () => {
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Raise a claim' }))
    await userEvent.selectOptions(screen.getByLabelText('Claim against'), 'supplier')
    await type('What failed', 'Dead bearing')
    const send = screen.getByRole('button', { name: 'Raise a claim' })
    expect(send).toBeDisabled()
    const supplier = screen.getByLabelText('Supplier')
    await within(supplier).findByRole('option', { name: 'Gulf Parts' })
    expect(within(supplier).queryByRole('option', { name: 'Old Traders' })).toBeNull()
    await userEvent.selectOptions(supplier, 'SUP1')
    await userEvent.click(send)
    await waitFor(() =>
      expect(api.raisePartWarrantyClaim).toHaveBeenCalledWith('PW1', {
        claimAgainst: 'supplier', supplierId: 'SUP1', reason: 'Dead bearing',
      }),
    )
  })

  it('says so when there is no supplier to claim against', async () => {
    reads.suppliers.mockResolvedValue(page([]))
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Raise a claim' }))
    await userEvent.selectOptions(screen.getByLabelText('Claim against'), 'supplier')
    expect(await screen.findByText('No suppliers on file. Add one under Procurement first.')).toBeInTheDocument()
  })

  it('names the supplier on a claim, and settles it as chosen', async () => {
    reads.partWarrantyClaims.mockResolvedValue(
      page([{ _id: 'C1', claimNumber: 'WC-1', claimAgainst: 'supplier', supplierId: 'SUP2', status: 'accepted', claimedHalalas: 0 }]),
    )
    show()
    expect(await screen.findByText('Old Traders')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Settled by'), 'credit')
    await userEvent.click(screen.getByRole('button', { name: 'Mark settled' }))
    await waitFor(() =>
      expect(api.movePartWarrantyClaim).toHaveBeenCalledWith('C1', { to: 'settled', settlementKind: 'credit' }),
    )
  })
})
