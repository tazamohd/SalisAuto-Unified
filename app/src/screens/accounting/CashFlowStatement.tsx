import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements, type CashFlowLine } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { AGGREGATE_GAP } from './reporting'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { HalalasCell } from './StatementViews'
import { useCashFlow } from './useFinanceStatements'

/** Cash Flow Statement (BLK-013 wave 2, pack AA) — direct method.
 *
 *  This screen used to be an honest gap: the statement groups movements into
 *  operating, investing and financing activity, and nothing in the schema
 *  classifies a movement that way. It still does not, and the screen still
 *  does not pretend otherwise. What *is* derivable, and what this shows, is the
 *  direct-method statement grouped by counter account:
 *  `GET /accounting/reports/cash-flow` takes every posted entry in the period
 *  that touches the cash account the posting rules use, and reads each of its
 *  other lines as a cash movement — a credit to the counter account is cash
 *  in, a debit is cash out. Because every entry balances, those lines add up to
 *  exactly the cash that moved.
 *
 *  The reconciliation is shown, not asserted: opening cash plus the net flow
 *  against closing cash, both from the same ledger the other statements read.
 *  The operating / investing / financing split is named as not derivable. */
export function CashFlowStatement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useCashFlow(query)
  const data = report.data

  const picker = financeStatements ? (
    <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
  ) : null
  const header = isMobile ? (
    <>
      <MobilePageHeader icon="ArrowUpDown" title={t('Cash Flow Statement')} subtitle={t('Accounting')} />
      {picker}
    </>
  ) : (
    <FeatureHeader
      icon="ArrowUpDown"
      title="Cash Flow Statement"
      subtitle="Cash in and out, by counter account (direct method)"
      actions={picker}
    />
  )

  if (financeStatements === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="ArrowUpDown"
          title="Cash Flow Statement"
          collection={AGGREGATE_GAP.cashFlow}
          detail="The cash-flow statement is derived by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const stats: Stat[] = data
    ? [
        {
          label: 'Net Cash Flow',
          value: formatSar(fromHalalas(data.totals.netHalalas)),
          caption: 'Cash in less cash out',
          highlight: true,
        },
        { label: 'Cash In', value: formatSar(fromHalalas(data.totals.inflowHalalas)), caption: 'Posted in period', tone: 'info' },
        { label: 'Cash Out', value: formatSar(fromHalalas(data.totals.outflowHalalas)), caption: 'Posted in period', tone: 'warning' },
        {
          label: 'Closing Cash',
          value: formatSar(fromHalalas(data.reconciliation.closingCashHalalas)),
          caption: 'Cash account balance',
        },
      ]
    : []

  const accountColumns: Column<CashFlowLine>[] = [
    { header: 'Code', cell: (l) => l.code, code: true },
    { header: 'Counter Account', cell: (l) => <span className="font-medium text-heading">{l.name}</span> },
    { header: 'Class', cell: (l) => t(l.type) },
    { header: 'Cash In', cell: (l) => <HalalasCell value={l.inflowHalalas} />, className: 'text-end' },
    { header: 'Cash Out', cell: (l) => <HalalasCell value={l.outflowHalalas} />, className: 'text-end' },
    { header: 'Net', cell: (l) => <HalalasCell value={l.netHalalas} strong />, className: 'text-end' },
  ]

  /* No posted entry in the period touched a cash account. The movement
   * tables would be empty and the stats all zero; the reconciliation stays,
   * because opening and closing cash can still be non-zero. */
  const noCashMoved =
    data !== undefined &&
    data.totals.inflowHalalas === 0 &&
    data.totals.outflowHalalas === 0 &&
    data.totals.netHalalas === 0 &&
    data.byAccount.every((l) => l.inflowHalalas === 0 && l.outflowHalalas === 0)

  type ClassLine = CashFlowReportClass
  const classColumns: Column<ClassLine>[] = [
    { header: 'Class', cell: (c) => <span className="font-medium text-heading">{t(c.type)}</span> },
    { header: 'Cash In', cell: (c) => <HalalasCell value={c.inflowHalalas} />, className: 'text-end' },
    { header: 'Cash Out', cell: (c) => <HalalasCell value={c.outflowHalalas} />, className: 'text-end' },
    { header: 'Net', cell: (c) => <HalalasCell value={c.netHalalas} strong />, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading the cash-flow statement..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /accounting/reports/cash-flow" />
          <NotTrackedNote title="Method: direct, grouped by counter account">
            {t(
              'Each cash movement is classified by the account on the other side of the entry and that account’s recorded class. No journal entry or account is classified as operating, investing or financing activity, so that split is not shown and not estimated.',
            )}
          </NotTrackedNote>
          {noCashMoved ? (
            <Card className="p-6">
              <EmptyState
                icon="ArrowUpDown"
                title="No cash moved in this period"
                description="No posted journal entry in this period touches a cash account. The cash balance is reconciled below. Choose another period above."
              />
            </Card>
          ) : (
            <>
              <StatRow stats={stats} />
              <Section title="By class" subtitle="The counter account's recorded class">
                <DataTable
                  caption="Cash flow by class"
                  columns={classColumns}
                  rows={data.byClass}
                  rowKey={(c) => c.type}
                  mobileCard={(c) => (
                    <>
                      <MobileCardHeader title={t(c.type)} trailing={<HalalasCell value={c.netHalalas} strong />} />
                      <MobileCardRow label={t('Cash In')}>
                        <HalalasCell value={c.inflowHalalas} />
                      </MobileCardRow>
                      <MobileCardRow label={t('Cash Out')}>
                        <HalalasCell value={c.outflowHalalas} />
                      </MobileCardRow>
                    </>
                  )}
                />
              </Section>
              <Section title="By counter account">
                <DataTable
                  caption="Cash flow by counter account"
                  columns={accountColumns}
                  rows={data.byAccount}
                  rowKey={(l) => l.code}
                  mobileCard={(l) => (
                    <>
                      <MobileCardHeader title={`${l.code} · ${l.name}`} trailing={<HalalasCell value={l.netHalalas} strong />} />
                      <MobileCardRow label={t('Cash In')}>
                        <HalalasCell value={l.inflowHalalas} />
                      </MobileCardRow>
                      <MobileCardRow label={t('Cash Out')}>
                        <HalalasCell value={l.outflowHalalas} />
                      </MobileCardRow>
                    </>
                  )}
                />
              </Section>
            </>
          )}
          <Section title="Reconciliation to the cash account">
            <dl className="grid grid-cols-1 gap-2 text-[13px] sm:grid-cols-2">
              <Row label="Opening cash" value={data.reconciliation.openingCashHalalas} />
              <Row label="Net cash flow" value={data.reconciliation.netFlowHalalas} />
              <Row label="Closing cash" value={data.reconciliation.closingCashHalalas} />
              <Row label="Difference" value={data.reconciliation.differenceHalalas} />
            </dl>
            <p className="m-0 text-[12.5px] text-muted">
              {data.reconciliation.reconciled
                ? t('Opening cash plus the net flow equals closing cash.')
                : t('Opening cash plus the net flow does not equal closing cash by the difference shown.')}{' '}
              {t('Cash accounts:')}{' '}
              <span dir="ltr" translate="no" className="font-mono text-body">
                {data.cashAccounts.map((a) => `${a.code} ${a.name}`).join(', ')}
              </span>
            </p>
          </Section>
        </>
      ) : null}
    </div>
  )
}

type CashFlowReportClass = { type: string; inflowHalalas: number; outflowHalalas: number; netHalalas: number }

function Row({ label, value }: { label: string; value: number }) {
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
