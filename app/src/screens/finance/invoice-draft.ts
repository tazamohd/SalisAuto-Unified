import { z } from 'zod'
import type { InvoiceLineInput } from './api'
import { toHalalas } from './money'

/* The invoice draft `InvoiceCreate` edits: its lines, their checks, and how
 * they and the customer become what the API takes. */

/** A line as the editor holds it: money as the user typed it, converted to
 *  halalas only at the boundary. */
export interface DraftLine {
  key: number
  desc: string
  kind: InvoiceLineInput['kind']
  qty: string
  unit: string
  partSku: string
  /** An `account_taxes` id; empty means the organization's default sale tax. */
  taxId: string
  /** An income account overriding the line kind's default; empty means the default. */
  incomeAccountId: string
}

export function blankLine(key: number): DraftLine {
  return { key, desc: '', kind: 'part', qty: '1', unit: '', partSku: '', taxId: '', incomeAccountId: '' }
}

export const lineSchema = z
  .object({
    key: z.number(),
    desc: z.string(),
    kind: z.enum(['part', 'labour', 'fee']),
    qty: z.string(),
    unit: z.string(),
    partSku: z.string(),
    taxId: z.string(),
    incomeAccountId: z.string(),
  })
  .superRefine((line, ctx) => {
    if (!line.desc.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Every line needs a description.' })
    }
    const qty = Number(line.qty)
    if (!Number.isFinite(qty) || qty <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Every line needs a quantity above zero.' })
    }
    const unit = toHalalas(line.unit)
    if (unit === null || unit < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Every line needs a unit price of zero or more.' })
    }
  })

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
