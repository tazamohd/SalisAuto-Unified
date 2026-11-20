import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { formatSar } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { AgingBucket, AgingPartnerRow, AgingReport } from '@contract'

/** The aging half of the Receivables artboard
 *  (`project/workshop-flow/Receivables{,.Mobile}.dc.html`).
 *
 *  Every figure is the server's: `GET /accounting/reports/aging` buckets the
 *  open invoices and splits them per customer in SQL, as of the workshop's own
 *  calendar date. The board draws four buckets; the server keeps five (it
 *  separates "not yet due" from "1-30 overdue"), and the five are shown rather
 *  than folding two of them in the browser.
 *
 *  Drawn on the board and not here, because nothing in the system holds it:
 *  the credit limit and its utilisation bar, the customer's credit terms, the
 *  "hold credit" suggestion, the last-reminder column and the Remind and
 *  Statement actions. */

export const AGING_ORDER: readonly AgingBucket[] = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus']

const BUCKET_LABEL: Record<AgingBucket, string> = {
  current: 'Not yet due',
  d1_30: '1–30 days overdue',
  d31_60: '31–60 days overdue',
  d61_90: '61–90 days overdue',
  d90_plus: 'Over 90 days overdue',
}

/** One swatch per bucket: blue for money that is fine, orange as it ages (the
 *  palette has no third family). */
const BUCKET_COLOUR: Record<AgingBucket, string> = {
  current: 'var(--salis-blue)',
  d1_30: 'var(--salis-navy)',
  d31_60: 'var(--salis-orange)',
  d61_90: 'var(--salis-orange-hover)',
  d90_plus: 'var(--salis-orange-ink)',
}

const sar = (halalas: number) => formatSar(halalas / 100)
const isOverdue = (bucket: AgingBucket) => bucket !== 'current'

/*  The bands the board tints. It draws four buckets and warns on the last two
 *  only; the server keeps five, splitting the board's «0-30 · Current» into
 *  «not yet due» and «1-30 overdue», so its two warned bands map onto these two
 *  exactly. `isOverdue` is shared with the aging panel and the month close, so
 *  the narrower rule lives here rather than in that predicate. */
const TINTED_BUCKETS = new Set<AgingBucket>(['d61_90', 'd90_plus'])

export function balanceIn(partner: AgingPartnerRow, bucket: AgingBucket | ''): number {
  if (!bucket) return partner.totalHalalas
  return partner.buckets.find((entry) => entry.bucket === bucket)?.balanceHalalas ?? 0
}

/** The oldest bucket a customer has money in: the board's "Oldest" column as
 *  far as the server answers it — a band, not a day count. */
export function oldestBucket(partner: AgingPartnerRow): AgingBucket | null {
  for (const bucket of [...AGING_ORDER].reverse()) {
    if (balanceIn(partner, bucket) > 0) return bucket
  }
  return null
}

interface AgingBoardProps {
  aging: { data?: AgingReport; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  selected: AgingBucket | ''
  onSelect: (next: AgingBucket | '') => void
}

export function AgingBoard({ aging, selected, onSelect }: AgingBoardProps) {
  const { t } = usePreferences()
  const { data } = aging
  if (aging.isLoading) return <Loading label={t('Loading the aging report…')} />
  if (aging.isError) {
    return (
      <ErrorState
        description={aging.error instanceof Error ? aging.error.message : undefined}
        onRetry={() => void aging.refetch()}
      />
    )
  }
  if (!data) return null

  const positive = data.buckets.reduce((sum, bucket) => sum + Math.max(0, bucket.balanceHalalas), 0)
  const ordered = AGING_ORDER.flatMap((key) => data.buckets.filter((bucket) => bucket.bucket === key))

  return (
    <section aria-label={t('Aging')} className="flex flex-col gap-3">
      {positive > 0 ? (
        <div
          role="img"
          aria-label={t('How the outstanding money splits by age')}
          className="flex h-3 w-full overflow-hidden rounded-full bg-inset"
        >
          {ordered.map((bucket) =>
            bucket.balanceHalalas > 0 ? (
              <span
                key={bucket.bucket}
                style={{ width: `${(bucket.balanceHalalas / positive) * 100}%`, background: BUCKET_COLOUR[bucket.bucket] }}
              />
            ) : null,
          )}
        </div>
      ) : null}
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-5">
        {ordered.map((bucket) => {
          const on = selected === bucket.bucket
          const warn = TINTED_BUCKETS.has(bucket.bucket) && bucket.balanceHalalas > 0
          return (
            <li key={bucket.bucket}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(on ? '' : bucket.bucket)}
                className={cn(
                  'flex min-h-[44px] w-full flex-col gap-1 rounded-xl border px-4 py-3.5 text-start',
                  on ? 'border-2 border-salis-blue' : 'border-border',
                  warn ? 'bg-orange-tint text-orange-ink' : 'bg-card text-body',
                )}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: BUCKET_COLOUR[bucket.bucket] }} />
                  {t(BUCKET_LABEL[bucket.bucket])}
                </span>
                <span dir="ltr" className="font-mono text-base font-semibold">
                  {sar(bucket.balanceHalalas)}
                </span>
                <span className="text-xs text-muted">
                  {bucket.count} {t('invoices')}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="m-0 text-[11px] text-muted">
        {t('These are invoices outstanding, not the receivables ledger balance, which also carries receipts not yet matched to an invoice.')}{' '}
        <span dir="ltr">({data.asOf})</span>
      </p>
    </section>
  )
}

export function CustomerBalances({ report, selected }: { report: AgingReport | undefined; selected: AgingBucket | '' }) {
  const { t } = usePreferences()
  const partners = (report?.partners ?? []).filter((partner) => balanceIn(partner, selected) > 0)
  const columns: Column<AgingPartnerRow>[] = [
    { header: 'Account', cell: (row) => <span className="font-medium text-heading">{row.partnerName}</span> },
    {
      header: selected ? 'In this bucket' : 'Balance',
      className: 'text-end',
      cell: (row) => (
        <span dir="ltr" className="font-mono font-semibold text-heading">
          {sar(balanceIn(row, selected))}
        </span>
      ),
    },
    {
      header: 'Oldest',
      cell: (row) => {
        const oldest = oldestBucket(row)
        return oldest ? (
          <span className={isOverdue(oldest) ? 'text-orange-ink' : 'text-body'}>{t(BUCKET_LABEL[oldest])}</span>
        ) : (
          <span className="text-muted">—</span>
        )
      },
    },
  ]
  return (
    <Card className="flex flex-col gap-3 rounded-xl p-4">
      <h2 className="m-0 text-base font-bold text-heading">{t('By customer')}</h2>
      <DataTable
        caption="Receivable balances by customer"
        columns={columns}
        rows={partners}
        rowKey={(row) => `${row.partnerId ?? ''}-${row.partnerName}`}
        mobileCard={(row) => {
          const oldest = oldestBucket(row)
          return (
            <>
              <MobileCardHeader
                title={row.partnerName}
                trailing={
                  <span dir="ltr" className="font-mono text-sm font-bold text-heading">
                    {sar(balanceIn(row, selected))}
                  </span>
                }
              />
              {oldest ? <MobileCardRow label={t('Oldest')}>{t(BUCKET_LABEL[oldest])}</MobileCardRow> : null}
            </>
          )
        }}
        empty={
          <EmptyState
            icon="CheckCircle"
            title={selected ? t('No accounts in this bucket') : t('Nothing is owed to the workshop')}
          />
        }
      />
    </Card>
  )
}
