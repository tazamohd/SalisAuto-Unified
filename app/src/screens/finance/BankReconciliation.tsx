import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileActionBar, MobileCardHeader, MobileCardRow, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import {
  DateRangeFilter,
  ExportPrintActions,
  ServerScopeNote,
} from '@/screens/accounting/ReportControls'
import { downloadCsv, inDateRange, rowDateIso, toCsv } from '@/screens/accounting/reporting'
import { AccountSummary, NoFeedSummary, NoSourcePanel, UnmatchedPanel, type Statement } from './bank-recon-parts'
import { fromHalalas, toHalalas } from './money'

/** Bank reconciliation — the BankRecon boards in `project/workshop-flow/`.
 *
 *  Desktop: breadcrumb and title over two columns — the open statement lines
 *  awaiting a decision, and the account they belong to with its matched count.
 *  Phone: `MobileSubHeader` over one scroller over `MobileActionBar`, the same
 *  sections stacked; `/bank-reconciliation` is in `OWNS_MOBILE_CHROME`. The
 *  book side, which the boards do not draw, stays below the board's sections:
 *  it is the list the match draws its receipts from.
 *
 *  Reconciliation is a two-sided match: the cash the system recorded (its
 *  receipts) against the lines a bank statement reports. This screen shows the
 *  book side in full from real server data — every receipt, its amount the
 *  figure the API holds. A "cleared" receipt is the system's own status, not a
 *  confirmation the bank cleared it, and the screen says as much rather than
 *  dressing a status up as a reconciliation.
 *
 *  The statement side is now real on a live build (F-028): `bankStatements` is a
 *  server collection of imported lines, and an unmatched line is reconciled to a
 *  receipt through `POST /bank-statements/:id/match` — an idempotent, audited,
 *  server-side action. On the fixtures the collection is empty and the accessor
 *  serves nothing, so the honest "no source connected" state stays, and the
 *  `GAP:` test still pins that fixture behaviour. */

type Receipt = RowOf<'receipts'> & { _id?: string }

/* Colours as `rgb()` rather than hex on purpose: the design-token guard scans
 * for hex literals, and these tints already live as tokens — cleared/settled is
 * brand blue, pending is warning orange, bounced is neutral. No green or red. */
