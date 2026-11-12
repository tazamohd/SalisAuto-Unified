import { useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useIsMobile } from '@/lib/useMediaQuery'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileActionBar, MobileCardHeader, MobileCardRow, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { Badge } from '@/components/ui/Badge'
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import type { BankMatchSuggestion, BankQueueLine } from '@/data/repository'
import {
  DateRangeFilter,
  ExportPrintActions,
  ServerScopeNote,
} from '@/screens/accounting/ReportControls'
import { downloadCsv, inDateRange, rowDateIso, toCsv } from '@/screens/accounting/reporting'
import { AccountSummary, NoSourcePanel, type Statement } from './bank-recon-parts'
import {
  MATCH_KIND_LABEL,
  MATCH_REASON_LABEL,
  bank,
  bankFailureMessage,
  bankWritable,
  rankSuggestions,
  targetFor,
} from './bank-api'
import { fromHalalas, toHalalas } from './money'
import { ImportSection } from './BankImportSection'

/** Bank reconciliation — the BankRecon boards in `project/workshop-flow/`.
 *
 *  Desktop: the design's own chrome — `FeatureHeader` (icon, title, subtitle,
 *  the export and print) over `StatRow`'s four counts — then two columns: the
 *  open statement lines awaiting a decision, and the account they belong to
 *  with its matched count. Phone: `MobileSubHeader` over one scroller over
 *  `MobileActionBar`, the same sections stacked; `/bank-reconciliation` is in
 *  `OWNS_MOBILE_CHROME`. The book side, which the boards do not draw, stays
 *  below the board's sections: it is the list the match draws its receipts
 *  from.
 *
 *  The chrome here is main's, the panels are this branch's — the composition
 *  the owner asked for. The merge that brought the Workshop Flow design port
 *  onto this branch spliced both versions of this file together; resolving it
 *  restored these panels (the functional superset: a real import, a ranked
 *  match queue, and the payment / journal-entry match targets of
 *  `0155_bank_statement_match_targets.sql`) on the pre-port chrome — a
 *  hand-rolled breadcrumb and an `<h1>`, with no stats strip. That is now
 *  replaced by `FeatureHeader` and `StatRow`, which is what the port drew, and
 *  the breadcrumb is the shared `BreadcrumbNav` rather than markup of its own.
 *  Receipt and match states are `StatusChip`, the port's status vocabulary and
 *  already the convention on the other finance screens; the chips that are not
 *  states — a line's direction, "Best match", a suggestion's reasons — stay
 *  `Badge`, because the port specified no status tone for them and "money out"
 *  is not a condition anyone must act on.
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

/** A statement line's two states. Two call sites — the desktop column and the
 *  phone card — so it is a component rather than the same ternary twice. */
function MatchStatus({ matched }: { matched: boolean }) {
  const { t } = usePreferences()
  return matched ? (
    <StatusChip tone="done">{t('Matched')}</StatusChip>
  ) : (
    <StatusChip tone="attention">{t('Unreconciled')}</StatusChip>
  )
}

