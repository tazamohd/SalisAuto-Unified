/** Close the month (finance F2-11).
 *
 *  A checklist, not a dashboard: pick a month, read what is still loose in it,
 *  then close it. The order is *unposted, unreconciled, unpaid, VAT due,
 *  close*, which is the order the work is actually done in.
 *
 *  **It composes; it does not compute.** Every figure here is one an endpoint
 *  the earlier finance slices already shipped returned, displayed as it came
 *  (§A10). Nothing under `server/src` changes and no migration is added: the
 *  screen is a new client route over endpoints that already ship. A count is
 *  only ever compared with zero, to choose between "nothing left" and
 *  "something to look at", and the only arithmetic in the file is a month's
 *  last day (`close-month.ts`):
 *
 *   - unposted     — no endpoint serves it, so the step says so and names what
 *                    it would ask for (`AGGREGATE_GAP.unposted`).
 *   - unreconciled — `GET /bank-statements/match-queue` totals (F2-10).
 *   - unpaid       — `GET /accounting/reports/aging` per side, as at the
 *                    month's last day (F2-09).
 *   - VAT due      — `GET /accounting/tax/return` over the month.
 *   - close        — `POST /accounting/periods/:period/lock` (F2-07).
 *
 *  **What is and is not scoped to the month, said on screen.** The aging
 *  report is exact as at the month's last day and the VAT return is the
 *  month's. The bank match queue takes no date filter — it is every statement
 *  line still open — so that step says "all open lines", because presenting it
 *  as the month's would claim a precision the server does not offer.
 *
 *  **No step blocks the close.** The server does not refuse to close a month
 *  with open items, and a screen that did would be inventing a rule the ledger
 *  does not have: an accountant may legitimately close a month with an item in
 *  dispute. An outstanding step is flagged with the warning tone *and* an icon
 *  *and* a sentence — never by colour alone — and the close stays one tap.
 *
 *  Closing is `accounting:a`; reading is `accounting:v`. Reopening stays where
 *  F2-07 put it, in `PeriodLock`, because it needs a typed reason and belongs
 *  beside the history of reopenings.
 */
import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Icon } from '@/components/ui/Icon'
import { formatSar } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive } from '@/data/repository'
import type { AgingReport } from '@contract'
import { bankMatchQueue, writeFailureMessage } from '@/screens/finance/api'
import { BUCKET_LABEL, isOverdue } from './AgingPanel'
import { ledger, ledgerFailureMessage, ledgerWritable } from './ledger-api'
import { AGGREGATE_GAP } from './reporting'
import { useAging, useTaxReturn } from './useFinanceReports'
import { defaultPeriod, monthBounds } from './close-month'

const PERIODS_KEY = ['close-month', 'periods'] as const

/** How many months the picker offers — the same year of history `PeriodLock`
 *  shows, so the two screens never disagree about which months exist. */
const MONTHS = 12

const sar = (halalas: number) => formatSar(halalas / 100)

/** One row of the checklist. `attention` true is the warning tone with an
 *  alert icon; false is the finished tone with a tick; null is the neutral
 *  tone, for a step that cannot answer. All three carry a word as well. */
function Step({
  number,
  title,
  attention,
  verdict,
  scope,
  children,
}: {
  number: number
  title: string
  attention: boolean | null
  verdict: string
  scope: string
  children?: ReactNode
}) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-tint-blue text-[12px] font-bold text-salis-blue"
          aria-hidden
        >
          {number}
        </span>
        <h2 className="m-0 flex-1 text-[14px] font-semibold text-heading">{title}</h2>
        <Badge tone={attention === null ? 'neutral' : attention ? 'attention' : 'done'}>
          <Icon name={attention === null ? 'Info' : attention ? 'AlertTriangle' : 'CheckCircle'} size={12} />
          {verdict}
        </Badge>
      </div>
      <p className="mt-1 text-[11.5px] text-muted">{scope}</p>
      {children ? <div className="mt-3">{children}</div> : null}
    </Card>
  )
}

