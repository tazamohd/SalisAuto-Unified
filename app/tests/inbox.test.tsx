import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** `Inbox` (call-center/Inbox.tsx, Workshop Flow · Inbox.dc.html).
 *
 *  One desk over what the platform already stores: chat threads
 *  (`/support/chat/threads`, callcenter), the customer-portal thread
 *  (`/crm/portal-messages`, crm) and the call log's follow-up queue. Fixture
 *  mode has none of those APIs, so the screen says it reads from the live API
 *  instead of inventing a conversation; live mode is driven through mocked
 *  clients. WhatsApp and SMS have no inbound store, so they get no chip.
 */

const live = vi.hoisted(() => ({
  chat: null as Record<string, ReturnType<typeof vi.fn>> | null,
  portal: null as Record<string, ReturnType<typeof vi.fn>> | null,
  calls: null as Record<string, ReturnType<typeof vi.fn>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get chatApi() {
      return live.chat
    },
    get callCenterApi() {
      return live.calls
    },
  }
})

vi.mock('@/data/repository/apis-inbox', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository/apis-inbox')>()
  return {
    ...mod,
    get portalInboxApi() {
      return live.portal
    },
  }
})

const CUSTOMER = '01ARZ3NDEKTSV4RRFFQ69G5FC1'
const PORTAL_CUSTOMER = '01ARZ3NDEKTSV4RRFFQ69G5FC2'

const THREAD_ROW = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FT1',
  customerId: CUSTOMER,
  customerName: 'Reem Otaibi',
  subject: 'Pickup time',
  status: 'open' as const,
  messages: 1,
  lastMessageAt: '2026-11-05T09:00:00.000Z',
  createdAt: '2026-11-05T09:00:00.000Z',
}

const THREAD = {
  ...THREAD_ROW,
  version: 1,
  messages: [
    {
      id: '01ARZ3NDEKTSV4RRFFQ69G5FU1',
      threadId: THREAD_ROW.id,
      authorUserId: '01ARZ3NDEKTSV4RRFFQ69G5FS1',
      authorName: 'Noura Agent',
      authorRole: 'callcenter',
      body: 'Your car is ready after 4pm.',
      createdAt: '2026-11-05T09:00:00.000Z',
    },
  ],
}

const CHAT_LIST = { realtime: false, customerCanPost: false, summary: { open: 1, closed: 0 }, limit: 200, rows: [THREAD_ROW] }

const PORTAL_MESSAGE = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FM1',
  customerId: PORTAL_CUSTOMER,
  customerName: 'Faisal Harbi',
  feedbackId: null,
  jobCardId: '01ARZ3NDEKTSV4RRFFQ69G5FJ1',
  jobCode: 'JC-26-04185',
  authorKind: 'customer' as const,
  authorName: 'Faisal Harbi',
  body: 'Is the brake job finished?',
  createdAt: '2026-11-06T08:00:00.000Z',
}

const EMPTY_FOLLOW_UPS = { on: '2026-11-07', overdue: 0, dueToday: 0, total: 0, truncated: false, rows: [] }

const { Inbox } = await import('@/screens/call-center/Inbox')

beforeEach(() => {
  live.chat = null
  live.portal = null
  live.calls = null
})

