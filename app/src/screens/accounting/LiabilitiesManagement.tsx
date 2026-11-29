import { useMemo } from 'react'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Money, formatSar } from '@/components/ui/Money'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  MobileCardHeader,
  MobileCardRow,
  MobilePageHeader,
  MobileTotals,
} from '@/components/shell/MobileShell'
import { financeReports } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { AGGREGATE_GAP } from './reporting'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { useTrialBalance } from './useFinanceReports'

/** Liabilities Management — the liability accounts from
 *  `GET /accounting/reports/trial-balance` (F-028), the same source
 *  `BalanceSheet.tsx`'s liabilities section reads and the same pattern
 *  `EquityManagement.tsx` uses for the equity side. Each row is one account's
 *  own server-computed balance; the total is `balanceSheet.liabilitiesHalalas`
 *  as the server returned it, never re-summed here.
 *
 *  This used to sub-classify each row as "current" or "long-term".
 *  `chartOfAccounts` carries no maturity or due-date column — only one
 *  current `balanceHalalas` per account — so that split was invented, and is
 *  dropped along with the subtitle that promised it. There is no fixture
 *  fallback: a build with no API names the gap (`ReportGap`) instead. */

interface LiabilityRow {
  code: string
  name: string
  balanceHalalas: number
}

export function LiabilitiesManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const trialBalance = useTrialBalance()

  const rows: readonly LiabilityRow[] = useMemo(
    () =>
      (trialBalance.data?.accounts ?? [])
        .filter((a) => a.type === 'Liabilities')
        .map((a) => ({ code: a.code, name: a.name, balanceHalalas: a.creditHalalas })),
    [trialBalance.data],
  )

  const bs = trialBalance.data?.balanceSheet

  const stats: Stat[] = [
    { label: 'Total Liabilities', value: bs ? formatSar(fromHalalas(bs.liabilitiesHalalas)) : '—', caption: 'Current period', highlight: true },
    { label: 'Liability Accounts', value: rows.length, caption: 'In the chart of accounts' },
  ]

  const columns: Column<LiabilityRow>[] = [
    { header: 'Code', cell: (l) => l.code, code: true },
    { header: 'Name', cell: (l) => t(l.name) },
    { header: 'Type', cell: () => <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Liabilities')}</Badge> },
    { header: 'Balance', cell: (l) => <Money sar={fromHalalas(l.balanceHalalas)} className="font-semibold" />, className: 'text-end' },
  ]

  /* The phone header is the compact 24/32 one, not the 34/40 desktop
   * title, so this screen's figures are reachable without scrolling
   * past a title the width of the viewport. */
  const header = isMobile ? (
    <MobilePageHeader icon="Scale" title="Liabilities Management" subtitle={t('Liability accounts and their balances')} />
  ) : (
    <FeatureHeader icon="Scale" title={t('Liabilities Management')} subtitle={t('Liability accounts and their balances')} />
  )

  if (financeReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Scale"
          title={t('Liabilities Management')}
          collection={AGGREGATE_GAP.ledger}
          detail={t(
            'Liability accounts are summed by the server over your whole organization. Connect the API to see it — no figures are estimated here.',
          )}
        />
      </div>
    )
  }

  if (trialBalance.isLoading) {
    return <Loading label={t('Loading liability accounts…')} />
  }
  if (trialBalance.isError || !trialBalance.data) {
    return <ErrorState description={trialBalance.error?.message} onRetry={() => void trialBalance.refetch()} />
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {isMobile ? (
        <MobileTotals
          label="Totals"
          items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
        />
      ) : (
        <StatRow stats={stats} />
      )}
      <ServerTotalsNote endpoint="GET /accounting/reports/trial-balance" />

      <DataTable
        caption="Liability accounts"
        columns={columns}
        rows={rows as LiabilityRow[]}
        rowKey={(l) => l.code}
        mobileCard={(l) => (
          <>
            <MobileCardHeader title={l.code} code trailing={<Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Liabilities')}</Badge>} />
            <MobileCardRow>{t(l.name)}</MobileCardRow>
            <MobileCardRow label={t('Balance')}><Money sar={fromHalalas(l.balanceHalalas)} className="font-semibold text-heading" /></MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Scale" title={t('No liability accounts found')} />}
      />
    </div>
  )
}
