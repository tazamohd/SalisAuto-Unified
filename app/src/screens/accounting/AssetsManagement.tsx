import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { CarriedBalancesNote, LedgerAccountsTable } from './StatementViews'
import { useFinancialStatements } from './useFinanceStatements'

/** Assets Management (BLK-013 wave 2, pack AA).
 *
 *  The organization's asset accounts — every chart-of-accounts row whose
 *  recorded `type` is `Assets` — with each one's opening balance, the posted
 *  debits and credits of the period and its closing balance, from
 *  `GET /accounting/reports/statements`. With "All time" the closing figures
 *  are the trial balance's, account for account.
 *
 *  What it does not claim: a fixed-asset register (cost, depreciation, useful
 *  life per item). No table records an individual asset or a depreciation run,
 *  so the screen reports account balances and says so. */
export function AssetsManagement() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useFinancialStatements(query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="Landmark"
      title="Assets Management"
      subtitle="Asset accounts from the posted ledger"
      actions={
        financeStatements ? (
          <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
        ) : null
      }
    />
  )

  if (financeStatements === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Landmark"
          title="Assets Management"
          collection="GET /accounting/reports/statements"
          detail="Asset balances are derived by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const state = (
    <ReportState
      isLoading={report.isLoading}
      error={report.error}
      onRetry={() => void report.refetch()}
      label="Loading asset accounts..."
    />
  )

  const assets = data?.classes.Assets
  const stats: Stat[] = assets
    ? [
        { label: 'Total Assets', value: formatSar(fromHalalas(assets.closingHalalas)), caption: 'Closing balance', highlight: true },
        { label: 'Opening Balance', value: formatSar(fromHalalas(assets.openingHalalas)), caption: 'Start of period' },
        {
          label: 'Change In Period',
          value: formatSar(fromHalalas(assets.movementHalalas)),
          caption: 'Posted debits less credits',
          tone: assets.movementHalalas < 0 ? 'warning' : 'info',
        },
        {
          label: 'Asset Accounts',
          value: data.accounts.filter((a) => a.type === 'Assets').length,
          caption: 'In the chart of accounts',
        },
      ]
    : []

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {state}
      {data && assets ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /accounting/reports/statements" />
          <StatRow stats={stats} />
          <CarriedBalancesNote included={data.carriedBalancesIncluded} carriedHalalas={assets.carriedHalalas} />
          <LedgerAccountsTable caption="Asset accounts" accounts={data.accounts.filter((a) => a.type === 'Assets')} />
          <NotTrackedNote title="Why there is no asset register">
            {t(
              'No table records an individual asset, its cost or a depreciation run, so the figures here are account balances from the ledger, not a per-item register.',
            )}
          </NotTrackedNote>
        </>
      ) : null}
    </div>
  )
}
