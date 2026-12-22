import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, type QualityControlRow } from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** Workshop flow phase 5: quality control that is recorded.
 *
 *  The board draws a three-way result per item - OK, Monitor, Needs repair -
 *  and only «OK» records the item as passed. Monitor, Needs repair and an
 *  unanswered row are all «not passed» to the server (D-219), so that is what
 *  these tests drive and what the record carries.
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
    job: { id: 'JC-7', _id: '01JOB00000000000000000000Q', cust: 'Hind', veh: 'Lexus ES', svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'qc' },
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

/** Answer one row the way the board does: the row's own three-way control. */
const answer = async (label: string, result: 'OK' | 'Monitor' | 'Needs repair') =>
  userEvent.click(
    within(await screen.findByRole('radiogroup', { name: new RegExp(label) })).getByRole('radio', {
      name: new RegExp(`^${result}`),
    }),
  )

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
    renderWithProviders(<WorkshopQC />, { role: 'qc' })

    await answer('Test Drive', 'OK')
    await answer('Cleaned', 'OK')
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(recordQcResult).toHaveBeenCalledWith('01JOB00000000000000000000Q', {
      result: 'pass',
      items: [
        { key: 'test_drive', passed: true },
        { key: 'cleaned', passed: true },
      ],
    })
    expect(advance).toHaveBeenCalledWith('delivery', expect.objectContaining({ then: '/workshop-signature' }))
    expect(recordQcResult.mock.invocationCallOrder[0]!).toBeLessThan(advance.mock.invocationCallOrder[0]!)
  })

  it('needs a reason to send the car back, and records it with what failed', async () => {
    recordQcResult.mockResolvedValue({})
    renderWithProviders(<WorkshopQC />, { role: 'qc' })

    await answer('Cleaned', 'OK')
    // Test Drive is left unanswered, which reaches the server as not passed.
    const back = screen.getByRole('button', { name: /Return to Repair/ })
    expect(back).toBeDisabled()

    await userEvent.type(screen.getByRole('textbox', { name: /Why does it go back to repair/ }), 'Brake judder on test drive')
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
     * and "Ready for Delivery" would stay lit on a card that had just been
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
      renderWithProviders(<WorkshopQC />, { role: 'qc' })

      const panel = await screen.findByTestId('qc-saved-result')
      /* The panel says 'Passed', and so does the one checklist row it shows -
       * two chips, both reading the same. The mark that is not ambiguous is
       * the chip above the checklist: a card with a pass on file is ready
       * for delivery, and stops being the moment the attempt says return. */
      expect(within(panel).queryByText('Return to Repair')).toBeNull()
      expect(screen.getByText('Ready for Delivery')).toBeInTheDocument()

      await userEvent.type(
        screen.getByRole('textbox', { name: /Why does it go back to repair/ }),
        'Brake judder on test drive',
      )
      await userEvent.click(screen.getByRole('button', { name: /Return to Repair/ }))

      await waitFor(() => expect(within(panel).getByText('Return to Repair')).toBeInTheDocument())
      expect(screen.queryByText('Ready for Delivery')).toBeNull()
    } finally {
      list.mockRestore()
    }
  })

  it('flips each row’s bilingual status chip with that row’s own answer', async () => {
    renderWithProviders(<WorkshopQC />, { role: 'qc' })

    // The garage's own two-item list replaces the standard six once it loads.
    await waitFor(() => expect(screen.getAllByText('Pending · معلّق')).toHaveLength(2))

    await userEvent.click(within(screen.getByRole('radiogroup', { name: /Test Drive/ })).getByRole('radio', { name: /^OK/ }))
    expect(screen.getAllByText('QC Pass · اجتياز الفحص')).toHaveLength(1)
    expect(screen.getAllByText('Pending · معلّق')).toHaveLength(1)

    // A row sent back is not pending, and does not read as passed either.
    await userEvent.click(within(screen.getByRole('radiogroup', { name: /Cleaned/ })).getByRole('radio', { name: /^Needs repair/ }))
    expect(screen.queryByText('Pending · معلّق')).toBeNull()
    expect(screen.getAllByText('QC Pass · اجتياز الفحص')).toHaveLength(1)
  })

  it('moves nothing when the server refuses the record', async () => {
    const { RepositoryError } = await import('@/data/repository')
    recordQcResult.mockRejectedValue(new RepositoryError('rule_violated', 'A pass needs every item passed.'))
    renderWithProviders(<WorkshopQC />, { role: 'qc' })

    await answer('Test Drive', 'OK')
    await answer('Cleaned', 'OK')
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(await screen.findByText('A pass needs every item passed.')).toBeInTheDocument()
    expect(advance).not.toHaveBeenCalled()
  })
  it('keeps one choice per item, and moves it when another is picked', async () => {
    renderWithProviders(<WorkshopQC />, { role: 'qc' })
    const drive = await screen.findByRole('radiogroup', { name: /Test Drive/ })
    const ok = within(drive).getByRole('radio', { name: /^OK/ })
    const monitor = within(drive).getByRole('radio', { name: /^Monitor/ })
    const repair = within(drive).getByRole('radio', { name: /^Needs repair/ })

    await userEvent.click(ok)
    expect(ok).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(repair)
    expect(repair).toHaveAttribute('aria-checked', 'true')
    expect(ok).toHaveAttribute('aria-checked', 'false')
    expect(monitor).toHaveAttribute('aria-checked', 'false')
  })

  it('will not pass a card with an item on Monitor, and records nothing', async () => {
    renderWithProviders(<WorkshopQC />, { role: 'qc' })
    await userEvent.click(within(await screen.findByRole('radiogroup', { name: /Test Drive/ })).getByRole('radio', { name: /^Monitor/ }))
    await userEvent.click(within(screen.getByRole('radiogroup', { name: /Cleaned/ })).getByRole('radio', { name: /^OK/ }))
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(await screen.findByText('Incomplete checklist')).toBeInTheDocument()
    expect(recordQcResult).not.toHaveBeenCalled()
    expect(advance).not.toHaveBeenCalled()
  })

  it('sends Monitor and Needs repair back as not passed, with the reason', async () => {
    recordQcResult.mockResolvedValue({})
    renderWithProviders(<WorkshopQC />, { role: 'qc' })
    await userEvent.click(within(await screen.findByRole('radiogroup', { name: /Test Drive/ })).getByRole('radio', { name: /^Needs repair/ }))
    await userEvent.click(within(screen.getByRole('radiogroup', { name: /Cleaned/ })).getByRole('radio', { name: /^Monitor/ }))
    // A Needs repair item changes the prompt under the reason box.
    expect(screen.getByText('Items marked Needs repair go back with the reason you write here.')).toBeInTheDocument()

    await userEvent.type(screen.getByRole('textbox', { name: /Why does it go back to repair/ }), 'Pulls left')
    await userEvent.click(screen.getByRole('button', { name: /Return to Repair/ }))

    expect(recordQcResult).toHaveBeenCalledWith('01JOB00000000000000000000Q', {
      result: 'return',
      items: [
        { key: 'test_drive', passed: false },
        { key: 'cleaned', passed: false },
      ],
      notes: 'Pulls left',
    })
    expect(advance).toHaveBeenCalledWith('repair', { reason: 'returned to repair by qc: Pulls left' })
  })
})
