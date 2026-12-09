import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { formatSar } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { AgingBucket, AgingSide } from '@contract'
import { useAging } from './useFinanceReports'
import { refusalText } from '@/lib/refusal-text'

/** The aging panel, for either side of the ledger (finance F2-09).
 *
 *  One component for receivables and payables because the question is the
 *  same one — how old is the money, and whose — and the server answers both
 *  from one SQL CASE (`server/src/accounting/aging.ts`). A second panel for
 *  the customer side would be a second chance for "over 90 days" to mean two
 *  things.
 *
 *  Every figure here is the server's. The buckets, the per-partner split and
 *  the ordering all arrive computed: a page of rows summed in the browser
 *  would report a page's worth of debt as the whole (§A10), and the browser's
 *  own clock is not the workshop's calendar — the as-of date comes back with
 *  the report.
 *
 *  Colour: the buckets carry no red. Overdue money is the warning tone
 *  (orange) and a bucket with nothing in it is muted; nothing in this panel
 *  is drawn in a hue the brand does not have. */

/** Exported for "Close the month", which names the oldest bucket carrying
 *  anything: one label per bucket in the product, so "over 90 days" cannot
 *  come to mean two things on two screens. */
export const BUCKET_LABEL: Record<AgingBucket, string> = {
  current: 'Not yet due',
  d1_30: '1–30 days overdue',
  d31_60: '31–60 days overdue',
  d61_90: '61–90 days overdue',
  d90_plus: 'Over 90 days overdue',
}

const sar = (halalas: number) => formatSar(halalas / 100)

/** Overdue buckets are the warning tone; `current` is not overdue, so it is
 *  not warned about. */
export const isOverdue = (bucket: AgingBucket) => bucket !== 'current'

interface AgingPanelProps {
  side: AgingSide
  /** False where the screen already prints the five buckets from its own
   *  summary endpoint — Accounts Payable does — so the panel adds the
   *  per-counterparty split without repeating the strip above it. */
  buckets?: boolean
}

export function AgingPanel({ side, buckets = true }: AgingPanelProps) {
  const { t, rtl } = usePreferences()
  const { data, isLoading, isError, error, refetch } = useAging({ side })

  const noun = side === 'receivable' ? t('invoices') : t('bills')
  const heading = side === 'receivable' ? t('Aging of open invoices') : t('Aging of open bills')
  const partnerHeading = side === 'receivable' ? t('By customer') : t('By supplier')
  const partnerColumn = side === 'receivable' ? 'Customer' : 'Supplier'

  if (isLoading) return <Loading label={t('Loading the aging report…')} />
  if (isError) {
    return <ErrorState description={refusalText(error, t, rtl)} onRetry={() => void refetch()} />
  }
  if (!data) return null

  const columns: Column<(typeof data.partners)[number]>[] = [
    {
      header: partnerColumn,
      cell: (row) => <span className="font-medium text-heading">{row.partnerName}</span>,
    },
    ...data.buckets.map(
      (bucket): Column<(typeof data.partners)[number]> => ({
        header: BUCKET_LABEL[bucket.bucket],
        className: 'text-end',
        cell: (row) => {
          const cell = row.buckets.find((b) => b.bucket === bucket.bucket)
          const amount = cell?.balanceHalalas ?? 0
          if (amount === 0) return <span className="text-muted">—</span>
          return (
            <span
              dir="ltr"
              className={`font-mono ${isOverdue(bucket.bucket) ? 'font-semibold text-[color:var(--salis-orange-ink)]' : 'text-heading'}`}
            >
              {sar(amount)}
            </span>
          )
        },
      }),
    ),
    {
      header: 'Total',
      className: 'text-end',
      cell: (row) => (
        <span dir="ltr" className="font-mono font-bold text-heading">
          {sar(row.totalHalalas)}
        </span>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-3">
      {buckets ? (
      <Card className="rounded-xl p-4">
        <p className="text-xs font-semibold text-heading">
          {heading}{' '}
          <span className="font-normal text-muted" dir="ltr">
            ({data.asOf})
          </span>
        </p>
        <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-5">
          {data.buckets.map((bucket) => (
            <li key={bucket.bucket} className="rounded-lg bg-inset p-3">
              <p className="text-[11px] font-medium text-muted">{t(BUCKET_LABEL[bucket.bucket])}</p>
              <p
                className={`mt-1 font-mono text-sm font-bold ${
                  bucket.balanceHalalas > 0 && isOverdue(bucket.bucket)
                    ? 'text-[color:var(--salis-orange-ink)]'
                    : 'text-heading'
                }`}
                dir="ltr"
              >
                {sar(bucket.balanceHalalas)}
              </p>
              <p className="text-[11px] text-muted">
                {bucket.count} {noun}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-muted">
          {side === 'receivable'
            ? t('These are invoices outstanding, not the receivables ledger balance, which also carries receipts not yet matched to an invoice.')
            : t('These are bills outstanding, not the accounts-payable ledger balance, which also holds goods received but not yet billed.')}
        </p>
      </Card>
      ) : null}

      <Card className="rounded-xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-semibold text-heading">{partnerHeading}</p>
          <p className="text-[11px] text-muted">{t('Oldest money first')}</p>
        </div>
        <DataTable
          caption={side === 'receivable' ? 'Receivable aging by customer' : 'Payable aging by supplier'}
          columns={columns}
          rows={data.partners}
          rowKey={(row) => `${row.partnerId ?? ''}-${row.partnerName}`}
          mobileCard={(row) => (
            <>
              <MobileCardHeader
                title={row.partnerName}
                trailing={
                  <span dir="ltr" className="font-mono text-sm font-bold text-heading">
                    {sar(row.totalHalalas)}
                  </span>
                }
              />
              {row.buckets
                .filter((bucket) => bucket.balanceHalalas !== 0)
                .map((bucket) => (
                  <MobileCardRow key={bucket.bucket} label={t(BUCKET_LABEL[bucket.bucket])}>
                    <span
                      dir="ltr"
                      className={`font-mono ${isOverdue(bucket.bucket) ? 'font-semibold text-[color:var(--salis-orange-ink)]' : ''}`}
                    >
                      {sar(bucket.balanceHalalas)}
                    </span>
                  </MobileCardRow>
                ))}
            </>
          )}
          empty={
            <EmptyState
              icon="CheckCircle"
              title={side === 'receivable' ? t('Nothing is owed to the workshop') : t('Nothing is owed by the workshop')}
            />
          }
        />
      </Card>
    </div>
  )
}
