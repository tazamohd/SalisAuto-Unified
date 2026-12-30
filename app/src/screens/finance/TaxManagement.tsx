import { useMemo, useState } from 'react'
import { FeatureHeader, Section } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar } from '@/components/ui/Money'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Badge } from '@/components/ui/Badge'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import { TAX_TREATMENTS, TAX_TYPE_USES, taxLabel } from '@contract'
import { TaxFormModal, rateToText } from './TaxFormModal'
import { invoiceStatusLabel } from './invoice-status'
import { isLive } from '@/data/repository'
import {
  AggregateGapNotice,
  DateRangeFilter,
  ExportPrintActions,
  ServerScopeNote,
  ServerTotalsNote,
} from '@/screens/accounting/ReportControls'
import { AGGREGATE_GAP } from '@/screens/accounting/reporting'
import { downloadCsv } from '@/lib/csv'
import { useTaxReturn } from '@/screens/accounting/useFinanceReports'
import { issuedDay, outputVatRows, vatReturnCsv } from './output-vat'
import { VAT_RATE_BPS } from './money'
import { fromHalalas, invoiceMoney } from './money'

/** VAT / tax management, at the ZATCA rate.
 *
 *  **The rate is configuration, not a constant baked into a component (§A37).**
 *  It is read from `VAT_RATE_BPS`, the single value `packages/contract`'s pricing
 *  rule uses and the parity test in `finance-money.test.ts` pins the client copy
 *  to. The number shown here is therefore the exact rate the server applied when
 *  it priced each invoice below — one source, so the screen and the ledger cannot
 *  quote different rates. Since F1-06 the organization's taxes are records
 *  (`accounting/taxes`, listed and edited in "Tax rates" below); an invoice line
 *  names one, and the server refuses a line whose rate differs from the header's
 *  15 %, so a different rate becomes possible only when the header rate follows.
 *
 *  **Every VAT figure is the server's.** Each row shows the `taxHalalas` the API
 *  computed for that one invoice, and the period's figures — output VAT, input
 *  VAT and the net payable — are what `GET /accounting/tax/return` computed.
 *  Nothing here adds a money column up: the list holds sale invoices alone —
 *  no supplier bill, and no debit or credit note — while the return counts
 *  all three.
 *
 *  **The list is the return's own population (RAC11).** It lists issued sale
 *  invoices and nothing else, dated by the day each was issued, so the rows and
 *  the figures `GET /accounting/tax/return` reports for the same period agree.
 *  The rule lives in `./output-vat.ts`.
 */

type Invoice = RowOf<'invoices'>
type Tax = RowOf<'accountTaxes'>

const VAT_PERCENT = (VAT_RATE_BPS / 100).toFixed(2)

