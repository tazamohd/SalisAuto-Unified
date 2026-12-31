import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InboxConversation, InboxConversations, InboxCustomer } from '@contract'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** `Inbox` (call-center/Inbox.tsx, Workshop Flow · Inbox.dc.html, BOARD-058).
 *
 *  Fixture mode has no API, so the screen says there are none here
 *  instead of inventing a conversation; live mode is driven through mocked
 *  clients. */

type Fake = Record<string, ReturnType<typeof vi.fn>> | null
const live = vi.hoisted(() => ({ chat: null as Fake, portal: null as Fake, calls: null as Fake, inbox: null as Fake, register: null as Fake }))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  get chatApi() {
    return live.chat
  },
  get callCenterApi() {
    return live.calls
  },
}))
vi.mock('@/data/repository/apis-inbox', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-inbox')>()),
  get portalInboxApi() {
    return live.portal
  },
  get inboxApi() {
    return live.inbox
  },
}))
vi.mock('@/data/repository/apis-customer-register', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-customer-register')>()),
  get customerRegisterApi() {
    return live.register
  },
}))

const CUSTOMER = '01ARZ3NDEKTSV4RRFFQ69G5FC1'
const PORTAL_CUSTOMER = '01ARZ3NDEKTSV4RRFFQ69G5FC2'
const COLLEAGUE = '01ARZ3NDEKTSV4RRFFQ69G5FS2'
const THREAD_ID = '01ARZ3NDEKTSV4RRFFQ69G5FT1'
const CALL_ID = '01ARZ3NDEKTSV4RRFFQ69G5FL1'

const row = (over: Partial<InboxConversation>): InboxConversation => ({
  channel: 'portal', id: PORTAL_CUSTOMER, customerId: PORTAL_CUSTOMER, customerName: 'Faisal Harbi', preview: 'Is the brake job finished?',
  at: '2026-11-06T08:00:00.000Z', open: true, awaitingReply: true, unread: 2, ownerId: null, ownerName: null, mine: false, jobCode: null, call: null, ...over,
})
const PORTAL_ROW = row({})
const CHAT_ROW = row({ channel: 'chat', id: THREAD_ID, customerId: CUSTOMER, customerName: 'Reem Otaibi', preview: 'Pickup time', awaitingReply: false, unread: 0, ownerId: COLLEAGUE, ownerName: 'Noura Agent' })
const CALL_ROW = row({
  channel: 'call', id: CALL_ID, customerId: null, customerName: null, preview: null, awaitingReply: false, unread: 0,
  call: { phone: '+966552104471', direction: 'inbound', disposition: 'no_answer', status: 'follow_up_required' },
})
const board = (...rows: InboxConversation[]): InboxConversations => ({ counts: { open: 5, mine: 3 }, rows, truncated: false })

const THREAD = {
  id: THREAD_ID, customerId: CUSTOMER, customerName: 'Reem Otaibi', subject: 'Pickup time', status: 'open' as const, version: 1,
  lastMessageAt: null, createdAt: '2026-11-05T09:00:00.000Z',
  messages: [
    { id: '01ARZ3NDEKTSV4RRFFQ69G5FU1', threadId: THREAD_ID, authorUserId: COLLEAGUE, authorName: 'Noura Agent', authorRole: 'callcenter', body: 'Your car is ready after 4pm.', createdAt: '2026-11-05T09:00:00.000Z' },
  ],
}
const MESSAGE = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FM1', customerId: PORTAL_CUSTOMER, customerName: 'Faisal Harbi', feedbackId: null,
  jobCardId: '01ARZ3NDEKTSV4RRFFQ69G5FJ1', jobCode: 'JC-26-04185', authorKind: 'customer' as const, authorName: 'Faisal Harbi',
  body: 'Is the brake job finished?', createdAt: '2026-11-06T08:00:00.000Z',
}
const PAY = { title: 'Pay', body: 'Left to pay on invoice INV-1: SAR 700.00.', link: '/customer-app-payments?invoice=X', sentAt: null, invoices: 1, totalHalalas: 70_000 }
const PHOTOS = { title: 'Photos', body: 'Photos of your car.', link: '/customer-app/service-tracking?job=JC-26-04185', sentAt: null, jobCode: 'JC-26-04185', photos: 4 }
const DESK: InboxCustomer = {
  customerId: PORTAL_CUSTOMER, name: 'Faisal Harbi', phone: '+966554821190', hasLogin: true, language: 'ar',
  jobs: [{ id: '01ARZ3NDEKTSV4RRFFQ69G5FJ1', code: 'JC-26-04185', stage: 'repair', vehicleLabel: 'Camry', plate: 'RUH 4821', promisedAt: null }],
  payLink: PAY, photos: PHOTOS,
}
const REPLY = { id: '01ARZ3NDEKTSV4RRFFQ69G5FQ1', textAr: 'سيارتك جاهزة', textEn: 'Your car is ready' }
const NO_FOLLOW_UPS = { on: '2026-11-07', overdue: 0, dueToday: 0, total: 0, truncated: false, rows: [] }
const PORTAL_ROUTE = `/inbox/portal%3A${PORTAL_CUSTOMER}`