/** A labelled figure. The value is the server's, formatted and not computed. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-inset p-3">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <p className="mt-1 font-mono text-sm font-bold text-heading" dir="ltr">
        {value}
      </p>
    </div>
  )
}

function Waiting() {
  const { t } = usePreferences()
  return <Loading label={t('Reading this step…')} />
}

/** Step 1 — nothing serves it, so it says what it would ask for. */
function UnpostedStep() {
  const { t } = usePreferences()
  return (
    <Step
      number={1}
      title={t('What is unposted')}
      attention={null}
      verdict={t('Not served yet')}
      scope={t('Draft invoices, draft supplier bills and unapproved expenses dated in the month.')}
    >
      <p className="m-0 text-[12px] text-muted">
        {t(
          'The server has no count of documents that are still drafts for one month, and adding up a page of invoices here would give a total for that page and not for the month. Check the invoice and bill lists for drafts until this is served:',
        )}{' '}
        <EndpointRef value={AGGREGATE_GAP.unposted} className="text-[11px]" />
      </p>
    </Step>
  )
}

/** Step 2 — the bank match queue, which has no month filter, said plainly. */
function UnreconciledStep() {
  const { t } = usePreferences()
  const queue = useQuery({
    queryKey: ['close-month', 'match-queue'],
    queryFn: bankMatchQueue,
    enabled: isLive,
  })
  const title = t('What is unreconciled')
  const scope = t('Every bank statement line still open, whatever its date — the queue takes no month filter.')

  if (!isLive) {
    return (
      <Step number={2} title={title} attention={null} verdict={t('Needs the live API')} scope={scope}>
        <p className="m-0 text-[12px] text-muted">
          {t('This step reads the bank match queue, which needs the live API.')}
        </p>
      </Step>
    )
  }
  if (queue.isError) {
    return (
      <Step number={2} title={title} attention={null} verdict={t('Could not be read')} scope={scope}>
        <ErrorState
          description={writeFailureMessage(queue.error, t('The bank match queue could not be read.'))}
          onRetry={() => void queue.refetch()}
        />
      </Step>
    )
  }
  const totals = queue.data?.totals
  if (!totals) {
    return (
      <Step number={2} title={title} attention={null} verdict={t('Reading…')} scope={scope}>
        <Waiting />
      </Step>
    )
  }
  const open = totals.openCount > 0
  return (
    <Step
      number={2}
      title={title}
      attention={open}
      verdict={open ? t('Lines still open') : t('Nothing left to match')}
      scope={scope}
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Fact label={t('Open lines')} value={String(totals.openCount)} />
        <Fact label={t('Money in, not yet matched')} value={totals.openCredit} />
        <Fact label={t('Money out, not yet matched')} value={totals.openDebit} />
      </div>
    </Step>
  )
}

/** One side of the aging report, as the server returned it.
 *
 *  The outstanding total and every bucket figure are the server's own; the
 *  oldest bucket carrying anything is picked from the buckets it sent, not
 *  summed from them, because a browser that added the buckets up would be
 *  computing a figure the report already owns. */
function AgingSideFigures({ label, report }: { label: string; report: AgingReport }) {
  const { t } = usePreferences()
  const oldest = report.buckets.find((bucket) => isOverdue(bucket.bucket) && bucket.count > 0)
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-[12px] font-semibold text-heading">{label}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Fact label={t('Outstanding')} value={sar(report.totalHalalas)} />
        <Fact label={t('Open documents')} value={String(report.openCount)} />
        <Fact
          label={t('Oldest overdue')}
          value={
            oldest
              ? `${t(BUCKET_LABEL[oldest.bucket])} · ${sar(oldest.balanceHalalas)}`
              : t('Nothing overdue')
          }
        />
      </div>
    </div>
  )
}

/** Step 3 — both sides of the aging report, as at the month's last day. The
 *  report is read once per side, because the server answers one side per
 *  request (`side` is receivable or payable, never both). */
