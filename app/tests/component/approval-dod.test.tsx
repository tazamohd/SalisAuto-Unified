import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite with both screens; vi.mock is hoisted above them. */
import { ApprovalInbox } from '@/screens/workshop/ApprovalInbox'
import { CustomerApproval } from '@/screens/workshop/CustomerApproval'

/** Definition of Done for Approval: the staff Approvals inbox (`/approval-inbox`)
 *  and the customer's secure estimate-approval link (`/customer-approval`).
 *
 *  `workshop-approval-inbox.test.tsx`, `customer-approval-demo.test.tsx` and
 *  `workshop-live-wiring.test.tsx` pin what each screen decides (who may
 *  approve, the one-time code, the demo build's refusal). This suite pins the
 *  states around that: a read that failed, a read in flight, a read that
 *  answered with nothing, the phone layout and Arabic (RTL).
 *
 *  The inbox runs on the fixture path (`approvals` is null here, so it reads the
 *  `estimates` collection). The customer page runs as a live link: the
 *  repository is mocked so `estimateOtp` exists, the estimate resolves, and the
 *  line-items read is whatever the case sets. */

type Override = { data?: unknown[]; isLoading?: boolean; isError?: boolean }

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))
const h = vi.hoisted(() => ({
  lines: vi.fn<(ref: string) => Promise<{ rows: unknown[] }>>(),
}))

function fake(o: Override) {
  const failed = Boolean(o.isError)
  const loading = Boolean(o.isLoading)
  return {
    data: failed || loading ? undefined : (o.data ?? []),
    isLoading: loading,
    isPending: loading,
    isFetching: loading,
    isError: failed,
    error: failed ? { message: 'The estimates read failed.', code: 'internal' } : null,
    refetch,
  }
}

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string, ...rest: unknown[]) => {
      const o = overrides.get(key)
      return o ? fake(o) : (actual.useCollection as (...a: unknown[]) => unknown)(key, ...rest)
    },
  }
})

const LINKED = {
  _id: 'id-EST-9301',
  id: 'EST-9301',
  cust: 'Test Customer',
  veh: 'Toyota Camry 2024',
  amount: '500.00 SAR',
  status: 'sent',
  totalHalalas: 50_000,
  validUntil: null,
}

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    /* Present, so the page is a live link; no case here sends a code. */
    estimateOtp: {
      request: () => Promise.reject(new Error('not used')),
      verify: () => Promise.reject(new Error('not used')),
      sign: () => Promise.reject(new Error('not used')),
    },
    repository: {
      ...mod.repository,
      estimates: {
        ...mod.repository.estimates,
        get: (id: string) =>
          id === LINKED.id || id === LINKED._id ? Promise.resolve(LINKED) : mod.repository.estimates.get(id),
      },
    },
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, fetchEstimateLines: (ref: string) => h.lines(ref) }
})

/** Arabic for a source string, failing loudly if the dictionary lacks it. */
function ar(source: string): string {
  const text = arabic(source)
  expect(text, `no Arabic for "${source}"`).not.toBe(source)
  return text
}

const inbox = (language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<ApprovalInbox />, { role: 'owner', route: '/approval-inbox', language })

const customer = (language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<CustomerApproval />, {
    role: 'customer',
    route: `/customer-approval?estimate=${LINKED.id}`,
    language,
  })

/** A draft or a sent estimate is waiting on a decision (SAL-D2: staff may decide a
 *  draft); an approved or rejected one is not. */
const row = (id: string, status: string) => ({
  _id: `id-${id}`,
  id,
  cust: 'Test Customer',
  veh: 'Kia Sportage',
  amount: '1,000.00 SAR',
  totalHalalas: 100_000,
  status,
})

const LINE_ERROR = 'The line items read failed.'
const DEMO_COPY = 'Line items load from the API. Connect a live server to see them.'

afterEach(() => {
  /* Unmount before the overrides go, or a last re-render would switch a
   *  screen from the fake read to the real hook mid-life. */
  cleanup()
  overrides.clear()
  refetch.mockClear()
  h.lines.mockReset()
  setViewportWidth(1280)
})

