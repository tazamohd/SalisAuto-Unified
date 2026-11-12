/** The `PayoutRail` port (partner row PP-5; sibling of WF-FI-1).
 *
 *  An insurer settles with workshops in batches. Releasing a batch to a bank
 *  (a bulk-transfer file or an API) is a regulated payment rail, and nothing in
 *  this repository holds a bank agreement, a format or a credential. This port
 *  is OUR interface for "pay these beneficiaries these halalas"; the insurer
 *  portal calls it from `POST /partner/insurer/payments/batches/:id/release`.
 *
 *  **No adapter is registered.** `release` raises `GovAccessNotConfigured` and
 *  the route answers 503 with the reason in both languages. The portal's
 *  "mark as paid" is a different thing and is honest about it: a person types
 *  the bank reference of a transfer made outside the system, and the record
 *  says who recorded it. Nothing here reads a bank statement or confirms that
 *  money moved (WF-FI-1 is the open question for that).
 *
 *  Open questions are in `docs/gov-access/insurer-portal.md`. */
import { GovAccessNotConfigured } from './document-verifier'

export const PAYOUT_RAIL_INTEGRATION = 'payout_rail'
export const PAYOUT_RAIL_DOC = 'docs/gov-access/insurer-portal.md'
export const PAYOUT_RAIL_PORT = 'PayoutRail'

export const PAYOUT_RAIL_NOT_CONFIGURED_MESSAGE = {
  en: 'The batch cannot be sent to a bank from here: no payment rail is connected. Make the transfer with your bank, then record its reference.',
  ar: 'لا يمكن إرسال الدفعة إلى البنك من هنا: لا توجد قناة دفع مربوطة. نفّذ التحويل عبر البنك ثم سجّل رقمه المرجعي.',
} as const

export type PayoutRailId = 'bank_file'

export interface PayoutInstruction {
  batchNumber: string
  /** The workshop to pay, as its organization id; an adapter resolves bank details itself. */
  beneficiaryOrgId: string
  amountHalalas: number
}

export interface PayoutReceipt {
  providerReference: string
  /** ISO-8601, the moment the rail accepted the instruction. */
  acceptedAt: string
}

export interface PayoutRail {
  readonly id: PayoutRailId
  /** Throws rather than pretending to have paid when the rail cannot be reached. */
  release(instructions: readonly PayoutInstruction[]): Promise<PayoutReceipt>
}

const registry = new Map<PayoutRailId, PayoutRail>()

export function registerPayoutRail(rail: PayoutRail): void {
  registry.set(rail.id, rail)
}

export function unregisterPayoutRail(id: PayoutRailId): void {
  registry.delete(id)
}

export function payoutRailNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: PAYOUT_RAIL_INTEGRATION,
    doc: PAYOUT_RAIL_DOC,
    port: PAYOUT_RAIL_PORT,
    messageEn: PAYOUT_RAIL_NOT_CONFIGURED_MESSAGE.en,
    messageAr: PAYOUT_RAIL_NOT_CONFIGURED_MESSAGE.ar,
  })
}

export function payoutRailFor(id: PayoutRailId): PayoutRail {
  const found = registry.get(id)
  if (!found) throw payoutRailNotConfigured()
  return found
}

export function payoutRailAvailability(): { available: boolean; reason: { en: string; ar: string } | null } {
  const available = registry.has('bank_file')
  return { available, reason: available ? null : { ...PAYOUT_RAIL_NOT_CONFIGURED_MESSAGE } }
}
