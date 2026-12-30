import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileFilterDrawer,
  MobilePageHeader,
  MobileTotals,
} from '@/components/shell/MobileShell'
import { financeStatements, type FinancialStatements, type LedgerAccount } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { CarriedBalancesNote } from './StatementViews'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { useFinancialStatements } from './useFinanceStatements'

/** Balance Sheet — assets, liabilities and equity as at a date, each account a
 *  real row from `GET /accounting/reports/statements` (RAC12).
 *
 *  It used to read `GET /accounting/reports/trial-balance`, which sets assets
 *  against liabilities plus equity and leaves the profit out, so the identity it
 *  printed was not the balance sheet's. The statements route includes the profit
 *  — as unclosed earnings, beside equity until a year-end close moves it into
 *  them — and takes a period, so what is checked here is
 *
 *      assets = liabilities + equity + unclosed earnings
 *
 *  as at the end of whichever period is picked. Every line item is one
 *  account's own server-computed closing balance; the totals and the check are
 *  the server's `balanceSheet` block as it returned them, never re-summed here.
 *  A non-zero difference is reported with its amount, not tied off. There is no
 *  fixture fallback: a build with no API names the gap (`ReportGap`) instead. */

const STATEMENTS_ENDPOINT = 'GET /accounting/reports/statements'

interface LineItem {
  code: string
  name: string
  amountHalalas: number
}

const lineItems = (accounts: readonly LedgerAccount[]): LineItem[] =>
  accounts.map((a) => ({ code: a.code, name: a.name, amountHalalas: a.closingHalalas }))

function StatementSection({
  title,
  icon,
  items,
  subtotalLabel,
  subtotalHalalas,
  accentColor,
}: {
  title: string
  icon: string
  items: readonly LineItem[]
  subtotalLabel: string
  subtotalHalalas: number
  accentColor: string
}) {
  const { t } = usePreferences()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="flex rounded-lg p-2" style={{ background: `${accentColor}18` }}>
          <Icon name={icon} size={18} style={{ color: accentColor }} />
        </span>
        <h2 className="font-display text-base font-bold text-heading">{t(title)}</h2>
      </div>
      <div className="flex flex-col">
        {items.length === 0 ? (
          <p className="py-2.5 text-[13px] text-muted">{t('No accounts of this type')}</p>
        ) : (
          items.map((item) => (
            <div
              key={item.code}
              className="flex items-center justify-between border-b border-border/50 py-2.5 text-[13px] text-body"
            >
              <span>{t(item.name)}</span>
              <Money sar={fromHalalas(item.amountHalalas)} />
            </div>
          ))
        )}
        <div className="flex items-center justify-between py-3 text-sm font-bold text-heading">
          <span>{t(subtotalLabel)}</span>
          <Money sar={fromHalalas(subtotalHalalas)} className="font-bold" />
        </div>
      </div>
    </div>
  )
}

/** The screen: the period, the read, and the states around it. The
 *  statement itself is drawn once the server has answered. */
export function BalanceSheet() {
  const isMobile = useIsMobile()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useFinancialStatements(query)
  const data = report.data

  const period = financeStatements ? (
    <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
  ) : null

  const header = isMobile ? (
    <MobilePageHeader
      icon="FileText"
      title="Balance Sheet"
      subtitle="Assets, liabilities and equity with totals"
      actions={period ? <MobileFilterDrawer label="Filters">{period}</MobileFilterDrawer> : null}
    />
  ) : (
    <FeatureHeader
      icon="FileText"
      title="Balance Sheet"
      subtitle="Assets, liabilities and equity with totals"
      actions={period}
    />
  )

  if (financeStatements === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="FileText"
          title="Balance Sheet"
          collection={STATEMENTS_ENDPOINT}
          detail="The balance sheet is derived by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading the balance sheet…"
      />
      {data ? <BalanceSheetBody data={data} isMobile={isMobile} /> : null}
    </div>
  )
}

/** The statement for one answered read. Every figure is the server's; this
 *  places them and never adds one up. */
