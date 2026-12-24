import { useQuery } from '@tanstack/react-query'
import type { InvoiceDueDateDefault } from '@contract'
import { computeDueDate } from '@contract/payment-term'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { apiCall } from './api-call'
import { isLive } from './repository'

export interface InvoiceDueDateStart {
  /** The date to start from, `YYYY-MM-DD`: the term's while one is set, else
   *  `fallbackDays` from the workshop's today. */
  date: string
  /** The setting has not answered yet, so `date` is still the fallback. */
  loading: boolean
  /** The setting could not be read, so `date` is the fallback and the reader
   *  should check it. */
  failed: boolean
  /** The date to save for a due date nobody typed: waits for an answer still
   *  on its way instead of saving the fallback in its place. */
  settle: () => Promise<string>
}

/** Where a new invoice's due date starts, for every screen that raises one.
 *
 *  `GET /invoices/default-due-date` answers from the customer's own payment
 *  term, else the organization's default (D-002,
 *  `finance.defaultPaymentTermId`), counted from the organization's day. It
 *  needs `invoices:c` only, so a service advisor and the front desk get the
 *  same date an accountant does. With no term set, `fallbackDays` is what the
 *  screen starts from.
 *
 *  It only supplies the date: a screen applies it while the user has not typed
 *  one, and never after. */
export function useInvoiceDueDate({
  customerId,
  fallbackDays,
  enabled = true,
}: {
  customerId?: string | null
  fallbackDays: number
  enabled?: boolean
}): InvoiceDueDateStart {
  const timeZone = useWorkshopTimeZone()
  const query = useQuery({
    queryKey: ['invoice-default-due-date', customerId ?? null],
    queryFn: () =>
      apiCall<InvoiceDueDateDefault>('GET', 'invoices/default-due-date', {
        query: { customerId: customerId ?? undefined },
      }),
    enabled: enabled && isLive,
  })

  const dateFrom = (answer: InvoiceDueDateDefault | undefined): string =>
    answer?.dueDate ??
    computeDueDate(answer?.today ?? workshopToday(timeZone), {
      lines: [{ valueType: 'balance', days: fallbackDays, endOfMonth: false }],
    })

  return {
    date: dateFrom(query.data),
    loading: query.isLoading,
    failed: query.isError && query.data === undefined,
    settle: async () =>
      dateFrom(query.isLoading ? (await query.refetch({ cancelRefetch: false })).data : query.data),
  }
}
