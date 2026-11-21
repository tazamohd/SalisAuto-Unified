import { useQuery } from '@tanstack/react-query'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { financeTotalsApi } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'

/** Bank Accounts (F-154 · BLK-013). The ledger directory is
 *  `GET /accounting/bank-accounts/summary`: every figure — line counts, the
 *  reconciled and unreconciled halves, and the signed movement in integer
 *  halalas — is summed in SQL over the caller's whole scope, so page size
 *  can never change a total. There is still no bank-account master table and
 *  no verified opening balance, so the screen claims **net imported
 *  movement**, never a bank available balance, and says so in its own copy.
 *
 *  Live only, like the Integration Center: a fixture that answered "what
 *  does the whole ledger total" would be the fabricated figure this screen
 *  exists to delete, so with no API configured it names the read instead. */

export function BankAccountManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const totals = useQuery({
    queryKey: ['bank-account-summary'],
    queryFn: () => financeTotalsApi!.bankAccounts(),
    enabled: financeTotalsApi !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="Landmark" title={t('Bank Accounts')} subtitle={t('Accounting')} />
  ) : (
    <PageHeader icon="Landmark" title={t('Bank Accounts')} subtitle={t('Accounting')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  if (!financeTotalsApi) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="Landmark"
          title="Bank balances require the live API"
          description="Bank balances are summed server-side from every imported statement line."
          endpoint="GET /accounting/bank-accounts/summary"
        />
      </div>
    )
  }

  if (totals.isLoading) return <Loading label="Loading bank accounts..." />
  if (totals.isError) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState description={totals.error?.message} onRetry={() => void totals.refetch()} />
        </Card>
      </div>
    )
  }

  const summary = totals.data!
  const kpis = [
    { label: t('Bank Accounts'), value: String(summary.totals.accountCount), icon: 'Landmark' },
    { label: t('Statement Lines'), value: String(summary.totals.lineCount), icon: 'Receipt' },
    { label: t('Unreconciled'), value: String(summary.totals.unmatchedCount), icon: 'AlertTriangle' },
    {
      label: t('Net Movement'),
      value: <Money sar={summary.totals.netMovementHalalas / 100} className="font-semibold" />,
      icon: 'Landmark',
    },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
      ))}
    </div>
  )

  const columns: Column<(typeof summary.accounts)[number]>[] = [
    { header: t('Account'), cell: (a) => a.account ?? '—' },
    { header: t('Statement Lines'), cell: (a) => a.lineCount, code: true },
    { header: t('Unreconciled'), cell: (a) => a.unmatchedCount, code: true },
    { header: t('Matched'), cell: (a) => a.matchedCount, code: true },
    {
      header: t('Net Movement'),
      cell: (a) => <Money sar={a.netMovementHalalas / 100} className="font-semibold" />,
      align: 'end',
    },
    { header: t('Last Statement'), cell: (a) => a.lastStatementDate },
  ]

  const table = (
    <DataTable
      caption="Bank accounts, derived from imported statement lines"
      columns={columns}
      rows={summary.accounts}
      rowKey={(a) => String(a.account ?? '')}
      empty={
        <EmptyState
          icon="Landmark"
          title={t('No bank statement lines yet')}
          description={t('No statement lines have been imported for your organization yet.')}
        />
      }
    />
  )

  const note = (
    <p className="m-0 text-xs text-muted">
      {t('Imported statement movement — not a verified bank available balance.')}
    </p>
  )

  return (
    <div className={shell}>
      {header}
      {kpiRow}
      {table}
      {note}
    </div>
  )
}
