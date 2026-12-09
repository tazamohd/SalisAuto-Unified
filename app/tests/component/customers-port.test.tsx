import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** The Customers list as ported to `Customers{,.Mobile}.dc.html`.
 *
 *  What the port added on top of the CRUD the `crm-customers` suite already
 *  covers: the type filter and the figures read from the server rather than
 *  from the page on screen, Import as a way to the real import screen, Call as
 *  a dial link, and the phone composition owning its own chrome.
 *
 *  The repository is mocked as the API behaves: `list` honours `q`,
 *  `filter[type]`, `page` and `pageSize`, and reports `page.total`. */

const h = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  calls: [] as Record<string, unknown>[],
  lowerBound: false,
  /** When set, the build "has" the B7 summary endpoint; `null` is the fixture
   *  build, where the figures still come from the one-row list reads. */
  summary: null as null | { total: number; individual: number; fleet: number },
  summaryCalls: 0,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const customers = {
    async list(query: Record<string, unknown> = {}) {
      h.calls.push(query)
      const type = (query.filter as Record<string, string> | undefined)?.type
      const q = typeof query.q === 'string' ? query.q.toLowerCase() : ''
      const rows = h.rows.filter(
        (r) => (!type || r.type === type) && (!q || String(r.name).toLowerCase().includes(q)),
      )
      const pageSize = typeof query.pageSize === 'number' ? query.pageSize : 25
      const page = typeof query.page === 'number' ? query.page : 1
      return {
        rows: rows.slice((page - 1) * pageSize, page * pageSize),
        page: {
          page,
          pageSize,
          total: rows.length,
          totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
          ...(h.lowerBound ? { totalIsLowerBound: true } : {}),
        },
      }
    },
  }
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => (key === 'customers' ? customers : actual.repository[key as keyof typeof actual.repository]) }),
    /* A getter, so each render sees whether this test gave the build the
     * summary endpoint (live-audit B7) or left it on the fixture fallback. */
    get customerReports() {
      if (!h.summary) return null
      return {
        async summary() {
          h.summaryCalls += 1
          return h.summary!
        },
      }
    },
  }
})

const { Customers } = await import('@/screens/registry/Customers')

const PERSON = {
  _id: 'C1',
  name: 'Ahmed Al-Rashid',
  phone: '+966 55 210 4471',
  type: 'individual',
  vehicles: 2,
  totalSpentHalalas: 154675,
  last: '2 weeks ago',
}
const COMPANY = {
  _id: 'C2',
  name: 'Nokhba Car Rental',
  phone: '+966 11 460 2200',
  type: 'fleet',
  vehicles: 14,
  totalSpentHalalas: 0,
  last: 'Yesterday',
}

beforeEach(() => {
  h.rows = [{ ...PERSON }, { ...COMPANY }]
  h.calls = []
  h.lowerBound = false
  h.summary = null
  h.summaryCalls = 0
  act(() => setViewportWidth(1280))
})

describe('Customers — one summary read for the figures (live-audit B7)', () => {
  it('reads all three counts from the summary endpoint and fires no one-row count reads', async () => {
    h.summary = { total: 2, individual: 1, fleet: 1 }
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    await screen.findByRole('link', { name: 'Ahmed Al-Rashid' })

    const filter = screen.getByRole('radiogroup', { name: 'Filter' })
    expect(await within(filter).findByRole('radio', { name: 'All (2)' })).toBeInTheDocument()
    expect(within(filter).getByRole('radio', { name: 'Individuals (1)' })).toBeInTheDocument()
    expect(within(filter).getByRole('radio', { name: 'Corporate (1)' })).toBeInTheDocument()

    expect(h.summaryCalls).toBe(1)
    /* The page read itself (pageSize 25) remains; the three pageSize=1 count
     * reads the screen used to fire are gone. */
    expect(h.calls.filter((call) => call.pageSize === 1)).toHaveLength(0)
  })
})

describe('Customers — type filter and figures', () => {
  it('narrows by type on the server and counts each type from the server total', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    await screen.findByRole('link', { name: 'Ahmed Al-Rashid' })

    const filter = screen.getByRole('radiogroup', { name: 'Filter' })
    expect(within(filter).getByRole('radio', { name: 'All (2)' })).toBeChecked()
    expect(within(filter).getByRole('radio', { name: 'Individuals (1)' })).toBeInTheDocument()
    await user.click(within(filter).getByRole('radio', { name: 'Corporate (1)' }))

    await waitFor(() =>
      expect(h.calls).toContainEqual(expect.objectContaining({ page: 1, pageSize: 25, filter: { type: 'fleet' } })),
    )
    expect(await screen.findByRole('link', { name: 'Nokhba Car Rental' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ahmed Al-Rashid' })).not.toBeInTheDocument()
  })

  it('marks a figure capped by the server count ceiling as a lower bound', async () => {
    h.lowerBound = true
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })

    const figure = await screen.findByRole('group', { name: 'Customers' })
    await waitFor(() => expect(figure).toHaveTextContent('2+'))
  })
})

describe('Customers — row actions', () => {
  it('dials the stored number and opens the profile by id', async () => {
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })

    const call = await screen.findByRole('link', { name: 'Call Ahmed Al-Rashid' })
    expect(call).toHaveAttribute('href', 'tel:+966552104471')
    expect(screen.getByRole('link', { name: 'Open Ahmed Al-Rashid' })).toHaveAttribute(
      'href',
      '/customer-detail?id=C1',
    )
  })

  it('drops Call where contact details are redacted for the role', async () => {
    renderWithProviders(<Customers />, { role: 'technician', route: '/customers' })

    await screen.findByRole('link', { name: 'Open Ahmed Al-Rashid' })
    expect(screen.queryByRole('link', { name: /^Call / })).not.toBeInTheDocument()
  })
})

describe('Customers — Import', () => {
  it.each([
    ['owner', true],
    // `customers:c` but only `admin:v` — the import screen would refuse the run.
    ['manager', false],
  ] as const)('is a way to the data import screen only for a role that may run one (%s)', async (role, shown) => {
    renderWithProviders(<Customers />, { role, route: '/customers' })
    await screen.findByRole('link', { name: 'Open Ahmed Al-Rashid' })

    const link = screen.queryByRole('link', { name: 'Import' })
    if (shown) expect(link).toHaveAttribute('href', '/data-import-export')
    else expect(link).not.toBeInTheDocument()
  })
})

describe('Customers — phone', () => {
  it('sits under the shell’s app bar: one h1, no back link of its own, cards, and the new customer in the action bar', async () => {
    act(() => setViewportWidth(390))
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Customers' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull()
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add Customer/ })).toBeInTheDocument()
  })
})
