import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** Workshop flow phase 5: quality control that is recorded.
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
    mayAdvance: true,
    advance,
    dismissError: () => undefined,
  }),
}))

const { WorkshopQC } = await import('@/screens/workshop/WorkshopQC')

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

    await userEvent.click(within(await screen.findByRole('radiogroup', { name: /Test Drive/ })).getByRole('radio', { name: /^OK/ }))
    await userEvent.click(within(screen.getByRole('radiogroup', { name: /Cleaned/ })).getByRole('radio', { name: /^OK/ }))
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

    await userEvent.click(within(await screen.findByRole('radiogroup', { name: /Cleaned/ })).getByRole('radio', { name: /^OK/ }))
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

  it('moves nothing when the server refuses the record', async () => {
    const { RepositoryError } = await import('@/data/repository')
    recordQcResult.mockRejectedValue(new RepositoryError('rule_violated', 'A pass needs every item passed.'))
    renderWithProviders(<WorkshopQC />, { role: 'qc' })

    await userEvent.click(within(await screen.findByRole('radiogroup', { name: /Test Drive/ })).getByRole('radio', { name: /^OK/ }))
    await userEvent.click(within(screen.getByRole('radiogroup', { name: /Cleaned/ })).getByRole('radio', { name: /^OK/ }))
    await userEvent.click(screen.getByRole('button', { name: /Approve QC/ }))

    expect(await screen.findByText('A pass needs every item passed.')).toBeInTheDocument()
    expect(advance).not.toHaveBeenCalled()
  })
})
