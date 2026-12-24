import { useQuery, type QueryClient } from '@tanstack/react-query'
import { customerCreditApi, customerCreditKey, type CustomerWalletView } from '@/data/repository/apis-customer-wallet'
import { isLive } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'

/** A customer's store credit, for the staff screens. Idle without a customer
 *  record, without the live API, or while `enabled` is false. */
export function useCustomerCredit(customerId: string | null | undefined, enabled = true) {
  return useQuery<CustomerWalletView>({
    queryKey: customerCreditKey(customerId ?? ''),
    queryFn: () => customerCreditApi!.get(customerId!),
    enabled: Boolean(customerCreditApi && customerId && enabled),
    retry: false,
  })
}

/** Re-reads everything a store-credit write may have changed. Called after a
 *  failure too: a lost reply can hide a write that went through. */
export function refreshCredit(client: QueryClient, customerId: string): void {
  for (const queryKey of [customerCreditKey(customerId), queryKeys.all('accountPayments'), ['daily-close']]) {
    void client.invalidateQueries({ queryKey })
  }
}

/** Why there is no credit to offer, as a catalogue key; null when there is. */
export function creditUnavailableReason(
  credit: Pick<ReturnType<typeof useCustomerCredit>, 'data' | 'isLoading' | 'isError'>,
  customerId: string | null | undefined,
  maySee: boolean,
): string | null {
  if (!isLive) return "Payments are recorded on the workshop's server, which this build is not connected to."
  if (!customerId) return 'This invoice is not linked to a customer record, so it has no store credit.'
  if (!maySee) return 'Your role cannot see store credit.'
  if (credit.isLoading) return 'Loading...'
  if (!credit.data) return 'Store credit could not be read. Reload the page to try again.'
  if (credit.data.balanceHalalas <= 0) return 'This customer has no store credit to use on this invoice.'
  if (!credit.data.enabled) return 'Store credit is switched off for this workshop. What is already owed can still be paid out.'
  if (credit.data.status === 'frozen') return "This customer's store credit is frozen."
  return null
}

/** What this customer can spend now, in halalas: 0 when the workshop's switch
 *  is off, the credit is frozen, or it could not be read. */
export function spendableCredit(view: CustomerWalletView | undefined): number {
  return view?.enabled && view.status === 'active' ? view.balanceHalalas : 0
}