const { Inbox } = await import('@/screens/call-center/Inbox')

function goLive(over: Record<string, unknown> = {}) {
  live.inbox = {
    conversations: vi.fn().mockResolvedValue(board(PORTAL_ROW, CHAT_ROW, CALL_ROW)),
    conversation: vi.fn((channel: string) => Promise.resolve(channel === 'chat' ? CHAT_ROW : channel === 'call' ? CALL_ROW : PORTAL_ROW)),
    takeOver: vi.fn().mockResolvedValue({ ...CHAT_ROW, mine: true }),
    read: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue({ ...PORTAL_ROW, open: false }),
    reopen: vi.fn().mockResolvedValue(PORTAL_ROW),
    quickReplies: vi.fn().mockResolvedValue({ rows: [] }),
    addQuickReply: vi.fn().mockResolvedValue({ rows: [REPLY] }),
    editQuickReply: vi.fn(),
    removeQuickReply: vi.fn(),
    customer: vi.fn().mockResolvedValue(DESK),
    send: vi.fn().mockResolvedValue({ ...DESK, payLink: { ...PAY, sentAt: new Date().toISOString() } }),
    ...(over as Record<string, ReturnType<typeof vi.fn>>),
  }
  live.chat = { thread: vi.fn().mockResolvedValue(THREAD), reply: vi.fn().mockResolvedValue(THREAD.messages[0]), setStatus: vi.fn().mockResolvedValue({}) }
  live.portal = { messages: vi.fn().mockResolvedValue({ messages: [MESSAGE], truncated: false }), reply: vi.fn().mockResolvedValue({}) }
  live.calls = { followUps: vi.fn().mockResolvedValue(NO_FOLLOW_UPS) }
  return live.inbox
}

beforeEach(() => {
  live.chat = live.portal = live.calls = live.inbox = live.register = null
})

