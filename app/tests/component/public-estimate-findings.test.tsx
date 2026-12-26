import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** BOARD-038 — the customer's estimate shows what the inspection found.
 *
 *  The server never sent an urgency, so every line read "Advisory" and
 *  "Critical only" unticked all the work. These hold the page to what the
 *  server says about each line, and to saying nothing where it says nothing.
 */
const api = vi.hoisted(() => ({
  load: vi.fn(),
  photo: vi.fn(),
  requestOtp: vi.fn(),
  verifyOtp: vi.fn(),
  sign: vi.fn(),
  quote: vi.fn(),
}))
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  publicEstimateApi: api,
}))
const { EstimateApproval } = await import('@/screens/public/EstimateApproval')

const line = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  description: id,
  kind: 'part',
  qty: 1,
  unitPriceHalalas: 10000,
  lineTotalHalalas: 10000,
  sort: 0,
  urgency: null,
  findings: [],
  ...over,
})
const PADS = line('Rear pads', {
  urgency: 'critical',
  findings: [
    {
      id: 'f1',
      item: 'Brake Pads',
      itemAr: null,
      note: 'At their limit.',
      measurements: [{ key: 'pad_thickness', hundredths: 250 }],
      photoIds: ['p1', 'p2'],
    },
  ],
})
const WIPERS = line('Wipers', { urgency: 'advisory' })
const OIL = line('Oil change')

function serve(lines: unknown[], over: Record<string, unknown> = {}) {
  api.load.mockResolvedValue({
    estimate: {
      id: 'e1', code: 'EST-0042', version: 1, status: 'sent', subtotalHalalas: 30000, taxHalalas: 4500,
      discountHalalas: 0, totalHalalas: 34500, notes: null, validUntil: null, jobCode: 'JC-0007',
    },
    customer: { name: 'Abdullah', phone: null },
    vehicle: { label: 'Toyota Camry 2022', plate: null },
    advisor: { name: 'Reem' },
    lines,
    hoursLeft: 40,
    expiresAt: '2026-12-28T12:00:00.000Z',
    ...over,
  })
}
const open = async (language: 'en' | 'ar' = 'en') => {
  renderWithProviders(<EstimateApproval />, { route: '/estimate-approval?token=tok', language })
  await screen.findByText('Toyota Camry 2022')
}
const card = (name: string) => within(screen.getByRole('heading', { level: 2, name }).closest('section')!)

beforeEach(() => {
  vi.clearAllMocks()
  api.photo.mockImplementation(async (_token: string, id: string) => new Blob([id], { type: 'image/png' }))
  api.quote.mockResolvedValue({ subtotalHalalas: 10000, taxHalalas: 1500, totalHalalas: 11500 })
})

describe('the findings behind an estimate line', () => {
  it('shows the urgency, the reading and the advisor’s words, and the job number', async () => {
    serve([PADS, WIPERS, OIL])
    await open()
    const pads = card('Rear pads')
    expect(pads.getByText('Critical')).toBeInTheDocument()
    expect(pads.getByText('Pad thickness')).toBeInTheDocument()
    expect(pads.getByText('2.5 mm')).toBeInTheDocument()
    expect(pads.getByText('“At their limit.”')).toBeInTheDocument()
    expect(screen.getByText('EST-0042 · JC-0007')).toBeInTheDocument()
  })

  it('claims no urgency for a line nobody inspected', async () => {
    serve([PADS, OIL])
    await open()
    expect(card('Oil change').queryByText(/Advisory|Critical|Due now/)).toBeNull()
  })

  it('"Critical only" keeps the critical work and defers the rest', async () => {
    serve([PADS, WIPERS, OIL])
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Critical only' }))
    expect(card('Rear pads').getByRole('button', { name: 'Exclude line' })).toBeInTheDocument()
    expect(card('Wipers').getByRole('button', { name: 'Include line' })).toBeInTheDocument()
    expect(card('Oil change').getByRole('button', { name: 'Include line' })).toBeInTheDocument()
  })

  it.each([
    ['nothing is critical', [WIPERS, OIL]],
    ['everything is critical', [PADS, line('Discs', { urgency: 'critical' })]],
  ])('does not offer "Critical only" when %s', async (_, lines) => {
    serve(lines)
    await open()
    expect(screen.getByRole('button', { name: 'Select all' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Critical only' })).toBeNull()
  })

  it.each([
    [0, 'أقل من ساعة متبقية'],
    [1, 'ساعة واحدة متبقية'],
    [2, 'ساعتان متبقيتان'],
    [5, '5 ساعات متبقية'],
    [40, '40 ساعة متبقية'],
  ])('counts %i hours left the way Arabic does', async (hoursLeft, text) => {
    serve([OIL], { hoursLeft })
    await open('ar')
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('shows one photo at a time and fetches only the one on screen', async () => {
    serve([PADS])
    await open()
    expect(await screen.findByAltText('Inspection photo · Brake Pads · 1 of 2')).toHaveAttribute('src', `data:image/png;base64,${btoa('p1')}`)
    expect(api.photo).toHaveBeenCalledTimes(1)
    expect(api.photo).toHaveBeenCalledWith('tok', 'p1')
    expect(screen.getByRole('button', { name: 'Previous photo' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(await screen.findByAltText('Inspection photo · Brake Pads · 2 of 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next photo' })).toBeDisabled()
  })

  it('says when a photo cannot be loaded, and can try again', async () => {
    api.photo.mockRejectedValue(new Error('photo refused: 500'))
    serve([PADS])
    await open()
    expect(await screen.findByText('This photo could not be loaded.', {}, { timeout: 4000 })).toBeInTheDocument()
    api.photo.mockResolvedValue(new Blob(['ok'], { type: 'image/png' }))
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByAltText('Inspection photo · Brake Pads · 1 of 2')).toBeInTheDocument()
  })
})
