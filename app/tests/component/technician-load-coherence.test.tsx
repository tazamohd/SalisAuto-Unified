import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { repository } from '@/data/repository'
import { OperationalReports } from '@/screens/accounting/Reports'
import { TechnicianManagement } from '@/screens/hr/TechnicianManagement'
import { arrange } from '../helpers/fixture-arrange'
import { renderWithProviders } from '../helpers/render'

/** LIVE-D07: the directory, the schedule and the operational report described
 *  three different workshops. They now read one set of job cards. */
const OPEN = (job: { st: string }) => !['completed', 'delivered', 'cancelled'].includes(job.st)

describe('the demo workshop is one coherent workshop', () => {
  it('each technician carries exactly the open job cards assigned to them', async () => {
    const { rows: technicians } = await repository.technicians.list()
    const { rows: jobs } = await repository.jobs.list()
    for (const tech of technicians) {
      expect(tech.jobs, tech.name).toBe(jobs.filter((job) => OPEN(job) && job.assignedTechName === tech.name).length)
    }
    expect(technicians.reduce((sum, tech) => sum + (tech.jobs ?? 0), 0)).toBe(jobs.filter(OPEN).length)
  })

  it('everyone the appointments or job cards name is in the directory', async () => {
    const names = new Set((await repository.technicians.list()).rows.map((tech) => tech.name))
    for (const { tech } of (await repository.appointments.list()).rows) expect(names).toContain(tech)
    for (const { assignedTechName } of (await repository.jobs.list()).rows) expect(names).toContain(assignedTechName)
  })
})

describe('the report and the directory show the same average', () => {
  /* 3 + 1 over two known technicians is 2.0; the third is hidden, not idle. */
  const rows = [
    { name: 'Tech One', specialty: 'Electrical', jobs: 3, rating: '' },
    { name: 'Tech Two', specialty: 'Electrical', jobs: 1, rating: '' },
    { name: 'Tech Hidden', specialty: 'Electrical', jobs: null, rating: '' },
  ]

  it('on the operational report, with the scope of the bars explained', async () => {
    arrange('technicians', rows)
    renderWithProviders(<OperationalReports />, { role: 'owner' })
    expect(await screen.findByText('Avg Active Jobs')).toBeInTheDocument()
    expect(screen.getByText('2.0')).toBeInTheDocument()
    expect(screen.getByText(/Finished, cancelled and unassigned cards are not counted/)).toBeInTheDocument()
    expect(screen.queryByText('Tech Hidden')).toBeNull()
  })

  it('in the technician directory, with a dash for the hidden count', async () => {
    arrange('technicians', rows)
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })
    const hidden = (await screen.findByText('Tech Hidden')).closest('tr') as HTMLElement
    expect(within(hidden).getAllByText('—').length).toBeGreaterThan(0)
    expect(within(screen.getByRole('group', { name: 'Avg Active Jobs' })).getByText('2.0')).toBeInTheDocument()
  })
})
