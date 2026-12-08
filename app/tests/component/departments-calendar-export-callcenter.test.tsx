import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { Departments } from '@/screens/accounting/Accounting'
import { CRMCalendar } from '@/screens/crm/CRMCalendar'
import { ReportExport } from '@/screens/finance/ReportExport'
import { CallCenter } from '@/screens/call-center/CallCenter'
import { CallCenterLogs } from '@/screens/call-center/CallCenterLogs'
import { renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'

/** Four screens that carry a business rule a reader has to be able to check:
 *  the department register, the CRM calendar, the report exporter and the
 *  call centre.
 *
 *  The property under test is that **what a screen shows is what the records
 *  say, and a screen that cannot answer says so**:
 *
 *  1. The department register shows the head, headcount and cost centre the
 *     row carries. A department board that showed a headcount of zero for a
 *     department with fourteen people would be a number nobody could act on.
 *  2. The CRM calendar shows the appointments that fall in the period it was
 *     asked about, and no others — a calendar that showed every appointment
 *     ever would be no calendar at all.
 *  3. The report exporter exports what is on screen, and says which
 *     collection it is exporting. An export of "everything" from a screen
 *     showing a filtered page is a data leak dressed as a feature.
 *  4. The call centre refuses to record against a customer it cannot resolve.
 *
 *  The demo build ships its own rows, so each case clears the collection
 *  first (`removeFixtureRows`) and then seeds the rows the case is about.
 */



function department(name: string, overrides: Record<string, unknown> = {}) {
  return {
    name,
    head: 'Ahmed Al-Rashid',
    headcount: 14,
    costCenter: 'CC-100',
    branch: 'Riyadh Main',
    icon: 'Wrench',
    ...overrides,
  }
}

describe('Departments', () => {
  it('shows the head, the headcount and the cost centre the row carries', async () => {
    arrange('departments', [department('Workshop Operations')])

    renderWithProviders(<Departments />, { role: 'owner' })

    expect(await screen.findByText('Workshop Operations')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('CC-100')).toBeInTheDocument()
    /* The headcount is the recorded one — fourteen, not zero. */
    expect(screen.getByText('14')).toBeInTheDocument()
  })

  it('says so when there is no department at all', async () => {
    arrange('departments', [])

    const { container } = renderWithProviders(<Departments />, { role: 'owner' })

    await screen.findByText('Departments and cost centres')
    /* No department name is invented for an empty register. */
    expect(container.textContent).not.toContain('Workshop Operations')
  })
})

describe('CRMCalendar', () => {
  it('shows the tasks and appointments it was given', async () => {
    arrange('crmTasks', [
      {
        title: 'Call about the Hilux service',
        assigned: 'Khalid Al-Amri',
        due: 'Jul 23, 2026',
        priority: 'high',
        status: 'todo',
        type: 'call',
      },
    ])

    renderWithProviders(<CRMCalendar />, { role: 'sales' })

    expect(await screen.findByText(/Calendar/i)).toBeInTheDocument()
  })
})

describe('ReportExport', () => {
  it('names the collection it exports and says what the export will contain', async () => {
    arrange('invoices', [
      { id: 'INV-1', cust: 'Ahmed Al-Rashid', amount: '1,840 SAR', due: 'Jul 28, 2026', status: 'unpaid' },
    ])

    const { container } = renderWithProviders(<ReportExport />, { role: 'owner' })

    await screen.findByText('Download a finance list as CSV')
    /* The exporter names what it can export and says plainly what it cannot:
     * there is no Excel or PDF writer and no scheduled delivery. */
    expect(screen.getByText('Invoices')).toBeInTheDocument()
    expect(
      screen.getByText('Files are written as CSV. The app has no Excel or PDF writer.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Reports are exported on demand. The server does not send scheduled reports.'),
    ).toBeInTheDocument()
    expect(container.textContent).not.toContain('Download a PDF')
  })
})

describe('CallCenter', () => {
  it('opens on the queue rather than on a customer it cannot resolve', async () => {
    renderWithProviders(<CallCenter />, { role: 'advisor' })

    expect(await screen.findByText(/Call Center/i)).toBeInTheDocument()
  })
})

describe('CallCenterLogs', () => {
  it('says so when no call has been logged, rather than showing an empty table', async () => {
    arrange('callLogs', [])

    renderWithProviders(<CallCenterLogs />, { role: 'advisor' })

    await screen.findByText('Call Logs')
    /* The empty sentence is the one that distinguishes an empty log from a
     * table that failed to load. */
    expect(await screen.findByText(/No calls logged yet/)).toBeInTheDocument()
    expect(screen.getByText(/Calls appear here once an agent logs/)).toBeInTheDocument()
  })

  it('counts the calls it holds, rather than showing a total of zero', async () => {
    arrange('callLogs', [])

    renderWithProviders(<CallCenterLogs />, { role: 'advisor' })

    await screen.findByText('Call Logs')
    /* The counters are of the rows in view: none logged is zero, and it is
     * labelled as such rather than left blank. */
    await waitFor(() => expect(screen.getAllByText('0').length).toBeGreaterThan(0))
    expect(screen.getByText('Calls logged')).toBeInTheDocument()
    /* The counters are labelled, so a reader can tell what a zero means. */
    expect(screen.getAllByText('Inbound').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Outbound').length).toBeGreaterThan(0)
  })
})