export function BankReconciliation() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: receipts = [], isLoading, error, refetch } = useCollection('receipts')
  const statements = useCollection('bankStatements')
  const statementRows = (statements.data ?? []) as readonly StatementLine[]

  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const rows = useMemo(
    () =>
      receipts.filter((receipt) =>
        inDateRange(rowDateIso(receipt as unknown as Record<string, unknown>, 'receiptDate'), from, to),
      ),
    [receipts, from, to],
  )

  /* The board's four counts. Counts, never sums: the server returns no
   * balance for a statement and the browser does not add money up. */
  const cleared = rows.filter((receipt) => receipt.status === 'cleared').length
  const pending = rows.length - cleared
  const unmatched = statementRows.filter((line) => !line.matched).length
  const stats: Stat[] = [
    { label: 'Receipts in view', value: rows.length, caption: 'Recorded cash items', icon: 'Receipt' },
    { label: 'Marked cleared', value: cleared, caption: 'System status, not a bank match', tone: 'info' },
    { label: 'Awaiting clearance', value: pending, caption: 'Not yet cleared', tone: 'warning' },
    isLive
      ? {
          label: 'Statement lines',
          value: statementRows.length,
          caption: `${unmatched} ${t('unreconciled')}`,
          tone: unmatched > 0 ? 'warning' : 'info',
        }
      : { label: 'Statement lines', value: '—', caption: 'No bank feed connected' },
  ]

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

  /* The board's left section, "Needs your decision".
   *
   *  Phase 3 of `docs/plans/FINANCE_ODOO_PARITY_PLAN.md` widened what a line
   *  may be matched to — a receipt, a payment on account, or a posted journal
   *  entry (`0155_bank_statement_match_targets.sql`) — so the one-receipt
   *  `UnmatchedPanel` this board shipped with is superseded here by the match
   *  queue, whose candidates the server ranks. That panel narrowed itself to a
   *  single choice because the server held a single write, and said so; this is
   *  the server having more than one to offer, which is what the board's own
   *  "two to three choices per line" asked for. `UnmatchedPanel`, which was
   *  that one-receipt section, is gone from `bank-recon-parts.tsx`: it was the
   *  last caller of a write Phase 3 replaced, so it could not be left unused.
   *
   *  Bringing the statement in is the act that precedes deciding on its lines,
   *  so the import sits above the queue in the same column. */
  const decision = isLive ? (
    <>
      <ImportSection />
      <MatchQueueSection />
    </>
  ) : (
    <NoSourcePanel />
  )
  /* Every imported line, matched or not: the board draws no such list, and a
   *  reconciliation is checked against the statement as the bank wrote it. */
  const record = isLive ? (
    <StatementSection
      lines={statementRows}
      loading={statements.isLoading}
      error={statements.error}
      onRetry={() => void statements.refetch()}
    />
  ) : null
  /* Per account, with the period each covers — a breakdown the counts strip
   *  does not carry. On the fixtures there is no account and nothing to break
   *  down, and `StatRow`'s fourth card already says "Statement lines —, no bank
   *  feed connected", so there is no second card here saying it again:
   *  `NoFeedSummary`, which was that card, is gone from `bank-recon-parts.tsx`.
   *  It existed because this branch's version drew no counts strip at all. */
  const summary = isLive ? <AccountSummary lines={statementRows} /> : null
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
        {/* The board carries its counts on the phone too, above the sections. */}
        <StatRow stats={stats} />
        {decision}
        {summary}
        {record}
        {book}
      </MobileLayout>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <BreadcrumbNav items={[{ label: 'Finance', to: '/profit-analysis' }, { label: 'Bank Reconciliation' }]} />
      <FeatureHeader
        icon="Landmark"
        title={t('Bank Reconciliation')}
        subtitle={t('Recorded cash against the bank statement')}
        actions={actions}
      />
      <StatRow stats={stats} />
      {summary ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex min-w-0 flex-col gap-6">{decision}</div>
          <div className="flex min-w-0 flex-col gap-6">{summary}</div>
        </div>
      ) : (
        /* No statement source: nothing to break down per account, so the
         * decision panel takes the full width rather than leaving a gap. */
        <div className="flex min-w-0 flex-col gap-6">{decision}</div>
      )}
      {record}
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

/* ======================================================== the match queue */

/** The unmatched lines, each with the book entries the server ranked for it.
 *
 *  The totals are server aggregates over every line in scope (§A10) — not sums
 *  of the rows below, which is why they stay put when the page does. The
 *  suggestions arrive ranked and are re-sorted here only through the
 *  transcribed ordering the parity test holds to the contract's, so a filter
 *  cannot reorder them into a different "best".
 */