function BalanceSheetBody({ data, isMobile }: { data: FinancialStatements; isMobile: boolean }) {
  const { t } = usePreferences()
  const sheet = data.balanceSheet
  const accounts = data.accounts
  const assets = lineItems(accounts.filter((a) => a.type === 'Assets'))
  const liabilities = lineItems(accounts.filter((a) => a.type === 'Liabilities'))
  const equity = lineItems(accounts.filter((a) => a.type === 'Equity'))

  const stats: Stat[] = [
    { label: 'Total Assets', value: formatSar(fromHalalas(sheet.assetsHalalas)), caption: 'From the posted ledger', highlight: true },
    { label: 'Total Liabilities', value: formatSar(fromHalalas(sheet.liabilitiesHalalas)), caption: 'From the posted ledger', tone: 'warning' },
    { label: 'Total Equity', value: formatSar(fromHalalas(sheet.equityHalalas)), caption: 'From the posted ledger', tone: 'info' },
    {
      label: 'Unclosed Earnings',
      value: formatSar(fromHalalas(sheet.unclosedEarningsHalalas)),
      caption: 'Profit not yet closed into equity',
      tone: sheet.unclosedEarningsHalalas < 0 ? 'warning' : 'info',
    },
  ]

  /* The read answered, and no asset, liability, equity or earnings figure is
   * carried — including the case of no accounts at all. Sections of SAR 0.00
   * and a "Balanced" badge would be a statement about nothing, so say that
   * nothing has been posted. Both the lines and the server's own totals must be
   * zero: a non-zero figure is never hidden behind this. */
  const nothingPosted =
    sheet.assetsHalalas === 0 &&
    sheet.liabilitiesHalalas === 0 &&
    sheet.equityHalalas === 0 &&
    sheet.unclosedEarningsHalalas === 0 &&
    [...assets, ...liabilities, ...equity].every((item) => item.amountHalalas === 0)

  const sections = isMobile ? (
    [
      { title: 'Assets', items: assets },
      { title: 'Liabilities', items: liabilities },
      { title: 'Equity', items: equity },
    ].map(({ title, items }) => (
      <div key={title} className="flex flex-col gap-2">
        <h2 className="font-display text-sm font-bold text-heading">{t(title)}</h2>
        {items.length === 0 ? (
          <p className="text-[13px] text-muted">{t('No accounts of this type')}</p>
        ) : (
          items.map((item) => (
            <MobileCard key={item.code}>
              <MobileCardHeader leading={<span className="text-sm font-semibold text-heading">{t(item.name)}</span>} />
              <MobileCardRow label={t('Amount')}>
                <Money sar={fromHalalas(item.amountHalalas)} className="font-semibold text-heading" />
              </MobileCardRow>
            </MobileCard>
          ))
        )}
      </div>
    ))
  ) : (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <StatementSection
        title="Assets"
        icon="Wallet"
        items={assets}
        subtotalLabel="Total Assets"
        subtotalHalalas={sheet.assetsHalalas}
        accentColor="var(--salis-blue)"
      />
      <div className="flex flex-col gap-8">
        <StatementSection
          title="Liabilities"
          icon="CreditCard"
          items={liabilities}
          subtotalLabel="Total Liabilities"
          subtotalHalalas={sheet.liabilitiesHalalas}
          accentColor="var(--salis-orange)"
        />
        <StatementSection
          title="Equity"
          icon="Landmark"
          items={equity}
          subtotalLabel="Total Equity"
          subtotalHalalas={sheet.equityHalalas}
          accentColor="var(--salis-navy)"
        />
      </div>
    </div>
  )

  return (
    <>
      <PeriodNote period={data.period} />
      <ServerTotalsNote endpoint={STATEMENTS_ENDPOINT} />
      <CarriedBalancesNote included={data.carriedBalancesIncluded} carriedHalalas={data.carriedHalalas} />
      {isMobile ? (
        <MobileTotals
          label="Totals"
          items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
        />
      ) : (
        <StatRow stats={stats} />
      )}
      {nothingPosted ? (
        <Card className="p-6">
          <EmptyState
            icon="FileText"
            title="No balances posted yet"
            description="No asset, liability or equity account carries a balance. The balance sheet fills in once journal entries post to them."
          />
        </Card>
      ) : (
        <Section title="Balance Sheet" subtitle="Assets against liabilities, equity and unclosed earnings">
          <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
            <Icon name="CalendarDays" size={14} className="flex-shrink-0 text-salis-blue" />
            <span>{t('Balance as at')}:</span>
            <span dir="ltr" translate="no" className="font-mono text-body">
              {sheet.asOf ?? t('All posted entries')}
            </span>
          </p>
          {sections}
          <IdentityCheck sheet={sheet} />
          <NotTrackedNote title="Why earnings sit beside equity">
            {t('Profit is shown beside equity until a year-end close moves it into retained earnings.')}
          </NotTrackedNote>
        </Section>
      )}
    </>
  )
}

/** The identity in the server's own figures: the claim on one side, the
 *  verdict on the other, and — when it fails — the amount it fails by. */
function IdentityCheck({ sheet }: { sheet: NonNullable<ReturnType<typeof useFinancialStatements>['data']>['balanceSheet'] }) {
  const { t } = usePreferences()
  const balanced = sheet.balanced

  return (
    <>
      <div className="mt-4 flex flex-col gap-2 rounded-lg border-2 border-border bg-inset px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-sm font-bold text-heading">{t('Balance Sheet Identity')}</p>
          <p className="mt-0.5 text-xs text-muted">
            {t('Assets')} = {t('Liabilities')} + {t('Equity')} + {t('Unclosed Earnings')}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {t('Liabilities + equity')} + {t('Unclosed Earnings')}:{' '}
            <Money sar={fromHalalas(sheet.liabilitiesEquityAndEarningsHalalas)} className="font-semibold text-body" />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Icon
            name={balanced ? 'CheckCircle2' : 'AlertTriangle'}
            size={18}
            className={balanced ? 'text-salis-blue' : 'text-salis-orange-ink'}
          />
          <span className={`font-action text-sm font-semibold ${balanced ? 'text-salis-blue' : 'text-salis-orange-ink'}`}>
            {balanced ? t('Balanced') : t('Unbalanced')}
          </span>
          {balanced ? null : (
            <span className="flex items-center gap-1 text-xs text-muted">
              {t('Difference')}:
              <Money sar={fromHalalas(sheet.differenceHalalas)} className="font-semibold text-salis-orange-ink" />
            </span>
          )}
        </div>
      </div>
      {balanced ? (
        <p className="m-0 text-[12.5px] text-muted">{t('The balance sheet balances.')}</p>
      ) : (
        <div className="flex flex-col gap-1 rounded-lg border border-salis-orange/30 bg-salis-orange/[.06] px-4 py-3 text-[13px] text-body">
          <p className="m-0 flex items-center gap-2 font-semibold">
            <Icon name="AlertTriangle" size={16} className="flex-shrink-0 text-salis-orange-ink" />
            {t('Assets do not equal liabilities, equity and unclosed earnings.')}
          </p>
          <p className="m-0">
            {t(
              'The balance sheet does not balance by the difference shown. It is reported as recorded, not adjusted; the trial balance reports the same residual.',
            )}
          </p>
        </div>
      )}
    </>
  )
}
