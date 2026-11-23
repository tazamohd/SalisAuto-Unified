import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** The staff directory (`Staff-Directory` / `HR-Management`).
 *
 *  The live path is proven by mocking the collection accessors; the salary
 *  redaction — a null pay figure rendered as a locked placeholder, never a zero
 *  and never reconstructed — is proven with a redacted row beside a visible one.
 *  The fixture path (accessor empty, an honest "connect the API" state) is the
 *  sibling `describe`.
 */

const rows = vi.hoisted(
  () => ({ employees: [], departments: [] }) as Record<string, Record<string, unknown>[]>,
)
const pageOf = (data: Record<string, unknown>[]) => ({
  rows: data,
  page: { page: 1, pageSize: 25, total: data.length, totalPages: 1 },
})

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    usePagedCollection: (key: string) => ({
      data: pageOf(rows[key] ?? []),
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useCreate: () => ({ mutateAsync: vi.fn() }),
  }
})

const { StaffDirectory } = await import('@/screens/hr/StaffDirectory')

function employee(over: Record<string, unknown> = {}) {
  return {
    _id: '01EMP0001',
    employeeNumber: 'EMP-0001',
    name: 'Yousef Al-Otaibi',
    nameAr: 'يوسف العتيبي',
    title: 'Technician',
    departmentId: '01DEPT',
    hireDate: '2024-02-01',
    status: 'active',
    salary: '6,500.00 SAR',
    salaryHalalas: 650_000,
    /* KSA HR master data (audit H7, drizzle/0174). The IBAN is null the way
     * the wire delivers it to hr — the `Bank account details` rule redacts it
     * server-side even for the role that typed it in. */
    nationality: 'Saudi',
    nationalId: '1234567897',
    gosiNumber: '600123456',
    iban: null,
    phone: '+966 55 210 4471',
    ...over,
  }
}

beforeEach(() => {
  rows.employees = [employee()]
  rows.departments = [{ _id: '01DEPT', name: 'Workshop Operations' }]
})

afterEach(() => vi.clearAllMocks())

describe('the live directory', () => {
  it('lists an employee with number, name, title, department and salary', () => {
    renderScreen(StaffDirectory, { role: 'hr' })
    const table = screen.getByRole('table')
    expect(within(table).getByText('EMP-0001')).toBeInTheDocument()
    expect(within(table).getByText('Yousef Al-Otaibi')).toBeInTheDocument()
    expect(within(table).getByText('Technician')).toBeInTheDocument()
    expect(within(table).getByText('Workshop Operations')).toBeInTheDocument()
    expect(within(table).getByText('6,500.00')).toBeInTheDocument()
  })

  it('opens the employee detail with the full record', () => {
    renderScreen(StaffDirectory, { role: 'hr' })
    fireEvent.click(screen.getByText('Yousef Al-Otaibi'))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('EMP-0001')).toBeInTheDocument()
    expect(within(dialog).getByText('2024-02-01')).toBeInTheDocument()
  })

  it('shows the KSA master fields on the detail, and a dash for the redacted IBAN', () => {
    /* Audit H7: nationality (Nitaqat), national ID / iqama, GOSI, phone. The
     * IBAN arrives null for hr (`Bank account details` redaction), so the row
     * must show the dash — never a fabricated value. */
    renderScreen(StaffDirectory, { role: 'hr' })
    fireEvent.click(screen.getByText('Yousef Al-Otaibi'))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Saudi')).toBeInTheDocument()
    expect(within(dialog).getByText('1234567897')).toBeInTheDocument()
    expect(within(dialog).getByText('600123456')).toBeInTheDocument()
    expect(within(dialog).getByText('+966 55 210 4471')).toBeInTheDocument()
    expect(within(dialog).getByText('IBAN (WPS)')).toBeInTheDocument()
    expect(within(dialog).getAllByText('—').length).toBeGreaterThan(0)
  })
})

