import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ApprovalItem } from '@/data/repository'
import { ApprovalInbox } from '@/screens/workshop/ApprovalInbox'
import { renderWithProviders } from '../helpers/render'

/** BOARD-028: the live queue as the board draws it — leave requests and
 *  contract revisions beside the money documents, the raiser's note, and a
 *  decided row that stays and says what was decided. */
const wire = vi.hoisted(() => ({
  rows: [] as unknown[],
  approve: vi.fn(),
  reject: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  approvals: { list: () => Promise.resolve({ rows: wire.rows, summary: {} }) },
}))
vi.mock('@/screens/workshop/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/api')>()),
  approveQueueItem: wire.approve,
  rejectQueueItem: wire.reject,
}))

function item(id: string, over: Partial<ApprovalItem>): ApprovalItem {
  return {
    _id: id,
    _version: 1,
    _createdAt: '2026-08-01T00:00:00.000Z',
    _updatedAt: '2026-08-01T00:00:00.000Z',
    kind: 'requisition',
    module: 'procurement',
    entityId: id,
    reference: id,
    title: id,
    party: `Party ${id}`,
    subject: '',
    amountHalalas: 1_260_000,
    amount: '12,600.00 SAR',
    note: null,
    leave: null,
    contract: null,
    submittedBy: 'someone',
    status: 'submitted',
    submittedAt: '2026-08-01T00:00:00.000Z',
    approvePath: `requisitions/${id}/approve`,
    rejectPath: `requisitions/${id}/reject`,
    approveBody: null,
    rejectBody: null,
    approval: { canApprove: true, ceilingHalalas: null, withinCeiling: true, isSubmitter: false },
    workflow: null,
    ...over,
  }
}

const LEAVE = item('leave-1', {
  kind: 'leave_request',
  module: 'hr',
  reference: '',
  party: 'Yousef',
  amountHalalas: null,
  amount: null,
  note: 'Family visit',
  leave: { type: 'annual', days: 4, startDate: '09/06/2026', endDate: '09/09/2026' },
  approvePath: 'leave-requests/leave-1/approve',
  rejectPath: 'leave-requests/leave-1/reject',
})
const CONTRACT = item('ver-1', {
  kind: 'contract_version',
  module: 'customers',
  reference: '',
  party: 'Eastern Fleet',
  amountHalalas: 4_500_000,
  contract: { versionNo: 2, currentValueHalalas: 3_000_000, newValueHalalas: 4_500_000 },
  approvePath: 'fleets/f/versions/ver-1/decide',
  rejectPath: 'fleets/f/versions/ver-1/decide',
  approveBody: { decision: 'approved' },
  rejectBody: { decision: 'rejected' },
})

const row = async (text: string) => {
  const found = (await screen.findByText(text)).closest('li')
  if (!found) throw new Error(`no row holds ${text}`)
  return within(found)
}
const heading = () => screen.getByRole('heading', { level: 2, name: /Waiting on you/ })

beforeEach(() => {
  wire.rows = [item('REQ-1', { note: '16 tyres for the fleet' }), LEAVE, CONTRACT]
  wire.approve.mockReset().mockResolvedValue({})
  wire.reject.mockReset().mockResolvedValue({})
})

