import { useMemo } from 'react'
import { Badge } from '@/components/ui/Badge'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { InternalTransferPanel } from './ReceivablesPanels'

/** Bank Accounts (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  on the belief that no collection served it.
 *
 *  There is still no bank-account master table (a name, a number, an opening
 *  balance) anywhere in the schema — nothing here lets an account be added or
 *  edited, and that stays an honest gap. What does exist is `bankStatements`
 *  (F-028): real imported statement lines, each carrying a free-text
 *  `account` label, already used by `BankReconciliation.tsx` to match lines
 *  against receipts. This screen groups those same real lines by that label
 *  into a directory — line count, unreconciled count, and a net balance
 *  (credit lines minus debit lines, the same sign convention Reconciliation
 *  itself uses) — rather than inventing an account roster or an opening
 *  balance nothing backs. Importing a statement or reconciling a line stays
 *  `BankReconciliation.tsx`'s own action. */

type Statement = RowOf<'bankStatements'>

interface AccountSummary {
  account: string
  lines: number
  unmatched: number
  netHalalas: number
  lastStatementDate: string
}

function summarize(statements: readonly Statement[]): AccountSummary[] {
  const byAccount = new Map<string, AccountSummary>()
  for (const line of statements) {
    const key = line.account || '—'
    const existing = byAccount.get(key) ?? {
      account: key,
      lines: 0,
      unmatched: 0,
      netHalalas: 0,
      lastStatementDate: line.date,
    }
    existing.lines += 1
    if (!line.matched) existing.unmatched += 1
    existing.netHalalas += line.direction === 'credit' ? line.amountHalalas : -line.amountHalalas
    if (line.date > existing.lastStatementDate) existing.lastStatementDate = line.date
    byAccount.set(key, existing)
  }
  return [...byAccount.values()].sort((a, b) => a.account.localeCompare(b.account))
}

export function BankAccountManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: statements = [], isLoading, isError, error, refetch } = useCollection('bankStatements')

  const accounts = useMemo(() => summarize(statements), [statements])
  const totalUnmatched = useMemo(() => accounts.reduce((sum, a) => sum + a.unmatched, 0), [accounts])

  const kpis = [
    { label: t('Bank Accounts'), value: String(accounts.length), icon: 'Landmark' },
    { label: t('Statement Lines'), value: String(statements.length), icon: 'Receipt' },
    { label: t('Unreconciled'), value: String(totalUnmatched), icon: 'AlertTriangle' },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-3 gap-3 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
      ))}
    </div>
  )

  if (isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </div>
    )
  }

  const columns: Column<AccountSummary>[] = [
    { header: t('Account'), cell: (a) => a.account },
    { header: t('Statement Lines'), cell: (a) => a.lines, code: true },
    { header: t('Unreconciled'), cell: (a) => a.unmatched, code: true },
    {
      header: t('Net Balance'),
      cell: (a) => <Money sar={a.netHalalas / 100} className="font-semibold" />,
    },
    { header: t('Last Statement'), cell: (a) => a.lastStatementDate },
  ]

  const table = (
    <DataTable
      caption="Bank accounts, derived from imported statement lines"
      columns={columns}
      rows={accounts}
      rowKey={(a) => a.account}
      loading={isLoading}
      empty={
        <EmptyState
          icon="Landmark"
          title={t('No bank statement lines yet')}
          description={t('No statement lines have been imported for your organization yet.')}
        />
      }
      mobileCard={(a) => (
        <>
          <MobileCardHeader
            title={a.account}
            trailing={
              a.unmatched > 0 ? (
                <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">{a.unmatched}</Badge>
              ) : undefined
            }
          />
          <MobileCardRow label={t('Statement Lines')}>{String(a.lines)}</MobileCardRow>
          <MobileCardRow label={t('Net Balance')}>
            <Money sar={a.netHalalas / 100} className="font-semibold text-heading" />
          </MobileCardRow>
        </>
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Landmark" title={t('Bank Accounts')} subtitle={t('Accounting')} />
        {kpiRow}
        {table}
        <InternalTransferPanel />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Landmark" title={t('Bank Accounts')} subtitle={t('Accounting')} />
      {kpiRow}
      {table}
      {/* Phase 2 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md. The plan puts
          internal transfers on the Bank screen, beside the statement lines,
          and this is the Bank screen that exists today — `BankReconciliation`
          is the match queue and belongs to Phase 3. One posting type, one
          form. */}
      <InternalTransferPanel />
    </div>
  )
}
