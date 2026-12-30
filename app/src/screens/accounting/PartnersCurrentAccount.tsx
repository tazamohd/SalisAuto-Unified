import { useMemo, useState } from 'react'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { StatusChip } from '@/components/ui/StatusChip'
import {
  MobileCardHeader,
  MobileCardRow,
  MobileFilterDrawer,
  MobilePageHeader,
  MobileTotals,
} from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements, type AccountActivityLine, type AccountActivityReport } from '@/data/repository'
import { formatSar } from '@/components/ui/Money'
import { fromHalalas } from '@/screens/finance/money'
import { AccountingMenu, ACCOUNTING_DASHBOARD_ROUTE } from './AccountingMenu'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ExportPrintActions, ReportGap, ServerTotalsNote } from './ReportControls'
import { downloadCsv, num, toCsv } from '@/lib/csv'
import { HalalasCell } from './StatementViews'
import { useAccountActivity } from './useFinanceStatements'

/** Design: project/finance-flow/Statement.dc.html
 *
 *  Partners' Current Account (BLK-013 wave 2, pack AA), laid out as the
 *  board's Odoo-style statement of account: the accounting menu, a title with
 *  the period, a filter strip, then one ledger table — opening balance, every
 *  posted line with its running balance, closing balance.
 *
 *  A partners' current account is a running statement of what each owner put
 *  in and took out. What this system can say is narrower, and the screen says
 *  exactly that: the chart of accounts records one `type` per account and
 *  nothing that marks an equity account as a particular partner's current or
 *  drawing account (the seeded chart has a single `3000 Owner's Equity`). So
 *  this is the statement of the equity accounts the chart does have, from
 *  `GET /accounting/reports/account-activity?type=Equity`. A credit is capital
 *  put in, a debit a withdrawal. No per-partner split is shown, because none
 *  is recorded.
 *
 *  What the board draws and the endpoint does not return is left out rather
 *  than drawn empty: the journal name, the due date, the matching number and
 *  residual per line, and the aging of the open balance — equity lines are not
 *  reconciled against anything, so there is nothing to match. The opening and
 *  closing rows are the server's totals, never a sum of the rows on screen;
 *  the search narrows the rows listed and leaves those totals as they are. */

const ENDPOINT = 'GET /accounting/reports/account-activity?type=Equity'

function matches(line: AccountActivityLine, needle: string): boolean {
  return [line.entryCode, line.accountCode, line.ref, line.narration, line.entryDate].some(
    (value) => value != null && value.toLowerCase().includes(needle),
  )
}

