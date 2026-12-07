import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form). */
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'

/** Vercel review (PR #316): the "Send & approve" action stayed disabled for
 *  every draft, because the button was still gated on
 *  `estimateMayApprove('draft')` — false *by design* (SAL-11: a bare approve
 *  of a draft is a 422). The flow `approve()` actually runs for a draft is
 *  C3's send-then-decide: put the draft forward (the PATCH, which needs
 *  `estimates:e` and a live API) and only then approve or hand off to the
 *  approval inbox. These pin that the button offers exactly that flow:
 *
 *   - `estimates:e` + `estimates:a` within the ceiling (manager): the enabled
 *     "Send & approve", and pressing it opens the confirm step;
 *   - `estimates:e` without an approve grant (advisor): the enabled handoff —
 *     pressing it sends the draft (`status: 'sent'`) on its way to the inbox;
 *   - neither (technician, `estimates:v`): the button stays disabled with the
 *     "send it first" explainer, exactly as before. */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  update: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows = (key: string) => h.rows[key] ?? []
  const collection = (key: string) => ({
    async list() {
      return { rows: rows(key), page: { page: 1, pageSize: 200, total: rows(key).length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rows(key).find((r: { _id?: string; id?: string }) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async update(...args: unknown[]) {
      return h.update(...args)
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchEstimateLines: async () => ({ rows: [] }),
  }
})

function defaultRows(): Record<string, Record<string, unknown>[]> {
  return {
    jobs: [
      { _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium', stage: 'estimate' },
    ],
    estimates: [
      /* A 115.00 SAR draft — under every role ceiling, so what gates the
       * button is the lifecycle and the grants, never the amount. */
      { _id: 'E1', id: 'EST-9001', _version: 1, cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', amount: '115.00 SAR', status: 'draft', jobCardId: 'J1', subtotalHalalas: 10_000, taxHalalas: 1_500, totalHalalas: 11_500 },
    ],
    inspectionFindings: [],
    cannedJobs: [],
  }
}

beforeEach(() => {
  h.rows = defaultRows()
  h.update.mockReset()
  h.update.mockResolvedValue({ ...defaultRows().estimates[0], _version: 2, status: 'sent' })
})

const route = '/workshop-estimate?id=A1B2C3D4'

describe('WorkshopEstimate — a draft and the Send & approve flow (PR #316)', () => {
  it('offers an enabled Send & approve to a role that can send and approve', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkshopEstimate />, { role: 'manager', route })

    const button = await screen.findByRole('button', { name: /Send & approve/ })
    expect(button).toBeEnabled()
    // The "send it first" explainer belongs to a button that cannot act; this
    // one can, so the two never contradict each other on screen.
    expect(
      screen.queryByText(/A draft is not a quote yet\. Send it to the customer/),
    ).not.toBeInTheDocument()

    // Pressing it runs the C3 flow: the confirm step comes up.
    await user.click(button)
    expect(await screen.findByText('Send and approve?')).toBeInTheDocument()
  })

  it('runs the advisor’s draft handoff: sends the draft on its way to the inbox', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor', route })

    // The advisor holds `estimates:e` but no approve grant, so the button
    // reads Approve Estimate and hands the sent draft to the approval inbox.
    // Enabled only once the estimate row has loaded, so the wait is for that.
    const button = screen.getByRole('button', { name: /Approve Estimate/ })
    await waitFor(() => expect(button).toBeEnabled())
    await user.click(button)
    await waitFor(() => expect(h.update).toHaveBeenCalledTimes(1))
    expect(h.update.mock.calls[0]![0]).toBe('E1')
    expect(h.update.mock.calls[0]![1]).toMatchObject({ status: 'sent' })
    expect(await screen.findByText('Sent to the approval inbox for sign-off.')).toBeInTheDocument()
  })

  it('keeps the button disabled, with the explainer, for a role that cannot send', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'technician', route })

    // The explainer renders only once the draft estimate has loaded, so its
    // arrival is the wait — the disabled assertion is then about the settled
    // screen, not one still loading.
    expect(
      await screen.findByText(/A draft is not a quote yet\. Send it to the customer/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Approve Estimate/ })).toBeDisabled()
    expect(h.update).not.toHaveBeenCalled()
  })
})