export function TaxManagement() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  /* Every invoice the API serves, not its first page: the list and the export
   * both read these. With page 1 alone (25 rows on a live API) an export would
   * carry 25 rows under a total that counts them all. */
  const { data: loadedInvoices, isLoading, error, refetch } = useWholeCollection('invoices')
  const invoices = useMemo(() => loadedInvoices ?? [], [loadedInvoices])
  const { can } = useSession()
  const taxes = useCollection('accountTaxes')
  const [taxForm, setTaxForm] = useState<{ record?: Tax } | null>(null)

  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const rows = useMemo(() => outputVatRows(invoices, { query, from, to }), [invoices, query, from, to])

  /* The period's figures, read once here and shown by the panel below and
   * copied into the export — one read, so the two can never disagree. */
  const taxReturn = useTaxReturn({ from: from || undefined, to: to || undefined })

  /* An export on a live build always carries the server's figures for the
   * period, so the button waits until the return has answered; a period with
   * no issued invoice still has a return to file (supplier bills alone put it
   * in a repayment position). It waits for the invoices too: while they load,
   * or after they fail, the file would carry the period's totals over no
   * detail, which reads as a period without a single invoice. On a build with no API there are no server
   * figures to carry, and the rows export on their own as they always did. */
  const invoicesReady = loadedInvoices !== undefined && !error
  const exportReady = isLive ? invoicesReady && Boolean(taxReturn.data) : rows.length > 0

  /* The export ignores the search box. It carries every issued invoice of the
   * chosen period — the invoices the period's figures were computed over — so
   * its rows add up to the totals. The search narrows what is on screen, never
   * what is filed. */
  const exportRows = () => {
    const csv = vatReturnCsv({
      rows: outputVatRows(invoices, { query: '', from, to }),
      vatPercent: VAT_PERCENT,
      taxReturn: isLive ? (taxReturn.data ?? null) : null,
    })
    downloadCsv('vat-return.csv', csv)
  }

  const taxColumns: Column<Tax>[] = [
    { header: 'Code', cell: (x) => x.code, code: true },
    { header: 'Name', cell: (x) => (rtl && x.nameAr ? x.nameAr : x.name) },
    { header: 'Applies To', cell: (x) => taxLabel(TAX_TYPE_USES, x.typeTaxUse, rtl ? 'ar' : 'en') },
    { header: 'Rate', cell: (x) => <span dir="ltr">{taxRateText(x)}</span> },
    { header: 'Tax Category', cell: (x) => taxLabel(TAX_TREATMENTS, x.treatment, rtl ? 'ar' : 'en') },
    { header: 'Tax Account', cell: (x) => (x.accountCode ? <span dir="ltr" className="font-mono">{x.accountCode}</span> : <span className="text-muted">—</span>) },
    { header: 'Status', cell: (x) => <TaxActiveBadge active={x.active} /> },
  ]

  const columns: Column<Invoice>[] = [
    { header: 'Invoice', cell: (i) => i.id, code: true },
    { header: 'Customer', cell: (i) => i.cust },
    /* The issue date and only the issue date. An issued invoice that carries
     * none shows an em dash; the due date is not a stand-in for it (RAC11). */
    { header: 'Issued', cell: (i) => <IssuedCell invoice={i} /> },
    { header: 'Status', cell: (i) => <InvoiceStatusChip status={i.status} /> },
    { header: 'Net', cell: (i) => <NetCell invoice={i} /> },
    { header: `${t('VAT')} ${VAT_PERCENT}%`, cell: (i) => <VatCell invoice={i} /> },
    {
      header: 'Total',
      cell: (i) => <Money sar={fromHalalas(invoiceMoney(i).totalHalalas)} className="font-semibold" />,
    },
  ]

  return (
    <>
      <FeatureHeader
        icon="Percent"
        title={t('Tax Management')}
        subtitle={t('VAT (ZATCA) configuration and output tax')}
        actions={<ExportPrintActions onExport={exportRows} exportDisabled={!exportReady} />}
      />

      <Section
        title={t('VAT configuration')}
        subtitle={t('The rate the server applies to every invoice it prices')}
      >
        <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-1 gap-4 sm:grid-cols-3'}>
          <Card className="flex flex-col gap-1 rounded-lg p-4">
            <p className="text-[11px] font-medium text-muted">{t('Standard rate (ZATCA)')}</p>
            <p className="font-display text-[28px] font-black leading-none text-salis-blue" dir="ltr">
              {VAT_PERCENT}%
            </p>
            <p className="text-[11px] text-muted">{t('Applied to standard-rated supplies')}</p>
          </Card>
          <Card className="flex flex-col gap-1 rounded-lg p-4">
            <p className="text-[11px] font-medium text-muted">{t('Source')}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-heading">
              <Icon name="Settings2" size={15} className="text-salis-blue" />
              {t('Central configuration')}
            </p>
            <p className="text-[11px] text-muted">
              {t('A rate change is a configuration change (§A37), applied server-side to new invoices.')}
            </p>
          </Card>
          <Card className="flex flex-col gap-1 rounded-lg p-4">
            <p className="text-[11px] font-medium text-muted">{t('Basis')}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-heading">
              <Icon name="Calculator" size={15} className="text-salis-blue" />
              {t('On the discounted net')}
            </p>
            <p className="text-[11px] text-muted">{t('Rounded once, half-up, at the last halala')}</p>
          </Card>
        </div>
        <p className="flex items-start gap-1.5 text-[11px] text-muted">
          <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          {t(
            'Taxes are records of the organization. Until the invoice header rate can differ per tenant, the server accepts only 15% sale taxes on an invoice line.',
          )}
        </p>
      </Section>

      <Section
        title={t('Tax rates')}
        subtitle={t('The taxes an invoice line can name, and the accounts their postings go to')}
        toolbar={
          can('accounting', 'c') ? (
            <Button size="md" onClick={() => setTaxForm({})}>
              <Icon name="Plus" size={16} />
              {t('Add Tax')}
            </Button>
          ) : undefined
        }
      >
        {taxes.error ? (
          <ErrorState description={taxes.error.message} onRetry={() => void taxes.refetch()} />
        ) : (
          <DataTable
            caption="Tax rates"
            columns={taxColumns}
            rows={taxes.data ?? []}
            rowKey={(x) => String(x._id ?? x.code)}
            loading={taxes.isLoading}
            onRowClick={can('accounting', 'e') ? (x) => setTaxForm({ record: x }) : undefined}
            mobileCard={(x) => (
              <>
                <MobileCardHeader title={x.code} code trailing={<TaxActiveBadge active={x.active} />} />
                <MobileCardRow>{rtl && x.nameAr ? x.nameAr : x.name}</MobileCardRow>
                <MobileCardRow label={t('Rate')}>{taxRateText(x)}</MobileCardRow>
                <MobileCardRow label={t('Applies To')}>{taxLabel(TAX_TYPE_USES, x.typeTaxUse, rtl ? 'ar' : 'en')}</MobileCardRow>
              </>
            )}
            empty={
              <EmptyState
                icon="Percent"
                title={t('No taxes yet')}
                description={t('Add the taxes your invoices use.')}
              />
            }
          />
        )}
      </Section>
      {taxForm ? <TaxFormModal open existingRecord={taxForm.record} onClose={() => setTaxForm(null)} /> : null}

      <Section
        title={t('Output VAT by invoice')}
        subtitle={t('The VAT the server charged on each issued invoice')}
        toolbar={
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Invoice or customer')}
                aria-label={t('Search invoices')}
                inputSize="sm"
              />
            </label>
            <DateRangeFilter from={from} to={to} onFrom={setFrom} onTo={setTo} />
          </div>
        }
      >
        {isLive ? <TaxReturnPanel query={taxReturn} /> : <AggregateGapNotice endpoint={AGGREGATE_GAP.tax} />}

        {error ? (
          <ErrorState description={error.message} onRetry={() => void refetch()} />
        ) : (
          <DataTable
            caption="Output VAT by invoice"
            columns={columns}
            rows={rows}
            rowKey={(i) => String(i.id)}
            loading={isLoading}
            mobileCard={(i) => {
              const money = invoiceMoney(i)
              return (
                <>
                  <MobileCardHeader title={String(i.id)} code />
                  <MobileCardRow>{i.cust}</MobileCardRow>
                  <MobileCardRow label={t('Issued')}>
                    <IssuedCell invoice={i} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Status')}>
                    <InvoiceStatusChip status={i.status} />
                  </MobileCardRow>
                  <MobileCardRow label={`${t('VAT')} ${VAT_PERCENT}%`}>
                    <VatCell invoice={i} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Total')}>
                    <Money sar={fromHalalas(money.totalHalalas)} className="font-semibold text-heading" />
                  </MobileCardRow>
                </>
              )
            }}
            empty={
              <EmptyState
                icon="Percent"
                title={t('No output VAT in range')}
                description={t('No issued invoices match these filters.')}
              />
            }
          />
        )}
        <ServerScopeNote />
      </Section>
    </>
  )
}

