import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Section } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { MobileFilterDrawer, MobilePageHeader, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { CarriedBalancesNote, HalalasCell, LedgerAccountsTable } from './StatementViews'
import { useFinancialStatements } from './useFinanceStatements'

/** Capital Management (BLK-013 wave 2, pack AA).
 *
 *  The owners' side of the balance sheet from
 *  `GET /accounting/reports/statements`: the equity accounts (recorded
 *  `type = Equity`), the earnings not yet closed into them, and the balance-sheet
 *  check — assets against liabilities + equity + unclosed earnings — with its
 *  real difference. Nothing in this system closes a period into equity, so
 *  earnings are shown beside equity rather than folded into it, and a
 *  non-zero difference is reported rather than hidden (on the seeded ledger it
 *  is the trial balance's own residual). */
export function CapitalManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useFinancialStatements(query)
  const data = report.data

  const period = financeStatements ? (
    <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
  ) : null

  const header = isMobile ? (
    <MobilePageHeader
      icon="PiggyBank"
      title="Capital Management"
      subtitle="Equity, unclosed earnings and the balance-sheet check"
      actions={period ? <MobileFilterDrawer label="Filters">{period}</MobileFilterDrawer> : null}
    />
  ) : (
    <FeatureHeader
      icon="PiggyBank"
      title="Capital Management"
      subtitle="Equity, unclosed earnings and the balance-sheet check"
      actions={period}
    />
  )

  if (financeStatements === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="PiggyBank"
          title="Capital Management"
          collection="GET /accounting/reports/statements"
          detail="Equity and the balance-sheet check are derived by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const equity = data?.classes.Equity
  const sheet = data?.balanceSheet
  const equityAccounts = data?.accounts.filter((a) => a.type === 'Equity') ?? []
  const stats: Stat[] =
    equity && sheet && data
      ? [
          { label: 'Equity', value: formatSar(fromHalalas(equity.closingHalalas)), caption: 'Equity accounts, closing', highlight: true },
          {
            label: 'Unclosed Earnings',
            value: formatSar(fromHalalas(sheet.unclosedEarningsHalalas)),
            caption: 'Revenue less expense, not closed to equity',
            tone: 'info',
          },
          {
            label: 'Net Income In Period',
            value: formatSar(fromHalalas(data.profitAndLoss.netIncomeHalalas)),
            caption: 'From the posted ledger',
            tone: data.profitAndLoss.netIncomeHalalas < 0 ? 'warning' : 'info',
          },
          {
            label: 'Equity Movement',
            value: formatSar(fromHalalas(equity.movementHalalas)),
            caption: 'Posted to equity in period',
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
        label="Loading equity accounts..."
      />
      {data && equity && sheet ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /accounting/reports/statements" />
          {isMobile ? (
            <MobileTotals
              label="Totals"
              items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
            />
          ) : (
            <StatRow stats={stats} />
          )}
          <CarriedBalancesNote included={data.carriedBalancesIncluded} carriedHalalas={equity.carriedHalalas} />
          {equityAccounts.length === 0 ? (
            /* Balances are cumulative, so a quiet period is not empty here:
             * what can be empty is the chart itself having no equity account. */
            <Card className="p-6">
              <EmptyState
                icon="PiggyBank"
                title="No equity accounts"
                description="The chart of accounts has no account of type Equity, so there is no owners' capital to list. The balance-sheet check below still reads the whole ledger."
              />
            </Card>
          ) : (
            <LedgerAccountsTable caption="Equity accounts" accounts={equityAccounts} />
          )}
          <Section title="Balance-sheet check" subtitle="Assets against liabilities, equity and unclosed earnings">
            <dl className="grid grid-cols-1 gap-2 text-[13px] sm:grid-cols-2">
              <CheckRow label="Assets" value={sheet.assetsHalalas} />
              <CheckRow label="Liabilities" value={sheet.liabilitiesHalalas} />
              <CheckRow label="Equity" value={sheet.equityHalalas} />
              <CheckRow label="Unclosed Earnings" value={sheet.unclosedEarningsHalalas} />
              <CheckRow label="Liabilities, equity and earnings" value={sheet.liabilitiesEquityAndEarningsHalalas} />
              <CheckRow label="Difference" value={sheet.differenceHalalas} />
            </dl>
            <p className="m-0 text-[12.5px] text-muted">
              {sheet.balanced
                ? t('The balance sheet balances.')
                : t('The balance sheet does not balance by the difference shown. It is reported as recorded, not adjusted; the trial balance reports the same residual.')}
            </p>
            <p className="m-0 text-[12.5px] text-muted">
              {data.movementCheck.balanced
                ? t('Every posting in this period balances: the change in assets equals the change in liabilities and equity plus net income.')
                : t('The postings in this period do not balance. The difference is reported as recorded.')}
            </p>
          </Section>
          <NotTrackedNote title="Why earnings sit beside equity">
            {t(
              'Nothing in this system closes a period into equity or records a dividend, so revenue less expense stays as unclosed earnings and is shown next to the equity accounts rather than inside them.',
            )}
          </NotTrackedNote>
        </>
      ) : null}
    </div>
  )
}

function CheckRow({ label, value }: { label: string; value: number }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
      <dt className="text-muted">{t(label)}</dt>
      <dd className="m-0">
        <HalalasCell value={value} strong />
      </dd>
    </div>
  )
}