export function PartnersCurrentAccount() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useAccountActivity('Equity', query)
  const data = report.data
  const [search, setSearch] = useState('')

  const needle = search.trim().toLowerCase()
  const lines = useMemo(
    () => (data ? (needle ? data.lines.filter((line) => matches(line, needle)) : data.lines) : []),
    [data, needle],
  )

  const exportRows = () => {
    if (!data) return
    const csv = toCsv(
      ['Date', 'Entry', 'Account', 'Label', 'Debit (SAR)', 'Credit (SAR)', 'Balance (SAR)'],
      lines.map((l) => [
        l.entryDate,
        l.entryCode,
        l.accountCode,
        l.narration ?? l.ref ?? '',
        num(fromHalalas(l.debitHalalas).toFixed(2)),
        num(fromHalalas(l.creditHalalas).toFixed(2)),
        num(fromHalalas(l.balanceHalalas).toFixed(2)),
      ]),
    )
    downloadCsv('partners-current-account.csv', csv)
  }

  const statementActions = financeStatements ? (
    <>
      <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
      <ExportPrintActions onExport={exportRows} exportDisabled={!data || lines.length === 0} />
    </>
  ) : null

  /* The breadcrumb, the 34/40 title and a period picker beside an export
   * pair do not fit one 390px line. On a phone the title is the compact
   * one and the period and export controls live in its filter drawer. */
  const header = isMobile ? (
    <MobilePageHeader
      icon="Users"
      title="Partners' Current Account"
      subtitle={t('Statement of account · Equity accounts')}
      actions={statementActions ? <MobileFilterDrawer label="Filters">{statementActions}</MobileFilterDrawer> : null}
    />
  ) : (
    <PageHeader
      title="Partners' Current Account"
      titleEn="Partners' Current Account"
      subtitle="Statement of account · Equity accounts"
      breadcrumb={[
        { label: 'Accounting', to: ACCOUNTING_DASHBOARD_ROUTE },
        { label: 'Reports' },
        { label: "Partners' Current Account" },
      ]}
      secondaryActions={statementActions}
    />
  )

  if (financeStatements === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <AccountingMenu active="reporting" />
        {header}
        <ReportGap
          icon="Users"
          title="Partners' Current Account"
          collection={ENDPOINT}
          detail="The equity statement is read by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const columns: Column<AccountActivityLine>[] = [
    { header: 'Date', cell: (l) => l.entryDate, code: true },
    { header: 'Entry', cell: (l) => l.entryCode, code: true },
    { header: 'Account', cell: (l) => l.accountCode, code: true },
    { header: 'Label', cell: (l) => l.narration ?? l.ref ?? '—' },
    { header: 'Debits', cell: (l) => <HalalasCell value={l.debitHalalas} />, className: 'text-end' },
    { header: 'Credits', cell: (l) => <HalalasCell value={l.creditHalalas} />, className: 'text-end' },
    { header: 'Balance', cell: (l) => <HalalasCell value={l.balanceHalalas} strong />, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <AccountingMenu active="reporting" />
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading the equity statement..."
      />
      {data ? (
        <>
          {isMobile ? (
            <MobileTotals
              label="Totals"
              items={[
                { label: 'Opening Balance', value: formatSar(fromHalalas(data.totals.openingHalalas)) },
                { label: 'Closing Balance', value: formatSar(fromHalalas(data.totals.closingHalalas)) },
                { label: 'Debits', value: formatSar(fromHalalas(data.totals.debitHalalas)) },
                { label: 'Credits', value: formatSar(fromHalalas(data.totals.creditHalalas)) },
              ]}
            />
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Search
              value={search}
              onChange={setSearch}
              label="Search journal items"
              placeholder={t('Search journal items')}
              className="min-w-0 flex-[1_1_280px]"
            />
            {isMobile ? null : (
              <>
                <StatusChip tone="progress">{t('Equity accounts')}</StatusChip>
                <StatusChip tone="progress">{t('Posted entries only')}</StatusChip>
              </>
            )}
          </div>
          <PeriodNote period={data.period} />
          {!data.partnerAccountsTracked ? (
            <NotTrackedNote title="No per-partner accounts in the chart">
              {t(
                'The chart of accounts has no partner current or drawing accounts — it records one type per account and nothing that ties an equity account to a partner. The statement below is of the equity accounts the chart has; balances per partner cannot be derived.',
              )}
            </NotTrackedNote>
          ) : null}
          {data.accounts.length === 0 ? (
            <p className="m-0 text-[12.5px] text-muted">{t('The chart of accounts has no equity accounts.')}</p>
          ) : null}
          <DataTable
            caption="Equity statement"
            columns={columns}
            rows={lines}
            rowKey={(l, i) => `${l.entryCode}-${l.accountCode}-${i}`}
            minWidth={720}
            toolbar={<BalanceRow kind="opening" totals={data.totals} />}
            footer={<BalanceRow kind="closing" totals={data.totals} />}
            empty={
              <p className="m-0 p-4 text-center text-[13px] text-muted">
                {needle
                  ? t('No line matches the search.')
                  : t('No journal line was posted to an equity account in this period.')}
              </p>
            }
            mobileCard={(l) => (
              <>
                <MobileCardHeader title={l.narration ?? l.entryCode} trailing={<HalalasCell value={l.balanceHalalas} strong />} />
                <MobileCardRow label={t('Date')} value={l.entryDate} />
                <MobileCardRow label={t('Debits')}>
                  <HalalasCell value={l.debitHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Credits')}>
                  <HalalasCell value={l.creditHalalas} />
                </MobileCardRow>
              </>
            )}
          />
          <ServerTotalsNote endpoint={ENDPOINT} />
          {data.truncated ? (
            <p className="m-0 text-[12.5px] text-salis-orange">
              {t('Only the first lines of this period are listed; narrow the period to see the rest. The balances above cover every line.')}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

/** The board's shaded opening and closing rows, carrying the server's class
 *  totals: the opening balance above the lines, and the period's debits,
 *  credits and closing balance below them. */
function BalanceRow({ kind, totals }: { kind: 'opening' | 'closing'; totals: AccountActivityReport['totals'] }) {
  const { t } = usePreferences()
  const opening = kind === 'opening'
  return (
    <dl className="m-0 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-inset px-6 py-3 text-sm"
    >
      <dt className="font-semibold text-heading">{opening ? t('Opening Balance') : t('Closing Balance')}</dt>
      <dd className="m-0 flex flex-wrap items-center gap-x-6 gap-y-1">
        {opening ? (
          <HalalasCell value={totals.openingHalalas} strong />
        ) : (
          <>
            <span className="flex items-center gap-2">
              <span className="text-xs text-muted">{t('Debits')}</span>
              <HalalasCell value={totals.debitHalalas} />
            </span>
            <span className="flex items-center gap-2">
              <span className="text-xs text-muted">{t('Credits')}</span>
              <HalalasCell value={totals.creditHalalas} />
            </span>
            <span className="flex items-center gap-2">
              <span className="text-xs text-muted">{t('Balance')}</span>
              <HalalasCell value={totals.closingHalalas} strong />
            </span>
          </>
        )}
      </dd>
    </dl>
  )
}
