import type { Action } from '@/data/types'
import type { PayablesSummary, SupplierBillRow } from '@/data/repository'

type Can = (module: string, action: Action) => boolean

/** Which actions a role holds on one supplier bill, each on its own right and
 *  each the right the server checks (`server/src/routes/payables.ts`):
 *
 *   - post a draft: `accounting:a`
 *   - void a draft: `accounting:e`; void a posted bill: `accounting:a`
 *   - record a payment: the server's own `authority.canPay`
 *
 *  Holding the right only decides whether the action is offered. The approval
 *  ceiling and the purchase-order match may still disable it, and the server
 *  still refuses the person who recorded or edited the bill.
 *
 *  `authority` is absent before the payables summary arrives and on a build
 *  with no server; the payment right is then read from the same three grants
 *  the server composes `canPay` from. */
export function supplierBillRights(
  can: Can,
  bill: Pick<SupplierBillRow, 'status'>,
  authority?: PayablesSummary['authority'],
): { post: boolean; void: boolean; pay: boolean; any: boolean } {
  const post = bill.status === 'draft' && can('accounting', 'a')
  const mayVoid =
    (bill.status === 'draft' && can('accounting', 'e')) || (bill.status === 'posted' && can('accounting', 'a'))
  const canPay = authority?.canPay ?? (can('payments', 'c') && can('accounting', 'v') && can('approvals', 'a'))
  const pay = (bill.status === 'posted' || bill.status === 'partially_paid') && canPay
  return { post, void: mayVoid, pay, any: post || mayVoid || pay }
}
