import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useIsMobile } from '@/lib/useMediaQuery'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import type { BankImportResult, BankMatchSuggestion, BankQueueLine } from '@/data/repository'
import {
  DateRangeFilter,
  ExportPrintActions,
  ServerScopeNote,
} from '@/screens/accounting/ReportControls'
import { downloadCsv, inDateRange, rowDateIso, toCsv } from '@/screens/accounting/reporting'
import {
  MATCH_KIND_LABEL,
  MATCH_REASON_LABEL,
  bank,
  bankFailureMessage,
  bankWritable,
  importTemplateCsv,
  isFeedNotConfigured,
  rankSuggestions,
  targetFor,
} from './bank-api'
import { fromHalalas, toHalalas } from './money'

/** Bank reconciliation.
 *
 *  Reconciliation is a two-sided match: the cash the system recorded (its
 *  receipts) against the lines a bank statement reports. This screen shows the
 *  book side in full from real server data — every receipt, its amount the
 *  figure the API holds. A "cleared" receipt is the system's own status, not a
 *  confirmation the bank cleared it, and the screen says as much rather than
 *  dressing a status up as a reconciliation.
 *
 *  The statement side is real on a live build (F-028, and Phase 3 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md): `bankStatements` is a server
 *  collection of imported lines, a statement is brought in by
 *  `POST /bank-statements/import` as a CSV, `GET /bank-statements/match-queue`
 *  ranks the book entries each open line might be, and
 *  `POST /bank-statements/:id/match` records one — a receipt, a payment on
 *  account or a posted journal entry. Every one of those is a server-side,
 *  audited action. On the fixtures the collection is empty and the accessor
 *  serves nothing, so the honest "no source connected" state stays, and the
 *  `GAP:` test still pins that fixture behaviour.
 *
 *  **Three things this screen does not do, on purpose.**
 *
 *  1. **It never sums a page of rows into a money figure (§A10).** The "still
 *     to reconcile" totals come from `match-queue`, which computes them in SQL
 *     over every line in the caller's scope — so they do not change when the
 *     page does.
 *  2. **It never scores a match itself.** Every score, confidence band, amount
 *     delta and day gap is the server's, from the one ranking function in the
 *     contract. A second scorer here would be a second opinion about which
 *     book entry a bank line is.
 *  3. **It never accepts a suggestion by itself, at any score.** A workshop
 *     that takes four identical payments on one Tuesday produces four perfect
 *     candidates for one line, and only the person reading the statement knows
 *     which. The highest-ranked suggestion is shown first and still has to be
 *     pressed.
 *
 *  **There is no live bank feed**, and the "Check for a bank feed" control
 *  exists to say so in the server's own words: the port raises
 *  `GovAccessNotConfigured` and the route answers 503 with the message in
 *  Arabic and English (register row G-17,
 *  `docs/gov-access/bank-feed.md`). Importing the CSV the bank already exports
 *  is the thing that works.
 */

