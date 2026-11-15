// Design: project/finance-flow/BankRec.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileActionBar, MobileCardHeader, MobileCardRow, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { cn } from '@/lib/cn'
import {
  DateRangeFilter,
  ExportPrintActions,
  ServerScopeNote,
} from '@/screens/accounting/ReportControls'
import { AccountingMenu, ACCOUNTING_DASHBOARD_ROUTE } from '@/screens/accounting/AccountingMenu'
import { downloadCsv, inDateRange, rowDateIso, toCsv } from '@/screens/accounting/reporting'
import {
  AccountSummary,
  groupByAccount,
  NoFeedSummary,
  NoSourcePanel,
  UnmatchedPanel,
  type Receipt,
  type Statement,
} from './bank-recon-parts'
import { lineKey, MatchPanel, receiptHalalas, StatementLinesPanel } from './bank-recon-match'
import { BankImportSection } from './BankImportSection'
import { bankMatchQueue } from './api'
import { fromHalalas } from './money'

/** Bank reconciliation.
 *
 *  Design: project/finance-flow/BankRec.dc.html (desktop) and
 *  project/workshop-flow/BankRecon.Mobile.dc.html (phone).
 *
 *  Desktop follows the finance-flow board: the Accounting menu with
 *  "Accounting" active, breadcrumb and title, the stage rail
 *  (Import → Match → Post → Reconciled), three counts, then the statement lines
 *  beside the match for the selected line. The book side, which the board does
 *  not draw, stays below: it is the list the match draws its receipts from.
 *  Phone keeps the workshop-flow composition: `MobileSubHeader` over one
 *  scroller over `MobileActionBar`, the same sections stacked;
 *  `/bank-reconciliation` is in `OWNS_MOBILE_CHROME`.
 *
 *  Reconciliation is a two-sided match: the cash the system recorded (its
 *  receipts) against the lines a bank statement reports. This screen shows the
 *  book side in full from real server data — every receipt, its amount the
 *  figure the API holds. A "cleared" receipt is the system's own status, not a
 *  confirmation the bank cleared it, and the screen says as much rather than
 *  dressing a status up as a reconciliation.
 *
 *  The statement side is real on a live build (F-028): `bankStatements` is a
 *  server collection of imported lines, and an unmatched line is reconciled to a
 *  receipt through `POST /bank-statements/:id/match` — an idempotent, audited,
 *  server-side action. On the fixtures the collection is empty and the accessor
 *  serves nothing, so the honest "no source connected" state stays, and the
 *  `GAP:` test still pins that fixture behaviour.
 *
 *  The board's three balances (statement ending, ledger, difference) are
 *  counts here — lines, matched, still to reconcile: the server returns no
 *  balance for a statement, and the browser does not add money up.
 *
 *  Finance F2-10 made two of the board's stages real. **Import** is
 *  `POST /bank-statements/import` behind the header's button
 *  (`BankImportSection`), where it used to be a disabled control whose title
 *  said the service was not built; there is still no live feed, and the panel
 *  says so (register row G-21). **Match** now also carries the server's ranked
 *  candidates from `GET /bank-statements/match-queue` — a receipt, an
 *  `account_payments` payment or a posted journal entry, each with the score,
 *  the confidence and the reasons the server gave it. The screen prints that
 *  ranking and computes none of it. */

/** The board's rail. "Post" needs no step of its own on this server: a match
 *  posts nothing, because the receipt already posted the cash when it was
 *  taken (`server/src/routes/bank.ts`), so once every line is matched the
 *  statement is reconciled. */
const REC_STAGES = ['Import', 'Match', 'Post', 'Reconciled'] as const

function recStage(live: boolean, lines: readonly Statement[]): (typeof REC_STAGES)[number] {
  if (!live || lines.length === 0) return 'Import'
  return lines.some((line) => !line.matched) ? 'Match' : 'Reconciled'
}

/** Cleared is finished; pending and bounced both need someone to act
 *  (MASTER §2: attention). Told apart by the word, never by colour alone. */
const RECEIPT_TONE: Record<string, StatusTone> = {
  cleared: 'done',
  pending: 'attention',
  bounced: 'attention',
}

