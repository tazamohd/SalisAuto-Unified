import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

/** `useWholeCollection` reads every page, not page 1 (finance F1-01). The
 *  chart of accounts tree sums group balances over every account, and the
 *  Saudi template alone has more accounts than the API's default page holds.
 *  The repository is stubbed to page like the live API: `pageSize` rows a
 *  page, with `totalPages` in the envelope. */

const list = vi.hoisted(() => vi.fn())
const update = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    repository: { ...actual.repository, chartOfAccounts: { ...actual.repository.chartOfAccounts, list, update } },
  }
})

import { RepositoryError } from '@/data/repository'
import { MAX_PAGE_SIZE, useUpdate, useWholeCollection } from '@/data/useCollection'

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children)

/** One client for the whole test, so a mutation sees what the list cached. */
function SteadyWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children)
}

describe('useWholeCollection', () => {
  it('asks for the largest page and then every page after it, in order', async () => {
    const total = MAX_PAGE_SIZE * 2 + 7
    const all = Array.from({ length: total }, (_, i) => ({ _id: `A-${i}`, code: String(1000 + i) }))
    list.mockImplementation(async (query: { page?: number; pageSize?: number } = {}) => {
      const pageSize = query.pageSize ?? 25
      const page = query.page ?? 1
      const start = (page - 1) * pageSize
      return {
        rows: all.slice(start, start + pageSize),
        page: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      }
    })

    const { result } = renderHook(() => useWholeCollection('chartOfAccounts'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toHaveLength(total)
    expect(result.current.data?.map((row) => row._id)).toEqual(all.map((row) => row._id))
    expect(list.mock.calls.map(([q]) => (q as { page: number; pageSize: number }).page)).toEqual([1, 2, 3])
    expect(list.mock.calls.every(([q]) => (q as { pageSize: number }).pageSize === MAX_PAGE_SIZE)).toBe(true)
  })

  it('asks once for a collection the role may not read, whatever the client retries', async () => {
    list.mockReset()
    list.mockRejectedValue(new RepositoryError('forbidden', 'Forbidden', { status: 403 }))
    const client = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 1 } } })
    const { result } = renderHook(() => useWholeCollection('chartOfAccounts'), {
      wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children),
    })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(list).toHaveBeenCalledTimes(1)
  })
  /* Without the version the server takes the write as unconditional, and one
   * person's change silently replaces another's. */
  it('lets an update claim the version of a row only the whole list holds', async () => {
    list.mockReset()
    list.mockResolvedValue({
      rows: [{ _id: 'A-1', code: '1000', _version: 4 }],
      page: { page: 1, pageSize: MAX_PAGE_SIZE, total: 1, totalPages: 1 },
    })
    update.mockResolvedValue({ _id: 'A-1', code: '1000', _version: 5 })
    const { result } = renderHook(
      () => ({ rows: useWholeCollection('chartOfAccounts'), update: useUpdate('chartOfAccounts') }),
      { wrapper: SteadyWrapper() },
    )
    await waitFor(() => expect(result.current.rows.isSuccess).toBe(true))
    await act(async () => {
      await result.current.update.mutateAsync({ id: 'A-1', patch: { active: false } as never })
    })
    expect(update).toHaveBeenCalledWith('A-1', { active: false }, { version: 4 })
  })
})