type Receipt = RowOf<'receipts'>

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
  const statementRows = statements.data ?? []

  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const rows = useMemo(
    () =>
      receipts.filter((receipt) =>
        inDateRange(rowDateIso(receipt as unknown as Record<string, unknown>, 'receiptDate'), from, to),
      ),
    [receipts, from, to],
  )

  const cleared = rows.filter((r) => r.status === 'cleared').length
  const pending = rows.filter((r) => r.status !== 'cleared').length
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

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Landmark" title={t('Bank Reconciliation')} />
        {/* The same export and print the desktop header offers: a phone is
         * where a reconciliation gets checked on the way to the bank. */}
        <div className="flex flex-wrap gap-2">
          <ExportPrintActions onExport={exportRows} exportDisabled={rows.length === 0} />
        </div>
        <StatRow stats={stats} />
        {/* The queue, but not the import, on a phone: a phone is where a
          * reconciliation gets *worked* — one line at a time, with the
          * suggestions in front of you — and the statement CSV is on the
          * machine the accountant downloaded it to. The file picker is on the
          * desktop layout, where the file is. */}
        {isLive ? <MatchQueueSection /> : null}
        <Section
          title={t('Recorded cash (book side)')}
          subtitle={t('Every receipt the system holds')}
        >
          {error ? (
            <ErrorState description={error.message} onRetry={() => void refetch()} />
          ) : (
            <DataTable
              caption="Recorded cash receipts (book side)"
              columns={columns}
              rows={rows}
              rowKey={(r) => String(r.id)}
              loading={isLoading}
              mobileCard={(r) => (
                <>
                  <MobileCardHeader title={String(r.id)} code trailing={<ReceiptStatus value={r.status} />} />
                  <MobileCardRow>{r.customer}</MobileCardRow>
                  <MobileCardRow label={t('Invoice')}>
                    <span className="font-mono" dir="ltr">{r.invoice}</span>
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
        </Section>
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Landmark"
        title={t('Bank Reconciliation')}
        subtitle={t('Recorded cash against the bank statement')}
        actions={<ExportPrintActions onExport={exportRows} exportDisabled={rows.length === 0} />}
      />

      <StatRow stats={stats} />

      {isLive ? (
        <>
          <ImportSection />
          <MatchQueueSection />
          <StatementSection
            lines={statementRows}
            loading={statements.isLoading}
            error={statements.error}
            onRetry={() => void statements.refetch()}
          />
        </>
      ) : (
        <Section title={t('Bank statement')} subtitle={t('The other side of the match')}>
          <EmptyState
            icon="Landmark"
            title={t('No bank statement source connected')}
            description={t(
              'Reconciliation needs statement lines to match receipts against. The server has no bank-statement collection yet, so no automated match can run. Nothing here is matched or unmatched — it is unreconciled.',
            )}
          />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="subtle"
              size="md"
              disabled
              title={t('Importing a statement needs the bank-statement service, which is not built yet.')}
            >
              <Icon name="Upload" size={15} />
              {t('Import statement')}
            </Button>
          </div>
          <p className="flex items-start gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {t('Missing server collection: bankStatements (imported statement lines and a matching endpoint).')}
          </p>
        </Section>
      )}

      <Section
        title={t('Recorded cash (book side)')}
        subtitle={t('Every receipt the system holds — amounts as the server reports them')}
        toolbar={<DateRangeFilter from={from} to={to} onFrom={setFrom} onTo={setTo} />}
      >
        {error ? (
          <ErrorState description={error.message} onRetry={() => void refetch()} />
        ) : (
          <DataTable
            caption="Recorded cash receipts (book side)"
            columns={columns}
            rows={rows}
            rowKey={(r) => String(r.id)}
            loading={isLoading}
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
              <EmptyState
                icon="Receipt"
                title={t('No receipts in range')}
                description={t('No recorded cash matches these dates.')}
              />
            }
          />
        )}
        <ServerScopeNote />
      </Section>
    </>
  )
}

/* ============================================================ the import */

/** Bringing a statement in as a CSV.
 *
 *  **Our column set, not a bank's.** Every bank exports a different shape and
 *  there is no standard to code against, so the screen publishes the columns
 *  the server accepts — downloadable as a template — and the accountant
 *  remaps their download onto it. Guessing at a bank's header row is how a
 *  debit gets imported as a credit.
 *
 *  **Check first, then import.** The check is `?dryRun=true`: the server reads
 *  and judges the file and writes nothing, which is how the user sees what a
 *  file would do before it does it. A real import is all-or-nothing — one bad
 *  line refuses the whole file — and the per-line errors come back with the
 *  line number a person sees in their editor.
 *
 *  The file is read in the browser only to get its text; the parsing, the
 *  judging and every refusal are the server's.
 */
function ImportSection() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  /* Action-level RBAC (S3-3): the import is `accounting:c` and a dry run is
   * `accounting:v` (`server/src/routes/bank.ts`). The controls a role cannot
   * use are hidden, not disabled. */
  const mayCheck = can('accounting', 'v')
  const mayImport = can('accounting', 'c')
  const toast = useToast()
  const client = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)

  const [csv, setCsv] = useState('')
  const [fileName, setFileName] = useState('')
  const [account, setAccount] = useState('')
  const [result, setResult] = useState<BankImportResult | null>(null)

  const run = useMutation({
    mutationFn: ({ dryRun }: { dryRun: boolean }) =>
      bank.importStatement({ csv, bankAccount: account || undefined }, { dryRun }),
    onSuccess: (outcome) => {
      setResult(outcome)
      if (outcome.dryRun) {
        toast.show({
          title: t('File checked'),
          description: `${outcome.valid} ${t('of')} ${outcome.rows} ${t('lines can be imported.')}`,
          error: outcome.errors.length > 0,
        })
        return
      }
      if (outcome.imported === 0) {
        toast.show({
          title: t('Nothing was imported'),
          description: t('The file was refused as a whole. Fix the lines listed and try again.'),
          error: true,
        })
        return
      }
      void client.invalidateQueries({ queryKey: queryKeys.all('bankStatements') })
      void client.invalidateQueries({ queryKey: ['bank-match-queue'] })
      setCsv('')
      setFileName('')
      if (fileInput.current) fileInput.current.value = ''
      toast.show({
        title: t('Statement imported'),
        description: `${outcome.imported} ${t('statement lines were added.')}`,
      })
    },
    onError: (err) => {
      setResult(null)
      toast.show({
        title: t('Could not import the statement'),
        description: bankFailureMessage(err, t('The file was not imported. Nothing was saved.'), language),
        error: true,
      })
    },
  })

  const feed = useMutation({
    mutationFn: () => bank.sync(),
    onError: (err) => {
      toast.show({
        title: isFeedNotConfigured(err) ? t('No bank feed is connected') : t('Could not reach the bank feed'),
        description: bankFailureMessage(
          err,
          t('No bank feed is connected. Import the statement your bank exports as a CSV instead.'),
          language,
        ),
        error: true,
      })
    },
  })

  if (!mayCheck) return null

  const pickFile = async (file: File | undefined) => {
    if (!file) return
    setFileName(file.name)
    setResult(null)
    setCsv(await file.text())
  }

  return (
    <Section
      title={t('Import a statement')}
      subtitle={t('The CSV your bank exports, remapped onto the columns below')}
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[11px] text-muted">
          <span>{t('Statement file (CSV)')}</span>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            aria-label={t('Statement file (CSV)')}
            onChange={(event) => void pickFile(event.target.files?.[0])}
            className="text-[12px] text-body"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-muted">
          <span>{t('Bank account on this statement')}</span>
          <input
            type="text"
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            aria-label={t('Bank account on this statement')}
            placeholder={t('Current account')}
            className="rounded-md border border-divider bg-surface px-2 py-1 text-[12px] text-body"
          />
        </label>
        <Button
          variant="subtle"
          size="md"
          disabled={csv === '' || run.isPending || !bankWritable}
          onClick={() => run.mutate({ dryRun: true })}
        >
          <Icon name="ListChecks" size={15} />
          {run.isPending && run.variables?.dryRun ? t('Checking…') : t('Check the file')}
        </Button>
        {mayImport ? (
          <Button
            variant="primary"
            size="md"
            disabled={csv === '' || run.isPending || !bankWritable}
            onClick={() => run.mutate({ dryRun: false })}
          >
            <Icon name="FileUp" size={15} />
            {run.isPending && run.variables?.dryRun === false ? t('Importing…') : t('Import the statement')}
          </Button>
        ) : null}
        <Button
          variant="subtle"
          size="md"
          onClick={() => downloadCsv('bank-statement-template.csv', importTemplateCsv())}
        >
          <Icon name="Download" size={15} />
          {t('Download the template')}
        </Button>
        <Button variant="subtle" size="md" disabled={feed.isPending} onClick={() => feed.mutate()}>
          <Icon name="Landmark" size={15} />
          {feed.isPending ? t('Checking…') : t('Check for a bank feed')}
        </Button>
      </div>

      {fileName ? (
        <p className="text-[11px] text-muted">
          <span className="font-mono" dir="ltr">
            {fileName}
          </span>
        </p>
      ) : null}

      {!bankWritable ? (
        <p className="flex items-start gap-1.5 text-[11px] text-salis-orange-ink">
          <Icon name="AlertTriangle" size={12} className="mt-0.5 flex-shrink-0" />
          {t('This build has no API configured, so no statement can be imported.')}
        </p>
      ) : null}

      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t(
          'Amounts are whole halalas and the direction carries the sign: SAR 18.40 into the account is 1840 credit. Checking the file writes nothing; importing refuses the whole file if any line is wrong.',
        )}
      </p>

      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Scale" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t(
          'There is no direct connection to any bank. A live feed needs an agreement nobody has made yet, so this imports the statement your bank already gives you.',
        )}
      </p>

      {result ? <ImportOutcome result={result} /> : null}
    </Section>
  )
}