describe('the list', () => {
  it('fixture: says there are none here instead of inventing a conversation', async () => {
    renderWithProviders(<Inbox />, { role: 'callcenter', route: '/inbox' })
    expect(await screen.findByText('Conversations are not available in this demo')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Inbox' })).toBeInTheDocument()
    expect(screen.getByText(/not received by this system yet/)).toBeInTheDocument()
  })

  it('shows each conversation’s channel, unread messages and owner', async () => {
    goLive()
    renderWithProviders(<Inbox />, { role: 'owner', route: '/inbox' })
    const faisal = (await screen.findByText('Faisal Harbi')).closest('button')!
    expect(within(faisal).getByText(/Portal ·/)).toBeInTheDocument()
    expect(within(faisal).getByText('Unread messages: 2')).toBeInTheDocument()
    expect(within(faisal).getByText('Awaiting reply')).toBeInTheDocument()
    const reem = screen.getByText('Reem Otaibi').closest('button')!
    expect(within(reem).getByText(/Chat ·/)).toBeInTheDocument()
    expect(within(reem).queryByText(/Unread messages/)).toBeNull()
    expect(within(reem).getByText('Noura Agent')).toBeInTheDocument()
    expect(within(screen.getByText('+966552104471').closest('button')!).getByText(/Missed call ·/)).toBeInTheDocument()
  })

  it('asks the server for open, mine and closed', async () => {
    const api = goLive()
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'owner', route: '/inbox' })
    await screen.findByText('Faisal Harbi')
    expect(screen.getByRole('radio', { name: 'Open 5' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Mine 3' }))
    await waitFor(() => expect(api.conversations).toHaveBeenLastCalledWith('mine'))
    await user.click(screen.getByRole('radio', { name: 'Closed' }))
    await waitFor(() => expect(api.conversations).toHaveBeenLastCalledWith('closed'))
  })

  it('says when the list cannot be read, and never shows it as empty', async () => {
    goLive({ conversations: vi.fn().mockRejectedValue(new RepositoryError('server_error' as never, 'down')) })
    renderWithProviders(<Inbox />, { role: 'owner', route: '/inbox' })
    expect(await screen.findByText('Could not read the conversations')).toBeInTheDocument()
    expect(screen.queryByText('No open conversations')).toBeNull()
  })

  it('lists the call log follow-ups due, overdue ones marked', async () => {
    goLive()
    live.calls!.followUps!.mockResolvedValue({
      ...NO_FOLLOW_UPS, overdue: 1, total: 1,
      rows: [{ _id: CALL_ID, code: 'CL-26-00031', direction: 'inbound', phone: '+966 55 210 4471', disposition: 'answered', status: 'follow_up_required', customerId: CUSTOMER, customerName: 'Reem Otaibi', followUpDue: '2026-11-06', notes: '' }],
    })
    renderWithProviders(<Inbox />, { role: 'callcenter', route: '/inbox' })
    const item = (await screen.findByText('CL-26-00031')).closest('li')!
    expect(within(item).getByText('Overdue')).toBeInTheDocument()
    expect(within(item).getByText('+966 55 210 4471')).toHaveAttribute('dir', 'ltr')
  })
})

describe('a conversation', () => {
  it('sends the reply to the chat that is open', async () => {
    goLive()
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'callcenter', route: '/inbox' })
    await user.click(await screen.findByText('Reem Otaibi'))
    expect(await screen.findByText('Your car is ready after 4pm.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Message'), 'On my way')
    await user.click(screen.getByRole('button', { name: /Send reply/ }))
    await waitFor(() => expect(live.chat!.reply).toHaveBeenCalledWith(THREAD_ID, 'On my way'))
  })

  it('gives no reply box to a role without the create grant', async () => {
    goLive()
    renderWithProviders(<Inbox />, { role: 'advisor', route: `/inbox/chat%3A${THREAD_ID}` })
    expect(await screen.findByText('Your car is ready after 4pm.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send reply/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Take over' })).toBeNull()
    expect(screen.getByText('Replying needs the call-centre create permission.')).toBeInTheDocument()
  })

  it('takes a colleague’s conversation over', async () => {
    const api = goLive()
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'callcenter', route: `/inbox/chat%3A${THREAD_ID}` })
    await user.click(await screen.findByRole('button', { name: 'Take over' }))
    await waitFor(() => expect(api.takeOver).toHaveBeenCalledWith('chat', THREAD_ID))
  })

  it('marks the portal messages on screen as read, and replies about the same job card', async () => {
    const api = goLive()
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'advisor', route: PORTAL_ROUTE })
    await screen.findByRole('log')
    await waitFor(() => expect(api.read).toHaveBeenCalledWith(PORTAL_CUSTOMER, MESSAGE.id))
    expect(api.read).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Take over' })).toBeNull()
    await user.type(screen.getByLabelText('Message'), 'Yes, ready at 5')
    await user.click(screen.getByRole('button', { name: /Send reply/ }))
    await waitFor(() => expect(live.portal!.reply).toHaveBeenCalledWith({ body: 'Yes, ready at 5', customerId: PORTAL_CUSTOMER, jobCardId: MESSAGE.jobCardId }))
  })

  it('tries again when the read mark could not be saved', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const api = goLive({ read: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined) })
      renderWithProviders(<Inbox />, { role: 'callcenter', route: PORTAL_ROUTE })
      await waitFor(() => expect(api.read).toHaveBeenCalledTimes(1))
      await vi.advanceTimersByTimeAsync(16_000)
      await waitFor(() => expect(api.read).toHaveBeenCalledTimes(2))
      expect(api.read).toHaveBeenLastCalledWith(PORTAL_CUSTOMER, MESSAGE.id)
    } finally {
      vi.useRealTimers()
    }
  })

  it('closes up to the newest message on screen', async () => {
    const api = goLive()
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'advisor', route: PORTAL_ROUTE })
    await user.click(await screen.findByRole('button', { name: 'Close conversation' }))
    await waitFor(() => expect(api.close).toHaveBeenCalledWith(PORTAL_CUSTOMER, MESSAGE.id))
  })

  it('offers to reopen a closed one, and no reply box', async () => {
    const api = goLive({ conversation: vi.fn().mockResolvedValue({ ...PORTAL_ROW, open: false, unread: 0 }) })
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'advisor', route: PORTAL_ROUTE })
    await user.click(await screen.findByRole('button', { name: 'Reopen conversation' }))
    expect(api.reopen).toHaveBeenCalledWith(PORTAL_CUSTOMER)
    expect(screen.queryByRole('button', { name: /Send reply/ })).toBeNull()
    expect(api.read).not.toHaveBeenCalled()
  })
})

