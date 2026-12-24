/** A customer's store credit at one workshop (`drizzle/0192`).
 *
 *  The balance is a debt on the workshop's own books (account role
 *  `customerCredit`): a refund the customer chose to keep there. It is spent on
 *  that workshop's invoices, at any of its branches, or paid out. It is not
 *  shared with another workshop, earns nothing and does not expire, and no
 *  money can be paid into it.
 *
 *  Every change is a movement that names the journal entry behind it.
 *  Movements are never edited; a cash-out made by mistake is corrected by a
 *  `reversal`. Money is integer halalas, signed: credit granted is positive,
 *  credit used or paid out is negative.
 */
import { z } from 'zod'
import { halalas, nonEmpty } from '../primitives'

/** A frozen wallet keeps its balance and still receives refunds; it cannot be
 *  spent or paid out until it is unfrozen. */
export const WALLET_STATUSES = [
  { value: 'active', en: 'Active', ar: 'نشط' },
  { value: 'frozen', en: 'Frozen', ar: 'مجمّد' },
] as const
export type WalletStatus = (typeof WALLET_STATUSES)[number]['value']

/** How many movements one read of a wallet returns, newest first. */
export const WALLET_MOVEMENTS_SHOWN = 50

export const WALLET_MOVEMENT_KINDS = [
  { value: 'refund_credit', en: 'Refund kept as credit', ar: 'استرداد محفوظ كرصيد' },
  { value: 'spend', en: 'Used on an invoice', ar: 'استُخدم لسداد فاتورة' },
  { value: 'cash_out', en: 'Paid out', ar: 'صُرف للعميل' },
  { value: 'reversal', en: 'Pay-out reversed', ar: 'أُلغي الصرف' },
] as const
export type WalletMovementKind = (typeof WALLET_MOVEMENT_KINDS)[number]['value']

/** How credit can be paid out. */
export const walletCashOutMethod = z.enum(['Cash', 'Bank transfer'])
export type WalletCashOutMethod = z.infer<typeof walletCashOutMethod>

/** `POST /customers/:id/wallet/cash-out`. The date is the server's: today, in
 *  the workshop's own time zone. */
export const walletCashOutCreate = z
  .object({
    amountHalalas: halalas.refine((v) => v > 0, 'a pay-out must be greater than zero'),
    method: walletCashOutMethod,
    reference: z.string().trim().max(64).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
export type WalletCashOutCreate = z.infer<typeof walletCashOutCreate>

/** Freezing, unfreezing and reversing a pay-out each need a reason, which goes
 *  to the audit trail. */
export const walletReason = z.object({ reason: nonEmpty.max(500) }).strict()
export type WalletReason = z.infer<typeof walletReason>

export interface WalletMovementView {
  id: string
  kind: WalletMovementKind
  /** Signed: positive adds credit. */
  amountHalalas: number
  balanceAfterHalalas: number
  /** The invoice or credit note it belongs to; null for a pay-out. */
  documentCode: string | null
  /** How a pay-out was paid. */
  method: string | null
  createdAt: string
}

/** `GET /customers/:id/wallet`. A customer who never had credit reads as a
 *  zero balance with no movements. */
export interface CustomerWalletView {
  customerId: string
  /** The workshop's switch (`payments.storeCreditEnabled`). */
  enabled: boolean
  status: WalletStatus
  balanceHalalas: number
  /** Newest first, the latest page only. */
  movements: (WalletMovementView & {
    note: string | null
    /** Set on a pay-out that has been reversed. */
    reversed: boolean
  })[]
}

/** The customer's own reading (`GET /customer-app/wallet`): no staff notes. */
export interface CustomerCreditView {
  /** The workshop's switch. Off, the credit can still be paid out but not used. */
  enabled: boolean
  balanceHalalas: number
  status: WalletStatus
  movements: WalletMovementView[]
}
