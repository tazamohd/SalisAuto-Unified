import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, type QualityControlRow } from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** Workshop flow phase 5: quality control that is recorded.
 *
 *  The board draws one tick box per point. A tick is recorded as passed and
 *  an empty box as not passed (D-219), so what the screen shows is what the
 *  record carries. The road test and the notes go with either decision.
 *
 *  The attempt — what was checked, and the decision — is recorded on the
 *  server before the card moves, because the move out of QC reads it (D-219).
 *  A return to repair needs its reason; a refused record moves nothing.
 */
const { recordQcResult, fetchQcChecklist, advance } = vi.hoisted(() => ({
  recordQcResult: vi.fn(),
  fetchQcChecklist: vi.fn(),
  advance: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, history: null }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, recordQcResult, fetchQcChecklist }
})
vi.mock('@/screens/workshop/useJobStage', () => ({
  useJobStage: () => ({
    job: { id: 'JC-7', _id: '01JOB00000000000000000000Q', cust: 'Hind', veh: 'Lexus ES', svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'qc', odometerKm: 48210 },
    loading: false,
    loadError: null,
    reload: () => undefined,
    stageLabel: 'Quality Check',
    status: 'idle',
    error: null,
    refused: false,
    chosen: true,
    ready: true,
    mayAdvance: true,
    /* This suite stubs the hook out to drive the *record* - what QC checked
     * and decided - so the gate answers yes and stays out of the way, as
     * `mayAdvance: true` above already did. Which grant each target really
     * needs is pinned against the real hook in
     * `workshop-stage-gate-targets.test.tsx`. */
    mayAdvanceTo: () => true,
    advance,
    dismissError: () => undefined,
  }),
}))

const { WorkshopQC } = await import('@/screens/workshop/WorkshopQC')

const tick = async (label: string) => userEvent.click(await screen.findByRole('checkbox', { name: label }))
const notes = () => screen.getByRole('textbox', { name: /^Notes/ })

const ITEMS = [
  { key: 'test_drive', label: 'Test Drive' },
  { key: 'cleaned', label: 'Cleaned' },
]

beforeEach(() => {
  vi.clearAllMocks()
  fetchQcChecklist.mockResolvedValue({ configured: true, items: ITEMS })
  advance.mockResolvedValue(true)
})

