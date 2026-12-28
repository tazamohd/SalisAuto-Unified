import type { PurchaseOrderRow } from '@/data/repository'
import type { useSession } from '@/providers/SessionProvider'

type Can = ReturnType<typeof useSession>['can']
type OrderStatus = PurchaseOrderRow['status']

/** The order statuses the receiving route accepts a receipt against. A draft
 *  is not yet approved and a closed order is finished. */
export const RECEIVABLE_ORDER_STATUSES: readonly OrderStatus[] = ['approved', 'sent', 'receiving', 'received']

/** Who may book goods in: the same two grants the receiving route accepts. */
export function canReceiveGoods(can: Can): boolean {
  return can('procurement', 'e') || can('receiving', 'e')
}

/** Whether to offer "Receive" on an order: it can be received against, and
 *  this role may do it. The server checks both again. */
export function mayReceiveGoods(status: OrderStatus, can: Can): boolean {
  return RECEIVABLE_ORDER_STATUSES.includes(status) && canReceiveGoods(can)
}

export function goodsReceiptPath(orderCode: string): string {
  return `/goods-receipt/${encodeURIComponent(orderCode)}`
}
