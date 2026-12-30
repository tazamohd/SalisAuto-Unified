// Design: project/workshop-flow/RevenueReport.dc.html (and .Mobile)
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { Unavailable } from '@/components/ui/Unavailable'
import { NotAvailable } from '@/components/shell/NotAvailable'
import type { InvoiceSummary } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { invoiceStatusLabel } from '@/screens/finance/invoice-status'
import { Sentence } from '@/screens/finance/sentence'

/** The revenue analysis board over `GET /invoices/summary`.
 *
 *  The board draws revenue by service line with job counts, average, margin
 *  and a month-on-month change, plus a branch comparison. The summary the API
 *  serves splits the period by invoice status only, so that split is what is
 *  drawn, in the board's table; every region that would need a service line,
 *  a cost, a prior period or a branch is `Unavailable` rather than a number
 *  made up. Each figure is a server sum in halalas; nothing is added here.
 *  A status row is labelled from `INVOICE_STATUS_LABEL`, never by passing the
 *  server's value to `t()`; an empty status reads "Unknown status". The
 *  «Suggestion only» card has no source and is a `NotAvailable` region. */
export function RevenueBoardView({ summary }: { summary: InvoiceSummary }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
        <Card className="flex flex-col gap-3 p-6">
          <Bilingual en="By service" as="h2" className="font-display text-xl font-bold text-heading" />
          <Unavailable
            label="Revenue by service"
            reason="The invoice summary is not split by service line, so job counts and averages per service are not available."
          />
        </Card>

        <Card className="flex flex-col gap-3 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Bilingual en="By status" as="h2" className="font-display text-xl font-bold text-heading" />
            <span className="text-sm text-muted">
              <Sentence template={t('{count} invoices in range')} values={{ count: summary.count }} />
            </span>
          </div>
          {summary.byStatus.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t('No invoices in range')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-sm">
                <caption className="sr-only">{t('Invoiced by status')}</caption>
                <thead>
                  <tr className="bg-chip text-start text-xs text-muted">
                    <th scope="col" className="px-3 py-2 text-start font-semibold">{t('Status')}</th>
                    <th scope="col" className="px-3 py-2 text-end font-semibold">{t('Invoices')}</th>
                    <th scope="col" className="px-3 py-2 text-end font-semibold">{t('Invoiced')}</th>
                    <th scope="col" className="px-3 py-2 text-end font-semibold">{t('Outstanding')}</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byStatus.map((row) => (
                    <tr key={row.status || 'unknown'} className="border-t border-border">
                      <th scope="row" className="px-3 py-2.5 text-start font-medium text-heading">
                        {t(invoiceStatusLabel(row.status))}
                      </th>
                      <td className="px-3 py-2.5 text-end font-mono" dir="ltr">{row.count}</td>
                      <td className="px-3 py-2.5 text-end"><Money halalas={row.invoicedHalalas} className="font-semibold" /></td>
                      <td className="px-3 py-2.5 text-end"><Money halalas={row.outstandingHalalas} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <aside aria-label={t('Period totals')} className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
        <Card padded className="flex flex-col gap-3">
          <Bilingual en="Period totals" as="h2" className="font-display text-base font-bold text-heading" />
          <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
            <dt className="text-body">{t('Invoiced')}</dt>
            <dd className="m-0 text-end"><Money halalas={summary.invoicedHalalas} className="font-semibold text-heading" /></dd>
            <dt className="text-body">{t('Paid on these invoices')}</dt>
            <dd className="m-0 text-end"><Money halalas={summary.paidHalalas} /></dd>
            <dt className="text-body">{t('Outstanding')}</dt>
            <dd className="m-0 text-end"><Money halalas={summary.outstandingHalalas} /></dd>
            {/* Net of credit and debit notes, as the VAT return is; without them it is only the invoices' VAT. */}
            <dt className="text-body">{summary.outputVatHalalas == null ? t('VAT on invoices') : t('Output VAT')}</dt>
            <dd className="m-0 text-end"><Money halalas={summary.outputVatHalalas ?? summary.vatHalalas} /></dd>
            {summary.period ? (
              <>
                <dt className="text-body">{t('Debit notes')}</dt>
                <dd className="m-0 text-end"><Money halalas={summary.period.debitNoteHalalas} /></dd>
                <dt className="text-body">{t('Credit notes')}</dt>
                <dd className="m-0 text-end"><Money halalas={summary.period.creditNoteHalalas} /></dd>
                <dt className="text-body">{t('Net invoiced')}</dt>
                <dd className="m-0 text-end"><Money halalas={summary.period.netInvoicedHalalas} className="font-semibold text-heading" /></dd>
                {summary.period.collectedHalalas !== null ? (
                  <>
                    <dt className="text-body">{t('Collected in the period')}</dt>
                    <dd className="m-0 text-end"><Money halalas={summary.period.collectedHalalas} /></dd>
                  </>
                ) : null}
              </>
            ) : null}
          </dl>
        </Card>
        <Card padded className="flex flex-col gap-3">
          <Bilingual en="Margin and change" as="h2" className="font-display text-base font-bold text-heading" />
          <Unavailable
            label="Margin and change"
            reason="The server holds no cost figures or previous-month totals for this report."
          />
        </Card>
        <Card padded className="flex flex-col gap-3">
          <Bilingual en="Branches" as="h2" className="font-display text-base font-bold text-heading" />
          <Unavailable
            label="Branch comparison"
            reason="The invoice summary is not split by branch."
          />
        </Card>
        <NotAvailable title="Suggestions" reason="There is no source for suggestions yet." />
      </aside>
    </div>
  )
}
