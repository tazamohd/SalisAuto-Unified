import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { CustomerRegisterFigures, CustomerRegisterView } from '@contract'
import { customerRegisterApi, type RegisterCustomer } from '@/data/repository/apis-customer-register'
import { queryKeys, usePagedCollection } from '@/data/useCollection'

/** Where the Customers list gets its rows and figures.
 *
 *  With a server: `GET /customer-register`, which searches plates as well as
 *  names and says what each customer owes, when they last came and what is due.
 *  In the demo build: the `customers` fixtures, which hold none of that, so the
 *  parts that need it are not drawn.
 *
 *  Both reads are cached under the collection's own key, so saving or deleting
 *  a customer refreshes them like every other customer list. */

const PAGE_SIZE = 25
const REGISTER = [...queryKeys.all('customers'), 'register'] as const

/** The views the demo fixtures can answer: a type is on the row itself. */
const isType = (view: CustomerRegisterView): view is 'individual' | 'fleet' => view === 'individual' || view === 'fleet'

export function useCustomersList(view: CustomerRegisterView) {
  const [query, setQueryText] = useState('')
  /* The page belongs to the view and the search it was opened in: changing
   * either starts again at the first, and so does coming back to it. */
  const [opened, setOpened] = useState({ of: '', page: 1 })
  const q = query.trim()
  const of = `${view}\n${q}`
  if (opened.of !== of) setOpened({ of, page: 1 })
  const page = opened.of === of ? opened.page : 1

  const register = useQuery({
    queryKey: [...REGISTER, { page, view, q }],
    queryFn: () => customerRegisterApi!.list({ page, pageSize: PAGE_SIZE, view, ...(q ? { q } : {}) }),
    enabled: customerRegisterApi !== null,
    placeholderData: keepPreviousData,
  })
  const fixtureQuery = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, ...(q ? { q } : {}), ...(isType(view) ? { filter: { type: view } } : {}) }),
    [page, q, view],
  )
  const fixtures = usePagedCollection('customers', fixtureQuery, {
    enabled: customerRegisterApi === null,
    keepPrevious: true,
  })
  const read = customerRegisterApi ? register : fixtures

  const rows = (read.data?.rows ?? []) as readonly RegisterCustomer[]
  const total = read.data?.page.total ?? rows.length
  return {
    query,
    setQuery: setQueryText,
    rows,
    total,
    totalIsLowerBound: Boolean(read.data?.page.totalIsLowerBound),
    pagination:
      total > PAGE_SIZE
        ? {
            page,
            pageSize: PAGE_SIZE,
            total,
            totalIsLowerBound: read.data?.page.totalIsLowerBound,
            onPageChange: (next: number) => setOpened({ of, page: next }),
          }
        : undefined,
    isLoading: read.isLoading,
    isError: read.isError,
    error: read.error,
    refetch: read.refetch,
  }
}

const NUMBER = new Intl.NumberFormat('en-US')
export const formatCount = (value: number) => NUMBER.format(value)

/** A one-row read of the fixtures, for its total. */
function useFixtureCount(type?: 'individual' | 'fleet') {
  const counted = usePagedCollection('customers', type ? { pageSize: 1, filter: { type } } : { pageSize: 1 }, {
    enabled: customerRegisterApi === null,
  })
  const page = counted.data?.page
  return page ? `${formatCount(page.total)}${page.totalIsLowerBound ? '+' : ''}` : null
}

export interface CustomerFigures {
  /** How many customers each view holds, or null while unknown or not for this
   *  person to see. */
  counts: Record<CustomerRegisterView, string | null>
  /** The server's figures; null in the demo build and until they arrive. */
  live: CustomerRegisterFigures | null
  /** The figures could not be read. */
  failed: boolean
}

export function useCustomerFigures(): CustomerFigures {
  const figures = useQuery({
    queryKey: [...REGISTER, 'figures'],
    queryFn: () => customerRegisterApi!.figures(),
    enabled: customerRegisterApi !== null,
  })
  const all = useFixtureCount()
  const individual = useFixtureCount('individual')
  const fleet = useFixtureCount('fleet')

  if (!customerRegisterApi) {
    return { counts: { all, individual, fleet, due: null, balance: null }, live: null, failed: false }
  }
  const live = figures.data ?? null
  const count = (value: number | null | undefined) => (value == null ? null : formatCount(value))
  return {
    counts: {
      all: count(live?.customers),
      individual: count(live?.individuals),
      fleet: count(live?.corporate),
      due: count(live?.serviceDue),
      balance: count(live?.withBalance),
    },
    live,
    failed: figures.isError,
  }
}
