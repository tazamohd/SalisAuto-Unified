import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BULK_MAX_IDS } from '@contract'
import { repository, RepositoryError } from '@/data/repository'
import { useBulk } from '@/data/useCollection'
import { useClampedPage } from '@/lib/useClampedPage'

/** The API takes at most `BULK_MAX_IDS` ids per bulk request and refuses a
 *  larger one outright, so "mark all read" over a bigger backlog changed
 *  nothing. `useBulk` now sends consecutive batches. */

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

const ids = (count: number) => Array.from({ length: count }, (_, i) => `N${i}`)

afterEach(() => vi.restoreAllMocks())

describe('useBulk — batches past the API limit', () => {
  it('splits 450 ids into requests of at most the limit, in order, and returns every row', async () => {
    const bulkUpdate = vi
      .spyOn(repository.notifications, 'bulkUpdate')
      .mockImplementation(async (batch) => batch.map((_id) => ({ _id }) as never))
    const { result } = renderHook(() => useBulk('notifications'), { wrapper })

    let rows: unknown
    await act(async () => {
      rows = await result.current.mutateAsync({ kind: 'update', ids: ids(450), patch: { read: true } as never })
    })

    expect(bulkUpdate.mock.calls.map(([batch]) => batch.length)).toEqual([BULK_MAX_IDS, BULK_MAX_IDS, 50])
    expect(bulkUpdate.mock.calls.flatMap(([batch]) => [...batch])).toEqual(ids(450))
    expect(rows).toHaveLength(450)
  })

  it('sends a selection within the limit as one request', async () => {
    const bulkDelete = vi.spyOn(repository.notifications, 'bulkDelete').mockResolvedValue()
    const { result } = renderHook(() => useBulk('notifications'), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ kind: 'delete', ids: ids(3) })
    })

    expect(bulkDelete).toHaveBeenCalledTimes(1)
  })

  it('fails as a whole when a later batch is refused', async () => {
    vi.spyOn(repository.notifications, 'bulkUpdate')
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new RepositoryError('network', 'Connection lost.'))
    const { result } = renderHook(() => useBulk('notifications'), { wrapper })

    await act(async () => {
      await expect(
        result.current.mutateAsync({ kind: 'update', ids: ids(BULK_MAX_IDS + 1), patch: { read: true } as never }),
      ).rejects.toThrow('Connection lost.')
    })
  })
})

describe('useClampedPage — a pager does not strand the reader on an emptied page', () => {
  const read = (rows: number, total: number, isPlaceholderData = false) => ({
    data: { rows: Array.from({ length: rows }), page: { total } },
    isPlaceholderData,
  })

  it('steps back to the last page once the current one comes back empty', async () => {
    const setPage = vi.fn()
    renderHook(() => useClampedPage(read(0, 25), 2, 25, setPage))
    await waitFor(() => expect(setPage).toHaveBeenCalledWith(1))
  })

  it('leaves a page that still has rows, or a kept previous page, alone', () => {
    const setPage = vi.fn()
    renderHook(() => useClampedPage(read(1, 26), 2, 25, setPage))
    renderHook(() => useClampedPage(read(0, 25, true), 2, 25, setPage))
    expect(setPage).not.toHaveBeenCalled()
  })
})
