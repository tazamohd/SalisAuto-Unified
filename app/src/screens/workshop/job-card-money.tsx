import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import type { JobPartRequestRow } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Panel } from '@/components/ui/FieldGrid'
import { Money, SummaryRow } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { useBiLabel } from '@/components/ui/BiLabel'
import { EmptyState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { invoiceStanding } from '@/screens/finance/invoice-status'
import { jobTotalsApi, type JobTotalBreakdown } from '@/data/repository'
import { isAccessRefusal } from './job-card-access'
import { panelState, type InvoiceRow, type PanelRead } from './job-card-detail-parts'
import { IssuedPartRows } from './issued-parts'
import type { JobRow } from './stages'
import type { EstimateRow } from './job-card-detail-parts'

/** The parts this card consumed: the requests the storekeeper issued to the
 *  workshop for it.
 *
 *  Not the invoice's lines. An invoice line is what was *billed* — it may
 *  carry a markup and it may sit on another job — while an issued part
 *  request is what the workshop was handed. No price either: a part request
 *  carries none, and what the job was billed is on the totals card. */
export function PartsPanel({ parts, read }: { parts: readonly JobPartRequestRow[]; read: PanelRead }) {
  const { t } = usePreferences()
  const title = useBiLabel('Parts')

  return (
    <Panel icon="Package" title={title.both}>
      {panelState(read) ?? (parts.length === 0 ? (
        <EmptyState
          icon="Package"
          title={t('No parts recorded')}
          description={t('Parts appear here once they are issued to this job card.')}
        />
      ) : (
        <IssuedPartRows rows={parts} />
      ))}
    </Panel>
  )
}

/** The money, exactly as the server computed it.
 *
 *  `GET /job-totals/:id` decides which document speaks for the job — its live
 *  invoices net of credit, else its latest approved estimate — and gives the
 *  parts and labour the board draws, so nothing here adds money up. It is the
 *  same definition the job-card list shows, and a total taken from an estimate
 *  says so.
 *
 *  A build with no API has no totals endpoint; there the invoice's own stored
 *  figures are shown when it has one. */
export function CostSummary({
  invoice,
  invoiceRead,
  quotes = [],
  job,
  heading,
}: {
  invoice?: InvoiceRow
  /** The invoice read itself, which only a build with no API shows money from. */
  invoiceRead: PanelRead
  /** The card's draft and sent estimates. */
  quotes?: readonly EstimateRow[]
  job: JobRow
  /** The desktop board titles this card «الملخص المالي · Totals»; the
   *  heading stays when there is no total, so the region says what it is
   *  and that it is empty rather than vanishing. */
  heading?: boolean
}) {
  const { t } = usePreferences()
  const { can, fieldHidden } = useSession()
  const navigate = useNavigate()
  const jobRef = job._id
  /* The server's own rule for who may read a total at all (FIX-009). */
  const mayReadMoney = can('invoices', 'v') || (can('estimates', 'v') && !fieldHidden('Estimate prices'))
  const api = jobTotalsApi

  const breakdown = useQuery({
    queryKey: ['job-total', jobRef],
    queryFn: () => (api && jobRef ? api.breakdown(jobRef) : Promise.reject(new Error('No totals API'))),
    enabled: mayReadMoney && api !== null && Boolean(jobRef),
    /* Never from cache, as on the list: an estimate approved or an invoice
     * issued on another screen moves this figure. */
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  })
  const refused = isAccessRefusal(breakdown.error)
  const read: PanelRead =
    api === null
      ? { ...invoiceRead, denied: !mayReadMoney || invoiceRead.denied }
      : {
          loading: breakdown.isLoading,
          denied: !mayReadMoney || refused,
          failure:
            breakdown.isError && !refused
              ? { message: breakdown.error.message, retry: () => void breakdown.refetch() }
              : null,
        }
  const total = breakdown.data?.total ?? null
  const waiting = panelState(read)
  const billed = api === null ? Boolean(invoice) : total?.source === 'invoice'
  /* A reader of estimates alone cannot be told whether the job was invoiced. */
  const seesInvoices = breakdown.data?.invoicesVisible ?? can('invoices', 'v')

  /* P0-3: the way to raise the invoice, on the screen every job-card link in
   * the product opens. Offered only to a role the server will accept; the
   * draft itself refuses with the DF-002 message until the card reaches
   * delivery. */
  const createInvoice =
    !billed && can('invoices', 'c') ? (
      <Button variant="secondary" onClick={() => navigate(`/invoice-create?job=${encodeURIComponent(job.id ?? job._id ?? '')}`)}>
        {t('Create invoice')}
      </Button>
    ) : undefined

  return (
    <Card className="flex flex-col gap-2 p-5">
      {heading ? <h2 className="m-0 font-display text-title-md text-heading">{t('Totals')}</h2> : null}
      {waiting ??
        (total ? (
          <Figures total={total} />
        ) : invoice ? (
          <>
            <SummaryRow label={t('Subtotal')} halalas={invoice.subtotalHalalas} />
            <SummaryRow label={t('VAT 15%')} halalas={invoice.taxHalalas} />
            <GrandTotal halalas={invoice.totalHalalas ?? 0} />
          </>
        ) : quotes.length > 0 ? (
          createInvoice
        ) : (
          <EmptyState
            icon="Receipt"
            title={t(seesInvoices ? 'Not invoiced yet' : 'Not quoted')}
            description={t('A total appears once an estimate is approved or the job card is invoiced.')}
            action={createInvoice}
          />
        ))}
      {!waiting && billed && invoice ? (
        <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-muted">
          {t('Invoice')} <MonoId id={invoice.id} to={`/invoice-detail?id=${encodeURIComponent(invoice.id)}`} />
          <StatusChip tone={toneOf(invoiceStanding(invoice).status)}>{t(invoiceStanding(invoice).label)}</StatusChip>
        </p>
      ) : null}
      {!waiting && total?.source === 'estimate' ? (
        <>
          <p className="m-0 text-xs text-muted">
            {t(
              seesInvoices
                ? 'From the approved estimate. This job card is not invoiced yet.'
                : 'From the approved estimate.',
            )}
          </p>
          {createInvoice}
        </>
      ) : null}
      {waiting ? null : <QuotedTotals quotes={quotes} />}
    </Card>
  )
}

/** Estimates the customer has not approved yet, apart from the totals above: a
 *  quote is not what the job costs until it is approved. The server sends no
 *  figure to a role that may not see estimate prices, and this says so. */
function QuotedTotals({ quotes }: { quotes: readonly EstimateRow[] }) {
  const { t } = usePreferences()
  if (quotes.length === 0) return null
  return (
    <section
      aria-label={t('Quoted, awaiting approval')}
      data-testid="quoted-totals"
      className="mt-1 flex flex-col gap-2 rounded-lg border border-dashed border-border bg-inset p-3"
    >
      <h3 className="m-0 text-sm font-semibold text-heading">{t('Quoted, awaiting approval')}</h3>
      {quotes.map((quote) => (
        <div key={quote._id ?? quote.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex flex-wrap items-center gap-2">
            <MonoId id={quote.id} />
            <StatusChip tone={toneOf(quote.status)}>{t(quote.status === 'draft' ? 'Draft' : 'Sent')}</StatusChip>
          </span>
          {quote.totalHalalas == null ? (
            <span className="text-xs text-muted">{t('Hidden for your role')}</span>
          ) : (
            <Money sar={quote.totalHalalas / 100} className="font-semibold text-heading" />
          )}
        </div>
      ))}
      <p className="m-0 text-xs text-muted">{t('Including VAT. Not part of the total until it is approved.')}</p>
    </section>
  )
}

function Figures({ total }: { total: JobTotalBreakdown }) {
  const { t } = usePreferences()
  return (
    <>
      {total.split ? (
        <>
          <SummaryRow label={t('Parts')} halalas={total.split.partsHalalas} />
          <SummaryRow label={t('Labour')} halalas={total.split.labourHalalas} />
          {total.split.otherHalalas > 0 ? (
            <SummaryRow label={t('Other')} halalas={total.split.otherHalalas} />
          ) : null}
        </>
      ) : (
        <SummaryRow label={t('Subtotal')} halalas={total.subtotalHalalas} />
      )}
      {total.discountHalalas > 0 ? <SummaryRow label={t('Discount')} halalas={-total.discountHalalas} /> : null}
      <SummaryRow label={t('VAT 15%')} halalas={total.taxHalalas} />
      {total.creditedHalalas > 0 ? <SummaryRow label={t('Credited')} halalas={-total.creditedHalalas} /> : null}
      <GrandTotal halalas={total.totalHalalas} />
    </>
  )
}

function GrandTotal({ halalas }: { halalas: number }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center justify-between gap-3 border-0 border-t border-solid border-border pt-2 text-xl font-bold text-heading">
      <span>{t('Grand Total')}</span>
      <Money sar={halalas / 100} className="font-semibold" />
    </div>
  )
}
