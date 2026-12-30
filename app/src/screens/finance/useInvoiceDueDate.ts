import { useEffect, useState, type MutableRefObject } from 'react'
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

/** Days until an invoice falls due when neither the customer nor the
 *  organization has set a payment term. */
export const DAYS_WITHOUT_A_TERM = 30

export interface InvoiceDueDate {
  loading: boolean
  /** The default could not be read, so the person has to give the date. */
  failed: boolean
  /** What the due-date field shows until a date is typed; '' while the answer
   *  is on its way and when the read failed. */
  value: string
}

/** The due date a new invoice starts with: the one the customer's own
 *  payment term sets, else the organization's default term (D-002), else
 *  `fallbackDays` after the workshop's today.
 *
 *  Each customer is a question of its own: while one is being read the answer
 *  is `loading`, never the previous customer's date.
 *
 *  A failed read is not "no term set". It answers an empty date, so nobody
 *  sends a customer an invoice due on a day the organization did not choose. */
export function useInvoiceDueDate(fallbackDays: number, customerId?: string | null): InvoiceDueDate {
  const { can } = useSession()
  const query = useQuery({
    queryKey: ['invoice-default-due-date', customerId ?? null],
    queryFn: () => invoiceDueDefaultApi!.read(customerId ?? undefined),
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

/** The due date of the Create Invoice draft. The form holds null until a date is
 *  typed; until then the date follows the customer the draft would be saved
 *  with, without ever counting as an edit.
 *
 *  `automatic` receives the date as last rendered, for the form's schema to
 *  read at submit: the form exists before the customer, whose name it holds. */
export function useDraftDueDate(
  form: { values: { dueDate: string | null }; setValue: (name: 'dueDate', value: null) => void },
  automatic: MutableRefObject<string>,
  fallbackDays: number,
  customerId?: string | null,
) {
  const due = useInvoiceDueDate(fallbackDays, customerId)
  automatic.current = due.value
  const typed = form.values.dueDate
  const untyped = typed === null

  /* A date that arrives after "Give a due date." answers that message. */
  const { setValue } = form
  useEffect(() => {
    if (untyped && due.value) setValue('dueDate', null)
  }, [untyped, due.value, setValue])

  /* Only the first read holds the form back. After that it stays on screen, so
   * a later one (another customer, a refetch) loses nothing that was typed. */
  const [opened, setOpened] = useState(false)
  if (!opened && !due.loading) setOpened(true)

  return {
    opened,
    shown: typed ?? due.value,
    /** This customer's date is still on its way: nothing may be saved yet. */
    awaiting: untyped && due.loading,
    failed: untyped && due.failed,
  }
}
