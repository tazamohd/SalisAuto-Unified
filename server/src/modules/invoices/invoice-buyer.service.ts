/** The buyer details a new invoice starts with: the billed customer's VAT number
 *  and national address, from its partner record (ZATCA-2).
 *
 *  An invoice with a buyer VAT number is a standard one, and ZATCA mode refuses
 *  to issue a standard invoice without the buyer's address. The partner stores
 *  both. As with the due date (`invoice-due-default.service.ts`), whoever raises
 *  the invoice gets only the answer and needs no accounting grant. */
import { buyerAddress, type BuyerAddress, type InvoiceBuyerDefault } from '@salis/contract'
import type { Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import * as repo from './invoices.repository'

const text = (...values: (string | null)[]): string | null => values.map((v) => v?.trim()).find(Boolean) ?? null

/** What the customer's partner holds, part by part; a part recorded only in
 *  Arabic is given in Arabic. */
async function buyerOf(tx: Tx, orgId: string, customerId: string): Promise<InvoiceBuyerDefault> {
  const row = await repo.findCustomerRegistration(tx, orgId, customerId)
  return {
    buyerVatNumber: text(row?.vatNumber ?? null),
    street: text(row?.street ?? null, row?.streetAr ?? null),
    buildingNumber: text(row?.buildingNumber ?? null),
    district: text(row?.district ?? null, row?.districtAr ?? null),
    city: text(row?.city ?? null, row?.cityAr ?? null),
    postalCode: text(row?.postalCode ?? null),
    additionalNumber: text(row?.additionalNumber ?? null),
  }
}

/** For the invoice form. A customer this caller cannot see is a 404. */
export async function buyerDefault(tx: Tx, orgId: string, customerId: string): Promise<InvoiceBuyerDefault> {
  if (!(await repo.customerExists(tx, orgId, customerId))) throw notFound('Customer')
  return buyerOf(tx, orgId, customerId)
}

export interface BuyerDetails {
  buyerVatNumber: string | null
  buyerAddress: BuyerAddress | null
}

/** The buyer an invoice is saved with.
 *
 *  What the caller sent wins, and a `null` counts as sent: it says the invoice
 *  has no such detail. Only when neither was sent are both taken from the
 *  customer. The two go together, so a typed VAT number never picks up another
 *  company's address. A customer with no VAT number adds nothing, and the
 *  address is taken only when every required part is there. */
export async function resolveBuyer(
  tx: Tx,
  orgId: string,
  sent: { buyerVatNumber?: string | null; buyerAddress?: BuyerAddress | null },
  customerId: string | null,
): Promise<BuyerDetails> {
  if (sent.buyerVatNumber !== undefined || sent.buyerAddress !== undefined || !customerId) {
    return { buyerVatNumber: sent.buyerVatNumber ?? null, buyerAddress: sent.buyerAddress ?? null }
  }
  const { buyerVatNumber, ...parts } = await buyerOf(tx, orgId, customerId)
  if (!buyerVatNumber) return { buyerVatNumber: null, buyerAddress: null }
  return { buyerVatNumber, buyerAddress: buyerAddress.safeParse(parts).data ?? null }
}
