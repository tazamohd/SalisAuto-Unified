import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Audit H9: the delivery desk's future-stage actions, on a card that has not
 *  got there yet.
 *
 *  «Complete Delivery» and «Issue Gate Pass» were live while the card stood at
 *  estimate — the server refuses both (the stage machine, the gate-pass
 *  payment rule), but the screen let the advisor press first and learn second.
 *  With the card's stage known and earlier than delivery, the buttons are
 *  withheld and the reason stands beside them, naming where the card actually
 *  is. The same `useJobStage` mock pattern as `workshop-qc-recorded.test.tsx`:
 *  a live, chosen, editable card — only its stage is early. */
const { advance } = vi.hoisted(() => ({ advance: vi.fn() }))

/* The fixture repository stands behind the collections (no gate pass, no
 * sign-off rows — honest empties); only the job-stage hook is pinned, to a
 * live, chosen, editable card whose stage is estimate. */
vi.mock('@/screens/workshop/useJobStage', () => ({
  useJobStage: () => ({
    job: {
      id: 'JC-0007',
      _id: '01JOB00000000000000000000D',
      cust: 'Hind',
      veh: 'Lexus ES',
      svc: 'repair',
      st: 'in_progress',
      pr: 'medium',
      stage: 'estimate',
    },
    loading: false,
    loadError: null,
    reload: () => undefined,
    stageLabel: 'Estimate',
    status: 'idle',
    error: null,
    errorField: null,
    refused: false,
    chosen: true,
    mayAdvance: true,
    advance,
    dismissError: () => undefined,
  }),
}))

const { WorkshopDelivery } = await import('@/screens/workshop/WorkshopDelivery')

describe('WorkshopDelivery stage gating (audit H9)', () => {
  it('withholds Complete Delivery on a card still at estimate, and says why', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor', route: '/x?id=JC-0007' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })

    expect(screen.getByRole('button', { name: /Complete Delivery/ })).toBeDisabled()
    // The reason is visible, not inferred: the sentence plus the card's own
    // stage, the same disabled-with-reason shape WorkshopQC draws.
    expect(
      screen.getAllByText(/This job card has not reached this stage yet/).length,
    ).toBeGreaterThan(0)
    expect(screen.getAllByText(/Estimate/).length).toBeGreaterThan(0)
  })

  it('withholds the gate pass until the card reaches delivery', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor', route: '/x?id=JC-0007' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })

    expect(await screen.findByRole('button', { name: /Issue Gate Pass/ })).toBeDisabled()
    expect(advance).not.toHaveBeenCalled()
  })
})
