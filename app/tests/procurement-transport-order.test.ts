import { describe, expect, it, vi } from 'vitest'

/** The purchase-order list the approval and receiving panel reads.
 *
 *  The collection's default order is `createdAt:asc` (`server/src/registry.ts`),
 *  and the panel reads one page of 200. With more orders than that, a draft
 *  raised today never reached the panel, so nobody could approve or receive
 *  it from the screen. The transport asks for the newest first. */

const list = vi.hoisted(() => vi.fn(async () => ({ rows: [], page: { page: 1, pageSize: 200, total: 0 } })))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    procurement: {},
    repository: { ...actual.repository, purchaseOrders: { list } },
  }
})

describe('procurement transport — purchase orders', () => {
  it('lists the newest orders first, one page of 200', async () => {
    const { procurementApi } = await import('@/screens/network/procurement/transport')
    const api = procurementApi()
    expect(api).not.toBeNull()
    await api!.listPurchaseOrders()
    expect(list).toHaveBeenCalledWith({ pageSize: 200, sort: 'createdAt:desc' })
  })
})
