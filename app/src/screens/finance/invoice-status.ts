import type { InvoiceStatus } from '@contract'

/** Every invoice status the contract defines (`invoiceStatus`) → its label,
 *  an English source string for `t()`.
 *
 *  Spelled out per status rather than built from the value, so each label is a
 *  dictionary key with its own Arabic and a raw server value is never passed
 *  to `t()`. */
export const INVOICE_STATUS_LABEL: Readonly<Record<InvoiceStatus, string>> = {
  draft: 'Draft',
  pending_clearance: 'Pending clearance',
  rejected: 'Rejected',
  unpaid: 'Unpaid',
  partial: 'Partial',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
  credited: 'Credited',
}

/** The label for a status as the server sent it. An empty or unrecognised
 *  value reads as "Unknown status" — never the raw string, which has no Arabic. */
export function invoiceStatusLabel(status: string | null | undefined): string {
  if (status && Object.hasOwn(INVOICE_STATUS_LABEL, status)) return INVOICE_STATUS_LABEL[status as InvoiceStatus]
  return 'Unknown status'
}
