import { useQuery } from '@tanstack/react-query'
import { invoiceDueDefaultApi } from '@/data/repository'
import { workshopToday } from '@/lib/workshopTimeZone'
import { useSession } from '@/providers/SessionProvider'

/** `YYYY-MM-DD`, `days` after another. Calendar arithmetic in UTC, so no
 *  browser zone or clock change can move the day. */
function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export interface InvoiceDueDate {
  loading: boolean
  /** The default could not be read, so the person has to give the date. */
  failed: boolean
  /** What the due-date field opens with; '' when the read failed. */
  value: string
}

/** The due date a new invoice opens with: the one the organization's default
 *  payment term sets (D-002), else `fallbackDays` after the workshop's today.
 *
 *  A failed read is not "no term set". It answers an empty date, so nobody
 *  sends a customer an invoice due on a day the organization did not choose. */
export function useInvoiceDueDate(fallbackDays: number): InvoiceDueDate {
  const { can } = useSession()
  const query = useQuery({
    queryKey: ['invoice-default-due-date'],
    queryFn: () => invoiceDueDefaultApi!.read(),
    enabled: invoiceDueDefaultApi !== null && can('invoices', 'c'),
    /* Always asked afresh: the answer changes at midnight and whenever the
     * setting does, and a cached one would date an invoice by yesterday. */
    staleTime: 0,
    gcTime: 0,
    /* A person is waiting on the form; they can give the date themselves. */
    retry: false,
    /* Offline, the default mode pauses the read instead of failing it, which
     * would look like "no term set". */
    networkMode: 'always',
  })
  if (query.isLoading) return { loading: true, failed: false, value: '' }
  if (query.isError && !query.data) return { loading: false, failed: true, value: '' }
  const today = query.data?.invoiceDate ?? workshopToday()
  return { loading: false, failed: false, value: query.data?.dueDate ?? addDays(today, fallbackDays) }
}
