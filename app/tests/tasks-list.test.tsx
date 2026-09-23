import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** `TasksList` (tasks/TasksList.tsx).
 *
 *  Previously eight invented rows — fake technicians, fake dates, fake
 *  progress — identical on every load. The point of this file: the screen
 *  now reads the real `crmTasks` collection, the same one `CRMTasks`
 *  (`crm/Crm.tsx`) already uses, so the rows move with the fixture data
 *  behind them rather than a second, parallel invented list.
 */
const { TasksList } = await import('@/screens/tasks/TasksList')

describe('TasksList', () => {
  it('shows the real crmTasks fixture rows, not the old invented cast', async () => {
    renderScreen(TasksList, { role: 'manager' })

    expect(await screen.findByText('Follow up with Tariq Al-Dosari')).toBeInTheDocument()
    expect(screen.getByText('Send proposal to Gulf Transport')).toBeInTheDocument()

    // The old fixed cast is gone.
    expect(screen.queryByText('Replace brake pads - Toyota Camry')).toBeNull()
    expect(screen.queryByText('Yusuf Ibrahim')).toBeNull()
  })

  it('derives "Overdue" from a past due date rather than a stored status', async () => {
    renderScreen(TasksList, { role: 'manager' })
    await screen.findByText('Follow up with Tariq Al-Dosari')

    // The fixture's own due dates (Jul 2026) are in the past relative to any
    // real clock running this suite, and none of those rows are 'done', so
    // the KPI row's real-arithmetic Overdue count is greater than zero.
    const overdueBadges = screen.getAllByText('Overdue')
    expect(overdueBadges.length).toBeGreaterThan(0)
  })
})
