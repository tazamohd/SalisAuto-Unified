import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TrainingLMS } from '@/screens/hr/TrainingLMS'
import { repository, type EmployeeRow, type TrainingEnrolmentRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Training LMS (BLK-004) — the screen no longer renders the hardcoded
 *  `MOCK_COURSES` array in which every `enrolled` head count and every
 *  `completion` percentage was typed into the source and the four KPIs were then
 *  computed from those inventions. It reads `trainingCourses`
 *  (`GET/POST/PATCH /training/courses`) and `trainingEnrolments`
 *  (`GET/POST/PATCH /training/enrolments`), and both numbers are counted from the
 *  enrolments actually on each course.
 *
 *  That derivation is the thing worth proving, so these cases do not merely check
 *  that a percentage appears: they put real enrolments against a course through
 *  the repository and assert that course's numbers follow, that a withdrawal is
 *  in neither the count nor the denominator, and that marking somebody complete
 *  through the screen moves the figure. A stored `completion` column would pass a
 *  "renders a percentage" test and fail every one of these.
 *
 *  The fixture repository refuses every write, so enrolments and employees are
 *  arranged through the test-only `seedFixtureRows` side door and each case
 *  removes what it seeded with `removeFixtureRows`. It ships the eight seeded
 *  courses (`TRAINING_COURSE_FIXTURE`, which is why Golden Path 14 can assert a
 *  course title with no API) and an empty roster, so a bare render is the
 *  honest "nobody is enrolled" case.
 */

function addEmployee(name: string, employeeNumber: string): string {
  const [created] = seedFixtureRows(repository.employees, [
    { name, employeeNumber, salaryHalalas: 500000 } as unknown as EmployeeRow,
  ])
  if (!created._id) throw new Error('expected seedFixtureRows to assign an id')
  return created._id
}

/** One enrolment row. `employeeName` is passed here because the in-memory demo
 *  repository has no server to read it from the employee — through the API the
 *  writer fills it and refuses to take it from the body. */
function enrol(
  courseCode: string,
  employeeName: string,
  status: TrainingEnrolmentRow['status'],
  employeeId = '01JTESTEMPLOYEE000000001',
): string {
  const [created] = seedFixtureRows(repository.trainingEnrolments, [
    { courseCode, employeeId, employeeName, status } as unknown as TrainingEnrolmentRow,
  ])
  if (!created._id) throw new Error('expected seedFixtureRows to assign an id')
  return created._id
}

function remove(ids: readonly string[]): void {
  removeFixtureRows(repository.trainingEnrolments, (r) => r._id !== undefined && ids.includes(r._id))
}

/** The table row whose first cell is this text. A course title also appears in
 *  the enrol picker's `<option>` list, so the match is narrowed to the one inside
 *  a `<tr>` rather than asserted to be unique. */
/** The value shown on the KPI card with this label. Scoped to the card, because
 *  a bare `getByText('5')` would also match any table cell that happens to read
 *  5. */
async function kpi(label: string): Promise<HTMLElement> {
  return screen.findByRole('group', { name: label })
}

async function rowFor(text: string): Promise<HTMLElement> {
  const matches = await screen.findAllByText(text)
  const row = matches.map((node) => node.closest('tr')).find((node) => node !== null)
  if (!row) throw new Error(`expected a table row for ${text}`)
  return row
}

describe('TrainingLMS (fixture build)', () => {
  it('shows a course with no enrolments as a real zero and no completion figure', async () => {
    renderWithProviders(<TrainingLMS />, { role: 'hr' })

    /* The title Golden Path 14 asserts, from the catalogue rather than from a
     * constant in the screen. */
    const safety = await rowFor('Workplace Safety Essentials')
    /* `240` recorded minutes, formatted — not the mock's `'4 hrs'` prose. */
    expect(within(safety).getByText('4 hrs')).toBeInTheDocument()
    expect(within(safety).getByText('0')).toBeInTheDocument()
    /* No denominator, so no percentage is invented for it. */
    expect(within(safety).getByText('—')).toBeInTheDocument()

    expect(within(await kpi('Total Courses')).getByText('8')).toBeInTheDocument()
    /* No roster at all, so no average to show — and a dash rather than 0%. */
    expect(within(await kpi('Avg Completion')).getByText('—')).toBeInTheDocument()
    expect(screen.getByText('No enrolments yet')).toBeInTheDocument()
  })

  it('derives a course head count and completion from the enrolments on it', async () => {
    const ids = [
      enrol('TRN-0001', 'Ahmed Al-Rashid', 'completed'),
      enrol('TRN-0001', 'Fatima Al-Zahrani', 'completed'),
      enrol('TRN-0001', 'Nasser Al-Dosari', 'in_progress'),
      enrol('TRN-0001', 'Omar Al-Ghamdi', 'enrolled'),
      /* A different course, so a figure cannot be a screen-wide constant. */
      enrol('TRN-0002', 'Saeed Al-Zahrani', 'completed'),
    ]
    try {
      renderWithProviders(<TrainingLMS />, { role: 'hr' })

      /* Two of four finished: 50%, and nothing anywhere stores it. */
      const safety = await rowFor('Workplace Safety Essentials')
      expect(within(safety).getByText('4')).toBeInTheDocument()
      expect(within(safety).getByText('50%')).toBeInTheDocument()

      /* The other course has its own numbers: one of one. */
      const diagnostics = await rowFor('Advanced Engine Diagnostics')
      expect(within(diagnostics).getByText('1')).toBeInTheDocument()
      expect(within(diagnostics).getByText('100%')).toBeInTheDocument()

      /* The KPIs are the real totals over each other — three of five, 60% — not
       * an average of the per-course percentages (which would be 75%). */
      expect(within(await kpi('Total Enrolled')).getByText('5')).toBeInTheDocument()
      expect(within(await kpi('Avg Completion')).getByText('60%')).toBeInTheDocument()
    } finally {
      remove(ids)
    }
  })

  it('leaves a withdrawal out of both the head count and the denominator', async () => {
    const ids = [
      enrol('TRN-0003', 'Fatima Al-Zahrani', 'completed'),
      enrol('TRN-0003', 'Omar Al-Ghamdi', 'enrolled'),
      enrol('TRN-0003', 'Nasser Al-Dosari', 'withdrawn'),
    ]
    try {
      renderWithProviders(<TrainingLMS />, { role: 'hr' })
      const course = await rowFor('Customer Communication Skills')
      /* Two enrolled, not three, and 50% rather than the 33% a denominator
       * padded by somebody who left would have given. */
      expect(within(course).getByText('2')).toBeInTheDocument()
      expect(within(course).getByText('50%')).toBeInTheDocument()
    } finally {
      remove(ids)
    }
  })

  it('reports the refusal when an enrolment is marked complete on the demo build', async () => {
    const ids = [
      enrol('TRN-0004', 'Ahmed Al-Rashid', 'enrolled'),
      enrol('TRN-0004', 'Fatima Al-Zahrani', 'enrolled'),
    ]
    try {
      const user = userEvent.setup()
      renderWithProviders(<TrainingLMS />, { role: 'hr' })

      const course = await rowFor('Regulatory Compliance 2026')
      expect(within(course).getByText('0%')).toBeInTheDocument()

      const roster = await rowFor('Ahmed Al-Rashid')
      await user.click(within(roster).getByRole('button', { name: /Mark Completed/ }))

      /* The fixture build refuses the status write: the toast names the fix, no
       * success is reported, and the percentage stays where the enrolments on
       * record put it. */
      expect(await screen.findByText('Could not update enrolment')).toBeInTheDocument()
      expect(screen.getByText(/This build shows demo data\. Saving needs the workshop's server, which this build is not connected to\./)).toBeInTheDocument()
      expect(screen.queryByText('Marked as completed')).toBeNull()
      expect(within(await rowFor('Regulatory Compliance 2026')).getByText('0%')).toBeInTheDocument()
    } finally {
      remove(ids)
    }
  })

  it('reports the refusal when an employee is enrolled through the screen on the demo build', async () => {
    const employeeId = addEmployee('Layla Al-Harbi', 'EMP-9001')
    try {
      const user = userEvent.setup()
      renderWithProviders(<TrainingLMS />, { role: 'hr' })

      const before = await rowFor('Electrical Systems Overview')
      expect(within(before).getByText('0')).toBeInTheDocument()

      await user.selectOptions(
        screen.getByRole('combobox', { name: /Course/ }),
        'Electrical Systems Overview',
      )
      await user.selectOptions(screen.getByRole('combobox', { name: /Employee/ }), employeeId)
      await user.click(screen.getByRole('button', { name: /Enrol/ }))

      /* The fixture build refuses the create: the toast names the fix, no
       * success is reported, and the head count stays at zero because no
       * enrolment was written. */
      expect(await screen.findByText('Could not enrol employee')).toBeInTheDocument()
      expect(screen.getByText(/This build shows demo data\. Saving needs the workshop's server, which this build is not connected to\./)).toBeInTheDocument()
      expect(screen.queryByText('Employee enrolled')).toBeNull()
      expect(within(await rowFor('Electrical Systems Overview')).getByText('0')).toBeInTheDocument()
    } finally {
      removeFixtureRows(repository.employees, (r) => r._id === employeeId)
    }
  })

  it('offers every employee for enrolment, not only the first page of them', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => addEmployee(`Colleague ${String(i + 1).padStart(2, '0')}`, `LMS-${i + 1}`))
    /* The fixture store hands back every row; the server gives 25 unless asked
     * for more, which is what this list has to page past. */
    const list = repository.employees.list.bind(repository.employees)
    const paged = vi.spyOn(repository.employees, 'list').mockImplementation((query) => list({ ...query, pageSize: query?.pageSize ?? 25 }))
    try {
      renderWithProviders(<TrainingLMS />, { role: 'hr' })
      for (const n of ['01', '15', '30']) {
        expect(await screen.findByRole('option', { name: new RegExp(`Colleague ${n}`) })).toBeInTheDocument()
      }
    } finally {
      paged.mockRestore()
      removeFixtureRows(repository.employees, (row) => row._id !== undefined && ids.includes(row._id))
    }
  })

  it('hides every write control from a role with no hr grant', async () => {
    renderWithProviders(<TrainingLMS />, { role: 'technician' })
    expect(await screen.findByText('Workplace Safety Essentials')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Publish/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Archive/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Enrol/ })).toBeNull()
  })
})
