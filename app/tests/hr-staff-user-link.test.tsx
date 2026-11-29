import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'

/** Live audit — the HR row: `employees.userId` existed in the contract, the
 *  schema and the presenter, but no screen ever set it, so the staff directory
 *  never linked to login accounts (and technician clock punches stayed
 *  unattributed). The add-employee form now carries an optional login picker,
 *  fed by `GET /admin/staff` and therefore shown only to a role holding
 *  `admin:v` — the server's own gate on that list.
 */

const mutateAsync = vi.hoisted(() => vi.fn())
const staff = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/admin/api')>()
  return { ...actual, listStaff: staff }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: () => ({ data: [], isLoading: false, isError: false, error: null, refetch: () => undefined }),
    useCreate: () => ({ mutateAsync }),
  }
})

const { CreateEmployee, EmployeeDetail } = await import('@/screens/hr/staff-modals')

beforeEach(() => {
  staff.mockResolvedValue([
    {
      id: '01JUSERTECH00000000000001',
      email: 'yousef@garage.sa',
      name: 'Yousef Al-Otaibi',
      role: 'technician',
      baseRole: 'technician',
      orgId: '01JORG',
      branchId: null,
      status: 'active',
    },
  ])
  mutateAsync.mockResolvedValue({ name: 'Yousef Al-Otaibi' })
})

afterEach(() => vi.clearAllMocks())

describe('the login picker on the add-employee form', () => {
  it('lists the org accounts for a role holding admin:v and sends the picked userId', async () => {
    renderWithProviders(<CreateEmployee onClose={() => undefined} />, { role: 'owner' })

    const picker = (await screen.findByLabelText('Login account')) as HTMLSelectElement
    await waitFor(() => expect(picker).toBeEnabled())
    fireEvent.change(picker, { target: { value: '01JUSERTECH00000000000001' } })

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Yousef Al-Otaibi' } })
    fireEvent.change(screen.getByLabelText('Monthly salary (SAR)'), { target: { value: '4000.00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add employee' }))

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    const { input } = mutateAsync.mock.calls[0]![0] as { input: Record<string, unknown> }
    expect(input.userId).toBe('01JUSERTECH00000000000001')
    expect(input.salaryHalalas).toBe(400_000)
  })

  it('stays optional — nothing picked, no userId sent', async () => {
    renderWithProviders(<CreateEmployee onClose={() => undefined} />, { role: 'owner' })
    await screen.findByLabelText('Login account')

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Huda Al-Qahtani' } })
    fireEvent.change(screen.getByLabelText('Monthly salary (SAR)'), { target: { value: '3500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add employee' }))

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    const { input } = mutateAsync.mock.calls[0]![0] as { input: Record<string, unknown> }
    expect('userId' in input).toBe(false)
  })

  it('is absent for a role without admin:v, which cannot load the accounts list', () => {
    /* `hr` holds the employee create grant but no `admin:v`; the picker would
     * only ever error, so it is not offered and the account list is not asked
     * for. The employee can still be created and linked later by an admin. */
    renderWithProviders(<CreateEmployee onClose={() => undefined} />, { role: 'hr' })
    expect(screen.queryByLabelText('Login account')).not.toBeInTheDocument()
    expect(staff).not.toHaveBeenCalled()
  })
})

describe('the employee detail names the link', () => {
  const base = {
    _id: '01EMP0001',
    employeeNumber: 'EMP-0001',
    name: 'Yousef Al-Otaibi',
    nameAr: '',
    title: 'Technician',
    departmentId: null,
    hireDate: '',
    status: 'active' as const,
    salary: '4,000.00 SAR',
    salaryHalalas: 400_000,
    nationality: '',
    nationalId: '',
    gosiNumber: '',
    iban: null,
    phone: '',
  }

  it('says Linked when a login is on file and Not linked when none is', () => {
    const { unmount } = renderWithProviders(
      <EmployeeDetail
        employee={{ ...base, userId: '01JUSERTECH00000000000001' } as never}
        department={null}
        onClose={() => undefined}
      />,
      { role: 'hr' },
    )
    expect(screen.getByText('Linked')).toBeInTheDocument()
    unmount()

    renderWithProviders(
      <EmployeeDetail employee={{ ...base, userId: null } as never} department={null} onClose={() => undefined} />,
      { role: 'hr' },
    )
    expect(screen.getByText('Not linked')).toBeInTheDocument()
  })
})
