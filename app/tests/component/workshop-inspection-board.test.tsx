import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { WorkshopInspection } from '@/screens/workshop/WorkshopInspection'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** BOARD-008 · the inspection board's three results over the record's five
 *  severities, on a card that can be saved to.
 *
 *  The fixture build has no server, so the stage's gate is opened and the two
 *  writes are stand-ins; the reads and the screen are real. */
const JOB = 'A3F8B2C1'
const patchFinding = vi.fn(async () => ({}))
const createFinding = vi.fn(async () => ({}))
const advance = vi.fn(async () => true)

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useUpdate: () => ({ mutateAsync: patchFinding, isPending: false }) }
})
vi.mock('@/screens/workshop/inspection-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/inspection-api')>()
  return { ...actual, createInspectionFinding: (...args: unknown[]) => createFinding(...(args as [])) }
})
vi.mock('@/screens/workshop/useJobStage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/useJobStage')>()
  return {
    ...actual,
    useJobStage: () => ({
      ...actual.useJobStage(),
      chosen: true,
      ready: true,
      mayAdvance: true,
      mayAdvanceTo: () => true,
      advance,
    }),
  }
})

const findings = () =>
  (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).inspectionFindings

function seed(category: string, item: string, severity: string, patch: Record<string, unknown> = {}) {
  seedFixtureRows(findings(), [
    {
      jobCardId: JOB,
      category,
      categoryAr: null,
      item,
      itemAr: null,
      severity,
      internalNote: null,
      customerNote: null,
      estimateLineId: null,
      recordedBy: null,
      reviewStatus: 'recorded',
      measurements: [],
      ...patch,
    },
  ])
}

const point = (item: string) => screen.getByRole('radiogroup', { name: new RegExp(`^${item} — `) })
const choice = (item: string, name: string) => within(point(item)).getByRole('radio', { name })
const counts = () =>
  [...screen.getByRole('group', { name: 'Result' }).querySelectorAll('span.font-mono.block')].map((n) => n.textContent)

async function open(options: Parameters<typeof renderWithProviders>[1] = { role: 'technician' }) {
  renderWithProviders(<WorkshopInspection />, options)
  await screen.findByRole('heading', { level: 1 })
  await waitFor(() => expect(screen.queryByText('Loading saved findings...')).toBeNull())
}

beforeEach(() => {
  for (const mock of [patchFinding, createFinding, advance]) mock.mockClear()
  removeFixtureRows(findings(), () => true)
})

