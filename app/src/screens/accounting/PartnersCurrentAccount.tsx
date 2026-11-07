import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { formatSar } from '@/components/ui/Money'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements, type AccountActivityLine } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { HalalasCell } from './StatementViews'
import { useAccountActivity } from './useFinanceStatements'
import { PartnerLedgerPanel } from './PartnerLedgerPanel'

/** Partners' Current Account (BLK-013 wave 2, pack AA).
 *
 *  A partners' current account is a running statement of what each owner put
 *  in and took out. What this system can say is narrower, and the screen says
 *  exactly that: the chart of accounts records one `type` per account and
 *  nothing that marks an equity account as a particular partner's current or
 *  drawing account (the seeded chart has a single `3000 Owner's Equity`). So
 *  this is the statement of the equity accounts the chart does have — opening
 *  balance, every posted line in the period with a running balance, closing
 *  balance — from `GET /accounting/reports/account-activity?type=Equity`. A
 *  credit is capital put in, a debit a withdrawal. No per-partner split is
 *  shown, because none is recorded.
 *
 *  **Phase 2 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md adds the other
 *  reading of "partner".** In the plan a partner ledger is a *trading*
 *  partner's statement — a customer's or a supplier's — and that is what the
 *  new `PartnerLedgerPanel` below shows, from
 *  `GET /accounting/reports/partner-ledger`. The two live on one screen rather
 *  than two because they answer the same question of two different kinds of
 *  partner, and because the equity statement above is still the only thing
 *  this product can say about the *owners*. Nothing above was removed: the
 *  equity statement and its "no per-partner accounts" notice are exactly as
 *  they were. */
export function PartnersCurrentAccount() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useAccountActivity('Equity', query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="Users"
      title="Partners' Current Account"
      subtitle="Statement of the owners' equity accounts"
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
          icon="Users"
          title="Partners' Current Account"
          collection="GET /accounting/reports/account-activity?type=Equity"
          detail="The equity statement is read by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const stats: Stat[] = data
    ? [
        {
          label: 'Closing Balance',
          value: formatSar(fromHalalas(data.totals.closingHalalas)),
          caption: 'Equity accounts',
          highlight: true,
        },
        { label: 'Opening Balance', value: formatSar(fromHalalas(data.totals.openingHalalas)), caption: 'Start of period' },
        {
          label: 'Put In',
          value: formatSar(fromHalalas(data.totals.creditHalalas)),
          caption: 'Credits in period',
          tone: 'info',
        },
        {
          label: 'Taken Out',
          value: formatSar(fromHalalas(data.totals.debitHalalas)),
          caption: 'Debits in period',
          tone: 'warning',
        },
      ]
    : []

  const columns: Column<AccountActivityLine>[] = [
    { header: 'Date', cell: (l) => l.entryDate, code: true },
    { header: 'Entry', cell: (l) => l.entryCode, code: true },
    { header: 'Account', cell: (l) => l.accountCode, code: true },
    { header: 'Narration', cell: (l) => l.narration ?? l.ref ?? '—' },
    { header: 'Put In', cell: (l) => <HalalasCell value={l.creditHalalas} />, className: 'text-end' },
    { header: 'Taken Out', cell: (l) => <HalalasCell value={l.debitHalalas} />, className: 'text-end' },
    { header: 'Balance', cell: (l) => <HalalasCell value={l.balanceHalalas} strong />, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading the equity statement..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /accounting/reports/account-activity?type=Equity" />
          {!data.partnerAccountsTracked ? (
            <NotTrackedNote title="No per-partner accounts in the chart">
              {t(
                'The chart of accounts has no partner current or drawing accounts — it records one type per account and nothing that ties an equity account to a partner. The statement below is of the equity accounts the chart has; balances per partner cannot be derived.',
              )}
            </NotTrackedNote>
          ) : null}
          <StatRow stats={stats} />
          {data.accounts.length === 0 ? (
            <p className="m-0 text-[12.5px] text-muted">{t('The chart of accounts has no equity accounts.')}</p>
          ) : null}
          <DataTable
            caption="Equity statement"
            columns={columns}
            rows={data.lines}
            rowKey={(l, i) => `${l.entryCode}-${l.accountCode}-${i}`}
            empty={
              <p className="m-0 p-4 text-center text-[13px] text-muted">
                {t('No journal line was posted to an equity account in this period.')}
              </p>
            }
            mobileCard={(l) => (
              <>
                <MobileCardHeader title={l.narration ?? l.entryCode} trailing={<HalalasCell value={l.balanceHalalas} strong />} />
                <MobileCardRow label={t('Date')} value={l.entryDate} />
                <MobileCardRow label={t('Put In')}>
                  <HalalasCell value={l.creditHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Taken Out')}>
                  <HalalasCell value={l.debitHalalas} />
                </MobileCardRow>
              </>
            )}
          />
          {data.truncated ? (
            <p className="m-0 text-[12.5px] text-salis-orange">
              {t('Only the first lines of this period are listed; narrow the period to see the rest. The balances above cover every line.')}
            </p>
          ) : null}
        </>
      ) : null}
      <PartnerLedgerPanel />
    </div>
  )
}
