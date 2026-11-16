import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderScreen } from '../helpers/render'

/** Staff directory: a role that may edit `hr` can change an employee's status
 *  (the lever that stops a terminated employee being scheduled — the server
 *  refuses that, `server/tests/staff-scheduling.test.ts`); a read-only role
 *  sees the record with no control. The write itself is the generic employees
 *  PATCH, proven in `server/tests/hr.test.ts`. */

const update = vi.hoisted(() => vi.fn())
const employee = {
  _id: '01EMP0001',
  _version: 3,
  employeeNumber: 'EMP-0001',
  name: 'Fatima Al-Zahrani',
  nameAr: '',
  title: 'Service Advisor',
  departmentId: null,
  hireDate: '',
  status: 'active',
  salary: 'SAR 5,000.00',
  salaryHalalas: 500000,
}

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    usePagedCollection: () => ({
      data: { rows: [employee], page: { page: 1, pageSize: 50, total: 1, totalPages: 1 } },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }),
    useCollection: () => ({ data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() }),
    useUpdate: () => ({ mutateAsync: update, isPending: false }),
    useCreate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  }
})

const { StaffDirectory } = await import('@/screens/hr/StaffDirectory')

beforeEach(() => update.mockResolvedValue(employee))
afterEach(() => vi.clearAllMocks())

describe('editing an employee status', () => {
  it('saves a changed status through the employees update and warns that scheduling stops', async () => {
    renderScreen(StaffDirectory, { role: 'hr' })
    fireEvent.click(screen.getAllByText('Fatima Al-Zahrani')[0]!)
    const select = await screen.findByLabelText('Status')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(select, { target: { value: 'terminated' } })
    expect(screen.getByText('A terminated employee cannot be scheduled.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ id: '01EMP0001', patch: { status: 'terminated' } }),
    )
  })

  it('offers no status control to a view-only role (manager holds hr view+export only)', async () => {
    renderScreen(StaffDirectory, { role: 'manager' })
    fireEvent.click(screen.getAllByText('Fatima Al-Zahrani')[0]!)
    await screen.findByText('EMP-0001', { selector: 'span.font-mono' })
    expect(screen.queryByLabelText('Status')).not.toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
  })
})
