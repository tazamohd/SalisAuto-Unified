import { useQuery } from '@tanstack/react-query'
import { portalApi, type CustomerSummary } from '@/data/repository/apis-finance-portal'

/** The signed-in customer's outstanding balance in halalas, as the server sums
 *  it over their own invoices (`GET /portal/customer/summary`, `r_self`) —
 *  never added up from one page of rows in the browser.
 *
 *  `undefined` while loading, in a build with no API, or when the caller is
 *  not a customer the summary answers for; the screen then shows its "not
 *  known" mark rather than a 0.00 that would read as "nothing owed". Shares
 *  the dashboard's query key, so the two screens read one cached answer. */
export function useCustomerOutstanding(): number | undefined {
  const summary = useQuery<CustomerSummary>({
    queryKey: ['portal', 'customer', 'summary'],
    queryFn: () => portalApi!.customerSummary(),
    enabled: portalApi !== null,
    retry: false,
  })
  return summary.data?.counts.outstandingHalalas
}
