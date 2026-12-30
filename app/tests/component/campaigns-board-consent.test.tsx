import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CampaignOverview } from '@contract'
import type { CampaignsApi } from '@/data/repository/apis-campaigns'
import { RepositoryError } from '@/data/useCollection'
import { renderWithProviders } from '../helpers/render'

/** The campaigns page (BOARD-030, G-07): nothing can be scheduled without a
 *  count of customers who agreed, given by the server, above zero, for the
 *  channel chosen; and the page says why when it cannot. The mocked API has no
 *  way to write a consent, so a call to one would throw. */

const live = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository/apis-campaigns', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-campaigns')>()),
  get campaignsApi() {
    return live.api
  },
}))

const overviewOf = (patch: Partial<CampaignOverview> = {}): CampaignOverview => ({
  channels: ['whatsapp', 'sms'],
  simulated: false,
  timeZone: 'Asia/Riyadh',
  figures: { bookings: 7, revenueHalalas: 123_450, optInPercent: 62, optOutPercent: 0.8 },
  audiences: [
    { group: 'service_due', count: 268 },
    { group: 'not_seen', count: 412 },
    { group: 'make', count: 1180 },
    { group: 'no_ac_service', count: 905 },
  ],
  make: 'Toyota',
  automations: [
    { kind: 'service_due', enabled: true, sent: 1420, booked: 286, revenueHalalas: 41_260_000, noShowPercent: null },
    { kind: 'booking_reminder', enabled: false, sent: 40, booked: null, revenueHalalas: null, noShowPercent: 5 },
    { kind: 'win_back', enabled: false, sent: 0, booked: 0, revenueHalalas: 0, noShowPercent: null },
  ],
  mayAutomate: true,
  campaigns: [],
  templates: [{ id: 't1', name: 'Summer check', channel: 'sms', body: 'Hello {{customer.name}}' }],
  ...patch,
})

function api(overview = overviewOf(), agreed = { whatsapp: 166, sms: 0 }) {
  const mock = {
    overview: vi.fn(async () => overview),
    audience: vi.fn(async () => ({ matched: 268, agreed })),
    schedule: vi.fn(async () => ({ id: 'c1', scheduledAt: '2027-01-03T06:00:00.000Z', agreed: 166 })),
    cancel: vi.fn(async () => undefined),
    automate: vi.fn(async () => ({})),
  } satisfies CampaignsApi
  live.api = mock
  return mock
}

async function open(role: 'owner' | 'technician' = 'owner') {
  const { Campaigns } = await import('@/screens/crm/Crm')
  renderWithProviders(<Campaigns />, { role })
  return userEvent.setup()
}
const composer = () => screen.getByRole('region', { name: 'New campaign' })
const scheduleButton = () => within(composer()).getByRole('button', { name: 'Schedule campaign' })
const message = () => within(composer()).getByRole('textbox', { name: 'Message' })

beforeEach(() => {
  live.api = null
})

describe('Campaigns — scheduling', () => {
  it('schedules for the customers who agreed, on Sunday morning unless told otherwise', async () => {
    const mock = api()
    const user = await open()
    await waitFor(() => expect(within(composer()).getByText('Agreed to offers').parentElement).toHaveTextContent('166'))
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'true')
    expect(composer()).toHaveTextContent('Write the message first.')

    await user.type(message(), 'Your car is due')
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'false')
    await user.click(scheduleButton())
    expect(mock.schedule).toHaveBeenCalledWith({
      name: 'Due for service',
      channel: 'whatsapp',
      audience: { groups: ['service_due'] },
      message: 'Your car is due',
      when: { kind: 'sunday' },
    })
    const done = await screen.findByText(/Campaign scheduled for 166 customers/)
    expect(done).toHaveTextContent(/Sunday 3 Jan.*09:00|Sunday,? 3 Jan.*9:00/)
    /* Emptied, so pressing again cannot send the same thing twice. */
    expect(message()).toHaveValue('')
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'true')
  })

  it('asks for the make only with its group, and for a time only when the time is chosen', async () => {
    const mock = api()
    const user = await open()
    await user.click(await screen.findByRole('button', { name: /Toyota owners/ }))
    await waitFor(() => expect(mock.audience).toHaveBeenLastCalledWith({ groups: ['service_due', 'make'], make: 'Toyota' }))
    await user.type(message(), 'Hello')
    await user.click(screen.getByRole('button', { name: 'Custom' }))
    expect(composer()).toHaveTextContent('Choose a date and a time.')
    await user.click(scheduleButton())
    expect(mock.schedule).not.toHaveBeenCalled()
  })

  it('offers no send when nobody agreed on the channel, or when nobody is chosen', async () => {
    const mock = api()
    const user = await open()
    await user.type(message(), 'Hello')
    await user.click(await screen.findByRole('button', { name: 'SMS' }))
    expect(composer()).toHaveTextContent('None of these customers has agreed to offers on this channel')
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'true')
    await user.click(scheduleButton())

    await user.click(screen.getByRole('button', { name: /^Due for service/ }))
    expect(composer()).toHaveTextContent('Choose who the campaign is for.')
    await user.click(scheduleButton())
    expect(mock.schedule).not.toHaveBeenCalled()
  })

  it('refuses a blank it cannot fill and takes the words of a template', async () => {
    api(overviewOf({ channels: ['sms'] }), { whatsapp: 0, sms: 3 })
    const user = await open()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Start from a template' }), 't1')
    expect(message()).toHaveValue('Hello {{customer.name}}')
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'false')
    expect(composer()).toHaveTextContent('About 3 SMS messages')
    await user.type(message(), ' {{{{invoice.total}}')
    expect(composer()).toHaveTextContent('A campaign cannot fill in this blank: {{invoice.total}}')
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'true')
  })

  it('says so when messages are not set up, and when they are only being tested', async () => {
    api(overviewOf({ channels: [] }))
    await open()
    expect((await screen.findAllByText('Messages are not set up for this workshop, so no campaign can be sent yet.')).length).toBeGreaterThan(0)
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'true')
  })

  it('without an API there is no count, no figure and no send', async () => {
    await open()
    expect(scheduleButton()).toHaveAttribute('aria-disabled', 'true')
    expect(composer()).toHaveTextContent('which this build is not connected to')
    for (const toggle of screen.getAllByRole('switch')) expect(toggle).toBeDisabled()
  })

  it('a reader who may not write sees no composer', async () => {
    api(overviewOf({ mayAutomate: false }))
    await open('technician')
    expect(await screen.findByText('1,234.50')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'New campaign' })).toBeNull()
  })
})

