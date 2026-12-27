import { StatusChip } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isInvoiceOverdue } from '@contract/rules/overdue'

/** What the one overdue rule reads off an invoice row. `dueDate` is the plain
 *  calendar day the server sends; a fixture row carries only the display string
 *  `due`, and a question cannot be asked of that. */
export interface OverdueSubject {
  status: string
  dueDate?: string | null
}

/** Whether this invoice is late on `today`, the workshop's own day.
 *
 *  The shared rule (`packages/contract/src/rules/overdue.ts`), asked about this
 *  row: the due date has passed and the money can still be paid. The stored
 *  `overdue` status is a snapshot only an ageing job writes, and no route
 *  performs one, so an invoice that passed its due date last night is still
 *  `unpaid`. A row with no due date falls back to its stored status. */
export function invoiceIsLate(invoice: unknown, today: string): boolean {
  const { status, dueDate } = invoice as OverdueSubject
  return isInvoiceOverdue({ dueDate, status, today })
}

/** The Overdue chip, drawn beside an invoice's own status.
 *
 *  An invoice whose status is `overdue` already wears the word, so this draws
 *  nothing for it: two chips saying the same thing would be noise. */
export function InvoiceOverdueChip({ invoice, today }: { invoice: unknown; today: string }) {
  const { t } = usePreferences()
  if ((invoice as OverdueSubject).status === 'overdue' || !invoiceIsLate(invoice, today)) return null
  return <StatusChip tone="attention">{t('Overdue')}</StatusChip>
}
