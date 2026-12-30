import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { ModalProvider } from '@/components/ui/Modal'
import { ToastProvider } from '@/components/ui/Toast'

/** The live-seam counterpart to the fixture-mode notification suites.
 *
 *  The fixture repository refuses every write, so the read/mark-read path can
 *  only be observed against a server. This file stands in for that server: it
 *  mocks the repository seam so the build is live, and answers the reads with
 *  a small in-memory tenant.
 *
 *  What it proves:
 *
 *   - the SEARCH is the server's — the term goes to the server as `q` and the
 *     server's answer is what is on screen, including a match that is not on
 *     the first page (which a browser-side filter over one page could never
 *     find);
 *   - the FIGURES are the server's counts, over the whole set, while the table
 *     holds one page;
 *   - the read flag is on the ROW, not on the user: two people in one tenant
 *     share it, so the second one opens the feed and finds the notification
 *     already read. That is the truth of today's schema — there is no owner
 *     decision on a per-user read state yet;
 *   - the Notification Center and the F-181 feed read the same records, so a
 *     read in one is a read in the other.
 *
 *  The session is live too, so the role comes from the server's own answer
 *  (`GET /auth/me`) and the two accounts are two accounts. */

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    API_URL: 'https://api.test',
    isLive: true,
    /* The repository itself has to be the HTTP one: the barrel picks it once,
     * at import time, from the API URL it read then. Mocking only the URL
     * would leave the screens reading the fixtures. */
    repository: actual.createHttpRepository('https://api.test'),
  }
})

const { SessionProvider, useSession } = await import('@/providers/SessionProvider')
const { NotificationCenter } = await import('@/screens/admin/NotificationCenter')
const { NotificationsList } = await import('@/screens/notifications/NotificationsList')

const API = 'https://api.test'

const USER_A = {
  id: '01USERAAAAAAAAAAAAAA1',
  email: 'first@salisauto.sa',
  name: 'First Advisor',
  role: 'advisor',
  baseRole: 'advisor',
  orgId: 'org1',
  branchId: 'branch1',
}
const USER_B = {
  id: '01USERBBBBBBBBBBBBBBB2',
  email: 'second@salisauto.sa',
  name: 'Second Advisor',
  role: 'advisor',
  baseRole: 'advisor',
  orgId: 'org1',
  branchId: 'branch1',
}

interface Row {
  _id: string
  id: string
  category: 'job' | 'appointment' | 'invoice' | 'stock' | 'system'
  severity: 'info' | 'warning' | 'critical'
  title: string
  message: string
  link: string | null
  read: boolean
  readAt: string | null
  _version: number
  _createdAt: string
}

let rows: Row[] = []
let seq = 0

function makeRow(patch: Partial<Row> = {}): Row {
  seq += 1
  return {
    _id: `ntf_${String(seq).padStart(4, '0')}`,
    id: `NTF-${String(seq).padStart(4, '0')}`,
    category: 'system',
    severity: 'info',
    title: `Notification ${String(seq).padStart(2, '0')}`,
    message: 'A notification the server filed.',
    link: null,
    read: false,
    readAt: null,
    _version: 1,
    _createdAt: '2026-11-20T08:00:00.000Z',
    ...patch,
  }
}

/** The server's list: it filters over EVERY row it holds, then serves a page
 *  of the result and counts the whole result — the count the envelope
 *  carries is not the count of the rows that came back. */
function listFrom(url: URL) {
  const pageSize = Number(url.searchParams.get('pageSize') ?? '25')
  const page = Number(url.searchParams.get('page') ?? '1')
  const q = url.searchParams.get('q')
  let result = rows
  if (q) {
    const needle = q.toLowerCase()
    result = rows.filter(
      (r) => r.title.toLowerCase().includes(needle) || r.message.toLowerCase().includes(needle),
    )
  }
  const total = result.length
  const start = (page - 1) * pageSize
  return {
    rows: result.slice(start, start + pageSize),
    page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  }
}

const fetchMock = vi.fn()

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