function MatchQueueSection() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const mayReconcile = can('accounting', 'e')
  const mayView = can('accounting', 'v')
  const toast = useToast()
  const client = useQueryClient()

  const queue = useQuery({
    queryKey: ['bank-match-queue'],
    queryFn: () => bank.matchQueue(),
    enabled: mayView && bankWritable,
  })

  const accept = useMutation({
    mutationFn: ({ lineId, suggestion }: { lineId: string; suggestion: BankMatchSuggestion }) =>
      bank.match(lineId, targetFor(suggestion)),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['bank-match-queue'] })
      void client.invalidateQueries({ queryKey: queryKeys.all('bankStatements') })
      toast.show({
        title: t('Reconciled'),
        description: t('The statement line is matched. Nothing was posted to the ledger.'),
      })
    },
    onError: (err) => {
      toast.show({
        title: t('Could not reconcile'),
        description: bankFailureMessage(err, t('The line could not be matched. Nothing was saved.'), language),
        error: true,
      })
    },
  })

  const tick = useMutation({
    mutationFn: (lineId: string) => bank.match(lineId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['bank-match-queue'] })
      void client.invalidateQueries({ queryKey: queryKeys.all('bankStatements') })
      toast.show({
        title: t('Reconciled with no book entry'),
        description: t('The line is ticked off. No book entry was named and nothing was posted.'),
      })
    },
    onError: (err) => {
      toast.show({
        title: t('Could not reconcile'),
        description: bankFailureMessage(err, t('The line could not be matched. Nothing was saved.'), language),
        error: true,
      })
    },
  })

  if (!mayView) return null

  if (!bankWritable) {
    return (
      <Section title={t('Match queue')} subtitle={t('What is still to reconcile, and what it might be')}>
        <EmptyState
          icon="ListChecks"
          title={t('The match queue is a server figure')}
          description={t(
            'Suggestions are ranked by the server over every receipt, payment and posted entry in your scope. This build has no API configured, so no suggestion is shown.',
          )}
        />
      </Section>
    )
  }

  const data = queue.data
  const totals = data?.totals

  return (
    <Section title={t('Match queue')} subtitle={t('What is still to reconcile, and what it might be')}>
      {queue.error ? (
        <ErrorState description={queue.error.message} onRetry={() => void queue.refetch()} />
      ) : (
        <>
          {totals ? (
            <StatRow
              stats={[
                {
                  label: 'Lines still open',
                  value: totals.openCount,
                  caption: 'Across your whole scope',
                  icon: 'ListChecks',
                  tone: totals.openCount > 0 ? 'warning' : 'info',
                },
                {
                  label: 'Already reconciled',
                  value: totals.matchedCount,
                  caption: 'Matched lines',
                  tone: 'info',
                },
                {
                  label: 'Open deposits',
                  value: totals.openCredit,
                  caption: 'Money in, unreconciled',
                  tone: 'info',
                },
                {
                  label: 'Open withdrawals',
                  value: totals.openDebit,
                  caption: 'Money out, unreconciled',
                  tone: 'warning',
                },
              ]}
            />
          ) : null}

          {queue.isLoading ? (
            <p className="text-[12px] text-muted">{t('Reading the match queue…')}</p>
          ) : (data?.rows.length ?? 0) === 0 ? (
            <EmptyState
              icon="CheckCheck"
              title={t('Nothing left to reconcile')}
              description={t('Every imported statement line is matched to a book entry or ticked off.')}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {(data?.rows ?? []).map((line) => (
                <QueueLineCard
                  key={line._id}
                  line={line}
                  minScore={data?.minScore ?? 0}
                  mayReconcile={mayReconcile}
                  busy={accept.isPending || tick.isPending}
                  onAccept={(suggestion) => accept.mutate({ lineId: line._id, suggestion })}
                  onTickOff={() => tick.mutate(line._id)}
                />
              ))}
            </div>
          )}

          {data?.truncated ? (
            <p className="flex items-start gap-1.5 text-[11px] text-salis-orange-ink">
              <Icon name="AlertTriangle" size={12} className="mt-0.5 flex-shrink-0" />
              {t('More lines are open than are listed here. The figures above still cover every one of them.')}
            </p>
          ) : null}

          <p className="flex items-start gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {t(
              'Suggestions are ranked by the server on amount, date and reference. Nothing is matched automatically, however well it scores — identical amounts on one day are common, and only you know which one this is.',
            )}
          </p>
          <ServerScopeNote />
        </>
      )}
    </Section>
  )
}

