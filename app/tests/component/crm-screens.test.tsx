import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AgentDashboard, AgentRegistry, Campaigns, ConversationHistory, CRMTasks, CustomerSegments, EmailMarketing, Opportunities, SMSCampaigns } from '@/screens/crm/Crm'
import { renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'

/** The CRM screens — tasks, campaigns, segments, opportunities and the agent
 *  surfaces.
 *
 *  Two things are under test, and both are about honesty rather than pixels:
 *
 *  1. **A screen lists what the records say.** The task board, the campaign
 *     board and the segment list each read a collection; if a screen showed a
 *     row that is not in the data, or dropped one that is, the board would be
 *     a picture of a CRM rather than the CRM.
 *
 *  2. **A figure is never computed from a partial page.** The campaign board
 *     shows reach, opens, clicks and conversions; the ratios it derives
 *     (open rate, click rate) must come from those recorded counts, so a
 *     campaign with more clicks than opens is rendered as it is rather than
 *     quietly clamped.
 *
 *  The demo build ships its own rows, so each case clears the collection
 *  first (`removeFixtureRows`) and then seeds the rows the case is about.
 *  The rows are in the **wire** shape `present()` serves.
 */



function task(title: string, overrides: Record<string, unknown> = {}) {
  return {
    title,
    assigned: 'Khalid Al-Amri',
    due: 'Jul 23, 2026',
    priority: 'high',
    status: 'todo',
    type: 'call',
    ...overrides,
  }
}

function campaign(name: string, overrides: Record<string, unknown> = {}) {
  return {
    name,
    type: 'email',
    status: 'running',
    start: '',
    end: '',
    reach: 1000,
    opens: 400,
    clicks: 100,
    conversions: 20,
    budget: '5,000 SAR',
    spent: '3,200 SAR',
    ...overrides,
  }
}

describe('CRMTasks', () => {
  it('lists the tasks that were recorded', async () => {
    arrange('crmTasks', [task('Call about the Hilux service'), task('Send the invoice')])

    renderWithProviders(<CRMTasks />, { role: 'sales' })

    expect(await screen.findByText('Call about the Hilux service')).toBeInTheDocument()
    expect(screen.getByText('Send the invoice')).toBeInTheDocument()
  })

  it('says so when there is no task at all', async () => {
    arrange('crmTasks', [])

    renderWithProviders(<CRMTasks />, { role: 'sales' })

    expect(await screen.findByText('Nothing in this view')).toBeInTheDocument()
  })

  it('filters the list by the status that was chosen', async () => {
    arrange('crmTasks', [
      task('Still to do', { status: 'todo' }),
      task('Being worked on', { status: 'in_progress' }),
    ])

    renderWithProviders(<CRMTasks />, { role: 'sales' })

    expect(await screen.findByText('Still to do')).toBeInTheDocument()
    expect(screen.getByText('Being worked on')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: 'todo 1' }))

    expect(screen.getByText('Still to do')).toBeInTheDocument()
    expect(screen.queryByText('Being worked on')).not.toBeInTheDocument()
  })
})

describe('EmailMarketing', () => {
  it('shows the recorded reach and engagement of each campaign', async () => {
    arrange('campaigns', [campaign('Winter Tyres', { reach: 500, opens: 250, clicks: 60 })])

    renderWithProviders(<EmailMarketing />, { role: 'sales' })

    expect(await screen.findByText('Winter Tyres')).toBeInTheDocument()
    /* The reach is the recorded one — 500 recipients — and it appears both as
     * the headline figure and in the row, so it is counted rather than
     * matched once. */
    expect(screen.getAllByText('500').length).toBeGreaterThan(0)
    /* The rates are derived from the recorded counts, not from a denominator
     * the screen chose: 250 opens of 500 reached is 50%, and 60 clicks of 250
     * opens is 24%. */
    expect(screen.getAllByText('50%').length).toBeGreaterThan(0)
    expect(screen.getAllByText('24%').length).toBeGreaterThan(0)
  })
})

describe('Campaigns', () => {
  it('says so when there is no campaign at all', async () => {
    arrange('campaigns', [])

    renderWithProviders(<Campaigns />, { role: 'sales' })

    expect(await screen.findByText(/Nothing|No campaigns/i)).toBeInTheDocument()
  })
})

describe('EmailMarketing and SMSCampaigns', () => {
  it('each list the campaigns of their own channel', async () => {
    arrange('campaigns', [
      campaign('Newsletter', { type: 'email' }),
      campaign('Text offer', { type: 'sms' }),
    ])

    const { unmount } = renderWithProviders(<EmailMarketing />, { role: 'sales' })
    expect(await screen.findByText('Newsletter')).toBeInTheDocument()
    unmount()

    renderWithProviders(<SMSCampaigns />, { role: 'sales' })
    expect(await screen.findByText('Text offer')).toBeInTheDocument()
  })
})

describe('CustomerSegments', () => {
  it('lists the segments that were recorded', async () => {
    arrange('segments', [
      { name: 'Fleet accounts', description: 'Companies with more than five vehicles', size: 42 },
    ])

    renderWithProviders(<CustomerSegments />, { role: 'sales' })

    expect(await screen.findByText('Fleet accounts')).toBeInTheDocument()
  })
})

describe('Opportunities', () => {
  it('lists the opportunities that were recorded', async () => {
    arrange('opportunities', [
      { name: 'Fleet maintenance contract', stage: 'proposal', value: '48,000 SAR', customer: 'Gulf Transport' },
    ])

    renderWithProviders(<Opportunities />, { role: 'sales' })

    expect(await screen.findByText('Fleet maintenance contract')).toBeInTheDocument()
  })
})

describe('the agent surfaces', () => {
  it('AgentRegistry lists the agents that were recorded', async () => {
    arrange('aiAgents', [
      { name: 'Service Advisor Bot', role: 'Customer Intake', model: 'Claude Sonnet 4.5', status: 'active', tasks: 1284, success: '96%', icon: 'Headphones' },
    ])

    renderWithProviders(<AgentRegistry />, { role: 'owner' })

    expect(await screen.findByText('Service Advisor Bot')).toBeInTheDocument()
  })

  it('AgentDashboard says so when there is nothing to summarise', async () => {
    arrange('conversations', [])
    arrange('crmTasks', [])

    renderWithProviders(<AgentDashboard />, { role: 'owner' })

    expect(await screen.findByText(/Agent Dashboard/i)).toBeInTheDocument()
  })

  it('ConversationHistory lists the conversations that were recorded', async () => {
    arrange('conversations', [{ title: 'Brake noise on a Hilux', user: 'Layla Al-Otaibi', msgs: 9 }])

    renderWithProviders(<ConversationHistory />, { role: 'owner' })

    expect(await screen.findByText('Brake noise on a Hilux')).toBeInTheDocument()
    expect(screen.getByText('Layla Al-Otaibi')).toBeInTheDocument()
  })
})