describe('Inbox', () => {
  it('fixture: says it reads from the live API instead of inventing a conversation', async () => {
    renderWithProviders(<Inbox />, { role: 'callcenter', route: '/inbox' })
    expect(await screen.findByText('The inbox reads from the live API')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Inbox' })).toBeInTheDocument()
    // No WhatsApp or SMS channel is offered: there is no inbound store for them.
    const channels = screen.getByRole('radiogroup', { name: 'Channel' })
    expect(within(channels).queryByRole('radio', { name: /WhatsApp|SMS/ })).toBeNull()
    expect(screen.getByText(/not received by this system yet/)).toBeInTheDocument()
  })

  it('live: lists chat and portal conversations with their channel and who is waiting', async () => {
    live.chat = { threads: vi.fn().mockResolvedValue(CHAT_LIST), thread: vi.fn().mockResolvedValue(THREAD) }
    live.portal = { messages: vi.fn().mockResolvedValue({ messages: [PORTAL_MESSAGE], truncated: false }), reply: vi.fn() }
    live.calls = { followUps: vi.fn().mockResolvedValue(EMPTY_FOLLOW_UPS) }
    renderWithProviders(<Inbox />, { role: 'owner', route: '/inbox' })

    const reem = (await screen.findByText('Reem Otaibi')).closest('button')!
    expect(within(reem).getByText('Chat')).toBeInTheDocument()
    expect(within(reem).getByText('Open')).toBeInTheDocument()

    const faisal = (await screen.findByText('Faisal Harbi')).closest('button')!
    expect(within(faisal).getByText('Portal')).toBeInTheDocument()
    expect(within(faisal).getByText('Awaiting reply')).toBeInTheDocument()
  })

  it('live: the channel chips filter the list', async () => {
    live.chat = { threads: vi.fn().mockResolvedValue(CHAT_LIST) }
    live.portal = { messages: vi.fn().mockResolvedValue({ messages: [PORTAL_MESSAGE], truncated: false }) }
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'owner', route: '/inbox' })

    await screen.findByText('Faisal Harbi')
    await user.click(screen.getByRole('radio', { name: /^Chat/ }))
    expect(screen.queryByText('Faisal Harbi')).toBeNull()
    expect(screen.getByText('Reem Otaibi')).toBeInTheDocument()
  })

  it('live: opening a chat shows its messages and the reply goes to that chat thread', async () => {
    live.chat = {
      threads: vi.fn().mockResolvedValue(CHAT_LIST),
      thread: vi.fn().mockResolvedValue(THREAD),
      reply: vi.fn().mockResolvedValue(THREAD.messages[0]),
    }
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'callcenter', route: '/inbox' })

    await user.click(await screen.findByText('Reem Otaibi'))
    expect(await screen.findByText('Your car is ready after 4pm.')).toBeInTheDocument()
    expect(live.chat.thread).toHaveBeenCalledWith(THREAD_ROW.id)

    await user.type(screen.getByLabelText('Message'), 'On my way')
    await user.click(screen.getByRole('button', { name: /Send reply/ }))
    await waitFor(() => expect(live.chat!.reply).toHaveBeenCalledWith(THREAD_ROW.id, 'On my way'))
  })

  it('live: a role without the create grant reads the chat but gets no composer', async () => {
    live.chat = { threads: vi.fn().mockResolvedValue(CHAT_LIST), thread: vi.fn().mockResolvedValue(THREAD) }
    renderWithProviders(<Inbox />, { role: 'advisor', route: `/inbox/chat%3A${THREAD_ROW.id}` })

    expect(await screen.findByText('Your car is ready after 4pm.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send reply/ })).toBeNull()
    expect(screen.getByText('Replying needs the call-centre create permission.')).toBeInTheDocument()
  })

  it('live: draws none of the board regions this product has no data for', async () => {
    live.chat = { threads: vi.fn().mockResolvedValue(CHAT_LIST), thread: vi.fn().mockResolvedValue(THREAD) }
    live.portal = { messages: vi.fn().mockResolvedValue({ messages: [], truncated: false }) }
    live.calls = { followUps: vi.fn().mockResolvedValue(EMPTY_FOLLOW_UPS) }
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'callcenter', route: '/inbox' })

    // Inbox.dc.html badges each row with an unread count. Nothing stores a
    // per-staff read state, so the row carries the status instead — a count
    // here would read as "unread" and mean "exists".
    const row = (await screen.findByText('Reem Otaibi')).closest('button')!
    expect(within(row).queryByText(/^\d+$/)).toBeNull()
    expect(within(row).getByText('Open')).toBeInTheDocument()

    await user.click(screen.getByText('Reem Otaibi'))
    expect(await screen.findByText('Your car is ready after 4pm.')).toBeInTheDocument()

    // No payment-link path and no photo send exist anywhere in the contract or
    // the server, and there is no tier on a customer to badge.
    expect(screen.queryByRole('button', { name: /pay link|photos/i })).toBeNull()
    expect(screen.queryByText(/\bVIP\b|Premium/i)).toBeNull()
    // The board's three quick replies are literals with no store behind them;
    // the composer's only control is the send itself.
    const composer = screen.getByLabelText('Message').closest('form, div')!
    expect(within(composer).getAllByRole('button')).toHaveLength(1)
  })

  it('live: a portal conversation names the job card the message is about', async () => {
    live.portal = {
      messages: vi.fn().mockResolvedValue({ messages: [PORTAL_MESSAGE], truncated: false }),
      reply: vi.fn().mockResolvedValue({ ...PORTAL_MESSAGE, authorKind: 'staff' }),
    }
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'owner', route: `/inbox/portal%3A${PORTAL_CUSTOMER}` })

    expect(await screen.findByText('Is the brake job finished?')).toBeInTheDocument()
    expect(live.portal.messages).toHaveBeenCalledWith(PORTAL_CUSTOMER)
    expect(screen.getByRole('link', { name: 'JC-26-04185' })).toHaveAttribute('href', '/job-card-detail?id=JC-26-04185')

    await user.type(screen.getByLabelText('Message'), 'Yes, ready at 5')
    await user.click(screen.getByRole('button', { name: /Send reply/ }))
    await waitFor(() =>
      expect(live.portal!.reply).toHaveBeenCalledWith({
        body: 'Yes, ready at 5',
        customerId: PORTAL_CUSTOMER,
        jobCardId: PORTAL_MESSAGE.jobCardId,
      }),
    )
  })

  it('live: lists the call log follow-ups due, overdue ones marked', async () => {
    live.calls = {
      followUps: vi.fn().mockResolvedValue({
        ...EMPTY_FOLLOW_UPS,
        overdue: 1,
        total: 1,
        rows: [
          {
            _id: '01ARZ3NDEKTSV4RRFFQ69G5FL1',
            code: 'CL-26-00031',
            direction: 'inbound',
            phone: '+966 55 210 4471',
            disposition: 'answered',
            status: 'follow_up_required',
            customerId: CUSTOMER,
            customerName: 'Reem Otaibi',
            followUpDue: '2026-11-06',
            notes: '',
          },
        ],
      }),
    }
    renderWithProviders(<Inbox />, { role: 'callcenter', route: '/inbox' })

    const code = await screen.findByText('CL-26-00031')
    const row = code.closest('li')!
    expect(within(row).getByText('Overdue')).toBeInTheDocument()
    expect(within(row).getByText('+966 55 210 4471')).toHaveAttribute('dir', 'ltr')
  })
})
