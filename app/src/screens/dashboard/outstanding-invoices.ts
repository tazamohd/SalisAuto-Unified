import { INVOICE_PAYABLE_STATUSES, type InvoiceStatus } from '@contract'
import { isInvoiceOverdue } from '@contract/rules/overdue'
import { useCollection } from '@/data/useCollection'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'

type InvoiceRow = NonNullable<ReturnType<typeof useCollection<'invoices'>>['data']>[number]

/** The due date as a calendar day. A live row carries it; a fixture row holds
 *  only the design's display string. */
const dueDateOf = (invoice: InvoiceRow) => (invoice as { dueDate?: string | null }).dueDate ?? null

type InvoiceRead = Pick<
  ReturnType<typeof useCollection<'invoices'>>,
  'data' | 'isLoading' | 'isError' | 'error' | 'refetch'
>

/** The query for one payable status, the earliest due date first. */
export const owedQuery = (status: InvoiceStatus, limit: number) => ({
  pageSize: limit,
  filter: { status },
  sort: 'dueDate:asc',
})

/** The invoices still owed, the longest overdue first, up to `limit` of them,
 *  from one `owedQuery` read per payable status.
 *
 *  The list used to be the first page of every invoice with the paid ones
 *  thrown away, so a workshop whose newest page was all paid read «nothing
 *  outstanding» under a count that said otherwise. The first `limit` of each
 *  status, merged by due date, is exactly the first `limit` of them all. */
export function mergeOwed(reads: readonly InvoiceRead[], limit: number) {
  /* An invoice whose status changed between two reads can arrive in both. */
  const byId = new Map<string, InvoiceRow>()
  for (const row of reads.flatMap((read) => read.data ?? [])) {
    if ((INVOICE_PAYABLE_STATUSES as readonly string[]).includes(row.status)) byId.set(row.id, row)
  }
  const rows = [...byId.values()]
    .sort((a, b) => (dueDateOf(a) ?? '9999').localeCompare(dueDateOf(b) ?? '9999'))
    .slice(0, limit)

  const failed = reads.find((read) => read.isError)
  return {
    rows,
    isLoading: reads.some((read) => read.isLoading),
    isError: failed !== undefined,
    error: failed?.error,
    refetch: () => {
      for (const read of reads) void read.refetch()
    },
  }
}

/** Whether an invoice is late: the server's own answer on the row (`overdue`),
 *  else the same shared rule on the workshop's day. A row with no due date falls back to its stored status. */
export function useIsLate(): (invoice: InvoiceRow) => boolean {
  const today = workshopToday(useWorkshopTimeZone())
  return (invoice) => {
    const served = (invoice as { overdue?: boolean }).overdue
    if (served !== undefined) return served
    const dueDate = dueDateOf(invoice)
    return dueDate ? isInvoiceOverdue({ dueDate, status: invoice.status, today }) : invoice.status === 'overdue'
  }
}