function UnpaidStep({ asOf }: { asOf: string }) {
  const { t } = usePreferences()
  const receivable = useAging({ side: 'receivable', asOf })
  const payable = useAging({ side: 'payable', asOf })
  const title = t('What is unpaid')
  const scope = t('Open invoices and open supplier bills, aged as at the last day of the month.')
  const sides = [
    { key: 'receivable', label: t('Owed to the workshop'), query: receivable },
    { key: 'payable', label: t('Owed by the workshop'), query: payable },
  ] as const

  if (receivable.isError || payable.isError) {
    const failed = receivable.isError ? receivable : payable
    return (
      <Step number={3} title={title} attention={null} verdict={t('Could not be read')} scope={scope}>
        <ErrorState
          description={writeFailureMessage(failed.error, t('The aging report could not be read.'))}
          onRetry={() => {
            void receivable.refetch()
            void payable.refetch()
          }}
        />
      </Step>
    )
  }
  if (!receivable.data || !payable.data) {
    return (
      <Step number={3} title={title} attention={null} verdict={t('Reading…')} scope={scope}>
        <Waiting />
      </Step>
    )
  }
  const overdue = sides.some((side) =>
    (side.query.data?.buckets ?? []).some(
      (bucket) => isOverdue(bucket.bucket) && bucket.count > 0,
    ),
  )
  return (
    <Step
      number={3}
      title={title}
      attention={overdue}
      verdict={overdue ? t('Overdue items') : t('Nothing overdue')}
      scope={scope}
    >
      <div className="flex flex-col gap-4">
        {sides.map(({ key, label, query }) =>
          query.data ? <AgingSideFigures key={key} label={label} report={query.data} /> : null,
        )}
      </div>
    </Step>
  )
}

/** Step 4 — the month's VAT return. */
function VatStep({ from, to }: { from: string; to: string }) {
  const { t } = usePreferences()
  const vat = useTaxReturn({ from, to })
  const title = t('VAT due')
  const scope = t('Output VAT charged less input VAT on posted supplier bills, for the month.')

  if (vat.isError) {
    return (
      <Step number={4} title={title} attention={null} verdict={t('Could not be read')} scope={scope}>
        <ErrorState
          description={writeFailureMessage(vat.error, t('The VAT return could not be read.'))}
          onRetry={() => void vat.refetch()}
        />
      </Step>
    )
  }
  const report = vat.data
  if (!report) {
    return (
      <Step number={4} title={title} attention={null} verdict={t('Reading…')} scope={scope}>
        <Waiting />
      </Step>
    )
  }
  /* The server returns input VAT and the net as null until a supplier tax
   * invoice carries a VAT amount. A screen that printed zero there would read
   * as "nothing to pay" rather than "nothing is recorded". */
  const net = report.netVatPayableHalalas
  return (
    <Step
      number={4}
      title={title}
      attention={null}
      verdict={net === null ? t('Input VAT not recorded') : t('Computed by the server')}
      scope={scope}
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Fact label={t('Output VAT charged')} value={sar(report.outputVatHalalas)} />
        <Fact
          label={t('Input VAT')}
          value={report.inputVatHalalas === null ? t('Not recorded') : sar(report.inputVatHalalas)}
        />
        <Fact label={t('Net VAT payable')} value={net === null ? t('Not recorded') : sar(net)} />
      </div>
    </Step>
  )
}