describe('WorkshopQC recorded', () => {
  it('checks the garage’s own list and records the pass before moving the card', async () => {
    recordQcResult.mockResolvedValue({})
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })

    await tick('Test Drive')
    await tick('Cleaned')
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(recordQcResult).toHaveBeenCalledWith('01JOB00000000000000000000Q', {
      result: 'pass',
      items: [
        { key: 'test_drive', passed: true },
        { key: 'cleaned', passed: true },
      ],
    })
    expect(advance).toHaveBeenCalledWith('delivery', expect.objectContaining({ then: '/workshop-delivery' }))
    expect(recordQcResult.mock.invocationCallOrder[0]!).toBeLessThan(advance.mock.invocationCallOrder[0]!)
  })

  it('needs a reason to send the car back, and records it with what failed', async () => {
    recordQcResult.mockResolvedValue({})
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })

    await tick('Cleaned')
    // Test Drive is left unticked, which reaches the server as not passed.
    const back = screen.getByRole('button', { name: /Return to Repair/ })
    expect(back).toBeDisabled()

    await userEvent.type(notes(), 'Brake judder on test drive')
    await userEvent.click(back)

    expect(recordQcResult).toHaveBeenCalledWith('01JOB00000000000000000000Q', {
      result: 'return',
      items: [
        { key: 'test_drive', passed: false },
        { key: 'cleaned', passed: true },
      ],
      notes: 'Brake judder on test drive',
    })
    expect(advance).toHaveBeenCalledWith('repair', { reason: 'returned to repair by qc: Brake judder on test drive' })
  })

  it('re-reads the attempt after a result is recorded, so a returned card stops reading as a pass', async () => {
    /* The pass on file is what the screen opens with. The write that follows
     * is the return the inspector just recorded, so the server's answer
     * changes at that moment - and only a screen that re-reads sees it. A
     * screen that kept the attempt it opened with would still show the pass,
     * and "Ready for delivery" would stay lit on a card that had just been
     * sent back to repair. */
    const PASS: QualityControlRow = {
      id: 'QC-PASS-01',
      jobCardId: '01JOB00000000000000000000Q',
      status: 'passed',
      passed: true,
      result: 'pass',
      inspectedBy: 'QC Inspector',
      inspectedAt: '2026-12-20T10:00:00.000Z',
      checklist: [{ key: 'test_drive', label: 'Test Drive', passed: true }],
    }
    const RETURNED: QualityControlRow = {
      id: 'QC-RETURN-01',
      jobCardId: '01JOB00000000000000000000Q',
      status: 'returned',
      passed: false,
      result: 'return',
      inspectedBy: 'QC Inspector',
      inspectedAt: '2026-12-22T09:00:00.000Z',
      notes: 'Brake judder on test drive',
      checklist: [{ key: 'test_drive', label: 'Test Drive', passed: false }],
    }
    let onFile: QualityControlRow[] = [PASS]
    const list = vi.spyOn(repository.qualityControl, 'list')
    list.mockImplementation(async () => ({
      rows: onFile,
      page: { page: 1, pageSize: 25, total: onFile.length, totalPages: 1 },
    }))
    recordQcResult.mockImplementation(async () => {
      onFile = [RETURNED]
      return {}
    })

    try {
      renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })

      const panel = await screen.findByTestId('qc-saved-result')
      /* The panel says 'Passed', and so does the one checklist row it shows -
       * two chips, both reading the same. The mark that is not ambiguous is
       * the chip above the checklist: a card with a pass on file is ready
       * for delivery, and stops being the moment the attempt says return. */
      expect(within(panel).queryByText('Return to Repair')).toBeNull()
      expect(screen.getByText('Ready for delivery')).toBeInTheDocument()

      await userEvent.type(
        notes(),
        'Brake judder on test drive',
      )
      await userEvent.click(screen.getByRole('button', { name: /Return to Repair/ }))

      await waitFor(() => expect(within(panel).getByText('Return to Repair')).toBeInTheDocument())
      expect(screen.queryByText('Ready for delivery')).toBeNull()
    } finally {
      list.mockRestore()
    }
  })

  it('counts the ticks, and moves the bar and each row’s chip with them', async () => {
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })

    // The garage's own two points, not the standard seven.
    expect(await screen.findAllByRole('checkbox')).toHaveLength(2)
    const bar = screen.getByRole('progressbar', { name: 'QC progress' })
    expect(bar).toHaveAttribute('aria-valuenow', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '2')
    expect(screen.getByText('0 / 2')).toBeInTheDocument()
    expect(screen.getAllByText('Pending · معلّق')).toHaveLength(2)
    expect(screen.getByText('Items remaining')).toBeInTheDocument()

    await tick('Test Drive')
    expect(bar).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getAllByText('Done · تم')).toHaveLength(1)
    await tick('Cleaned')
    expect(screen.getByText('2 / 2')).toBeInTheDocument()
    expect(screen.getByText('Ready for delivery')).toBeInTheDocument()

    // A tick can be taken back, and the verdict goes with it.
    await tick('Cleaned')
    expect(screen.getByText('Items remaining')).toBeInTheDocument()
  })

  it('moves nothing when the server refuses the record', async () => {
    const { RepositoryError } = await import('@/data/repository')
    recordQcResult.mockRejectedValue(new RepositoryError('rule_violated', 'A pass needs every item passed.'))
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })

    await tick('Test Drive')
    await tick('Cleaned')
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(await screen.findByText('A pass needs every item passed.')).toBeInTheDocument()
    expect(advance).not.toHaveBeenCalled()
  })

  it('will not pass a card with a point unticked, and records nothing', async () => {
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })
    await tick('Cleaned')
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(await screen.findByText('Incomplete checklist')).toBeInTheDocument()
    expect(recordQcResult).not.toHaveBeenCalled()
    expect(advance).not.toHaveBeenCalled()
  })

  it('saves the road test and the notes with a pass', async () => {
    recordQcResult.mockResolvedValue({})
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })
    await tick('Test Drive')
    await tick('Cleaned')
    await userEvent.type(screen.getByRole('textbox', { name: 'Distance' }), '6.4')
    await userEvent.type(screen.getByRole('textbox', { name: 'Odometer after' }), '48216')
    await userEvent.type(notes(), 'No squeal under braking')
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(recordQcResult).toHaveBeenCalledWith(
      '01JOB00000000000000000000Q',
      expect.objectContaining({ result: 'pass', notes: 'No squeal under braking', roadTestM: 6400, odometerAfterKm: 48216 }),
    )
  })

  it('holds both decisions while a road-test figure cannot be right', async () => {
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })
    await tick('Test Drive')
    await tick('Cleaned')
    await userEvent.type(notes(), 'Pulls left')
    const odometer = screen.getByRole('textbox', { name: 'Odometer after' })
    const approve = screen.getByRole('button', { name: /Approve QC/ })
    const back = screen.getByRole('button', { name: /Return to Repair/ })

    // 48,210 km at check-in: the car cannot come back from a drive with less.
    await userEvent.type(odometer, '48209')
    expect(screen.getByText('Below the reading at check-in.')).toBeInTheDocument()
    expect(odometer).toBeInvalid()
    expect(approve).toBeDisabled()
    expect(back).toBeDisabled()

    await userEvent.clear(odometer)
    await userEvent.type(screen.getByRole('textbox', { name: 'Distance' }), '6.45')
    expect(screen.getByText('Enter kilometres, for example 6.4.')).toBeInTheDocument()
    expect(approve).toBeDisabled()

    await userEvent.clear(screen.getByRole('textbox', { name: 'Distance' }))
    expect(approve).toBeEnabled()
    expect(back).toBeEnabled()
  })

  it('shows an error with a retry when the checklist cannot be read, never the standard points', async () => {
    fetchQcChecklist.mockRejectedValue(new Error('offline'))
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc' })
    expect(await screen.findByText('Could not load the checklist')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).toBeNull()
    await userEvent.type(notes(), 'Pulls left')
    expect(screen.getByRole('button', { name: /Return to Repair/ })).toBeDisabled()

    fetchQcChecklist.mockResolvedValue({ configured: true, items: ITEMS })
    await userEvent.click(screen.getByRole('button', { name: /retry|again/i }))
    expect(await screen.findAllByRole('checkbox')).toHaveLength(2)
  })

  it('shows the garage’s Arabic wording first in Arabic, and one line when it gave none', async () => {
    fetchQcChecklist.mockResolvedValue({
      configured: true,
      items: [{ key: 'torque', label: 'Wheel torque set', labelAr: 'عزم العجلات' }, { key: 'zz', label: 'Zz only' }],
    })
    renderWithProviders(<WorkshopQC />, { route: '/workshop-qc?id=JOB-1', role: 'qc', language: 'ar' })
    expect(await screen.findByRole('checkbox', { name: 'عزم العجلات' })).toBeInTheDocument()
    expect(screen.getByText('Wheel torque set')).toBeInTheDocument()
    expect(screen.getAllByText('Zz only')).toHaveLength(1)
  })
})