/** The VAT return figure, live only. On a build with an API this replaces the
 *  gap notice with what `GET /accounting/tax/return` computed: output VAT for
 *  the period at the configured rate. `query` is the screen's own read of the
 *  return, handed in so the panel and the CSV export show and copy the same
 *  figures. Input VAT arrives `inputVatModelled:false` from an older server —
 *  expense-side VAT is not tracked there — so that case deliberately shows **no
 *  net payable**: a net that subtracts an input VAT of nothing would read as
 *  reconciled when it is simply not modelled. `financeReports` is null on the
 *  fixtures, so this never mounts there. */
function TaxReturnPanel({ query }: { query: ReturnType<typeof useTaxReturn> }) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  if (query.isLoading) return <Loading label={t('Computing the return…')} />
  if (query.error || !query.data) {
    return <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
  }

  const r = query.data
  const ratePercent = (r.rateBps / 100).toFixed(2)

  return (
    <div className="flex flex-col gap-3">
      <ServerTotalsNote endpoint="GET /accounting/tax/return" />
      <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-1 gap-4 sm:grid-cols-3'}>
        <Card className="flex flex-col gap-1 rounded-lg p-4">
          <p className="text-[11px] font-medium text-muted">
            {t('Output VAT')} ({ratePercent}%)
          </p>
          <p className="font-display text-[24px] font-black leading-tight text-salis-blue" dir="ltr">
            {formatSar(fromHalalas(r.outputVatHalalas))}
          </p>
          <p className="text-[11px] text-muted">
            {r.invoiceCount} {t('issued invoices in range')}
          </p>
        </Card>
        <Card className="flex flex-col gap-1 rounded-lg p-4">
          <p className="text-[11px] font-medium text-muted">{t('Taxable sales')}</p>
          <p className="mt-1 text-[18px] font-bold text-heading" dir="ltr">
            {formatSar(fromHalalas(r.taxableSalesHalalas))}
          </p>
          <p className="text-[11px] text-muted">{t('Net of discount, the VAT base')}</p>
        </Card>
        {/* ── BLK-013 pack S: input VAT is recorded on supplier bills now. When
         * the server says so, show its figure and the net payable it computed;
         * against an older server (or a payload without the figure) the
         * "Not modelled" card below stays, unchanged. */}
        {r.inputVatStatus === 'recorded' && r.inputVatHalalas != null && r.netVatPayableHalalas != null ? (
          <Card className="flex flex-col gap-1 rounded-lg p-4">
            <p className="text-[11px] font-medium text-muted">{t('Input VAT')}</p>
            <p className="mt-1 text-[18px] font-bold text-heading" dir="ltr">
              {formatSar(fromHalalas(r.inputVatHalalas))}
            </p>
            <p className="text-[11px] text-muted">
              {t('Net VAT payable')}:{' '}
              <span className="font-semibold text-heading" dir="ltr">
                {formatSar(fromHalalas(r.netVatPayableHalalas))}
              </span>
            </p>
            <p className="text-[11px] text-muted">
              {t('From posted supplier bills dated in the period. Expenses recorded without a supplier bill carry no VAT split.')}
            </p>
          </Card>
        ) : (
        <Card className="flex flex-col gap-1 rounded-lg p-4">
          <p className="text-[11px] font-medium text-muted">{t('Input VAT')}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-heading">
            <Icon name="Info" size={15} className="text-salis-orange-ink" />
            {t('Not modelled')}
          </p>
          <p className="text-[11px] text-muted">
            {t(
              'Expense-side VAT is not tracked yet, so no net payable is shown — output VAT is not a filing figure on its own.',
            )}
          </p>
        </Card>
        )}
        {/* ── end pack S ── */}
      </div>
    </div>
  )
}

