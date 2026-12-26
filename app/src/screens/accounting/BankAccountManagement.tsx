import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { financeTotalsApi, type BankAccountView } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useWorkshopTimeZone } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'
import { OpeningBalanceFormModal } from './BankOpeningBalanceForm'

/** Bank Accounts (F-154 · BLK-013). The ledger directory is
 *  `GET /accounting/bank-accounts/summary`: every figure — line counts, the
 *  reconciled and unreconciled halves, the signed movement, and the balance
 *  in integer halalas — is summed in SQL over the caller's whole scope, so
 *  page size can never change a total.
 *
 *  **A balance needs an opening balance** (FI6). An imported statement says
 *  how an account moved and never what it held, so until the accountant
 *  records an opening balance for an account (`PUT
 *  /accounting/bank-accounts/opening-balance`, the form beside the account),
 *  the screen says "no opening balance" and shows no figure. Once one is
 *  recorded, the balance is it plus the lines dated after its as-of day, and
 *  a negative balance is labelled overdrawn — orange, with an icon, never a
 *  colour alone.
 *
 *  **And a reader who sees every branch.** The opening balance is the
 *  organization's and a line can belong to a branch, so to a reader confined
 *  to one the server sends the opening balance with the balance withheld, and
 *  the screen says that — which is not "no opening balance".
 *
 *  There is still no bank-account master table: an account is a label on the
 *  statement lines, plus — where one is recorded — its opening balance.
 *
 *  Live only, like the Integration Center: a fixture that answered "what
 *  does the whole ledger total" would be the fabricated figure this screen
 *  exists to delete, so with no API configured it names the read instead. */

export function BankAccountManagement() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const timeZone = useWorkshopTimeZone()
  const [setting, setSetting] = useState<BankAccountView | null>(null)
  const totals = useQuery({
    queryKey: ['bank-account-summary'],
    queryFn: () => financeTotalsApi!.bankAccounts(),
    enabled: financeTotalsApi !== null,
  })
  /* Recording an opening balance is `accounting:e`, the grant that records a
   * match: the accountant's, not the owner's. The server also refuses a
   * reader confined to a branch, and says so in the summary. */
  const maySet = can('accounting', 'e') && totals.data?.mayRecordOpeningBalance !== false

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

  const columns: Column<BankAccountView>[] = [
    { header: t('Account'), cell: (a) => a.account ?? '—' },
    { header: t('Statement Lines'), cell: (a) => a.lineCount, code: true },
    { header: t('Unreconciled'), cell: (a) => a.unmatchedCount, code: true },
    { header: t('Matched'), cell: (a) => a.matchedCount, code: true },
    {
      header: t('Net Movement'),
      cell: (a) => <Money sar={a.netMovementHalalas / 100} className="font-semibold" />,
      align: 'end',
    },
    {
      header: t('Balance'),
      cell: (a) => <BalanceCell account={a} maySet={maySet} onSet={() => setSetting(a)} />,
      align: 'end',
    },
    { header: t('Last Statement'), cell: (a) => a.lastStatementDate ?? '—' },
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
      {t('A balance is shown only for an account with a recorded opening balance. Imported movement alone is not a bank balance.')}
    </p>
  )

  const settingAccount = setting

  return (
    <div className={shell}>
      {header}
      {kpiRow}
      {table}
      {note}
      {settingAccount ? (
        <OpeningBalanceFormModal
          open
          onClose={() => setSetting(null)}
          account={{ ...settingAccount, account: settingAccount.account ?? '' }}
          timeZone={timeZone}
        />
      ) : null}
    </div>
  )
}

/** An account's balance column. With no opening balance recorded, the label
 *  says so and no figure is drawn. With one, the balance, an "overdrawn"
 *  label when it is negative, and the two parts it is made of — the opening
 *  balance and the day — so the figure can be checked rather than trusted.
 *  Withheld (`balanceWithheld`), only the reason: the server sends a reader
 *  who does not see every branch no part of it, and takes none from them. */
function BalanceCell({ account, maySet, onSet }: { account: BankAccountView; maySet: boolean; onSet: () => void }) {
  const { t } = usePreferences()
  /* Lines imported with no account label have no account to record a
   * balance for. */
  const labelled = account.account !== null

  if (account.balanceWithheld) {
    return (
      <span className="inline-flex items-center justify-end gap-1.5 text-start text-muted">
        <Icon name="Info" size={13} className="flex-shrink-0" />
        {t('Balance available only to those who see every branch')}
      </span>
    )
  }

  if (account.balanceHalalas === null) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="inline-flex items-center gap-1.5 text-muted">
          <Icon name="Info" size={13} />
          {t('No opening balance')}
        </span>
        {maySet && labelled ? (
          <Button size="sm" variant="subtle" onClick={onSet}>
            <Icon name="Plus" size={13} />
            {t('Set opening balance')}
          </Button>
        ) : null}
      </div>
    )
  }

  const balance = account.balanceHalalas
  const overdrawn = balance !== null && balance < 0
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="inline-flex flex-wrap items-center justify-end gap-2">
        <Money halalas={balance} className="font-semibold" />
        {overdrawn ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-tint-orange px-2 py-0.5 text-[11px] font-semibold text-salis-orange">
            <Icon name="AlertTriangle" size={12} />
            {t('Overdrawn')}
          </span>
        ) : null}
      </span>
      {account.openingBalanceHalalas === null ? null : (
        <span className="text-xs text-muted">
          {t('Opening balance')}: <Money halalas={account.openingBalanceHalalas} />
        </span>
      )}
      <span className="text-xs text-muted">
        {t('As of')}: <span dir="ltr">{account.openingAsOf}</span>
      </span>
      {maySet && labelled ? (
        <Button size="sm" variant="subtle" onClick={onSet}>
          <Icon name="Pencil" size={13} />
          {t('Change opening balance')}
        </Button>
      ) : null}
    </div>
  )
}