function ReceiptStatus({ value }: { value: string }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone={RECEIPT_TONE[value] ?? 'attention'}>
      {t(value[0].toUpperCase() + value.slice(1))}
    </StatusChip>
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
  const [selected, setSelected] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  /* The server's ranking for the open lines. Its own query key, not a
   * collection's: the queue is a computed read, and the two writes that change
   * it (an import and a match) invalidate this key by name. */
  const matchQueue = useQuery({
    queryKey: ['bank-match-queue'],
    queryFn: bankMatchQueue,
    enabled: isLive,
  })

  const rows = useMemo(
    () =>
      (receipts as readonly Receipt[]).filter((receipt) =>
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
        {isLive ? <BankImportSection /> : null}
        {isLive ? (
          <UnmatchedPanel
            lines={statementRows}
            receipts={rows}
            loading={statements.isLoading}
            error={statements.error}
            onRetry={() => void statements.refetch()}
          />
        ) : (
          <NoSourcePanel />
        )}
        {isLive ? <AccountSummary lines={statementRows} /> : <NoFeedSummary />}
        {book}
      </MobileLayout>
    )
  }

  /* The line the match panel shows: the reader's pick while it is still in
   * the list, else the first line still open, else the first line. */
  const selectedLine =
    statementRows.find((line) => lineKey(line) === selected) ??
    statementRows.find((line) => !line.matched) ??
    statementRows[0]
  const matched = statementRows.filter((line) => line.matched).length
  const open = statementRows.length - matched
  const groups = groupByAccount(statementRows)
  const period =
    isLive && groups.length > 0
      ? groups
          .map((group) =>
            [group.account, group.first === group.last ? group.first : `${group.first} – ${group.last}`]
              .filter(Boolean)
              .join(' · '),
          )
          .join(' · ')
      : null

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-5">
      <AccountingMenu active="accounting" />
      <BreadcrumbNav
        items={[{ label: 'Accounting', to: ACCOUNTING_DASHBOARD_ROUTE }, { label: 'Bank Reconciliation' }]}
      />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 font-display text-title-xl text-heading">{t('Bank Reconciliation')}</h1>
          <span className="text-copy text-muted">
            {period ? (
              <>
                {t('Statement period')}{' '}
                <span dir="ltr" className="font-mono">
                  {period}
                </span>
              </>
            ) : (
              t('Recorded cash against the bank statement')
            )}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {isLive ? (
            <Button
              variant="secondary"
              size="md"
              aria-expanded={importing}
              onClick={() => setImporting((on) => !on)}
            >
              <Icon name="Upload" size={15} />
              {importing ? t('Hide the import') : t('Import statement')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="md"
              disabled
              title={t('Importing a statement needs the bank-statement service, which the fixtures do not carry.')}
            >
              <Icon name="Upload" size={15} />
              {t('Import statement')}
            </Button>
          )}
          {actions}
        </div>
      </header>

      <WorkflowStepper stages={REC_STAGES} current={recStage(isLive, statementRows)} />

      {isLive && importing ? <BankImportSection /> : null}

      <div className="flex flex-wrap gap-3">
        <RecCount
          label="Statement lines"
          value={isLive ? statementRows.length : null}
          caption={isLive ? undefined : 'No bank feed connected'}
        />
        <RecCount label="Matched" value={isLive ? matched : null} />
        <RecCount label="To reconcile" value={isLive ? open : null} attention={isLive && open > 0} />
      </div>

      {isLive ? (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <StatementLinesPanel
            lines={statementRows}
            receipts={rows}
            selected={selectedLine ? lineKey(selectedLine) : null}
            onSelect={setSelected}
            loading={statements.isLoading}
            error={statements.error}
            onRetry={() => void statements.refetch()}
          />
          {selectedLine ? (
            <MatchPanel
              key={lineKey(selectedLine)}
              line={selectedLine}
              lines={statementRows}
              receipts={rows}
              suggestions={
                matchQueue.data?.rows.find((row) => row._id === String(selectedLine._id ?? ''))?.suggestions ?? []
              }
              minScore={matchQueue.data?.minScore}
            />
          ) : null}
        </div>
      ) : (
        <NoStatementSource />
      )}

      {book}
    </div>
  )
}

/** One of the board's three figures, as a count. `null` is the fixture: no
 *  statement source, so an em dash — never a sum of the book side. */
function RecCount({
  label,
  value,
  caption,
  attention = false,
}: {
  label: string
  value: number | null
  caption?: string
  attention?: boolean
}) {
  const { t } = usePreferences()
  return (
    <div
      className={cn(
        'flex flex-[1_1_180px] flex-col gap-1 rounded-xl border bg-card px-4 py-3.5',
        attention ? 'border-salis-orange' : 'border-border',
      )}
    >
      <div>
        <span className="text-label text-body">{t(label)}</span>
      </div>
      <strong
        dir="ltr"
        className={cn('font-mono text-title-sm', attention ? 'text-salis-orange-ink' : 'text-heading')}
      >
        {value === null ? '—' : value}
      </strong>
      {caption ? <span className="text-label text-muted">{t(caption)}</span> : null}
    </div>
  )
}

/** The fixture state of the board's statement section: nothing to match
 *  because no statement source is connected, and it names the missing
 *  collection rather than drawing pretend lines. The refused import control is
 *  the header's, so it is not repeated here. */
function NoStatementSource() {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 font-display text-title-md text-heading">
        {t('Bank statement')}
        <span className="font-ui text-label font-normal text-muted">{t('The other side of the match')}</span>
      </h2>
      <EmptyState
        icon="Landmark"
        title={t('No bank statement source connected')}
        description={t(
          'Reconciliation needs statement lines to match receipts against. The server has no bank-statement collection yet, so no automated match can run. Nothing here is matched or unmatched — it is unreconciled.',
        )}
      />
      <p className="m-0 flex items-start gap-1.5 text-label text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Missing server collection: bankStatements (imported statement lines and a matching endpoint).')}
      </p>
    </Card>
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
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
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