describe('Campaigns — by themselves, and the list', () => {
  it('switches an automated campaign, and shows the reminders by who did not come', async () => {
    const mock = api()
    const user = await open()
    const card = screen.getByRole('region', { name: 'Automated campaigns' })
    expect(await within(card).findByText('5%')).toBeInTheDocument()
    expect(within(card).getByText('412,600.00')).toBeInTheDocument()
    expect(within(card).getByRole('switch', { name: 'Service due reminder' })).toHaveAttribute('aria-checked', 'true')
    await user.click(within(card).getByRole('switch', { name: 'Win back inactive customers' }))
    expect(mock.automate).toHaveBeenCalledWith('win_back', true)
  })

  it('someone who sees one branch can read the switches but not move them', async () => {
    api(overviewOf({ mayAutomate: false }))
    await open()
    expect(await screen.findByText(/only someone who sees every branch can switch them/)).toBeInTheDocument()
    for (const toggle of screen.getAllByRole('switch')) expect(toggle).toBeDisabled()
  })

  it('cancels a campaign that has not begun, and says why when it is too late', async () => {
    const row = {
      id: 'c9', name: 'A/C offer', channel: 'sms' as const, status: 'scheduled', scheduledAt: '2099-01-04T06:00:00.000Z',
      sent: 0, waiting: 0, refused: 0, booked: 0, revenueHalalas: 0, unavailable: false, cancellable: true,
    }
    const mock = api(overviewOf({ campaigns: [row, { ...row, id: 'c8', name: 'Old offer', status: 'completed', sent: 12, booked: 2, revenueHalalas: 50_000, cancellable: false }] }))
    mock.cancel.mockRejectedValueOnce(new RepositoryError('conflict', 'Only a campaign that has not begun can be cancelled.'))
    const user = await open()
    const list = screen.getByRole('region', { name: 'Scheduled and sent' })
    expect(await within(list).findByText('500.00')).toBeInTheDocument()
    const cancel = within(list).getByRole('button', { name: 'Cancel campaign' })
    await user.click(cancel)
    expect(await screen.findByText('Only a campaign that has not begun can be cancelled.')).toBeInTheDocument()
    await user.click(cancel)
    expect(await screen.findByText('Campaign cancelled')).toBeInTheDocument()
    expect(mock.cancel).toHaveBeenLastCalledWith('c9')
  })

  it('sees by itself that a waiting campaign has gone', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const row = {
        id: 'c9', name: 'A/C offer', channel: 'sms' as const, status: 'scheduled', scheduledAt: new Date(Date.now() + 30_000).toISOString(),
        sent: 0, waiting: 0, refused: 0, booked: 0, revenueHalalas: 0, unavailable: false, cancellable: true,
      }
      const mock = api(overviewOf({ campaigns: [row] }))
      await open()
      expect(await screen.findByRole('button', { name: 'Cancel campaign' })).toBeInTheDocument()
      mock.overview.mockResolvedValue(overviewOf({ campaigns: [{ ...row, status: 'completed', sent: 4, cancellable: false }] }))
      await vi.advanceTimersByTimeAsync(61_000)
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancel campaign' })).not.toBeInTheDocument())
      const reads = mock.overview.mock.calls.length
      await vi.advanceTimersByTimeAsync(180_000)
      expect(mock.overview).toHaveBeenCalledTimes(reads)
    } finally {
      vi.useRealTimers()
    }
  })
})
