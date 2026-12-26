import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { WorkshopInspection } from '@/screens/workshop/WorkshopInspection'
import { parseReading } from '@/screens/workshop/InspectionReadings'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** FIX-008 · measured readings at an inspection point.
 *
 *  The board shows the figure behind a verdict (pads at 2.5 mm, the battery at
 *  12.5 V and 82%). A point that takes a reading shows it, or "Not measured"
 *  once a verdict exists without one, never a zero. The fields save on blur as
 *  the point's whole list, refuse what the server would refuse, and lock once
 *  the finding has been released to the customer.
 *
 *  The fixture collections refuse every write, so the save is observed on a
 *  stand-in for `useUpdate`; everything else is the real hook stack. */
const mutateAsync = vi.fn(async () => ({}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useUpdate: () => ({ mutateAsync, isPending: false }) }
})

const JOB = 'A3F8B2C1'

const findings = () =>
  (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).inspectionFindings

function seedFinding(patch: Record<string, unknown>) {
  seedFixtureRows(
    findings(),
    [
      {
        jobCardId: JOB,
        categoryAr: null,
        itemAr: null,
        internalNote: null,
        customerNote: null,
        estimateLineId: null,
        recordedBy: null,
        reviewStatus: 'recorded',
        severity: 'monitor',
        ...patch,
      },
    ],
  )
}

/** The checklist row a point's name sits in. */
function rowOf(item: string): HTMLElement {
  const name = screen.getByText(item, { selector: 'span' })
  const row = name.closest('[data-testid="inspection-row"]')
  if (!(row instanceof HTMLElement)) throw new Error(`no row for ${item}`)
  return row
}

async function openDetails(item: string) {
  await waitFor(() => expect(within(rowOf(item)).getByRole('button', { name: 'Notes and evidence' })).toBeInTheDocument())
  fireEvent.click(within(rowOf(item)).getByRole('button', { name: 'Notes and evidence' }))
}

beforeEach(() => {
  mutateAsync.mockClear()
  /* Seeded rows outlive a test; each test starts from no findings. */
  removeFixtureRows(findings(), () => true)
})

describe('what the checklist shows', () => {
  it('shows the measured figure with its unit, and "Not measured" where a verdict has none', async () => {
    seedFinding({ category: 'Brakes & Suspension', item: 'Brake Pads', measurements: [{ key: 'pad_thickness', hundredths: 250 }] })
    seedFinding({ category: 'Tires & Wheels', item: 'Tire Tread', measurements: [] })
    seedFinding({ category: 'Engine & Transmission', item: 'Oil Level', severity: 'ok', measurements: [] })

    renderWithProviders(<WorkshopInspection />, { role: 'technician' })

    await waitFor(() => expect(within(rowOf('Brake Pads')).getByText('2.5 mm')).toBeInTheDocument())
    expect(within(rowOf('Brake Pads')).getByText(/Pad thickness/)).toBeInTheDocument()
    expect(within(rowOf('Tire Tread')).getByText('Not measured')).toBeInTheDocument()
    expect(within(rowOf('Tire Tread')).queryByText(/0 mm/)).toBeNull()
    // A point that takes no reading says nothing about one.
    expect(within(rowOf('Oil Level')).queryByText('Not measured')).toBeNull()
  })

  it('reads a finding from a server that sends no readings as not measured', async () => {
    seedFinding({ category: 'Tires & Wheels', item: 'Tire Tread' })
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await waitFor(() => expect(within(rowOf('Tire Tread')).getByText('Not measured')).toBeInTheDocument())
  })

  it('shows both of the battery’s readings', async () => {
    seedFinding({
      category: 'Electrical & Lighting',
      item: 'Battery',
      measurements: [
        { key: 'battery_voltage', hundredths: 1_250 },
        { key: 'battery_charge', hundredths: 8_200 },
      ],
    })
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await waitFor(() => expect(within(rowOf('Battery')).getByText('12.5 V')).toBeInTheDocument())
    expect(within(rowOf('Battery')).getByText('82%')).toBeInTheDocument()
  })

  it('writes the label and unit in Arabic, and keeps the digits Latin and left-to-right', async () => {
    seedFinding({ category: 'Brakes & Suspension', item: 'Brake Pads', measurements: [{ key: 'pad_thickness', hundredths: 300 }] })
    renderWithProviders(<WorkshopInspection />, { role: 'technician', language: 'ar' })
    // Once in the check's own row, once in the result panel.
    const figures = await screen.findAllByText('3 مم')
    expect(figures).toHaveLength(2)
    for (const figure of figures) expect(figure).toHaveAttribute('dir', 'ltr')
    expect(screen.getAllByText(/سماكة الفحمات/).length).toBeGreaterThan(0)
  })
})