function QueueLineCard({
  line,
  minScore,
  mayReconcile,
  busy,
  onAccept,
  onTickOff,
}: {
  line: BankQueueLine
  minScore: number
  mayReconcile: boolean
  busy: boolean
  onAccept: (suggestion: BankMatchSuggestion) => void
  onTickOff: () => void
}) {
  const { t } = usePreferences()
  const ranked = useMemo(() => rankSuggestions(line.suggestions), [line.suggestions])

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-divider bg-surface p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-heading">{line.description}</span>
          <span className="text-[11px] text-muted" dir="ltr">
            {line.statementDate}
            {line.reference ? ` · ${line.reference}` : ''}
            {line.bankAccount ? ` · ${line.bankAccount}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Money
            sar={fromHalalas(line.amountHalalas)}
            className={
              line.direction === 'debit'
                ? 'font-semibold text-salis-orange-ink'
                : 'font-semibold text-salis-blue'
            }
          />
          <Badge
            background={line.direction === 'debit' ? 'var(--tint-orange)' : 'var(--tint-blue)'}
            color={line.direction === 'debit' ? 'var(--salis-orange-ink)' : 'var(--salis-blue)'}
          >
            {t(line.direction === 'debit' ? 'Money out' : 'Money in')}
          </Badge>
        </div>
      </div>

      {ranked.length === 0 ? (
        <p className="flex items-start gap-1.5 text-[11px] text-muted">
          <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          {`${t('Nothing in the books scores above')} ${minScore} ${t('for this line. It may be a bank fee or a charge nobody has posted yet.')}`}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {ranked.map((suggestion, index) => (
            <li
              key={`${suggestion.kind}-${suggestion.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-subtle px-2 py-1.5"
            >
              <div className="flex flex-col gap-0.5">
                <span className="flex items-center gap-1.5 text-[12px] text-heading">
                  <Icon
                    name={
                      suggestion.kind === 'receipt'
                        ? 'Receipt'
                        : suggestion.kind === 'payment'
                          ? 'Banknote'
                          : 'BookOpen'
                    }
                    size={13}
                    className="flex-shrink-0 text-salis-blue"
                  />
                  {t(MATCH_KIND_LABEL[suggestion.kind] ?? suggestion.kind)}
                  {suggestion.code ? (
                    <span className="font-mono text-[11px] text-muted" dir="ltr">
                      {suggestion.code}
                    </span>
                  ) : null}
                  {index === 0 ? (
                    <Badge background="var(--tint-blue)" color="var(--salis-blue)">
                      {t('Best match')}
                    </Badge>
                  ) : null}
                </span>
                <span className="text-[11px] text-muted">
                  {suggestion.label}
                  {' · '}
                  <span dir="ltr">{suggestion.onDate}</span>
                  {' · '}
                  {suggestion.amount}
                </span>
                <span className="flex flex-wrap items-center gap-1 text-[11px] text-muted">
                  <Icon name="Sparkles" size={11} className="flex-shrink-0 text-salis-blue" />
                  {`${t('Score')} ${suggestion.score} · ${t(
                    suggestion.confidence === 'high'
                      ? 'Strong agreement'
                      : suggestion.confidence === 'medium'
                        ? 'Partial agreement'
                        : 'Weak agreement',
                  )}`}
                  {suggestion.reasons.map((reason) => (
                    <Badge key={reason} background="var(--tint-neutral)" color="var(--text-muted)">
                      {t(MATCH_REASON_LABEL[reason] ?? reason)}
                    </Badge>
                  ))}
                </span>
              </div>
              {mayReconcile ? (
                <Button
                  variant={index === 0 ? 'primary' : 'subtle'}
                  size="sm"
                  disabled={busy}
                  onClick={() => onAccept(suggestion)}
                >
                  <Icon name="ArrowLeftRight" size={14} />
                  {t('Match this')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {mayReconcile ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="subtle" size="sm" disabled={busy} onClick={onTickOff}>
            <Icon name="Check" size={14} />
            {t('Tick off with no book entry')}
          </Button>
          <span className="text-[11px] text-muted">
            {t('For a line that is real but is in the books nowhere yet. Nothing is posted either way.')}
          </span>
        </div>
      ) : null}
    </div>
  )
}

/* ====================================================== the whole statement */

type StatementLine = Statement & {
  matchKind?: string
  matchedPaymentId?: string | null
  matchedJournalEntryId?: string | null
}

/** Every imported statement line, matched or not — the statement as the bank
 *  wrote it, which is the view an accountant checks a reconciliation against.
 *  The match itself is made in the queue above; this is the record of it, and
 *  it names which kind of book entry each matched line holds. On the fixtures
 *  this never mounts — `bankStatements` is empty and the honest "no source
 *  connected" state shows instead. */
function StatementSection({
  lines,
  loading,
  error,
  onRetry,
}: {
  lines: readonly StatementLine[]
  loading: boolean
  error: Error | null
  onRetry: () => void
}) {
  const { t } = usePreferences()
  const [kind, setKind] = useState('all')

  const shown = useMemo(
    () =>
      lines.filter((line) =>
        kind === 'all' ? true : kind === 'open' ? !line.matched : Boolean(line.matched),
      ),
    [lines, kind],
  )

  const bookEntry = (line: StatementLine) => {
    const id = line.matchedReceiptId ?? line.matchedPaymentId ?? line.matchedJournalEntryId ?? null
    const label = t(MATCH_KIND_LABEL[line.matchKind ?? 'none'] ?? 'No book entry')
    return id ? `${label} → ${id}` : label
  }

  const columns: Column<Statement>[] = [
    { header: 'Date', cell: (l) => l.date },
    { header: 'Description', cell: (l) => l.description },
    { header: 'Reference', cell: (l) => l.reference, code: true },
    {
      header: 'Amount',
      cell: (l) => (
        <Money
          sar={fromHalalas(l.amountHalalas)}
          className={l.direction === 'debit' ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue'}
        />
      ),
    },
    {
      header: 'Status',
      cell: (l) => <MatchStatus matched={l.matched} />,
    },
    {
      header: 'Book entry',
      cell: (l) =>
        l.matched ? (
          <span className="text-[11px] text-muted" dir="ltr">
            {bookEntry(l)}
          </span>
        ) : (
          <span className="text-[11px] text-muted">{t('In the queue above')}</span>
        ),
    },
  ]

  return (
    <Section
      title={t('Bank statement')}
      subtitle={t('Every imported line, and the book entry each matched one holds')}
      toolbar={
        <Select value={kind} onChange={(event) => setKind(event.target.value)} aria-label={t('Which lines to show')}>
          <option value="all">{t('All lines')}</option>
          <option value="open">{t('Unreconciled only')}</option>
          <option value="matched">{t('Matched only')}</option>
        </Select>
      }
    >
      {error ? (
        <ErrorState description={error.message} onRetry={onRetry} />
      ) : (
        <DataTable
          caption="Imported bank statement lines"
          columns={columns}
          rows={shown}
          rowKey={(l) => String(l._id ?? l.reference)}
          loading={loading}
          mobileCard={(l) => (
            <>
              <MobileCardHeader
                title={l.description}
                trailing={<MatchStatus matched={l.matched} />}
              />
              <MobileCardRow label={t('Reference')}>
                <span className="font-mono" dir="ltr">
                  {l.reference}
                </span>
              </MobileCardRow>
              <MobileCardRow label={t('Amount')}>
                <Money sar={fromHalalas(l.amountHalalas)} className="font-semibold text-heading" />
              </MobileCardRow>
              <MobileCardRow label={t('Book entry')}>
                <span className="text-[11px] text-muted" dir="ltr">
                  {l.matched ? bookEntry(l) : t('In the queue above')}
                </span>
              </MobileCardRow>
            </>
          )}
          empty={
            <EmptyState
              icon="Landmark"
              title={t('No statement lines')}
              description={t('No bank-statement lines have been imported for your organization yet.')}
            />
          }
        />
      )}
      <ServerScopeNote />
    </Section>
  )
}

/** A receipt's amount in halalas — the server figure `amountHalalas` when the
 *  API is present, the parsed display string (`"SAR 1,840"`) on the fixtures. */