/** Step 5 — the act. Closing is the safe direction and takes one tap. */
function CloseStep({
  period,
  status,
  note,
}: {
  period: string
  status: 'open' | 'locked'
  note: string | null
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const mayClose = can('accounting', 'a')
  const closed = status === 'locked'

  const close = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await ledger.lockPeriod(period)
      await client.invalidateQueries({ queryKey: PERIODS_KEY })
    } catch (cause) {
      setFailure(ledgerFailureMessage(cause, t('The period could not be changed.'), t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Step
      number={5}
      title={t('Close the month')}
      attention={closed ? false : null}
      verdict={closed ? t('Closed') : t('Open')}
      scope={t(
        'A closed month refuses every posting dated into it — an invoice and a payment as much as a journal entry.',
      )}
    >
      {failure ? (
        <p
          className="mb-2 rounded border border-border bg-tint-orange px-3 py-2 text-[12px] text-salis-orange-ink"
          role="alert"
        >
          {failure}
        </p>
      ) : null}
      {closed ? (
        <p className="m-0 text-[12px] text-muted">
          {t('This month is closed.')} {note ?? ''}{' '}
          {t('To reopen it, use the periods list on the Accounting screen; a reopening needs a reason.')}
        </p>
      ) : mayClose ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={busy} onClick={() => void close()} aria-label={t('Close this month')}>
            <Icon name="Lock" size={14} />
            {t('Close the month')}
          </Button>
          <span className="text-[11.5px] text-muted">
            {t('Nothing above stops you: an item in dispute is a reason to note, not to wait.')}
          </span>
        </div>
      ) : (
        <p className="m-0 text-[12px] text-muted">
          {t('Closing a month needs accounting authority, which your role does not hold.')}
        </p>
      )}
    </Step>
  )
}

export function CloseTheMonth() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [chosen, setChosen] = useState<string | null>(null)
  const periods = useQuery({
    queryKey: PERIODS_KEY,
    queryFn: async () => (await ledger.periods(MONTHS)).rows,
    enabled: ledgerWritable,
  })

  /* Every one of this page's seven states draws this header, so the phone
   * branch is here rather than repeated in each return. */
  const header = isMobile ? (
    <MobilePageHeader icon="ClipboardCheck" title="Close the month" subtitle={t('Accounting')} />
  ) : (
    <PageHeader icon="ClipboardCheck" title={t('Close the month')} subtitle={t('Accounting')} />
  )

  if (!ledgerWritable) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Card className="p-4">
          <p className="m-0 text-xs text-muted">
            {t('Closing a month reads the ledger periods and the finance reports, which need the live API.')}
          </p>
        </Card>
      </div>
    )
  }
  if (periods.isError) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <ErrorState
          description={ledgerFailureMessage(periods.error, t('The accounting periods could not be read.'), t)}
          onRetry={() => void periods.refetch()}
        />
      </div>
    )
  }
  const rows = periods.data
  if (!rows) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Loading label={t('Reading the accounting periods…')} />
      </div>
    )
  }

  /* No periods is not a failure: a ledger with no posted entry has no month to
   * close yet, which is a state to name rather than an error to retry. */
  if (rows.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Card className="p-4">
          <EmptyState
            icon="CalendarClock"
            title="No month to close yet"
            description="A month appears here once the ledger has a period to close."
          />
        </Card>
      </div>
    )
  }

  const period = chosen ?? defaultPeriod(rows)
  const row = rows.find((candidate) => candidate.period === period)
  const bounds = period ? monthBounds(period) : null
  if (!period || !row || !bounds) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <ErrorState
          description={t('The accounting periods could not be read.')}
          onRetry={() => void periods.refetch()}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {header}
      <label className={isMobile ? 'flex flex-col gap-1' : 'flex max-w-xs flex-col gap-1'}>
        <span className="text-[11px] font-medium text-muted">{t('Month to close')}</span>
        <Select
          value={period}
          onChange={(event) => setChosen(event.target.value)}
          aria-label={t('Month to close')}
        >
          {rows.map((candidate) => (
            <option key={candidate.period} value={candidate.period}>
              {candidate.period}
              {candidate.status === 'locked' ? ` · ${t('Closed')}` : ''}
            </option>
          ))}
        </Select>
      </label>
      <UnpostedStep />
      <UnreconciledStep />
      <UnpaidStep asOf={bounds.to} />
      <VatStep from={bounds.from} to={bounds.to} />
      <CloseStep period={period} status={row.status} note={row.note} />
    </div>
  )
}