describe('ApprovalInbox — the board on the live queue', () => {
  it('draws a leave request with its kind of leave, days and reason, and no amount', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const leave = await row('Yousef')
    expect(leave.getByText('Leave request')).toBeInTheDocument()
    expect(leave.getByText('Annual leave')).toBeInTheDocument()
    expect(leave.getByText('4 days')).toBeInTheDocument()
    expect(leave.getByText('Family visit')).toBeInTheDocument()
    expect(leave.getByText('No amount')).toBeInTheDocument()
    expect(leave.queryByText(/SAR/)).toBeNull()
  })

  it.each([
    [1, 'يوم واحد'],
    [2, 'يومان'],
    [4, '4 أيام'],
    [14, '14 يومًا'],
  ])('counts %i days of leave the way Arabic does', async (days, text) => {
    wire.rows = [{ ...LEAVE, leave: { ...LEAVE.leave!, days } }]
    renderWithProviders(<ApprovalInbox />, { role: 'owner', language: 'ar' })
    expect((await row('Yousef')).getByText(text)).toBeInTheDocument()
  })

  it('counts only what the reader can decide, and still lists the rest', async () => {
    const standing = LEAVE.approval
    wire.rows = [
      LEAVE,
      item('REQ-own', { approval: { ...standing, canApprove: false, isSubmitter: true } }),
      item('REQ-big', { approval: { ...standing, canApprove: false, withinCeiling: false, ceilingHalalas: 100 } }),
    ]
    const user = userEvent.setup()
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const leave = await row('Yousef')
    expect(within(heading()).getByText('1')).toBeInTheDocument()
    await user.click(leave.getByRole('button', { name: 'Approve' }))
    expect(await screen.findByText('Nothing is waiting on you')).toBeInTheDocument()
    expect(screen.getByText('Party REQ-own')).toBeInTheDocument()
    expect(screen.getByText('Party REQ-big')).toBeInTheDocument()
  })

  it('names a requisition department in Arabic', async () => {
    wire.rows = [item('REQ-1', { subject: 'Parts & Inventory' })]
    renderWithProviders(<ApprovalInbox />, { role: 'owner', language: 'ar' })
    const req = await row('Party REQ-1')
    expect(req.queryByText('Parts & Inventory')).toBeNull()
  })

  it('says what a contract revision changes', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const contract = await row('Eastern Fleet')
    expect(contract.getByText('Revision 2')).toBeInTheDocument()
    expect(contract.getByText(/30,000\.00.*45,000\.00/)).toBeInTheDocument()
    expect(contract.getByText(/A change to contract terms/)).toBeInTheDocument()
  })

  it('sends the decision a shared endpoint needs, with the reason', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const contract = await row('Eastern Fleet')
    await user.type(contract.getByRole('textbox', { name: 'Reason for rejecting' }), 'Too steep')
    await user.click(contract.getByRole('button', { name: 'Reject' }))
    expect(wire.reject).toHaveBeenCalledWith('fleets/f/versions/ver-1/decide', 'Too steep', { decision: 'rejected' }, 'reason')
    expect(await contract.findByRole('status')).toHaveTextContent('Rejected: Too steep')
  })

  it('keeps a decided row in its place after the queue drops it, and counts it no longer', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const leave = await row('Yousef')
    expect(heading()).toHaveTextContent('3')
    wire.rows = [wire.rows[0], CONTRACT]
    await user.click(leave.getByRole('button', { name: 'Approve' }))
    expect(wire.approve).toHaveBeenCalledWith('leave-requests/leave-1/approve', null)

    await waitFor(() => expect(heading()).toHaveTextContent('2'))
    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(names.slice(0, 3)).toEqual(['Party REQ-1', 'Yousef', 'Eastern Fleet'])
    const decided = await row('Yousef')
    expect(decided.getByRole('status')).toHaveTextContent('Approved')
    expect(decided.queryByRole('button')).toBeNull()
  })

  it('says nothing is waiting once the last row is decided', async () => {
    const user = userEvent.setup()
    wire.rows = [LEAVE]
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const leave = await row('Yousef')
    wire.rows = []
    await user.click(leave.getByRole('button', { name: 'Approve' }))
    expect(await screen.findByText('Nothing is waiting on you')).toBeInTheDocument()
    expect(heading()).toHaveTextContent('0')
  })

  it('shows a document that came back to the queue as waiting again', async () => {
    const user = userEvent.setup()
    const step = (stepNumber: number, isCurrentApprover: boolean) =>
      item('REQ-9', {
        workflow: { stepNumber, stepCount: 2, stepTitle: 'Finance', isCurrentApprover },
        approval: { canApprove: isCurrentApprover, ceilingHalalas: null, withinCeiling: true, isSubmitter: false },
      })
    wire.rows = [step(1, true)]
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const first = await row('REQ-9')
    expect(first.getByText(/Approval step 1 of 2/)).toBeInTheDocument()
    wire.rows = [step(2, false)]
    await user.click(first.getByRole('button', { name: 'Approve' }))
    expect(await screen.findByText(/Approval step 2 of 2/)).toBeInTheDocument()
    expect(screen.getByText('This step waits for another approver.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').filter((li) => li.textContent?.includes('REQ-9'))).toHaveLength(1)
  })

  it('leaves the row undecided when the server refuses', async () => {
    const user = userEvent.setup()
    wire.approve.mockRejectedValue(new Error('refused'))
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    const leave = await row('Yousef')
    await user.click(leave.getByRole('button', { name: 'Approve' }))
    expect(await screen.findByText('Approval failed')).toBeInTheDocument()
    expect(leave.getByRole('button', { name: 'Approve' })).toBeEnabled()
    expect(heading()).toHaveTextContent('3')
  })

  describe('expenses and part requests', () => {
    const none = { canApprove: false, ceilingHalalas: null, withinCeiling: true, isSubmitter: false }
    const EXPENSE = item('exp-1', {
      kind: 'expense',
      module: 'expenses',
      reference: 'EXP-0044',
      party: 'Saudi Electricity Company',
      subject: 'Utilities',
      rejectPath: null,
      approvePath: 'accounting/expenses/exp-1/approve',
    })
    const PART = item('jpr-1', {
      kind: 'part_request',
      module: 'jobcards',
      party: 'Saeed',
      subject: 'Brake pads × 2 · JC-1042',
      amountHalalas: null,
      amount: null,
      approvePath: 'part-requests/jpr-1/approve',
      rejectPath: 'part-requests/jpr-1/decline',
      rejectReasonField: 'note',
    })

    it('approves an expense at its own route and offers no reject', async () => {
      const user = userEvent.setup()
      wire.rows = [EXPENSE]
      renderWithProviders(<ApprovalInbox />, { role: 'accountant' })
      const expense = await row('Saudi Electricity Company')
      expect(expense.getByText('Expense')).toBeInTheDocument()
      expect(expense.queryByRole('button', { name: 'Reject' })).toBeNull()
      await user.click(expense.getByRole('button', { name: 'Approve' }))
      expect(wire.approve).toHaveBeenCalledWith('accounting/expenses/exp-1/approve', null)
    })

    it('declines a part request with the reason in the field its route reads', async () => {
      const user = userEvent.setup()
      wire.rows = [PART]
      renderWithProviders(<ApprovalInbox />, { role: 'parts' })
      const part = await row('Saeed')
      expect(part.getByText('No amount')).toBeInTheDocument()
      await user.type(part.getByRole('textbox', { name: 'Reason for rejecting' }), 'In stock')
      await user.click(part.getByRole('button', { name: 'Reject' }))
      expect(wire.reject).toHaveBeenCalledWith('part-requests/jpr-1/decline', 'In stock', null, 'note')
    })

    it('says a row waits for another approver, and does not count it', async () => {
      wire.rows = [{ ...EXPENSE, approval: none }, { ...PART, approval: none }]
      renderWithProviders(<ApprovalInbox />, { role: 'manager' })
      expect((await row('Saudi Electricity Company')).getByText(/Waiting for another approver/)).toBeInTheDocument()
      expect((await row('Saeed')).getByText(/Waiting for another approver/)).toBeInTheDocument()
      expect(heading()).toHaveTextContent('0')
    })
  })

  describe('who a row above the limit goes to', () => {
    const over = (amountHalalas: number, module: string) =>
      item('REQ-big', {
        module,
        amountHalalas,
        approval: { canApprove: false, withinCeiling: false, ceilingHalalas: 5_000_000, isSubmitter: false },
      })

    it('sends a manager to the owner, never to a manager', async () => {
      wire.rows = [over(6_000_000, 'procurement')]
      renderWithProviders(<ApprovalInbox />, { role: 'manager' })
      expect((await row('Party REQ-big')).getByText(/escalate to Owner \/ CEO/)).toBeInTheDocument()
      expect(screen.queryByText(/escalate to a manager/)).toBeNull()
      expect(screen.getAllByText(/escalate to Owner \/ CEO/)).toHaveLength(2)
    })

    it('sends an accountant to the lowest role whose limit covers the amount', async () => {
      wire.rows = [over(3_000_000, 'procurement')]
      renderWithProviders(<ApprovalInbox />, { role: 'accountant' })
      expect((await row('Party REQ-big')).getByText(/escalate to Branch Manager/)).toBeInTheDocument()
    })

    it('passes over a role that has the limit and not the authority', async () => {
      /* The manager's limit covers it; the manager holds no `expenses:a`. */
      wire.rows = [over(3_000_000, 'expenses')]
      renderWithProviders(<ApprovalInbox />, { role: 'accountant' })
      expect((await row('Party REQ-big')).getByText(/escalate to Owner \/ CEO/)).toBeInTheDocument()
    })

    it('tells an owner nothing about a limit they do not have', async () => {
      renderWithProviders(<ApprovalInbox />, { role: 'owner' })
      await row('Yousef')
      expect(screen.queryByText('Above your limit')).toBeNull()
    })
  })

  it('puts leave under operational requests and the rest under financial', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    await row('Yousef')
    await user.click(screen.getByRole('radio', { name: 'Operational requests' }))
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toContain('Yousef')
    expect(screen.queryByText('Eastern Fleet')).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Financial requests' }))
    expect(screen.queryByText('Yousef')).toBeNull()
    expect(screen.getByText('Eastern Fleet')).toBeInTheDocument()
  })
})
