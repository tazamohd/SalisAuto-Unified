import { useQuery } from '@tanstack/react-query'
import { AppSection } from '@/components/shell/CustomerAppShell'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Money } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/DataTable'
import { Loading, ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerLoansApi } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { formatDate } from '@/lib/format'
import { AppNote, LiveOnlyNotice, failureText } from './bits'

/** The customer's own finance contracts — `GET /customer-app/loans`.
 *
 *  Real endpoint: the borrower's own contracts, narrowed to them by the
 *  server. It used to read the staff `loanContracts` collection, which is
 *  gated on the `accounting` RBAC module and has no `customer` entry at all,
 *  so every real customer session answered 403 and the screen showed an error
 *  instead of their contracts. Nothing is filtered by identity in the browser:
 *  the server's answer is the answer.
 *
 *  No "Apply for Finance" button. It navigated to this same route, and there
 *  is nothing to route it to: no finance application exists anywhere — no
 *  endpoint, no table, and no `loans` module in the RBAC enum (F-034). An
 *  apply button would be a control over a capability the system does not
 *  have. */
export function CustomerAppLoans() {
  const { t, language } = usePreferences()
  const query = useQuery({
    queryKey: ['customer-app', 'loans'],
    queryFn: () => customerLoansApi!.list(),
    enabled: customerLoansApi !== null,
  })

  const note = (
    <AppNote>
      {t('Finance is arranged with the workshop or a lender. Applications are not taken in this app.')}
    </AppNote>
  )

  if (customerLoansApi === null) {
    return (
      <>
        <AppSection title={t('Loans')} />
        <LiveOnlyNotice endpoint="customer-app/loans" />
        {note}
      </>
    )
  }
  if (query.isLoading) return <Loading label="Loading..." />
  if (query.isError || !query.data) {
    return (
      <>
        <AppSection title={t('Loans')} />
        <ErrorState description={failureText(query.error, t)} onRetry={() => void query.refetch()} />
        {note}
      </>
    )
  }

  const contracts = query.data.contracts
  return (
    <>
      <AppSection title={t('Loans')} />
      {contracts.length === 0 ? (
        <EmptyState
          icon="Banknote"
          title={t('No active finance')}
          description={t('Vehicle finance and instalment plans appear here.')}
        />
      ) : (
        contracts.map((contract) => (
          <div key={contract.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
                {contract.contractNumber}
              </span>
              <StatusChip tone={toneOf(contract.status)}>
                {t(contract.status[0].toUpperCase() + contract.status.slice(1))}
              </StatusChip>
            </div>
            <p className="text-[13px] text-body">{t('Monthly instalment')}</p>
            <div className="flex items-center justify-between border-t border-border pt-2 text-xs text-muted">
              <span>{formatDate(contract.startDate, language)}</span>
              <Money sar={fromHalalas(contract.monthlyInstalmentHalalas)} className="font-semibold text-heading" />
            </div>
          </div>
        ))
      )}
      {note}
    </>
  )
}