describe('quick replies', () => {
  it('fills the box in the customer’s language and keeps what was typed', async () => {
    goLive({ quickReplies: vi.fn().mockResolvedValue({ rows: [REPLY] }) })
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'advisor', route: PORTAL_ROUTE })
    await user.type(await screen.findByLabelText('Message'), 'Hello')
    await user.click(await screen.findByRole('button', { name: REPLY.textAr }))
    expect(screen.getByLabelText('Message')).toHaveValue(`Hello\n${REPLY.textAr}`)
    expect(live.portal!.reply).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /quick replies/i })).toBeNull()
  })

  it('lets a manager write the first one in both languages', async () => {
    const api = goLive()
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'owner', route: PORTAL_ROUTE })
    await user.click(await screen.findByRole('button', { name: 'Add quick replies' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Reply in English/), REPLY.textEn)
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(api.addQuickReply).not.toHaveBeenCalled()
    await user.type(within(dialog).getByLabelText(/Reply in Arabic/), REPLY.textAr)
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.addQuickReply).toHaveBeenCalledWith({ textAr: REPLY.textAr, textEn: REPLY.textEn }))
  })
})

describe('the customer beside it', () => {
  it('shows who they are and their open job card', async () => {
    goLive()
    live.register = {
      profile: vi.fn().mockResolvedValue({
        loyaltyTier: 'Gold', visits: 11, averageInvoiceHalalas: null, balanceHalalas: 154_675, vehicles: null, declined: null, reviews: null,
        contact: { language: 'ar', channels: ['whatsapp'] }, marketing: [], messaging: { configured: false, mock: false },
      }),
    }
    renderWithProviders(<Inbox />, { role: 'advisor', route: PORTAL_ROUTE })
    expect(await screen.findByRole('link', { name: /JC-26-04185/ })).toHaveAttribute('href', '/job-card-detail?id=JC-26-04185')
    const who = (await screen.findByText('Gold')).closest('a')!
    expect(who).toHaveAttribute('href', `/customer-detail?id=${PORTAL_CUSTOMER}`)
    expect(who).toHaveTextContent('Visits: 11')
    expect(who).toHaveTextContent('1,546.75')
    expect(who).toHaveTextContent('Prefers WhatsApp')
  })

  it('sends the pay link once, and offers the same words on WhatsApp', async () => {
    const api = goLive()
    const user = userEvent.setup()
    renderWithProviders(<Inbox />, { role: 'advisor', route: PORTAL_ROUTE })
    const button = await screen.findByRole('button', { name: 'Send pay link' })
    const chat = screen.getByRole('link', { name: 'Send pay link · Send on WhatsApp' })
    const href = new URL(chat.getAttribute('href')!)
    expect(href.pathname).toBe('/966554821190')
    expect(href.searchParams.get('text')).toBe(`${PAY.body}\n${window.location.origin}${PAY.link}`)
    await user.click(button)
    expect(api.send).toHaveBeenCalledWith(PORTAL_CUSTOMER, 'pay-link')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send pay link' })).toBeDisabled())
    expect(screen.getByRole('button', { name: 'Send inspection photos' })).toBeEnabled()
  })

  it('sends nothing in the app to a customer who cannot sign in, and no address on WhatsApp', async () => {
    goLive({ customer: vi.fn().mockResolvedValue({ ...DESK, hasLogin: false, photos: null }) })
    renderWithProviders(<Inbox />, { role: 'advisor', route: PORTAL_ROUTE })
    expect(await screen.findByRole('button', { name: 'Send pay link' })).toBeDisabled()
    expect(screen.getByText(/cannot sign in to the app yet/)).toBeInTheDocument()
    const chat = screen.getByRole('link', { name: 'Send pay link · Send on WhatsApp' })
    expect(new URL(chat.getAttribute('href')!).searchParams.get('text')).toBe(PAY.body)
    expect(screen.getByText('No inspection photos are released to the customer yet.')).toBeInTheDocument()
  })
})
