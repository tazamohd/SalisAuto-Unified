import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { useState } from 'react'
import { EstimateDetail } from '@/screens/workshop/EstimateDetail'
import { useEstimateFleetSection } from '@/screens/workshop/EstimateFleetDecision'
import { renderWithProviders } from '../helpers/render'

/** What the fleet said about an estimate, on the staff's estimate page. */
const h = vi.hoisted(() => ({
  read: vi.fn(),
  answer: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    fleetPortalApi: { estimateDecisions: h.read, answerQuestion: h.answer },
    repository: {
      ...mod.repository,
      estimates: {
        ...mod.repository.estimates,
        get: () =>
          Promise.resolve({
            _id: 'id-1',
            id: 'EST-9101',
            cust: 'Ahmed',
            veh: 'Toyota Camry',
            amount: '345.00 SAR',
            status: 'sent',
            totalHalalas: 34_500,
          }),
      },
    },
  }
})

const row = (over: Record<string, unknown> = {}) => ({
  id: 'D1',
  decision: 'question',
  note: 'Is it OEM?',
  totalHalalas: 34_500,
  decidedAt: '2026-11-01T08:00:00Z',
  decidedByName: 'Waleed',
  answer: null,
  answeredAt: null,
  answeredByName: null,
  ...over,
})
const decisions = (over: Record<string, unknown> = {}) => ({
  fleet: { id: 'F1', name: 'Riyadh Logistics' },
  needsDecision: false,
  rows: [],
  ...over,
})
const open = (role: 'owner' | 'customer' | 'technician' = 'owner') =>
  renderWithProviders(<EstimateDetail />, { role, route: '/estimate-detail?id=EST-9101' })

beforeEach(() => {
  h.read.mockReset()
  h.answer.mockReset()
})

describe('EstimateDetail — the fleet’s decision', () => {
  it('shows the question and sends the answer, once', async () => {
    const user = userEvent.setup()
    h.read.mockResolvedValue(decisions({ needsDecision: true, rows: [row()] }))
    h.answer.mockResolvedValue(
      decisions({
        needsDecision: true,
        rows: [row({ answer: 'Yes, OEM.', answeredAt: '2026-11-01T09:00:00Z', answeredByName: 'Khaled' })],
      }),
    )
    open()
    expect(await screen.findByText('Is it OEM?')).toBeInTheDocument()
    expect(screen.getByText('Riyadh Logistics')).toBeInTheDocument()
    expect(screen.getByText('Waiting for the fleet manager to decide in the fleet portal.')).toBeInTheDocument()
    const send = screen.getByRole('button', { name: 'Send answer' })
    expect(send).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Answer to the fleet manager' }), '  Yes, OEM. ')
    await user.click(send)
    await waitFor(() => expect(h.answer).toHaveBeenCalledWith('id-1', 'D1', 'Yes, OEM.'))
    expect(await screen.findByText('Yes, OEM.')).toBeInTheDocument()
    expect(screen.getByText(/Workshop answer · Khaled/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send answer' })).not.toBeInTheDocument()
  })

  it('a refused answer is told, the text stays, and the list is read again when someone answered first', async () => {
    const user = userEvent.setup()
    h.read.mockResolvedValue(decisions({ rows: [row()] }))
    h.answer.mockRejectedValue(new RepositoryError('conflict', 'Already answered', { status: 409 }))
    open()
    await user.type(await screen.findByRole('textbox', { name: 'Answer to the fleet manager' }), 'Yes')
    await user.click(screen.getByRole('button', { name: 'Send answer' }))
    expect(await screen.findByText('Could not send the answer')).toBeInTheDocument()
    await waitFor(() => expect(h.read).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('textbox', { name: 'Answer to the fleet manager' })).toHaveValue('Yes')
  })

  it('says when the total is no longer the one the fleet approved', async () => {
    h.read.mockResolvedValue(decisions({ rows: [row({ decision: 'approved', note: null, totalHalalas: 30_000 })] }))
    open()
    expect(await screen.findByText('Fleet approved')).toBeInTheDocument()
    expect(screen.getByText('300.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('The estimate total has changed since the fleet approved it.')).toBeInTheDocument()
  })

  it('draws nothing for a customer in no fleet', async () => {
    h.read.mockResolvedValue(decisions({ fleet: null }))
    open()
    expect(await screen.findByText('Who raised, who approved')).toBeInTheDocument()
    await waitFor(() => expect(h.read).toHaveBeenCalled())
    expect(screen.queryByText('Fleet decision')).not.toBeInTheDocument()
  })

  it('tells a failed read, with a retry', async () => {
    const user = userEvent.setup()
    h.read.mockRejectedValueOnce(new RepositoryError('server', 'boom', { status: 500 }))
    h.read.mockResolvedValue(decisions({ rows: [row()] }))
    open()
    expect(await screen.findByText('Could not read what the fleet decided.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Is it OEM?')).toBeInTheDocument()
  })

  it('reads again when the estimate moves on, so the page stops waiting for the fleet', async () => {
    const user = userEvent.setup()
    h.read.mockResolvedValueOnce(decisions({ needsDecision: true }))
    h.read.mockResolvedValue(decisions())
    function Probe() {
      const [status, setStatus] = useState<string | undefined>(undefined)
      const section = useEstimateFleetSection('id-1', status, status ? 34_500 : undefined)
      return (
        <>
          <button onClick={() => setStatus(status ? 'approved' : 'sent')}>next</button>
          {section ? <>{section.children}</> : null}
        </>
      )
    }
    renderWithProviders(<Probe />, { role: 'owner' })
    const waiting = 'Waiting for the fleet manager to decide in the fleet portal.'
    expect(await screen.findByText(waiting)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'next' }))
    expect(h.read).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'next' }))
    await waitFor(() => expect(screen.queryByText(waiting)).not.toBeInTheDocument())
    expect(h.read).toHaveBeenCalledTimes(2)
  })

  it('never asks on a customer’s behalf', async () => {
    open('customer')
    await screen.findByText('Who raised, who approved')
    expect(h.read).not.toHaveBeenCalled()
  })
})