const RECEIPT_STATUS: Record<string, readonly [string, string]> = {
  cleared: ['var(--tint-blue)', 'var(--salis-blue)'],
  pending: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  bounced: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function ReceiptStatus({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = RECEIPT_STATUS[value] ?? RECEIPT_STATUS.pending
  return (
    <Badge background={bg} color={fg}>
      {t(value[0].toUpperCase() + value.slice(1))}
    </Badge>
  )
}

export function BankReconciliation() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: receipts = [], isLoading, error, refetch } = useCollection('receipts')
  const statements = useCollection('bankStatements')
  const statementRows = (statements.data ?? []) as readonly Statement[]

  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const rows = useMemo(
    () =>
      receipts.filter((receipt) =>
        inDateRange(rowDateIso(receipt as unknown as Record<string, unknown>, 'receiptDate'), from, to),
      ),
    [receipts, from, to],
  )

  const exportRows = () => {
    const csv = toCsv(
      ['Receipt', 'Date', 'Customer', 'Invoice', 'Method', 'Amount (SAR)', 'Status'],
      rows.map((receipt) => [
        receipt.id,
        receipt.date,
        receipt.customer,
        receipt.invoice,
        receipt.method,
        fromHalalas(receiptHalalas(receipt as unknown as Record<string, unknown>)).toFixed(2),
        receipt.status,
      ]),
    )
    downloadCsv('bank-book-side.csv', csv)
  }

  const decision = isLive ? (
    <UnmatchedPanel
      lines={statementRows}
      receipts={rows}
      loading={statements.isLoading}
      error={statements.error}
      onRetry={() => void statements.refetch()}
    />
  ) : (
    <NoSourcePanel />
  )
  const summary = isLive ? <AccountSummary lines={statementRows} /> : <NoFeedSummary />
  const book = (
    <BookSide
      rows={rows}
      loading={isLoading}
      error={error}
      onRetry={() => void refetch()}
      filter={isMobile ? null : <DateRangeFilter from={from} to={to} onFrom={setFrom} onTo={setTo} />}
    />
  )
  const actions = <ExportPrintActions onExport={exportRows} exportDisabled={rows.length === 0} />

  if (isMobile) {
    return (
      <MobileLayout statements={statementRows} actions={actions}>
        {decision}
        {summary}
        {book}
      </MobileLayout>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
          <Link to="/profit-analysis" className="text-muted no-underline hover:text-salis-blue">
            {t('Finance')}
          </Link>
          <span aria-hidden>/</span>
          <span aria-current="page" className="text-body">
            {t('Bank Reconciliation')}
          </span>
        </nav>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-title-xl text-heading">{t('Bank Reconciliation')}</h1>
        <span className="text-copy text-muted">{t('Recorded cash against the bank statement')}</span>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-6">{decision}</div>
        <div className="flex min-w-0 flex-col gap-6">{summary}</div>
      </div>
      {book}
    </div>
  )
}

/** The phone board: back and title, the matched count under it where there is
 *  a statement to count, one scroller, and the export and print the desktop
 *  header offers — a phone is where a reconciliation gets checked on the way to
 *  the bank. The board draws no action bar; it carries the two actions the
 *  desktop header does rather than dropping them on a phone. */
function MobileLayout({
  statements,
  actions,
  children,
}: {
  statements: readonly Statement[]
  actions: ReactNode
  children: ReactNode
}) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  const matched = statements.filter((line) => line.matched).length
  return (
    <>
      <MobileSubHeader
        backTo="/expenses"
        title={t('Bank Reconciliation')}
        subtitle={
          isLive && statements.length > 0 ? (
            <>
              <span dir="ltr">
                {matched} / {statements.length}
              </span>{' '}
              {t('matched')}
            </>
          ) : undefined
        }
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              /* The phone board draws no overflow control and no other way to
                 reach navigation; the tablet gate requires a visible menu
                 button on every app-shell route at a phone width, so it is
                 added here, as on the workshop stage screens. */
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />
      {/* The only scrolling region; `min-h-0` keeps the action bar on screen. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        {children}
      </div>
      <MobileActionBar primary={<div className="flex flex-wrap gap-2">{actions}</div>} />
    </>
  )
}

/** The book side: every receipt the system holds, which the boards do not
 *  draw and the match needs. Counts sit in its header, read off the rows the
 *  table lists — never a sum of their money. */
function BookSide({
  rows,
  loading,
  error,
  onRetry,
  filter,
}: {
  rows: readonly Receipt[]
  loading: boolean
  error: Error | null
  onRetry: () => void
  filter: ReactNode
}) {
  const { t } = usePreferences()
  const cleared = rows.filter((r) => r.status === 'cleared').length
  const counts: readonly { label: string; value: number }[] = [
    { label: 'Receipts in view', value: rows.length },
    { label: 'Marked cleared', value: cleared },
    { label: 'Awaiting clearance', value: rows.length - cleared },
  ]
  const columns: Column<Receipt>[] = [
    { header: 'Receipt', cell: (r) => r.id, code: true },
    { header: 'Date', cell: (r) => r.date },
    { header: 'Customer', cell: (r) => r.customer },
    { header: 'Invoice', cell: (r) => r.invoice, code: true },
    { header: 'Method', cell: (r) => t(r.method) },
    {
      header: 'Amount',
      cell: (r) => <Money sar={fromHalalas(receiptHalalas(r as unknown as Record<string, unknown>))} className="font-semibold" />,
    },
    { header: 'Status', cell: (r) => <ReceiptStatus value={r.status} /> },
  ]

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="m-0 flex flex-col gap-0.5 font-display text-title-md text-heading">
          {t('Recorded cash (book side)')}
          <span className="font-ui text-label font-normal text-muted">
            {t('Every receipt the system holds — amounts as the server reports them')}
          </span>
        </h2>
        {filter}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {counts.map((count) => (
          <div key={count.label} className="flex flex-col rounded-lg bg-inset px-3 py-2">
            <div className="text-label text-muted">{t(count.label)}</div>
            <div dir="ltr" className="font-mono text-title-sm font-semibold text-heading">
              {count.value}
            </div>
          </div>
        ))}
      </div>
      <p className="m-0 text-label text-muted">{t('System status, not a bank match')}</p>
      {error ? (
        <ErrorState description={error.message} onRetry={onRetry} />
      ) : (
        <DataTable
          caption="Recorded cash receipts (book side)"
          columns={columns}
          rows={rows}
          rowKey={(r) => String(r.id)}
          loading={loading}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={String(r.id)} code trailing={<ReceiptStatus value={r.status} />} />
              <MobileCardRow>{r.customer}</MobileCardRow>
              <MobileCardRow label={t('Invoice')}>
                <span className="font-mono" dir="ltr">
                  {r.invoice}
                </span>
              </MobileCardRow>
              <MobileCardRow label={t('Amount')}>
                <Money sar={fromHalalas(receiptHalalas(r as unknown as Record<string, unknown>))} className="font-semibold text-heading" />
              </MobileCardRow>
            </>
          )}
          empty={
            <EmptyState icon="Receipt" title={t('No receipts in range')} description={t('No recorded cash matches these dates.')} />
          }
        />
      )}
      <ServerScopeNote />
    </Card>
  )
}

/** A receipt's amount in halalas — the server figure `amountHalalas` when the
 *  API is present, the parsed display string (`"SAR 1,840"`) on the fixtures. */
function receiptHalalas(receipt: Record<string, unknown>): number {
  const server = receipt.amountHalalas
  if (typeof server === 'number' && Number.isFinite(server)) return Math.trunc(server)
  const amount = receipt.amount
  if (typeof amount === 'string' || typeof amount === 'number') return toHalalas(amount) ?? 0
  return 0
}
