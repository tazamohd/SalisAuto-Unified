/** The branch's end-of-day cash-up (Workshop Flow · finance, `drizzle/0146`).
 *
 *  One record per branch per business day. The expected totals are never sent
 *  by a client: `GET /daily-close` sums the day's `payments` for the branch by
 *  `paid_on` and tender, and `POST /daily-close` sums them again inside the
 *  transaction that writes the record, so the figure a cashier counted against
 *  is the server's. The cashier sends only what is in the drawer.
 *
 *  A closed day is final — a second close, or a recount of a closed day, is a
 *  409. A correction after close is a new journal entry in the ledger, not an
 *  edit of the cash-up the branch signed off. Money is integer halalas
 *  throughout; the variance is the only signed figure (`counted − expected`:
 *  negative is a shortfall). */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime } from '../primitives'
import { settlementMethod, type SettlementMethod } from './payment'

export const dailyCloseStatus = z.enum(['open', 'closed'])
export type DailyCloseStatus = z.infer<typeof dailyCloseStatus>

/** A day is counted as often as needed while open, and closed once. There is no
 *  reopening: a closed day is the record of what was in the drawer. */
export const DAILY_CLOSE_STATUS_TRANSITIONS: Readonly<Record<DailyCloseStatus, readonly DailyCloseStatus[]>> = {
  open: ['closed'],
  closed: [],
}

/** Which drawer a tender lands in. A cheque is neither cash in the till nor a
 *  card or transfer settlement, so it is reported apart; store credit is not
 *  money received at all and has a line of its own. Neither is ever folded
 *  into the counted cash. */
export type DailyCloseBucket = 'cash' | 'card' | 'transfer' | 'storeCredit' | 'other'

export const DAILY_CLOSE_BUCKET: Readonly<Record<SettlementMethod, DailyCloseBucket>> = {
  Cash: 'cash',
  Mada: 'card',
  Visa: 'card',
  Mastercard: 'card',
  'Bank transfer': 'transfer',
  'Bank Transfer': 'transfer',
  Cheque: 'other',
  Credit: 'other',
  'Store credit': 'storeCredit',
}

/** The bucket for a stored `payments.method`. The column is free text in the
 *  database (older rows predate the enum), so an unknown tender is `other`
 *  rather than being guessed into the cash drawer. */
export function dailyCloseBucketOf(method: string): DailyCloseBucket {
  const parsed = settlementMethod.safeParse(method)
  return parsed.success ? DAILY_CLOSE_BUCKET[parsed.data] : 'other'
}

/** What the day's payments add up to, per bucket. */
export const dailyCloseExpected = z.object({
  cashHalalas: z.number().int(),
  cardHalalas: z.number().int(),
  transferHalalas: z.number().int(),
  otherHalalas: z.number().int(),
  /** Store credit used on the day less refunds kept as credit. No money moved,
   *  so it is in none of the figures above. A cash-out of credit is money, and
   *  is taken off the tender it was paid in. */
  storeCreditHalalas: z.number().int(),
  /** Distinct invoices that took a payment on the day at this branch. */
  invoiceCount: z.number().int().min(0),
  paymentCount: z.number().int().min(0),
})
export type DailyCloseExpected = z.infer<typeof dailyCloseExpected>

/** Output only, so ids are plain strings: seeded and imported rows predate the
 *  ULID alphabet check, and a read must not refuse a record it can show. */
export const dailyCloseRow = z.object({
  id: z.string(),
  orgId: z.string(),
  branchId: z.string(),
  businessDate: isoDate,
  openedBy: z.string().nullable(),
  closedBy: z.string().nullable(),
  /** Frozen at the last save; a closed row keeps what was expected at close. */
  expectedCashHalalas: z.number().int(),
  countedCashHalalas: z.number().int().min(0).nullable(),
  /** `counted − expected`, signed. Null until a count is recorded. */
  varianceHalalas: z.number().int().nullable(),
  cardTotalHalalas: z.number().int(),
  transferTotalHalalas: z.number().int(),
  invoiceCount: z.number().int().min(0),
  status: dailyCloseStatus,
  note: z.string().nullable(),
  closedAt: isoDateTime.nullable(),
  version: z.number().int(),
})
export type DailyCloseRow = z.infer<typeof dailyCloseRow>

/** `GET /daily-close?date=` — the live expected totals and the record, if any. */
export const dailyCloseView = z.object({
  businessDate: isoDate,
  branchId: z.string(),
  expected: dailyCloseExpected,
  close: dailyCloseRow.nullable(),
})
export type DailyCloseView = z.infer<typeof dailyCloseView>

const note = z.string().trim().max(500)

/** Opens the day's record, optionally with a provisional count. Saving again
 *  while the day is open replaces the count and refreshes the expected
 *  totals; nothing is final until the close. */
export const dailyCloseCreate = z.object({
  action: z.literal('open'),
  businessDate: isoDate,
  countedCashHalalas: halalas.optional(),
  note: note.optional(),
})

/** Closes the day. The count is required, and a non-zero variance needs a
 *  note: a shortfall or overage nobody explained is the thing a cash-up
 *  exists to stop. */
export const dailyCloseClose = z.object({
  action: z.literal('close'),
  businessDate: isoDate,
  countedCashHalalas: halalas,
  note: note.optional(),
})

export const dailyCloseBody = z.discriminatedUnion('action', [dailyCloseCreate, dailyCloseClose])
export type DailyCloseCreate = z.infer<typeof dailyCloseCreate>
export type DailyCloseClose = z.infer<typeof dailyCloseClose>
export type DailyCloseBody = z.infer<typeof dailyCloseBody>
