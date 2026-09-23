import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../helpers/render'

/** F-230 Tasks (BLK-004).
 *
 *  The screen used to render `TASKS`: eight invented tasks naming real-looking
 *  staff and specific customer vehicles, with four KPI cards counting those
 *  literals — so "Overdue" was a count of a constant. A task list is a work
 *  queue, so a fabricated one sends an advisor after a customer who does not
 *  exist. Every invented value is asserted **absent by value** here.
 *
 *  It now reads `crmTasks`. The table is asserted to *follow the collection* —
 *  rows appear because the collection has them, and the KPI counts are derived
 *  from those same rows rather than from any literal, which is checked by
 *  feeding a set whose counts are all different from each other.
 */

const rows = vi.hoisted(() => ({ crmTasks: [] as Record<string, unknown>[] }))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: key === 'crmTasks' ? rows.crmTasks : [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const { TasksList } = await import('@/screens/tasks/TasksList')

/** The eight invented task titles, and the staff names attached to them. */
const INVENTED_TASKS = [
  'Replace brake pads - Toyota Camry',
  'Follow up with Ahmed on estimate',
  'Monthly inventory count',
  'Inspect BMW X5 suspension',
  'Order replacement headlights',
  'Complete oil change - Honda Accord',
  'Call Nora about service satisfaction',
  'Pre-delivery inspection - Hyundai Tucson',
]
const INVENTED_ASSIGNEES = ['Yusuf Ibrahim', 'Sara Al-Mutairi', 'Khalid Mohammed', 'Omar Hassan', 'Tariq Al-Dosari']

const past = '2020-01-01'
const future = '2099-12-31'

beforeEach(() => {
  /* Counts deliberately all different — 5 total, 2 in progress, 1 done,
   * 3 overdue — so a KPI wired to the wrong thing cannot coincidentally pass. */
  rows.crmTasks = [
    { _id: 't1', title: 'Chase supplier invoice', assigned: 'Real Person A', due: past, priority: 'high', status: 'todo', type: 'call' },
    { _id: 't2', title: 'Draft service quote', assigned: 'Real Person B', due: past, priority: 'medium', status: 'in_progress', type: 'document' },
    { _id: 't3', title: 'Confirm parts delivery', assigned: '', due: past, priority: 'urgent', status: 'in_progress', type: null },
    { _id: 't4', title: 'Schedule annual audit', assigned: 'Real Person C', due: future, priority: 'low', status: 'todo', type: 'meeting' },
    { _id: 't5', title: 'Archive closed job', assigned: 'Real Person D', due: past, priority: 'low', status: 'done', type: null },
  ]
})

/** The value on one KPI card.
 *
 *  Scoped to the card rather than looked up by label text: "In Progress" and
 *  "Overdue" are *also* status badges in the table below, so a bare text query
 *  matches several nodes. A `KpiCard` renders its label in a `span.text-muted`
 *  and its value in the following `p`, so the card is the label span's
 *  grandparent. */
const kpi = (label: string): string => {
  const labels = Array.from(document.querySelectorAll('span.text-muted')).filter(
    (node) => node.textContent?.trim() === label,
  )
  expect(labels, `exactly one KPI card labelled "${label}"`).toHaveLength(1)
  const card = labels[0]!.closest('div')?.parentElement
  return card?.textContent ?? ''
}

describe('Tasks list', () => {
  it('renders the rows the collection returned', () => {
    renderScreen(TasksList)
    expect(screen.getAllByText('Chase supplier invoice').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Schedule annual audit').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Real Person A').length).toBeGreaterThan(0)
  })

  it('never renders any of the fabricated tasks or staff names', () => {
    renderScreen(TasksList)
    const body = document.body.textContent ?? ''
    /* Anchor first: an absence assertion means nothing against a blank page. */
    expect(body).toContain('Chase supplier invoice')
    for (const value of [...INVENTED_TASKS, ...INVENTED_ASSIGNEES]) {
      expect(body, `fabricated value "${value}" must not render`).not.toContain(value)
    }
  })

  it('derives each KPI from the rows, not from a literal', () => {
    renderScreen(TasksList)
    /* 5 rows; 2 in_progress; 1 done; 3 overdue (past due and not done/cancelled:
     * t1, t2, t3 — t5 is past but done, t4 is future). */
    expect(kpi('Total Tasks')).toContain('5')
    expect(kpi('In Progress')).toContain('2')
    expect(kpi('Completed')).toContain('1')
    expect(kpi('Overdue')).toContain('3')
  })

  it('offers no "Completed Today" count, because nothing records a completion time', () => {
    renderScreen(TasksList)
    /* `crm_tasks` has a status and no completion timestamp; `updatedAt` moves on
     * any edit, so it cannot stand in for one. A count labelled "today" that
     * really means "ever" is the same lie as the literals. */
    expect(screen.queryByText(/Completed Today/i)).not.toBeInTheDocument()
    expect(screen.getByText(/^Completed$/)).toBeInTheDocument()
  })

  it('does not call an unreadable or missing due date overdue', () => {
    rows.crmTasks = [
      { _id: 'x1', title: 'No due date at all', assigned: 'A', due: '', priority: 'high', status: 'todo', type: null },
      { _id: 'x2', title: 'Unparseable due date', assigned: 'B', due: 'sometime next week', priority: 'high', status: 'todo', type: null },
    ]
    renderScreen(TasksList)
    /* A task cannot be proven late by a date nothing could read. */
    expect(kpi('Overdue')).toContain('0')
    /* Rendered in both the desktop row and the mobile card, hence the count. */
    expect(screen.getAllByText(/No due date/).length).toBeGreaterThan(0)
    /* The unparseable one keeps its raw text rather than being relabelled. */
    expect(screen.getAllByText('sometime next week').length).toBeGreaterThan(0)
  })

  it('reads `assigned` and `due`, the names the API and the fixture both use', () => {
    /* `registry.ts`'s `present()` projects `assigned_to`/`due_date` as
     * `assigned`/`due`, and the design fixture uses the same two names — so one
     * spelling serves both builds. This pins that: the screen once carried an
     * `assignedTo ?? assigned` fallback on the mistaken belief that the API sent
     * the column names, and a row shaped that way must NOT render, because it is
     * not a shape this app can receive. */
    rows.crmTasks = [
      { _id: 'f1', title: 'Api-shaped row', assigned: 'Real Assignee', due: 'Jul 23, 2026', priority: 'medium', status: 'todo', type: 'call' },
      { _id: 'f2', title: 'Column-named row', assignedTo: 'Never Sent', dueDate: '2026-07-25', priority: 'medium', status: 'todo', type: 'call' },
    ]
    renderScreen(TasksList)

    expect(screen.getAllByText('Real Assignee').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Jul 23, 2026').length).toBeGreaterThan(0)
    expect(screen.queryByText('Never Sent')).not.toBeInTheDocument()
    expect(screen.queryByText('2026-07-25')).not.toBeInTheDocument()
  })

  it('labels an unset assignee and due date rather than leaving the cell blank', () => {
    /* The API sends the empty string, never null: `assigned: row.assignedTo ?? ''`
     * and `dateUS(null)` returns `''`. A `??` fallback passes `''` straight
     * through and prints nothing, which is what this screen used to do — so the
     * fallbacks test truthiness and this case is what holds them to it. */
    rows.crmTasks = [
      { _id: 'e1', title: 'Nobody owns this', assigned: '', due: '', priority: 'low', status: 'todo', type: '' },
    ]
    renderScreen(TasksList)

    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/No due date/).length).toBeGreaterThan(0)
    /* An empty due date is not a missed deadline. */
    expect(kpi('Overdue')).toContain('0')
  })

  it('shows an empty state rather than invented rows when there are no tasks', () => {
    rows.crmTasks = []
    renderScreen(TasksList)
    expect(screen.getByText(/No tasks yet/i)).toBeInTheDocument()
    const body = document.body.textContent ?? ''
    for (const value of INVENTED_TASKS) {
      expect(body).not.toContain(value)
    }
    expect(kpi('Total Tasks')).toContain('0')
  })
})
