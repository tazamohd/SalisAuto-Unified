import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'

/** A screen does not ask the server for what the signed-in role may not read,
 *  nor offer it an action the server would refuse. The server refuses either
 *  way; the point is that a role is not shown a dead end or sent a 403 on
 *  every page. */

const api = vi.hoisted(() => ({ approvals: vi.fn(), technicians: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const empty = async () => ({ rows: [], page: { page: 1, pageSize: 25, total: 0, totalPages: 1 } })
  return {
    ...actual,
    approvals: { list: api.approvals },
    repository: {
      ...actual.repository,
      jobs: { ...actual.repository.jobs, list: empty },
      technicians: { ...actual.repository.technicians, list: api.technicians },
    },
  }
})

const { Sidebar } = await import('@/components/shell/Sidebar')
const { CheckInPicker } = await import('@/screens/workshop/CheckInPicker')
const { JobCards } = await import('@/screens/workshop/JobCards')

beforeEach(() => {
  api.approvals.mockReset().mockResolvedValue({ rows: [] })
  api.technicians.mockReset().mockResolvedValue({ rows: [], page: { page: 1, pageSize: 200, total: 0, totalPages: 1 } })
})

describe('the approvals count in the phone drawer', () => {
  it('is not asked for by a role without the inbox', async () => {
    renderWithProviders(<Sidebar inDrawer />, { role: 'technician' })
    await waitFor(() => expect(document.querySelector('nav a')).not.toBeNull())
    expect(screen.queryByRole('link', { name: /Approval Inbox/ })).toBeNull()
    expect(api.approvals).not.toHaveBeenCalled()
  })

  it('is asked for by a role that has it', async () => {
    renderWithProviders(<Sidebar inDrawer />, { role: 'manager' })
    expect(await screen.findByRole('link', { name: /Approval Inbox/ })).toBeInTheDocument()
    await waitFor(() => expect(api.approvals).toHaveBeenCalled())
  })
})

describe('the check-in picker', () => {
  it.each(['technician', 'accountant'] as const)('offers no new job card to the %s', async (role) => {
    renderWithProviders(<CheckInPicker />, { role })
    expect(await screen.findByText('No job cards are waiting at check-in.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New job card/ })).toBeNull()
  })

  it('offers it to a role that may raise one', async () => {
    renderWithProviders(<CheckInPicker />, { role: 'advisor' })
    expect(await screen.findByRole('button', { name: /New job card/ })).toBeInTheDocument()
  })
})

describe('the job card register', () => {
  it('reads the technician list only for a role that may', async () => {
    const accountant = renderWithProviders(<JobCards />, { role: 'accountant' })
    expect((await screen.findAllByRole('heading')).length).toBeGreaterThan(0)
    expect(api.technicians).not.toHaveBeenCalled()
    accountant.unmount()

    renderWithProviders(<JobCards />, { role: 'manager' })
    await waitFor(() => expect(api.technicians).toHaveBeenCalled())
  })
})