beforeEach(() => {
  rows = []
  seq = 0
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const parsed = new URL(String(url))
    const path = parsed.pathname
    const method = init?.method ?? 'GET'

    if (path === '/auth/login') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { email?: string }
      const account = body.email === USER_B.email ? USER_B : USER_A
      return jsonResponse(200, {
        accessToken: account === USER_A ? 'access-a' : 'access-b',
        refreshToken: 'refresh-token',
        expiresIn: 900,
        tokenType: 'Bearer',
        user: account,
      })
    }
    if (path === '/auth/me') {
      const presented = new Headers(init?.headers).get('authorization') ?? ''
      const account = presented === 'Bearer access-b' ? USER_B : USER_A
      return jsonResponse(200, {
        user: account,
        /* The server's own grant row for the role: view, edit and dismiss on
         * the notification feed. */
        entitlements: { modules: { dashboard: 'ved' } },
        impersonation: null,
      })
    }
    if (path === '/auth/refresh') {
      return jsonResponse(401, { error: { code: 'unauthenticated', message: 'no session' } })
    }
    if (path === '/notifications' && method === 'GET') {
      return jsonResponse(200, listFrom(parsed))
    }
    if (path === '/notifications/bulk-update' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { ids?: string[]; patch?: { read?: boolean } }
      const ids = body.ids ?? []
      const updated = rows.filter((r) => ids.includes(r._id))
      for (const row of updated) {
        row.read = body.patch?.read ?? row.read
        row.readAt = row.read ? '2026-11-25T09:00:00.000Z' : null
        row._version += 1
      }
      return jsonResponse(200, { rows: updated })
    }
    if (path.startsWith('/notifications/') && method === 'PATCH') {
      const id = path.slice('/notifications/'.length)
      const row = rows.find((r) => r._id === id || r.id === id)
      if (!row) return jsonResponse(404, { error: { code: 'not_found', message: 'No such notification.' } })
      const body = JSON.parse(String(init?.body ?? '{}')) as { read?: boolean }
      if (typeof body.read === 'boolean') {
        row.read = body.read
        row.readAt = body.read ? '2026-11-25T09:00:00.000Z' : null
      }
      row._version += 1
      return jsonResponse(200, row)
    }
    return jsonResponse(404, { error: { code: 'not_found', message: 'Unknown endpoint.' } })
  })
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
  window.localStorage.setItem('salis-lang', 'en')
})

afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

type Session = ReturnType<typeof useSession>
let session: Session | undefined
function Probe() {
  session = useSession()
  return null
}

function renderApp(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return render(
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <SessionProvider>
          <ToastProvider>
            <ModalProvider>
              <MemoryRouter initialEntries={['/notification-center']}>
                <Probe />
                {ui}
              </MemoryRouter>
            </ModalProvider>
          </ToastProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  )
}

async function signIn(email: string) {
  await act(async () => {
    await session?.signInWithPassword(email, 'password')
  })
  await waitFor(() => expect(session?.signedIn).toBe(true))
}

/** The figure on a stat card — the mono number inside the card that carries
 *  the label. */
async function figureOf(label: string): Promise<string> {
  const cards = await screen.findAllByRole('group', { name: label })
  const value = cards[0].querySelector('span[dir="ltr"]')
  return (value?.textContent ?? '').trim()
}

