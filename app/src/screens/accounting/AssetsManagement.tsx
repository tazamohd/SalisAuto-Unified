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

/** Assets Management — the asset accounts from
 *  `GET /accounting/reports/trial-balance` (F-028), the same source
 *  `BalanceSheet.tsx`'s assets section reads and the same pattern
 *  `EquityManagement.tsx` uses for the equity side. Each row is one account's
 *  own server-computed balance; the total is `balanceSheet.assetsHalalas` as
 *  the server returned it, never re-summed here.
 *
 *  This used to be a fixed-asset register with a depreciation schedule per
 *  item. `chartOfAccounts` carries no per-asset rows and no depreciation
 *  method or schedule — only one current `balanceHalalas` per account — so
 *  that register was invented, and is dropped along with the subtitle that
 *  promised it. There is no fixture fallback: a build with no API names the
 *  gap (`ReportGap`) instead. */

interface AssetRow {
  code: string
  name: string
  balanceHalalas: number
}

export function AssetsManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const trialBalance = useTrialBalance()

  const rows: readonly AssetRow[] = useMemo(
    () =>
      (trialBalance.data?.accounts ?? [])
        .filter((a) => a.type === 'Assets')
        .map((a) => ({ code: a.code, name: a.name, balanceHalalas: a.debitHalalas })),
    [trialBalance.data],
  )

  const bs = trialBalance.data?.balanceSheet

  const stats: Stat[] = [
    { label: 'Total Assets', value: bs ? formatSar(fromHalalas(bs.assetsHalalas)) : '—', caption: 'Current period', highlight: true },
    { label: 'Asset Accounts', value: rows.length, caption: 'In the chart of accounts' },
  ]

  const columns: Column<AssetRow>[] = [
    { header: 'Code', cell: (a) => a.code, code: true },
    { header: 'Name', cell: (a) => t(a.name) },
    { header: 'Type', cell: () => <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Assets')}</Badge> },
    { header: 'Balance', cell: (a) => <Money sar={fromHalalas(a.balanceHalalas)} className="font-semibold" />, className: 'text-end' },
  ]

  /* The phone header is the compact 24/32 one, not the 34/40 desktop
   * title, so this screen's figures are reachable without scrolling
   * past a title the width of the viewport. */
  const header = isMobile ? (
    <MobilePageHeader icon="Building" title="Assets Management" subtitle={t('Asset accounts and their balances')} />
  ) : (
    <FeatureHeader icon="Building" title={t('Assets Management')} subtitle={t('Asset accounts and their balances')} />
  )

  if (financeReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Building"
          title={t('Assets Management')}
          collection={AGGREGATE_GAP.ledger}
          detail={t(
            'Asset accounts are summed by the server over your whole organization. Connect the API to see it — no figures are estimated here.',
          )}
        />
      </div>
    )
  }

  if (trialBalance.isLoading) {
    return <Loading label={t('Loading asset accounts…')} />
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
        caption="Asset accounts"
        columns={columns}
        rows={rows as AssetRow[]}
        rowKey={(a) => a.code}
        mobileCard={(a) => (
          <>
            <MobileCardHeader title={a.code} code trailing={<Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Assets')}</Badge>} />
            <MobileCardRow>{t(a.name)}</MobileCardRow>
            <MobileCardRow label={t('Balance')}><Money sar={fromHalalas(a.balanceHalalas)} className="font-semibold text-heading" /></MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Building" title={t('No asset accounts found')} />}
      />
    </div>
  )
}