function ImportOutcome({ result }: { result: BankImportResult }) {
  const { t } = usePreferences()
  const refused = result.errors.length > 0
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-start gap-1.5 text-[12px]">
        <Icon
          name={refused ? 'AlertTriangle' : 'CircleCheck'}
          size={13}
          className={refused ? 'mt-0.5 flex-shrink-0 text-salis-orange-ink' : 'mt-0.5 flex-shrink-0 text-salis-blue'}
        />
        <span className={refused ? 'text-salis-orange-ink' : 'text-salis-blue'}>
          {result.dryRun
            ? `${t('Checked only — nothing was written.')} ${result.valid} ${t('of')} ${result.rows} ${t('lines can be imported.')}`
            : result.imported > 0
              ? `${result.imported} ${t('statement lines were added.')}`
              : `${t('Nothing was written.')} ${result.rows} ${t('lines were read and the file was refused as a whole.')}`}
        </span>
      </p>
      {refused ? (
        <ul className="flex flex-col gap-1 text-[11px] text-salis-orange-ink">
          {result.errors.map((problem) => (
            <li key={`${problem.line}-${problem.column ?? 'row'}-${problem.message}`}>
              <span dir="ltr">
                {t('Line')} {problem.line}
                {problem.column ? ` · ${problem.column}` : ''}
              </span>
              {' — '}
              {problem.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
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

type Statement = RowOf<'bankStatements'> & {
  _id?: string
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
  lines: readonly Statement[]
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

  const bookEntry = (line: Statement) => {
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
      cell: (l) =>
        l.matched ? (
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">
            {t('Matched')}
          </Badge>
        ) : (
          <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
            {t('Unreconciled')}
          </Badge>
        ),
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
                trailing={
                  l.matched ? (
                    <Badge background="var(--tint-blue)" color="var(--salis-blue)">
                      {t('Matched')}
                    </Badge>
                  ) : (
                    <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
                      {t('Unreconciled')}
                    </Badge>
                  )
                }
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
function receiptHalalas(receipt: Record<string, unknown>): number {
  const server = receipt.amountHalalas
  if (typeof server === 'number' && Number.isFinite(server)) return Math.trunc(server)
  const amount = receipt.amount
  if (typeof amount === 'string' || typeof amount === 'number') return toHalalas(amount) ?? 0
  return 0
}