describe('notifications — the live seam', () => {
  it('searches on the server: the term goes out as q and the server\'s match comes back', async () => {
    for (let i = 0; i < 30; i += 1) rows.push(makeRow())
    // The only match is the thirtieth row — never on the first page, so a
    // browser-side filter over one page could not have found it.
    rows[29] = makeRow({ title: 'Invoice INV-2026-0402 overdue', message: 'Past its due date.' })

    renderApp(<NotificationCenter />)
    await signIn(USER_A.email)

    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Search notifications'), 'invoice')

    await screen.findByText('Invoice INV-2026-0402 overdue')
    const searchCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/notifications?'))
    expect(searchCalls.some(([url]) => String(url).includes('q=invoice'))).toBe(true)
    // The server's answer is what is on screen — the client did not filter
    // the rows it was given.
    expect(screen.queryByText('Notification 01')).toBeNull()
  })

  it('counts the server\'s whole set while the table holds one page', async () => {
    for (let i = 0; i < 30; i += 1) rows.push(makeRow())

    renderApp(<NotificationCenter />)
    await signIn(USER_A.email)

    await waitFor(() => expect(figureOf('Unread')).resolves.toBe('30'))
    expect(await figureOf('Total Notifications')).toBe('30')
    // One page of rows is on screen; the figures are not that.
    expect(screen.getAllByRole('row').length).toBeLessThanOrEqual(26)
  })

  it('gives the second person in the tenant the row the first one read — the read flag is on the row', async () => {
    rows.push(makeRow({ title: 'Invoice INV-2026-0403 overdue', severity: 'critical' }))

    const user = userEvent.setup()
    renderApp(<NotificationCenter />)
    await signIn(USER_A.email)

    const title = await screen.findByText('Invoice INV-2026-0403 overdue')
    const row = title.closest('tr')
    if (!row) throw new Error('expected a table row for the notification')
    await user.click(within(row).getByRole('button', { name: /Mark as Read/ }))

    await waitFor(() => {
      const after = screen.getByText('Invoice INV-2026-0403 overdue').closest('tr')
      if (!after) throw new Error('the row disappeared')
      expect(within(after).getByText('Read')).toBeInTheDocument()
    })

    /* Another person, same tenant, same notification. The read flag lives on
     * the notification row — there is no per-user read state today, so the
     * second person inherits the first one's read. */
    cleanup()
    renderApp(<NotificationCenter />)
    await signIn(USER_B.email)

    const seen = await screen.findByText('Invoice INV-2026-0403 overdue')
    const seenRow = seen.closest('tr')
    if (!seenRow) throw new Error('expected a table row for the notification')
    expect(within(seenRow).getByText('Read')).toBeInTheDocument()
    expect(within(seenRow).queryByRole('button', { name: /Mark as Read/ })).toBeNull()
  })

  it('shows the same read state in the feed as in the centre', async () => {
    rows.push(makeRow({ title: 'Stock low on brake pads' }))
    rows.push(makeRow({ title: 'Invoice INV-2026-0404 overdue' }))

    const user = userEvent.setup()
    renderApp(<NotificationCenter />)
    await signIn(USER_A.email)

    const title = await screen.findByText('Stock low on brake pads')
    const row = title.closest('tr')
    if (!row) throw new Error('expected a table row for the notification')
    await user.click(within(row).getByRole('button', { name: /Mark as Read/ }))
    await waitFor(() => expect(figureOf('Unread')).resolves.toBe('1'))

    /* The feed reads the same records, so it agrees with the centre: the one
     * that was read is read there too, and the unread badge counts the one
     * that is still unread. */
    cleanup()
    renderApp(<NotificationsList />)
    await signIn(USER_A.email)

    await screen.findByText('Stock low on brake pads')
    const read = screen.getByText('Stock low on brake pads').closest('li')
    const unread = screen.getByText('Invoice INV-2026-0404 overdue').closest('li')
    if (!read || !unread) throw new Error('expected both notifications in the feed')
    expect(within(read).queryByRole('button', { name: /Mark as Read/ })).toBeNull()
    expect(within(unread).getByRole('button', { name: /Mark as Read/ })).toBeInTheDocument()

    const heading = screen.getByRole('heading', { name: 'Notifications' }).parentElement
    if (!heading) throw new Error('expected the feed header')
    expect(within(heading).getByText('1')).toBeInTheDocument()
  })

  it('pages the feed through the server\'s list', async () => {
    for (let i = 0; i < 30; i += 1) rows.push(makeRow())

    const user = userEvent.setup()
    renderApp(<NotificationsList />)
    await signIn(USER_A.email)

    await screen.findByText('Notification 01')
    expect(screen.getByTestId('data-table-summary').textContent).toContain('30')

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(screen.getByTestId('data-table-summary').textContent).toContain('26'))
  })

  it('shows the server\'s error when the feed cannot be read', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const path = new URL(String(url)).pathname
      if (path === '/auth/refresh') {
        return jsonResponse(401, { error: { code: 'unauthenticated', message: 'no session' } })
      }
      if (path === '/auth/login') {
        return jsonResponse(200, {
          accessToken: 'access-a',
          refreshToken: 'refresh-token',
          expiresIn: 900,
          tokenType: 'Bearer',
          user: USER_A,
        })
      }
      if (path === '/auth/me') {
        return jsonResponse(200, {
          user: USER_A,
          entitlements: { modules: { dashboard: 'ved' } },
        })
      }
      return jsonResponse(500, { error: { code: 'internal', message: 'The notification feed is unavailable.' } })
    })

    renderApp(<NotificationsList />)
    await signIn(USER_A.email)

    expect(await screen.findByText('The notification feed is unavailable.')).toBeInTheDocument()
  })

  it('shows an empty feed when the server holds no notifications', async () => {
    renderApp(<NotificationsList />)
    await signIn(USER_A.email)

    expect(await screen.findByTestId('state-empty')).toBeInTheDocument()
    expect(screen.getByText('No notifications yet')).toBeInTheDocument()
  })
})
