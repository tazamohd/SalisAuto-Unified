import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { CarriedBalancesNote, LedgerAccountsTable } from './StatementViews'
import { useFinancialStatements } from './useFinanceStatements'

/** Liabilities Management (BLK-013 wave 2, pack AA).
 *
 *  Every chart-of-accounts row whose recorded `type` is `Liabilities` — accounts
 *  payable, VAT payable and whatever else the chart carries — with opening,
 *  period movement and closing balance from
 *  `GET /accounting/reports/statements`. Increases are credits, the side a
 *  liability grows on.
 *
 *  Not claimed: loan schedules, due dates or interest. No liability in this
 *  system carries a term or a due date, so none is shown. Supplier-level detail
 *  of accounts payable lives on the Accounts Payable screen. */
export function LiabilitiesManagement() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useFinancialStatements(query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="Scale"
      title="Liabilities Management"
      subtitle="Liability accounts from the posted ledger"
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
          icon="Scale"
          title="Liabilities Management"
          collection="GET /accounting/reports/statements"
          detail="Liability balances are derived by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const liabilities = data?.classes.Liabilities
  const stats: Stat[] = liabilities
    ? [
        { label: 'Total Liabilities', value: formatSar(fromHalalas(liabilities.closingHalalas)), caption: 'Closing balance', highlight: true },
        { label: 'Opening Balance', value: formatSar(fromHalalas(liabilities.openingHalalas)), caption: 'Start of period' },
        {
          label: 'Change In Period',
          value: formatSar(fromHalalas(liabilities.movementHalalas)),
          caption: 'Posted credits less debits',
          tone: liabilities.movementHalalas > 0 ? 'warning' : 'info',
        },
        {
          label: 'Liability Accounts',
          value: data.accounts.filter((a) => a.type === 'Liabilities').length,
          caption: 'In the chart of accounts',
        },
      ]
    : []

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading liability accounts..."
      />
      {data && liabilities ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /accounting/reports/statements" />
          <StatRow stats={stats} />
          <CarriedBalancesNote included={data.carriedBalancesIncluded} carriedHalalas={liabilities.carriedHalalas} />
          <LedgerAccountsTable
            caption="Liability accounts"
            accounts={data.accounts.filter((a) => a.type === 'Liabilities')}
          />
          <NotTrackedNote title="Why there are no due dates or loan terms">
            {t(
              'No liability in this system records a term, an interest rate or a due date, so the figures here are account balances from the ledger. Supplier balances are broken down on the Accounts Payable screen.',
            )}
          </NotTrackedNote>
        </>
      ) : null}
    </div>
  )
}