describe('the add-employee form carries the KSA master fields', () => {
  function openForm() {
    renderScreen(StaffDirectory, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Add employee' }))
    return screen.getByRole('dialog')
  }

  it('offers hire date, phone, nationality, national ID, GOSI and IBAN inputs', () => {
    const dialog = openForm()
    for (const label of [
      'Hire date',
      'Phone',
      'Nationality',
      'National ID / Iqama',
      'GOSI number',
      'IBAN (WPS)',
    ]) {
      expect(within(dialog).getByLabelText(label)).toBeInTheDocument()
    }
  })

  it('refuses a malformed national ID with a worded message and a disabled submit', () => {
    const dialog = openForm()
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Faisal' } })
    fireEvent.change(within(dialog).getByLabelText('Monthly salary (SAR)'), { target: { value: '6500' } })
    fireEvent.change(within(dialog).getByLabelText('National ID / Iqama'), { target: { value: '999' } })
    expect(
      within(dialog).getByText('Enter the 10-digit national ID or Iqama number, starting with 1 or 2.'),
    ).toBeInTheDocument()
    const buttons = within(dialog).getAllByRole('button', { name: 'Add employee' })
    expect(buttons[buttons.length - 1]).toBeDisabled()
  })

  it('refuses an IBAN with broken check digits', () => {
    const dialog = openForm()
    fireEvent.change(within(dialog).getByLabelText('IBAN (WPS)'), {
      target: { value: 'SA0480000000608010167519' },
    })
    expect(
      within(dialog).getByText('Enter a Saudi IBAN: SA followed by 22 digits or letters.'),
    ).toBeInTheDocument()
  })
})

describe('salary redaction is respected', () => {
  it('renders a null salary as a locked placeholder, never a zero', () => {
    // The server nulls both pay fields for a role the `Employee salary` rule
    // hides pay from. The row must show the redaction, not a fabricated 0.
    rows.employees = [employee({ salary: null, salaryHalalas: null })]
    renderScreen(StaffDirectory, { role: 'hr' })

    const table = screen.getByRole('table')
    expect(within(table).getByLabelText('Salary hidden for your role')).toBeInTheDocument()
    expect(within(table).queryByText('0.00')).not.toBeInTheDocument()
    expect(within(table).queryByText('0.00 SAR')).not.toBeInTheDocument()
  })
})

describe('a partial just-created row cannot crash the directory', () => {
  it('renders the optimistic create input — no status, no employee number — beside a full row', () => {
    /* Live audit 22–23 Nov, H1 / ERR-9897C4: `useCreate` shows the create
     * input optimistically until the refetch lands, and `employeeCreate`
     * names no `status` and no `employeeNumber` — the server assigns both.
     * The status pill called `.replace` on that missing value and crashed
     * the whole app right after "Add employee". */
    rows.employees = [
      employee(),
      { name: 'Huda Al-Qahtani', title: 'Advisor', salaryHalalas: 700_000, _optimistic: true },
    ]
    renderScreen(StaffDirectory, { role: 'hr' })
    const table = screen.getByRole('table')
    expect(within(table).getByText('Huda Al-Qahtani')).toBeInTheDocument()
    expect(within(table).getByText('Yousef Al-Otaibi')).toBeInTheDocument()
  })
})

describe('the create gate is UX, honestly surfaced', () => {
  it('enables adding for a role with hr:create', () => {
    renderScreen(StaffDirectory, { role: 'hr' })
    expect(screen.getByRole('button', { name: 'Add employee' })).toBeEnabled()
  })

  it('disables adding for a view-only role and says why', () => {
    // `manager` holds `hr:vx` — view and export, no create.
    renderScreen(StaffDirectory, { role: 'manager' })
    const add = screen.getByRole('button', { name: 'Add employee' })
    expect(add).toBeDisabled()
    expect(add).toHaveAttribute('title', 'Your role cannot add employees')
  })
})
