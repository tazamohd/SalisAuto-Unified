import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Dashboard } from '@/screens/Dashboard'
import { workshopToday } from '@/lib/workshopTimeZone'
import { arrange } from '../helpers/fixture-arrange'
import { renderScreen } from '../helpers/render'

/** `Dashboard.tsx` used to show every one of the 13 internal staff roles the
 *  identical KPI row — Total Revenue, Active Jobs, Customers, Inventory —
 *  and the same job-cards table, despite its own docstring's claim to be a
 *  "Role-adaptive KPI home." A technician has no reason to see Total
 *  Revenue; an accountant has no reason to see the repair bay queue. This
 *  pins that each role now gets its own, real-data-backed content, and that
 *  the roles with no financial-module grant never see a revenue figure. */
describe('Dashboard — role-adaptive', () => {
  it('owner sees the workshop board — Main.dc.html — and every count from a server aggregate', async () => {
    renderScreen(Dashboard, { role: 'owner' })
    expect(await screen.findByText('Open job cards')).toBeInTheDocument()
    expect(screen.getByText('At the estimate stage')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Stuck jobs/ })).toHaveAttribute('href', '/blocked-work')
    expect(screen.getByText('Ready for delivery')).toBeInTheDocument()
    expect(screen.getByText('Today’s revenue (incl. VAT)')).toBeInTheDocument()
    expect(screen.getByText('Net of credit notes')).toBeInTheDocument()
    expect(screen.getByText('Workshop pipeline')).toBeInTheDocument()
    // No API in this build: the counts are server aggregates, so the board
    // says so once instead of counting the fixture page.
    expect(
      screen.getByText('The workshop’s counts, revenue and bays are computed on the workshop’s server, which this build is not connected to.'),
    ).toBeInTheDocument()
  })

  it('superadmin and test fall back to the same board as owner', async () => {
    renderScreen(Dashboard, { role: 'superadmin' })
    expect(await screen.findByText('Workshop pipeline')).toBeInTheDocument()

    renderScreen(Dashboard, { role: 'test' })
    expect((await screen.findAllByText('Workshop pipeline')).length).toBeGreaterThan(0)
  })

  it('manager sees branch operations, not the revenue KPI', async () => {
    renderScreen(Dashboard, { role: 'manager' })
    expect(await screen.findByText('Active Jobs')).toBeInTheDocument()
    expect(screen.getByText('Scheduled Appointments')).toBeInTheDocument()
    expect(screen.getByText('Estimates Awaiting Approval')).toBeInTheDocument()
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('advisor sees the customer-facing queue: estimates, appointments, declined jobs', async () => {
    renderScreen(Dashboard, { role: 'advisor' })
    // The KPI card and the list of pending estimates below it share a label
    // by design (the count and its own breakdown), so this counts rather
    // than assuming a single match.
    expect((await screen.findAllByText('Pending Estimates')).length).toBe(2)
    expect(screen.getByText('Scheduled Appointments')).toBeInTheDocument()
    expect(screen.getByText('Declined — Needs Follow-up')).toBeInTheDocument()
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('technician sees only their own job queue — real job codes, no revenue', async () => {
    renderScreen(Dashboard, { role: 'technician' })
    expect((await screen.findAllByText('My Jobs')).length).toBe(2)
    // The figure's label, and the badge of the fixture cards that record no stage.
    expect(screen.getAllByText('In Progress').length).toBeGreaterThan(1)
    // The seeded fixture job code — same one TechnicianPortalMyJobs asserts —
    // proves this reads the real `jobs` collection, not an invented list.
    expect(screen.getAllByText('A3F8B2C1').length).toBeGreaterThan(0)
    expect(screen.queryByText('Total Revenue')).toBeNull()
    expect(screen.queryByText('Customers')).toBeNull()
  })

  it('qc sees the job queue by real status, never a fabricated "awaiting QC" count', async () => {
    renderScreen(Dashboard, { role: 'qc' })
    expect(await screen.findByText('Jobs In Progress')).toBeInTheDocument()
    expect(screen.getByText('Total Active')).toBeInTheDocument()
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('parts sees stock health, not revenue or customers', async () => {
    renderScreen(Dashboard, { role: 'parts' })
    expect(await screen.findByText('Low Stock Items')).toBeInTheDocument()
    expect(screen.getByText('Total Parts')).toBeInTheDocument()
    /* The open-order count. The label was "Purchase Orders In Transit"
     * until the figure was changed to count every open order, an approved
     * one included — and a label naming only the ones on the road would
     * not describe that number. */
    expect(screen.getByText('Open purchase orders')).toBeInTheDocument()
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('accountant sees receivables and revenue — the two things this role holds', async () => {
    renderScreen(Dashboard, { role: 'accountant' })
    expect(await screen.findByText('Total Revenue')).toBeInTheDocument()
    expect((await screen.findAllByText('Outstanding Invoices')).length).toBe(2)
    expect(screen.queryByText('Active Jobs')).toBeNull()
  })

  it('hr sees headcount and leave requests, never a pay figure', async () => {
    renderScreen(Dashboard, { role: 'hr' })
    expect(await screen.findByText('Headcount')).toBeInTheDocument()
    expect((await screen.findAllByText('Pending Leave Requests')).length).toBe(2)
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('frontdesk sees the front-of-house queue', async () => {
    renderScreen(Dashboard, { role: 'frontdesk' })
    expect(await screen.findByText('Scheduled Appointments')).toBeInTheDocument()
    expect(screen.getByText('Awaiting Check-In')).toBeInTheDocument()
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('callcenter sees leads and opportunities, not a call-log figure no collection backs', async () => {
    renderScreen(Dashboard, { role: 'callcenter' })
    expect((await screen.findAllByText('New Leads')).length).toBe(2)
    expect(screen.getByText('Open Opportunities')).toBeInTheDocument()
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('procurement sees requisitions and purchase orders', async () => {
    renderScreen(Dashboard, { role: 'procurement' })
    expect((await screen.findAllByText('Open Requisitions')).length).toBe(2)
    /* The open-order count, the same figure and label as the parts board. */
    expect(screen.getByText('Open purchase orders')).toBeInTheDocument()
    expect(screen.getByText('Suppliers')).toBeInTheDocument()
    expect(screen.queryByText('Total Revenue')).toBeNull()
  })

  it('frontdesk sees only today’s bookings, by time, with the date', async () => {
    const today = workshopToday()
    const row = (id: string, cust: string, scheduledDate: string, startMinute: number) => ({
      id, cust, scheduledDate, startMinute, veh: 'Toyota Camry', plate: 'RUH 1234', svc: 'Oil change', status: 'confirmed', bay: 'Bay 1', tech: '', mins: 30, time: '',
    })
    arrange('appointments', [
      row('D-1', 'Afternoon Customer', today, 15 * 60),
      row('D-2', 'Old Customer', '2020-01-05', 8 * 60),
      row('D-3', 'Morning Customer', today, 9 * 60),
    ])
    renderScreen(Dashboard, { role: 'frontdesk' })
    const morning = await screen.findByText(/Morning Customer/)
    const afternoon = screen.getByText(/Afternoon Customer/)
    expect(morning.compareDocumentPosition(afternoon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText(/Old Customer/)).toBeNull()
    const day = String(Number(today.slice(8)))
    expect(screen.getByRole('heading', { name: new RegExp(`Today's appointments.*\\b${day}\\b`) })).toBeInTheDocument()
  })
})