describe('recording a result', () => {
  it('saves OK, Monitor and Needs repair as the severity each one means', async () => {
    await open()
    await waitFor(() => expect(choice('Oil Level', 'OK')).toBeEnabled())
    fireEvent.click(choice('Oil Level', 'OK'))
    fireEvent.click(choice('Coolant', 'Monitor'))
    fireEvent.click(choice('Brake Pads', 'Needs repair'))
    await waitFor(() => expect(createFinding).toHaveBeenCalledTimes(3))
    const saved = (createFinding.mock.calls as unknown as [string, { item: string; severity: string }][]).map(
      ([, input]) => [input.item, input.severity],
    )
    expect(saved).toEqual([
      ['Oil Level', 'ok'],
      ['Coolant', 'monitor'],
      ['Brake Pads', 'attention'],
    ])
  })

  it('does not lower an unsafe finding when Needs repair is pressed again', async () => {
    seed('Brakes & Suspension', 'Brake Pads', 'unsafe')
    await open()
    await waitFor(() => expect(choice('Brake Pads', 'Needs repair')).toBeChecked())
    fireEvent.click(choice('Brake Pads', 'Needs repair'))
    expect(screen.getByRole('button', { name: 'Unsafe' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Urgent' }))
    await waitFor(() => expect(patchFinding).toHaveBeenCalledTimes(1))
    expect(patchFinding).toHaveBeenCalledWith({ id: expect.any(String), patch: { severity: 'urgent' } })
  })

  it('locks the result and the customer wording once the customer can see the finding', async () => {
    seed('Brakes & Suspension', 'Brake Discs', 'attention', { reviewStatus: 'advisor_released' })
    await open()
    await waitFor(() => expect(choice('Brake Discs', 'Needs repair')).toBeChecked())
    expect(choice('Brake Discs', 'OK')).toBeDisabled()
    expect(screen.queryByRole('group', { name: 'Severity' })).toBeNull()
    expect(screen.getByText('Released to the customer, so the result can no longer change.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Notes and evidence' }))
    expect(screen.getByLabelText('Customer note')).toBeDisabled()
    expect(screen.getByLabelText('Internal note (shop only)')).toBeEnabled()
  })
})

describe('what counts', () => {
  it('leaves the arrival walkaround out and lists findings that are not on the checklist', async () => {
    seed('Walkaround', 'Exterior condition at check-in', 'ok')
    seed('Exhaust', 'Muffler bracket', 'urgent')
    await open()
    await waitFor(() => expect(counts()).toEqual(['0', '0', '1']))
    expect(screen.getByRole('heading', { name: /Other findings/ })).toBeInTheDocument()
    expect(screen.getByText('Muffler bracket')).toBeInTheDocument()
    expect(screen.getByText('Needs repair · Urgent')).toBeInTheDocument()
    expect(screen.queryByText('Exterior condition at check-in')).toBeNull()
    expect(screen.getByText('0/21 checks recorded')).toBeInTheDocument()
  })

  it('saves a check as not applicable as soon as it is marked', async () => {
    await open()
    const na = screen.getByRole('button', { name: 'N/A — Oil Level' })
    await waitFor(() => expect(na).toBeEnabled())
    fireEvent.click(na)
    await waitFor(() => expect(createFinding).toHaveBeenCalledTimes(1))
    expect(createFinding).toHaveBeenCalledWith(JOB, {
      category: 'Engine & Transmission',
      item: 'Oil Level',
      severity: 'na',
    })
  })

  it('shows a saved N/A on reopening: answered, counted in no result, and replaced by choosing one', async () => {
    seed('Brakes & Suspension', 'Brake Pads', 'na')
    await open()
    const na = await screen.findByRole('button', { name: 'N/A — Brake Pads' })
    await waitFor(() => expect(na).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.getByText('1/21 checks recorded')).toBeInTheDocument()
    expect(counts()).toEqual(['0', '0', '0'])
    for (const name of ['OK', 'Monitor', 'Needs repair']) {
      expect(choice('Brake Pads', name)).toHaveAttribute('aria-checked', 'false')
    }
    /* There is nothing to note, measure or photograph on it. */
    expect(screen.queryByRole('button', { name: 'Notes and evidence' })).toBeNull()

    fireEvent.click(na)
    expect(patchFinding).not.toHaveBeenCalled()

    fireEvent.click(choice('Brake Pads', 'OK'))
    await waitFor(() => expect(patchFinding).toHaveBeenCalledTimes(1))
    expect(patchFinding).toHaveBeenCalledWith({ id: expect.any(String), patch: { severity: 'ok' } })
    expect(createFinding).not.toHaveBeenCalled()
  })

  it('will not build an estimate on a checklist that is not finished', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Build estimate' }))
    expect(await screen.findByText('Incomplete inspection')).toBeInTheDocument()
    expect(advance).not.toHaveBeenCalled()
  })
})

describe('the board’s panels', () => {
  it('shows a reader without the grant each result in words', async () => {
    seed('Brakes & Suspension', 'Brake Pads', 'monitor')
    await open({ role: 'accountant' })
    const row = await screen.findByText('Brake Pads').then((node) => node.closest('[data-testid="inspection-row"]'))
    await waitFor(() => expect(within(row as HTMLElement).getByText('Monitor')).toBeInTheDocument())
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /^N\/A/ })).toBeNull()
  })

  it('lists every figure the checklist takes, in orange where it is behind a repair', async () => {
    seed('Brakes & Suspension', 'Brake Pads', 'attention', {
      measurements: [{ key: 'pad_thickness', hundredths: 200 }],
    })
    await open()
    const panel = screen.getByRole('group', { name: 'Result' })
    const figure = await within(panel).findByText('2 mm')
    expect(figure).toHaveClass('text-salis-orange-ink')
    expect(within(panel).getAllByText('Not measured')).toHaveLength(3)
  })

  it('names the results in the workshop’s Arabic, not the dictionary’s acknowledgement', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician', language: 'ar' })
    await waitFor(() => expect(screen.getAllByRole('radio', { name: 'سليم' })).toHaveLength(21))
    expect(screen.queryByText('حسناً')).toBeNull()
  })
})
