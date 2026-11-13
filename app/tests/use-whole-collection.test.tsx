import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { repository, type Query } from '@/data/repository'
import { MAX_PAGE_SIZE, useWholeCollection } from '@/data/useCollection'

/** `useWholeCollection` reads every row of a collection — the chart of
 *  accounts sums each group's balance from every account beneath it.
 *
 *  The server stops counting at its count ceiling (5,000 rows) and marks the
 *  total `totalIsLowerBound`, so `totalPages` on page 1 says 25 for a chart of
 *  any size past that. The hook must keep reading until a page comes back
 *  short, not stop where the capped count says. */

const CEILING = 5_000
const CAPPED_PAGES = CEILING / MAX_PAGE_SIZE

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/** A chart of `total` accounts behind a server that caps its count. */
function serveAccounts(total: number) {
  const capped = Math.min(total, CEILING)
  return vi.spyOn(repository.chartOfAccounts, 'list').mockImplementation(async (query?: Query) => {
    const page = query?.page ?? 1
    const pageSize = query?.pageSize ?? 25
    const start = (page - 1) * pageSize
    const count = Math.max(0, Math.min(pageSize, total - start))
    const rows = Array.from({ length: count }, (_, i) => ({ _id: `A${start + i}`, code: String(10_000 + start + i) }))
    return {
      rows: rows as never,
      page: {
        page,
        pageSize,
        total: capped,
        totalPages: Math.ceil(capped / pageSize),
        ...(total > CEILING ? { totalIsLowerBound: true } : {}),
      },
    }
  })
}

describe('useWholeCollection', () => {
  it('reads past the capped count until a page comes back short', async () => {
    const total = CEILING + 1_234
    const spy = serveAccounts(total)
    const { result } = renderHook(() => useWholeCollection('chartOfAccounts'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(total)
    expect(new Set(result.current.data!.map((row) => (row as { _id: string })._id)).size).toBe(total)
    /* Page 1's `totalPages` said 25; seven more pages were needed. */
    expect(spy.mock.calls.length).toBeGreaterThan(CAPPED_PAGES)
    expect(spy).toHaveBeenCalledTimes(Math.ceil(total / MAX_PAGE_SIZE))
  })

  it('stops on the first short page of a small collection', async () => {
    const spy = serveAccounts(MAX_PAGE_SIZE + 7)
    const { result } = renderHook(() => useWholeCollection('chartOfAccounts'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(MAX_PAGE_SIZE + 7)
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('stops at maxPages so a runaway collection cannot hold the screen open', async () => {
    const spy = serveAccounts(MAX_PAGE_SIZE * 10)
    const { result } = renderHook(() => useWholeCollection('chartOfAccounts', undefined, { maxPages: 3 }), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(MAX_PAGE_SIZE * 3)
    expect(spy).toHaveBeenCalledTimes(3)
  })
})
