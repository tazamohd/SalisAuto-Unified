/** «جلسات الدعم · Support sessions» (CRSupport) over the demo Control Room
 *  client, with the impersonation client swapped per test.
 *
 *  The test build has no `VITE_API_URL`, so `impersonationApi` is really null
 *  there; the mock below keeps that as the default and lets a test hand the
 *  screen a client instead, to prove what a start sends and what happens when
 *  the server refuses an account in another tenant.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { renderWithProviders } from './helpers/render'
import { RepositoryError } from '@/data/repository'
import type { ImpersonationApi, ImpersonationRow, ImpersonationStarted } from '@/data/repository/apis-oc07'
import { CRSupport } from '@/screens/control-room/CRSupport'

const holder = vi.hoisted(() => ({ api: null as ImpersonationApi | null }))

vi.mock('@/data/repository/apis-oc07', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository/apis-oc07')>()
  return {
    ...actual,
    get impersonationApi() {
      return holder.api
    },
  }
})

afterEach(() => {
  holder.api = null
})

const supportAt = (query = '') =>
  renderWithProviders(
    <Routes>
      <Route path="/control-room/support" element={<CRSupport />} />
      <Route path="/dashboard" element={<p>dashboard</p>} />
    </Routes>,
    { route: `/control-room/support${query}` },
  )

const liveRow: ImpersonationRow = {
  id: 'imp-1',
  orgId: 'org-other',
  orgName: 'Another Workshop',
  actorUserId: 'u-op',
  actorEmail: 'operator@salis.example',
  subjectUserId: 'u-subject',
  subjectEmail: 'advisor@workshop.example',
  subjectRole: 'service_advisor',
  reason: 'TCK-1042 · owner reports a stuck invoice',
  startedAt: '2026-11-29T08:00:00.000Z',
  expiresAt: '2026-11-29T08:30:00.000Z',
  endedAt: null,
  endedReason: null,
  active: true,
}

function startedIn(orgId: string): ImpersonationStarted {
  return {
    accessToken: 'access',
    expiresIn: 1800,
    tokenType: 'Bearer',
    user: {
      id: '01JD0000000000000000000000',
      email: 'advisor@workshop.example',
      name: 'Advisor',
      role: 'service_advisor',
      baseRole: 'service_advisor',
      orgId,
      branchId: null,
    },
    impersonation: {
      id: 'imp-new',
      actorEmail: 'operator@salis.example',
      actorName: 'Operator',
      reason: 'TCK-1042 · owner reports a stuck invoice',
      expiresAt: '2026-11-29T09:00:00.000Z',
    },
  }
}

function fakeApi(started: ImpersonationStarted, rows: ImpersonationRow[] = []) {
  return {
    list: vi.fn(async () => ({ rows })),
    start: vi.fn(async () => started),
    end: vi.fn(async () => undefined),
  } satisfies ImpersonationApi
}

describe('CRSupport', () => {
  it('says this build cannot start or list sessions when there is no platform API, and disables the form', async () => {
    supportAt()
    expect(screen.getByRole('heading', { level: 1, name: 'Start a support session' })).toBeInTheDocument()
    expect(screen.getByText('No platform API in this build')).toBeInTheDocument()
    expect(screen.getByText('No session record in this build')).toBeInTheDocument()
    expect(screen.getByLabelText(/Account to act as/)).toBeDisabled()
    expect(screen.getByLabelText(/Reason/)).toBeDisabled()
    expect(screen.getByRole('button', { name: /Start session/ })).toBeDisabled()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('names the tenant from ?tenant in the breadcrumb and links Cancel back to it', async () => {
    supportAt('?tenant=t-alwisam')
    const crumb = await screen.findByRole('link', { name: 'Al-Wisam Cars Workshop' })
    expect(crumb).toHaveAttribute('href', '/control-room/tenants/t-alwisam')
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/control-room/tenants/t-alwisam')
    expect(screen.getAllByText('Support session').length).toBeGreaterThan(0)
  })

  it('lists recent sessions with an End control on the live one', async () => {
    const api = fakeApi(startedIn('t-alwisam'), [
      liveRow,
      { ...liveRow, id: 'imp-0', active: false, endedAt: '2026-11-28T10:10:00.000Z', endedReason: 'ended' },
    ])
    holder.api = api
    supportAt()
    const table = await screen.findByRole('table')
    expect(api.list).toHaveBeenCalledWith({ limit: 50, activeOnly: false })
    expect(within(table).getByText('Live')).toBeInTheDocument()
    expect(within(table).getByText('Ended')).toBeInTheDocument()
    fireEvent.click(within(table).getByRole('button', { name: 'End the session on advisor@workshop.example' }))
    await waitFor(() => expect(api.end).toHaveBeenCalledWith('imp-1'))
  })

  it('sends the ticket in the reason and the tenant as expectOrgId, and stays put when the server refuses another tenant', async () => {
    const api = fakeApi(startedIn('t-alwisam'))
    const refusal = 'That account is not in the tenant this session was opened for, so no session was started.'
    api.start.mockRejectedValueOnce(new RepositoryError('rule_violated', refusal, { status: 422 }))
    holder.api = api
    supportAt('?tenant=t-alwisam')
    await screen.findByRole('link', { name: 'Al-Wisam Cars Workshop' })

    fireEvent.change(screen.getByLabelText(/Ticket reference/), { target: { value: 'TCK-1042' } })
    fireEvent.change(screen.getByLabelText(/Account to act as/), { target: { value: '01JD0000000000000000000000' } })
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'owner reports a stuck invoice' } })
    fireEvent.change(screen.getByLabelText(/Duration/), { target: { value: '60' } })
    fireEvent.click(screen.getByRole('button', { name: /Start session/ }))

    await waitFor(() =>
      expect(api.start).toHaveBeenCalledWith({
        userId: '01JD0000000000000000000000',
        reason: 'TCK-1042 · owner reports a stuck invoice',
        minutes: 60,
        expectOrgId: 't-alwisam',
      }),
    )
    expect((await screen.findAllByText(refusal)).length).toBeGreaterThan(0)
    /* Refused before anything existed: there is no session to end. */
    expect(api.end).not.toHaveBeenCalled()
    expect(screen.queryByText('dashboard')).not.toBeInTheDocument()
  })

  it('refuses a start without a ticket, without calling the server', async () => {
    const api = fakeApi(startedIn('t-alwisam'))
    holder.api = api
    supportAt()
    fireEvent.change(screen.getByLabelText(/Account to act as/), { target: { value: '01JD0000000000000000000000' } })
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'owner reports a stuck invoice' } })
    fireEvent.click(screen.getByRole('button', { name: /Start session/ }))
    expect((await screen.findAllByText('Enter the ticket this session is for.')).length).toBeGreaterThan(0)
    expect(api.start).not.toHaveBeenCalled()
  })

  it('refuses a reason shorter than ten characters without calling the server', async () => {
    const api = fakeApi(startedIn('t-alwisam'))
    holder.api = api
    supportAt()
    fireEvent.change(screen.getByLabelText(/Account to act as/), { target: { value: '01JD0000000000000000000000' } })
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'short' } })
    fireEvent.click(screen.getByRole('button', { name: /Start session/ }))
    expect((await screen.findAllByText('Say why this is needed — at least 10 characters.')).length).toBeGreaterThan(0)
    expect(api.start).not.toHaveBeenCalled()
  })
})