/** `15%` for a percent tax, `SAR 2.50` for a fixed one. */
function taxRateText(tax: Tax): string {
  return tax.amountType === 'fixed' ? formatSar(fromHalalas(tax.amountBps)) : `${rateToText(tax.amountBps)}%`
}

function TaxActiveBadge({ active }: { active: boolean }) {
  const { t } = usePreferences()
  return (
    <Badge
      background={active ? 'var(--tint-blue)' : 'var(--tint-neutral)'}
      color={active ? 'var(--salis-blue)' : 'var(--text-muted)'}
    >
      <Icon name={active ? 'CircleCheck' : 'Archive'} size={12} className="me-1" />
      {t(active ? 'Active' : 'Archived')}
    </Badge>
  )
}

function NetCell({ invoice }: { invoice: Invoice }) {
  const money = invoiceMoney(invoice)
  if (!money.fromServer) return <span className="text-muted">—</span>
  return <Money sar={fromHalalas(money.subtotalHalalas - money.discountHalalas)} className="text-body" />
}

/** The issue date in the workshop's calendar, or an em dash when the row has
 *  none. Never another date in its place. */
function IssuedCell({ invoice }: { invoice: Invoice }) {
  const day = issuedDay(invoice)
  return day ? (
    <span dir="ltr" className="font-mono">
      {day}
    </span>
  ) : (
    <span className="text-muted">—</span>
  )
}

/** The invoice's status as a chip: the word is always on it, so the tone is
 *  never the only cue. The label comes from the contract's whole lifecycle
 *  (`invoice-status.ts`), so a raw server value never reaches `t()`. */
function InvoiceStatusChip({ status }: { status: string }) {
  const { t } = usePreferences()
  return <StatusChip tone={statusTone(status)}>{t(invoiceStatusLabel(status))}</StatusChip>
}

function VatCell({ invoice }: { invoice: Invoice }) {
  const money = invoiceMoney(invoice)
  if (!money.fromServer) return <span className="text-muted">—</span>
  return <Money sar={fromHalalas(money.taxHalalas)} className="font-semibold text-heading" />
}
