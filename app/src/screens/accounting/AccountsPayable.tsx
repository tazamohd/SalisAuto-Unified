import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { formatSar } from '@/components/ui/Money'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements, type PayableSupplier } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { HalalasCell } from './StatementViews'
import { usePayables } from './useFinanceStatements'

/** Accounts Payable (BLK-013 wave 2, pack AA).
 *
 *  What the organization owes its suppliers as at the end of the period, from
 *  `GET /accounting/reports/payables`. The total is the AP control account's
 *  balance — the trial balance's figure. It is split by supplier through the
 *  goods receipts that credited it: a receipt posts with the purchase order's
 *  code as its reference, and the purchase order names the supplier. What the
 *  control account holds that no purchase order explains (an opening balance, a
 *  manual posting) is shown as its own line, so the supplier rows and that line
 *  always add up to the control balance on the server.
 *
 *  Not shown: aging buckets. Their boundaries would be a business value nobody
 *  has set, and no supplier payment is recorded against a receipt to age from;
 *  each supplier's first and last posting date is what the records support. */
export function AccountsPayable() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = usePayables(query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="Truck"
      title="Accounts Payable"
      subtitle="What is owed to suppliers, from the AP control account"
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
          icon="Truck"
          title="Accounts Payable"
          collection="GET /accounting/reports/payables"
          detail="Supplier balances are derived by the server from the AP control account and the goods receipts posted to it. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const stats: Stat[] = data
    ? [
        { label: 'Total Payable', value: formatSar(fromHalalas(data.totalHalalas)), caption: 'AP control account', highlight: true },
        {
          label: 'Attributed To Suppliers',
          value: formatSar(fromHalalas(data.attributedHalalas)),
          caption: 'Through purchase orders',
          tone: 'info',
        },
        {
          label: 'Not Attributed',
          value: formatSar(fromHalalas(data.unattributedHalalas)),
          caption: 'No purchase order behind it',
          tone: data.unattributedHalalas !== 0 ? 'warning' : undefined,
        },
        { label: 'Suppliers', value: data.suppliers.length, caption: 'With a posted receipt' },
      ]
    : []

  const columns: Column<PayableSupplier>[] = [
    { header: 'Supplier', cell: (s) => <span className="font-medium text-heading">{s.supplierName}</span> },
    { header: 'Purchase Orders', cell: (s) => s.purchaseOrders, className: 'text-end' },
    { header: 'Received', cell: (s) => <HalalasCell value={s.billedHalalas} />, className: 'text-end' },
    { header: 'Settled', cell: (s) => <HalalasCell value={s.settledHalalas} />, className: 'text-end' },
    { header: 'Balance', cell: (s) => <HalalasCell value={s.balanceHalalas} strong />, className: 'text-end' },
    { header: 'First Posted', cell: (s) => s.firstPostedOn ?? '—', code: true },
    { header: 'Last Posted', cell: (s) => s.lastPostedOn ?? '—', code: true },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading supplier balances..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /accounting/reports/payables" />
          <StatRow stats={stats} />
          {data.controlAccount === null ? (
            <NotTrackedNote title="No accounts payable account">
              {t('The chart of accounts has no accounts payable control account, so nothing owed to suppliers can be read from the ledger.')}
            </NotTrackedNote>
          ) : null}
          {!data.carriedBalancesIncluded ? (
            <NotTrackedNote title="Your branch's postings only">
              {t(
                'Balances carried on the chart of accounts are organization-wide, and your access covers one branch, so they are left out: the figures below are the journal lines posted in your branch.',
              )}
            </NotTrackedNote>
          ) : null}
          <DataTable
            caption="Supplier balances"
            columns={columns}
            rows={data.suppliers}
            rowKey={(s) => s.supplierId ?? s.supplierName}
            empty={
              <p className="m-0 p-4 text-center text-[13px] text-muted">
                {t('No goods receipt has been posted to accounts payable yet.')}
              </p>
            }
            mobileCard={(s) => (
              <>
                <MobileCardHeader title={s.supplierName} trailing={<HalalasCell value={s.balanceHalalas} strong />} />
                <MobileCardRow label={t('Received')}>
                  <HalalasCell value={s.billedHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Last Posted')} value={s.lastPostedOn ?? '—'} />
              </>
            )}
          />
          <NotTrackedNote title="Why there are no aging buckets">
            {t(
              'Aging needs bucket boundaries the organization has not set, and no supplier payment is recorded against a receipt to age from. Each supplier’s first and last posting date is shown instead.',
            )}
          </NotTrackedNote>
        </>
      ) : null}
    </div>
  )
}