describe('recording a reading', () => {
  it('saves the typed figure in hundredths on blur, reading Arabic digits as numbers', async () => {
    seedFinding({ category: 'Brakes & Suspension', item: 'Brake Pads', measurements: [] })
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await openDetails('Brake Pads')

    const field = within(rowOf('Brake Pads')).getByLabelText('Pad thickness (mm)')
    fireEvent.change(field, { target: { value: '٢٫٥' } })
    fireEvent.blur(field)

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    expect(mutateAsync).toHaveBeenCalledWith({
      id: expect.any(String),
      patch: { measurements: [{ key: 'pad_thickness', hundredths: 250 }] },
    })
  })

  it('clearing a field removes that reading and keeps the other one', async () => {
    seedFinding({
      category: 'Electrical & Lighting',
      item: 'Battery',
      measurements: [
        { key: 'battery_voltage', hundredths: 1_250 },
        { key: 'battery_charge', hundredths: 8_200 },
      ],
    })
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await openDetails('Battery')

    const charge = within(rowOf('Battery')).getByLabelText('State of charge (%)')
    expect(charge).toHaveValue('82')
    fireEvent.change(charge, { target: { value: '' } })
    fireEvent.blur(charge)

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    expect(mutateAsync).toHaveBeenCalledWith({
      id: expect.any(String),
      patch: { measurements: [{ key: 'battery_voltage', hundredths: 1_250 }] },
    })
  })

  it('holds back a figure the server would refuse, says why, and saves nothing', async () => {
    seedFinding({ category: 'Tires & Wheels', item: 'Tire Tread', measurements: [] })
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await openDetails('Tire Tread')

    const field = within(rowOf('Tire Tread')).getByLabelText('Tread depth (mm)')
    fireEvent.change(field, { target: { value: '25' } })
    fireEvent.blur(field)
    expect(await within(rowOf('Tire Tread')).findByRole('alert')).toHaveTextContent(
      'That reading is higher than this check allows.',
    )
    expect(field).toHaveAttribute('aria-invalid', 'true')

    fireEvent.change(field, { target: { value: '5.555' } })
    fireEvent.blur(field)
    expect(await within(rowOf('Tire Tread')).findByRole('alert')).toHaveTextContent(
      'Enter a number with at most two decimals.',
    )
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('does not save when the figure has not changed', async () => {
    seedFinding({ category: 'Brakes & Suspension', item: 'Brake Pads', measurements: [{ key: 'pad_thickness', hundredths: 250 }] })
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await openDetails('Brake Pads')
    const field = within(rowOf('Brake Pads')).getByLabelText('Pad thickness (mm)')
    fireEvent.change(field, { target: { value: '2.50' } })
    fireEvent.blur(field)
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('sends a second reading only after the first save has settled, so the two never race on one version', async () => {
    seedFinding({ category: 'Electrical & Lighting', item: 'Battery', measurements: [] })
    let settleFirst: (value: unknown) => void = () => undefined
    mutateAsync.mockImplementationOnce(() => new Promise((resolve) => { settleFirst = resolve }))
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await openDetails('Battery')

    const voltage = within(rowOf('Battery')).getByLabelText('Battery voltage (V)')
    const charge = within(rowOf('Battery')).getByLabelText('State of charge (%)')
    fireEvent.change(voltage, { target: { value: '12.5' } })
    fireEvent.blur(voltage)
    fireEvent.change(charge, { target: { value: '82' } })
    fireEvent.blur(charge)

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(mutateAsync).toHaveBeenCalledTimes(1)

    settleFirst({})
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2))
  })

  it('locks the readings once the finding has been released to the customer', async () => {
    seedFinding({
      category: 'Brakes & Suspension',
      item: 'Brake Pads',
      reviewStatus: 'advisor_released',
      measurements: [{ key: 'pad_thickness', hundredths: 200 }],
    })
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await openDetails('Brake Pads')
    expect(within(rowOf('Brake Pads')).getByLabelText('Pad thickness (mm)')).toBeDisabled()
  })
})

describe('parseReading', () => {
  it('reads figures as hundredths and refuses what the contract refuses', () => {
    expect(parseReading('pad_thickness', '')).toEqual({ ok: true, hundredths: null })
    expect(parseReading('pad_thickness', ' 2.5 ')).toEqual({ ok: true, hundredths: 250 })
    expect(parseReading('battery_voltage', '12,6')).toEqual({ ok: true, hundredths: 1_260 })
    expect(parseReading('battery_charge', '۸۲')).toEqual({ ok: true, hundredths: 8_200 })
    expect(parseReading('battery_charge', '100')).toEqual({ ok: true, hundredths: 10_000 })
    expect(parseReading('battery_charge', '100.01').ok).toBe(false)
    expect(parseReading('tread_depth', '20.01').ok).toBe(false)
    expect(parseReading('tread_depth', '-1').ok).toBe(false)
    expect(parseReading('tread_depth', 'abc').ok).toBe(false)
  })
})
