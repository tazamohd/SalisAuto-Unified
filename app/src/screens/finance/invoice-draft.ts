/** Pure helpers of the invoice draft screen (`InvoiceCreate.tsx`), out of the
 *  component file: how a typed line becomes the API's line input, the default
 *  due date on the workshop's calendar, how the picked customer resolves to a
 *  server id, and whether the server's pricing drifted from the preview's. */
import type { InvoiceLineInput, InvoiceResult } from './api'
import { toHalalas } from './money'
import { riyadhDateInDays } from '@/lib/riyadhDate'
import type { DraftLine } from './InvoiceCreate'

export function toLineInput(line: DraftLine, defaultTaxId: string): InvoiceLineInput {
  const taxId = line.taxId || defaultTaxId
  return {
    description: line.desc.trim(),
    kind: line.kind,
    qty: Number(line.qty),
    unitPriceHalalas: Math.max(0, toHalalas(line.unit) ?? 0),
    ...(line.partSku.trim() ? { partSku: line.partSku.trim() } : {}),
    ...(taxId ? { taxId } : {}),
    ...(line.incomeAccountId ? { incomeAccountId: line.incomeAccountId } : {}),
  }
}

/** ISO date `days` from today on the workshop's calendar (Asia/Riyadh), for
 *  the default payment term. The UTC date lags Riyadh's until 03:00, so the
 *  old UTC arithmetic put the due date a day early in that window. */
export function dueInDays(days: number): string {
  return riyadhDateInDays(days)
}

/** The customer's server id, when the register knows one. Without it the API
 *  still takes the name — an invoice to a walk-in is a real invoice.
 *
 *  The suggestion the user chose wins, as long as the field still carries that
 *  customer's name; otherwise an exact name match among the server's current
 *  matches for the typed name. */
export function customerIdFor(
  picked: { name: string; id: string } | null,
  customers: readonly { name: string; _id?: string }[],
  name: string
): { customerId?: string } {
  if (picked && picked.name === name.trim()) return { customerId: picked.id }
  const match = customers.find((customer) => customer.name === name.trim())
  return match?._id ? { customerId: match._id } : {}
}

/** True when the server's pricing differs from the preview's. */
export function drift(
  saved: InvoiceResult,
  provisional: { subtotalHalalas: number; taxHalalas: number; totalHalalas: number }
): boolean {
  return (
    typeof saved.totalHalalas === 'number' &&
    (saved.subtotalHalalas !== provisional.subtotalHalalas ||
      saved.taxHalalas !== provisional.taxHalalas ||
      saved.totalHalalas !== provisional.totalHalalas)
  )
}
