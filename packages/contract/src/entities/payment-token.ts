/** Saved payment methods for the customer app wallet (BLK-013) — as opaque
 *  provider token references and nothing else.
 *
 *  **What is never accepted, stored or served:** a card number (PAN), a CVV/CVC,
 *  an expiry date or a cardholder name. Card data is entered into the payment
 *  provider's own hosted field and goes from the customer's device to the
 *  provider; what reaches this API is the one-time `sessionToken` the provider
 *  hands back, which the server exchanges for a durable token reference. That
 *  keeps every SALIS AUTO server out of PCI DSS cardholder-data scope, which is
 *  the only defensible place for a workshop system to be.
 *
 *  Brand and last four digits are displayed, but only as the tokeniser reports
 *  them. There is no field for a customer to type either one, so a "Visa ····
 *  4242" on the screen is always the provider's statement about the card, never
 *  the customer's.
 *
 *  `containsPanLikeDigits` is the belt to that braces: every free-text value on
 *  this path — the session token, the label, whatever the tokeniser returns — is
 *  refused if it carries a run of 12 or more digits (the shortest PAN length,
 *  allowing the spaces and dashes people type between groups). The database
 *  enforces the same rule with a CHECK (`drizzle/0045_customer_app.sql`), so a
 *  code path that forgot to call this still cannot write one.
 */
import { z } from 'zod'

/** 12+ digits, each optionally followed by one space or dash — `4111 1111 1111
 *  1111`, `4111-1111-1111-1111` and `4111111111111111` all match. The database
 *  CHECK uses the same pattern (`([0-9][ -]?){12,}`). */
export const PAN_LIKE_DIGIT_RUN = /(?:[0-9][ -]?){12,}/

export function containsPanLikeDigits(value: string): boolean {
  return PAN_LIKE_DIGIT_RUN.test(value)
}

/** Body keys that mean the client tried to send card data. Refused by name —
 *  before schema validation — so the error says what was wrong ("card data is
 *  never accepted") rather than a generic unknown-key message, and so the value
 *  is never echoed back in a validation error. Compared case-insensitively with
 *  `_` and `-` removed. */
export const CARD_DATA_KEYS = [
  'pan',
  'card',
  'cardnumber',
  'number',
  'ccnumber',
  'cvv',
  'cvc',
  'cvv2',
  'securitycode',
  'expiry',
  'expiration',
  'expirydate',
  'exp',
  'expmonth',
  'expyear',
  'cardholder',
  'cardholdername',
  'holdername',
  'nameoncard',
] as const

export function cardDataKeysIn(body: unknown): string[] {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return []
  const banned = new Set<string>(CARD_DATA_KEYS)
  return Object.keys(body as Record<string, unknown>).filter((key) =>
    banned.has(key.toLowerCase().replace(/[_-]/g, '')),
  )
}

/** `POST /customer-app/wallet/tokens` — attach the token a provider's hosted
 *  field returned. Strict: any key beyond these two is refused. */
export const paymentTokenAttach = z
  .object({
    /** The provider's one-time session token for the card the customer just
     *  entered in the provider's own field. Opaque; never a card number. */
    sessionToken: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((v) => !containsPanLikeDigits(v), 'the session token must not contain a card number'),
    /** The customer's own name for the card ("Work card"). */
    label: z
      .string()
      .trim()
      .max(60)
      .refine((v) => !containsPanLikeDigits(v), 'the label must not contain a card number')
      .optional(),
  })
  .strict()
export type PaymentTokenAttach = z.infer<typeof paymentTokenAttach>

export const paymentTokenStatus = z.enum(['active', 'removed'])
export type PaymentTokenStatus = z.infer<typeof paymentTokenStatus>

/** A removed card is gone: the customer adds it again as a new token. */
export const PAYMENT_TOKEN_STATUS_TRANSITIONS: Readonly<Record<PaymentTokenStatus, readonly PaymentTokenStatus[]>> = {
  active: ['removed'],
  removed: [],
}

/** A saved method as the customer's own app receives it. The provider's token
 *  reference is deliberately absent: the customer's device has no use for it,
 *  and a value that is never served cannot leak from a screen. */
export interface PaymentMethodView {
  id: string
  provider: string
  /** As reported by the tokeniser, or null when it reported none. */
  brand: string | null
  last4: string | null
  label: string | null
  status: PaymentTokenStatus
  /** True when the reference came from the mock tokeniser, not a provider. */
  mock: boolean
  createdAt: string
}
