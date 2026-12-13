import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TaskManagement } from '@/screens/tasks/TaskManagement'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Task Board (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  because nothing served it; `crm_tasks` is not actually CRM-specific in
 *  the schema (no lead/opportunity link, just title/assignedTo/dueDate/
 *  priority/status/type), so this screen reads and writes the same
 *  collection `TasksList.tsx` already lists flat — as a status board
 *  instead, through the same `CrmTaskFormModal` the CRM calendar already
 *  creates and edits tasks with.
 *
 *  The fixture is session-scoped and mutating across tests in this file
 *  (`tests/unit/repository-fixture.test.ts`'s own discipline), so each
 *  case works on a uniquely-titled task of its own. */
type Repo = Record<CollectionKey, Collection<Record<string, unknown>>>

function seed(patch: Partial<Record<string, unknown>>): void {
  seedFixtureRows((repository as unknown as Repo).crmTasks, [
    {
      priority: 'medium',
      status: 'todo',
      ...patch,
    },
  ])
}

describe('TaskManagement (fixture build)', () => {
  it('places a real task in the column matching its real status', async () => {
    await seed({ title: 'Reconcile brake pad invoice', status: 'in_progress', assignedTo: 'Huda Al-Otaibi' })
    renderWithProviders(<TaskManagement />, { role: 'owner' })

    const title = await screen.findByText('Reconcile brake pad invoice')
    const column = title.closest('.min-w-\\[220px\\]')
    if (!column) throw new Error('expected the task card to sit inside a kanban column')
    expect(column.textContent).toContain('In Progress')
  })

  it('opens the real edit form on click and refuses the save in the demo build', async () => {
    await seed({ title: 'Call Fahad about overdue parts order', status: 'todo' })
    const user = userEvent.setup()
    renderWithProviders(<TaskManagement />, { role: 'owner' })

    const title = await screen.findByText('Call Fahad about overdue parts order')
    await user.click(title)

    expect(await screen.findByText('Edit Task')).toBeInTheDocument()
    const statusSelect = screen.getByLabelText(/^Status/)
    await user.selectOptions(statusSelect, 'done')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    /* Demo build: the save refuses — the error summary says why, the dialog
     * stays open, and the task never leaves To Do. */
    const summary = (await screen.findAllByRole('alert'))[0]
    expect(summary?.textContent).toMatch(/demo data/)
    expect(screen.getByLabelText(/^Status/)).toBeInTheDocument()
    await waitFor(() => {
      const refreshed = screen.getByText('Call Fahad about overdue parts order').closest('.min-w-\\[220px\\]')
      expect(refreshed?.textContent).toContain('To Do')
    })
  })

  it('refuses to create a task in the demo build and the board is unchanged', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TaskManagement />, { role: 'owner' })

    await user.click(screen.getByRole('button', { name: 'New Task' }))
    await user.type(screen.getByLabelText(/^Task Title/), 'Order replacement wiper blades')
    await user.click(screen.getByRole('button', { name: 'Create Task' }))

    /* Demo build: the create refuses — the error summary says why, the dialog
     * stays open, and the task never reaches the board. */
    const summary = (await screen.findAllByRole('alert'))[0]
    expect(summary?.textContent).toMatch(/demo data/)
    expect(screen.getByLabelText(/^Task Title/)).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByText('Order replacement wiper blades')).toBeNull()
    })
  })
})