describe('Approval inbox — the estimates read', () => {
  it('a failed read is an alert with Retry, never "Everything is handled"', async () => {
    overrides.set('estimates', { isError: true })
    inbox()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("Couldn't load this")).toBeInTheDocument()
    expect(within(alert).getByText('The estimates read failed.')).toBeInTheDocument()
    expect(screen.queryByText('Everything is handled')).toBeNull()
    expect(screen.queryByText('Waiting on you')).toBeNull()
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('while the read is in flight it says so, with no queue and no empty state', async () => {
    overrides.set('estimates', { isLoading: true })
    inbox()
    expect(await screen.findByText('Loading approvals...')).toBeInTheDocument()
    expect(screen.queryByText('Waiting on you')).toBeNull()
    expect(screen.queryByText('Everything is handled')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('with nothing waiting it says everything is handled, with a count of 0', async () => {
    /* A rejected and an approved estimate: both are decided, so neither waits.
     * (A draft does wait since SAL-D2 — `workshop-approval-inbox.test.tsx`.) */
    overrides.set('estimates', { data: [row('EST-9401', 'rejected'), row('EST-9402', 'approved')] })
    inbox()
    expect(await screen.findByText('Everything is handled')).toBeInTheDocument()
    expect(screen.getByText('Nothing is waiting on a decision. New requests show up here.')).toBeInTheDocument()
    const heading = screen.getByRole('heading', { level: 2, name: /Waiting on you/ })
    expect(within(heading).getByText('0')).toBeInTheDocument()
    expect(screen.queryByText('EST-9401')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a waiting estimate is listed and the empty state is not', async () => {
    overrides.set('estimates', { data: [row('EST-9403', 'sent')] })
    inbox()
    expect(await screen.findByText('EST-9403')).toBeInTheDocument()
    expect(screen.queryByText('Everything is handled')).toBeNull()
  })
})

describe('Approval inbox — on a phone', () => {
  it('shows the failed read with Retry', async () => {
    setViewportWidth(390)
    overrides.set('estimates', { isError: true })
    inbox()
    const alert = await screen.findByRole('alert')
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Everything is handled')).toBeNull()
  })

  it('shows the loading state', async () => {
    setViewportWidth(390)
    overrides.set('estimates', { isLoading: true })
    inbox()
    expect(await screen.findByText('Loading approvals...')).toBeInTheDocument()
  })

  it('shows the empty queue', async () => {
    setViewportWidth(390)
    overrides.set('estimates', { data: [] })
    inbox()
    expect(await screen.findByText('Everything is handled')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Approval inbox — Arabic', () => {
  it('lays out right to left with the Arabic title', async () => {
    overrides.set('estimates', { data: [row('EST-9404', 'sent')] })
    inbox('ar')
    expect(await screen.findByRole('heading', { level: 1, name: ar('Approvals') })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(screen.getByText(ar('Waiting on you'))).toBeInTheDocument()
  })

  it('translates the loading, empty and error states', async () => {
    overrides.set('estimates', { isLoading: true })
    const loading = inbox('ar')
    expect(await screen.findByText(ar('Loading approvals...'))).toBeInTheDocument()
    loading.unmount()

    overrides.set('estimates', { data: [] })
    const empty = inbox('ar')
    expect(await screen.findByText(ar('Everything is handled'))).toBeInTheDocument()
    expect(screen.getByText(ar('Nothing is waiting on a decision. New requests show up here.'))).toBeInTheDocument()
    empty.unmount()

    overrides.set('estimates', { isError: true })
    inbox('ar')
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(ar("Couldn't load this"))).toBeInTheDocument()
    expect(within(alert).getByRole('button', { name: ar('Retry') })).toBeInTheDocument()
  })
})

describe('Customer approval link — the line items read (live)', () => {
  it('a failed read is an alert with Retry, not "connect a live server"', async () => {
    h.lines.mockRejectedValue(new Error(LINE_ERROR))
    customer()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(LINE_ERROR)).toBeInTheDocument()
    expect(screen.queryByText(DEMO_COPY)).toBeNull()
    expect(screen.queryByText('No line items to show')).toBeNull()
    /* The estimate itself loaded; the total stays on the page. */
    expect(screen.getByText('Total due')).toBeInTheDocument()

    h.lines.mockResolvedValue({
      rows: [{ id: 'L1', description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 50_000 }],
    })
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Brake pads')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(h.lines).toHaveBeenCalledTimes(2)
    expect(h.lines).toHaveBeenLastCalledWith(LINKED._id)
  })

  it('while the lines load it says so', async () => {
    h.lines.mockReturnValue(new Promise(() => undefined))
    customer()
    expect(await screen.findByText('Loading line items...')).toBeInTheDocument()
    expect(screen.queryByText('No line items to show')).toBeNull()
  })

  it('an estimate with no lines says so, with no alert', async () => {
    h.lines.mockResolvedValue({ rows: [] })
    customer()
    expect(await screen.findByText('No line items to show')).toBeInTheDocument()
    expect(screen.getByText('This estimate has no line items yet.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('on a phone a failed read is the same alert with Retry', async () => {
    setViewportWidth(390)
    h.lines.mockRejectedValue(new Error(LINE_ERROR))
    customer()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(LINE_ERROR)).toBeInTheDocument()
    expect(screen.queryByText(DEMO_COPY)).toBeNull()
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(h.lines).toHaveBeenCalledTimes(2))
  })

  it('on a phone an empty estimate says so', async () => {
    setViewportWidth(390)
    h.lines.mockResolvedValue({ rows: [] })
    customer()
    expect(await screen.findByText('This estimate has no line items yet.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('in Arabic the failed read is translated and right to left', async () => {
    h.lines.mockRejectedValue(new Error(LINE_ERROR))
    customer('ar')
    const alert = await screen.findByRole('alert')
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(within(alert).getByText(ar("Couldn't load this"))).toBeInTheDocument()
    expect(within(alert).getByRole('button', { name: ar('Retry') })).toBeInTheDocument()
  })

  it('in Arabic the empty and loading states are translated', async () => {
    h.lines.mockResolvedValue({ rows: [] })
    const empty = customer('ar')
    expect(await screen.findByText(ar('This estimate has no line items yet.'))).toBeInTheDocument()
    empty.unmount()

    h.lines.mockReturnValue(new Promise(() => undefined))
    customer('ar')
    expect(await screen.findByText(ar('Loading line items...'))).toBeInTheDocument()
  })
})
