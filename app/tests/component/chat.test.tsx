import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** Live Chat (BLK-013 wave 2, pack AG). Was an honest `GapCard`; now threads
 *  and messages with real authors from `server/src/routes/chat.ts`. The screen
 *  states that it polls (no real-time transport) and that customers cannot
 *  reply yet. */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get chatApi() {
      return live.api
    },
  }
})

const THREAD_ROW = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FT1',
  customerId: '01ARZ3NDEKTSV4RRFFQ69G5FC1',
  customerName: 'Reem Otaibi',
  subject: 'Pickup time',
  status: 'open',
  messages: 1,
  lastMessageAt: '2026-09-25T09:00:00.000Z',
  createdAt: '2026-09-25T09:00:00.000Z',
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
      createdAt: '2026-09-25T09:00:00.000Z',
    },
  ],
}

const LIST = { realtime: false, customerCanPost: false, summary: { open: 7, closed: 12 }, limit: 200, rows: [THREAD_ROW] }

beforeEach(() => {
  live.api = null
})

describe('Chat', () => {
  /* The fixture build has no chat server. The Inbox board's Conversations
   * region says so in user words; the endpoint and "API" are not printed. */
  it('fixture: says the conversations are not available instead of inventing one', async () => {
    const { Chat } = await import('@/screens/support/Chat')
    const { container } = renderWithProviders(<Chat />, { role: 'callcenter' })
    const region = await screen.findByRole('group', { name: 'Conversations · Not available yet' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Conversations' })).toBeInTheDocument()
    expect(region).toHaveTextContent(/kept on the workshop's server/)
    expect(container.textContent).not.toMatch(/support\/chat\/threads|\bAPI\b/)
    expect(screen.queryByText('Reem Otaibi')).toBeNull()
  })

  it('live: lists threads, opens one, and shows each message with its real author', async () => {
    live.api = { threads: vi.fn().mockResolvedValue(LIST), thread: vi.fn().mockResolvedValue(THREAD), reply: vi.fn() }
    const user = userEvent.setup()
    const { Chat } = await import('@/screens/support/Chat')
    const { container } = renderWithProviders(<Chat />, { role: 'callcenter' })
    await user.click(await screen.findByText('Reem Otaibi'))
    expect(await screen.findByText('Your car is ready after 4pm.')).toBeInTheDocument()
    expect(screen.getByText('Noura Agent')).toBeInTheDocument()
    expect(live.api.thread).toHaveBeenCalledWith(THREAD_ROW.id)
    /* The two limits the screen must state plainly. */
    expect(container.textContent).toMatch(/refresh every 15 seconds/)
    expect(container.textContent).toMatch(/cannot reply here yet/)
  })

  it('live: a reply goes to the reply endpoint', async () => {
    live.api = {
      threads: vi.fn().mockResolvedValue(LIST),
      thread: vi.fn().mockResolvedValue(THREAD),
      reply: vi.fn().mockResolvedValue(THREAD.messages[0]),
    }
    const user = userEvent.setup()
    const { Chat } = await import('@/screens/support/Chat')
    renderWithProviders(<Chat />, { role: 'callcenter' })
    await user.click(await screen.findByText('Reem Otaibi'))
    await user.type(await screen.findByLabelText('Write a reply'), 'On my way')
    await user.click(screen.getByRole('button', { name: /Send Reply/ }))
    await waitFor(() => expect(live.api!.reply).toHaveBeenCalledWith(THREAD_ROW.id, 'On my way'))
  })

  it('live: an owner reads but is told replying needs the call-centre grant', async () => {
    live.api = { threads: vi.fn().mockResolvedValue(LIST), thread: vi.fn().mockResolvedValue(THREAD) }
    const user = userEvent.setup()
    const { Chat } = await import('@/screens/support/Chat')
    renderWithProviders(<Chat />, { role: 'owner' })
    await user.click(await screen.findByText('Reem Otaibi'))
    expect(await screen.findByText('Replying needs the call-centre create permission.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Conversation/ })).not.toBeInTheDocument()
  })

  it('live: no threads is an empty state, and a failed read is an error state', async () => {
    live.api = { threads: vi.fn().mockResolvedValue({ ...LIST, rows: [] }) }
    const { Chat } = await import('@/screens/support/Chat')
    const first = renderWithProviders(<Chat />, { role: 'callcenter' })
    expect(await screen.findByText('No conversations yet')).toBeInTheDocument()
    first.unmount()

    live.api = { threads: vi.fn().mockRejectedValue(new Error('boom')) }
    renderWithProviders(<Chat />, { role: 'callcenter' })
    expect(await screen.findByText('Could not read conversations')).toBeInTheDocument()
  })

  it('is titled Inbox, as the board names it', async () => {
    live.api = { threads: vi.fn().mockResolvedValue(LIST) }
    const { Chat } = await import('@/screens/support/Chat')
    renderWithProviders(<Chat />, { role: 'callcenter' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Inbox' })).toBeInTheDocument()
  })

  it('phone: keeps the Context panel under the open thread, as Inbox.Mobile draws it', async () => {
    setViewportWidth(390)
    live.api = { threads: vi.fn().mockResolvedValue(LIST), thread: vi.fn().mockResolvedValue(THREAD) }
    const user = userEvent.setup()
    const { Chat } = await import('@/screens/support/Chat')
    renderWithProviders(<Chat />, { role: 'callcenter' })
    expect(await screen.findByRole('heading', { name: 'Context' })).toBeInTheDocument()
    await user.click(await screen.findByText('Reem Otaibi'))
    expect(await screen.findByText('Your car is ready after 4pm.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Context' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open the customer profile/ })).toHaveAttribute(
      'href',
      `/customer-detail?id=${encodeURIComponent(THREAD_ROW.customerId)}`,
    )
  })
})
