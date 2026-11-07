/** Close the month — Phase 4C of docs/plans/FINANCE_ODOO_PARITY_PLAN.md (§4,
 *  screen 5).
 *
 *  A checklist, not a dashboard: pick a month, read what is still loose in it,
 *  then lock it. The plan's order is *unposted, unreconciled, unpaid, VAT due,
 *  lock*, and the screen keeps it.
 *
 *  **It composes; it does not compute.** Every figure on this screen is one an
 *  existing endpoint already returned, displayed as it came (§A10), and a
 *  count is only ever compared with zero to choose between "nothing left" and
 *  "something to look at":
 *
 *   - unposted    — no endpoint serves it, so the step says so (`AGGREGATE_GAP`)
 *                   rather than adding up a page of invoices.
 *   - unreconciled — `GET /bank-statements/match-queue` totals.
 *   - unpaid      — `GET /accounting/reports/aging`, as at the month's last day.
 *   - VAT due     — `GET /accounting/tax/return` over the month.
 *   - lock        — `POST /accounting/periods/:period/lock`.
 *
 *  **What is and is not scoped to the month, said on screen.** The aging report
 *  is exact as at the month's last day. The VAT return is the month's. The bank
 *  match queue has no date filter — it is every statement line still open — so
 *  the step says "all open lines", because showing it as the month's would
 *  claim a precision the server does not offer.
 *
 *  **No step blocks the lock.** The server does not refuse to lock a month with
 *  open items, and a screen that did would be inventing a rule the ledger does
 *  not have: an accountant may legitimately close a month with an item in
 *  dispute. An outstanding step is flagged in orange with an icon and a
 *  sentence — never by colour alone — and the lock stays one tap.
 *
 *  Locking is `accounting:a`; reading is `accounting:v`. Reopening stays where
 *  Phase 1 put it, in `PeriodLock`, because it needs a typed reason and
 *  belongs next to the history of reopenings.
 */
import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/ui/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { financeReports, isLive, receivablesApi } from '@/data/repository'
import { bank, bankFailureMessage, bankWritable } from '@/screens/finance/bank-api'
import { receivables, receivablesFailureMessage } from './receivables-api'
import { ledger, ledgerFailureMessage, ledgerWritable } from './ledger-api'
import { AGGREGATE_GAP } from './reporting'
import { defaultPeriod, monthBounds } from './close-month'

const PERIODS_KEY = ['close-month', 'periods'] as const

/** One row of the checklist. `attention` is orange with an alert icon; its
 *  absence is blue with a check — and both carry a sentence. */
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
  /** True when something is left to look at; null when the step cannot say. */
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
        {attention === null ? (
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">
            <Icon name="Info" size={12} />
            {verdict}
          </Badge>
        ) : attention ? (
          <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
            <Icon name="AlertTriangle" size={12} />
            {verdict}
          </Badge>
        ) : (
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">
            <Icon name="CheckCircle" size={12} />
            {verdict}
          </Badge>
        )}
      </div>
      <p className="mt-1 text-[11.5px] text-muted">{scope}</p>
      {children ? <div className="mt-3">{children}</div> : null}
    </Card>
  )
}

/** A labelled figure the server formatted. */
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

/** Step 1 — nothing serves it, so it says what it would ask. */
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

function UnreconciledStep() {
  const { t, language } = usePreferences()
  const queue = useQuery({
    queryKey: ['close-month', 'match-queue'],
    queryFn: () => bank.matchQueue(),
    enabled: bankWritable,
  })
  const totals = queue.data?.totals
  const title = t('What is unreconciled')
  const scope = t('Every bank statement line still open, whatever its date — the queue has no month filter.')

  if (!bankWritable) {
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
          description={bankFailureMessage(queue.error, t('The bank match queue could not be read.'), language)}
          onRetry={() => void queue.refetch()}
        />
      </Step>
    )
  }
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

function UnpaidStep({ asOf }: { asOf: string }) {
  const { t } = usePreferences()
  const live = Boolean(receivablesApi) && isLive
  const report = useQuery({
    queryKey: ['close-month', 'aging', asOf],
    queryFn: () => receivables.aging({ side: 'both', asOf }),
    enabled: live,
  })
  const title = t('What is unpaid')
  const scope = t('Open invoices and open supplier bills, aged as at the last day of the month.')

  if (!live) {
    return (
      <Step number={3} title={title} attention={null} verdict={t('Needs the live API')} scope={scope}>
        <p className="m-0 text-[12px] text-muted">{t('This step reads the aging report, which needs the live API.')}</p>
      </Step>
    )
  }
  if (report.isError) {
    return (
      <Step number={3} title={title} attention={null} verdict={t('Could not be read')} scope={scope}>
        <ErrorState
          description={receivablesFailureMessage(report.error, t('The aging report could not be read.'))}
          onRetry={() => void report.refetch()}
        />
      </Step>
    )
  }
  const data = report.data
  if (!data) {
    return (
      <Step number={3} title={title} attention={null} verdict={t('Reading…')} scope={scope}>
        <Waiting />
      </Step>
    )
  }
  const sides = [
    { key: 'receivable', label: t('Owed to you'), figures: data.receivable },
    { key: 'payable', label: t('You owe'), figures: data.payable },
  ] as const
  const overdue = sides.some((side) => (side.figures?.overdueHalalas ?? 0) > 0)
  return (
    <Step
      number={3}
      title={title}
      attention={overdue}
      verdict={overdue ? t('Overdue items') : t('Nothing overdue')}
      scope={scope}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {sides.map(({ key, label, figures }) =>
          figures ? (
            <div key={key} className="flex flex-col gap-2">
              <p className="m-0 text-[12px] font-semibold text-heading">{label}</p>
              <div className="grid grid-cols-3 gap-2">
                <Fact label={t('Outstanding')} value={figures.outstanding} />
                <Fact label={t('Overdue')} value={figures.overdue} />
                <Fact label={t('Open documents')} value={String(figures.openCount)} />
              </div>
            </div>
          ) : null,
        )}
      </div>
    </Step>
  )
}

function VatStep({ from, to }: { from: string; to: string }) {
  const { t } = usePreferences()
  const live = financeReports !== null
  const vat = useQuery({
    queryKey: ['close-month', 'vat', from, to],
    queryFn: () => financeReports!.taxReturn({ from, to }),
    enabled: live,
  })
  const title = t('VAT due')
  const scope = t('Output VAT charged less input VAT on posted supplier bills, for the month.')

  if (!live) {
    return (
      <Step number={4} title={title} attention={null} verdict={t('Needs the live API')} scope={scope}>
        <p className="m-0 text-[12px] text-muted">{t('This step reads the VAT return, which needs the live API.')}</p>
      </Step>
    )
  }
  if (vat.isError) {
    return (
      <Step number={4} title={title} attention={null} verdict={t('Could not be read')} scope={scope}>
        <ErrorState
          description={vat.error instanceof Error ? vat.error.message : t('The VAT return could not be read.')}
          onRetry={() => void vat.refetch()}
        />
      </Step>
    )
  }
  const r = vat.data
  if (!r) {
    return (
      <Step number={4} title={title} attention={null} verdict={t('Reading…')} scope={scope}>
        <Waiting />
      </Step>
    )
  }
  /* The server returns the net as null until input VAT is recorded; a screen
   * that printed zero there would read as "nothing to pay". */
  const net = r.netVatPayableHalalas
  return (
    <Step
      number={4}
      title={title}
      attention={null}
      verdict={net === null ? t('Input VAT not recorded') : t('Computed by the server')}
      scope={scope}
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Fact label={t('Output VAT charged')} value={formatSar(r.outputVatHalalas / 100)} />
        <Fact
          label={t('Input VAT')}
          value={r.inputVatHalalas === null ? t('Not recorded') : formatSar(r.inputVatHalalas / 100)}
        />
        <Fact label={t('Net VAT payable')} value={net === null ? t('Not recorded') : formatSar(net / 100)} />
      </div>
    </Step>
  )
}

/** Step 5 — the act. Closing is the safe direction and takes one tap. */
function LockStep({ period, status, note }: { period: string; status: 'open' | 'locked'; note: string | null }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const mayLock = can('accounting', 'a')
  const closed = status === 'locked'

  const lock = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await ledger.lockPeriod(period)
      await client.invalidateQueries({ queryKey: PERIODS_KEY })
    } catch (cause) {
      setFailure(ledgerFailureMessage(cause, t('The period could not be changed.')))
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
      scope={t('A closed month refuses every posting dated into it — an invoice and a payment as much as a journal entry.')}
    >
      {failure ? (
        <p className="mb-2 rounded border border-border bg-tint-orange px-3 py-2 text-[12px] text-salis-orange-ink" role="alert">
          {failure}
        </p>
      ) : null}
      {closed ? (
        <p className="m-0 text-[12px] text-muted">
          {t('This month is closed.')} {note ?? ''}{' '}
          {t('To reopen it, use the periods list on the Accounting screen; a reopening needs a reason.')}
        </p>
      ) : mayLock ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={busy || !ledgerWritable} onClick={() => void lock()} aria-label={t('Close this month')}>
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
  const [chosen, setChosen] = useState<string | null>(null)
  const periods = useQuery({
    queryKey: PERIODS_KEY,
    queryFn: async () => (await ledger.periods(12)).rows,
    enabled: ledgerWritable,
  })

  const header = <PageHeader icon="ClipboardCheck" title={t('Close the month')} subtitle={t('Accounting')} />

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
          description={ledgerFailureMessage(periods.error, t('The accounting periods could not be read.'))}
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

  const period = chosen ?? defaultPeriod(rows)
  const row = rows.find((candidate) => candidate.period === period)
  const bounds = period ? monthBounds(period) : null
  if (!period || !row || !bounds) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <ErrorState description={t('The server returned no accounting periods.')} onRetry={() => void periods.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {header}
      <label className="flex max-w-xs flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Month to close')}</span>
        <Select value={period} onChange={(event) => setChosen(event.target.value)} aria-label={t('Month to close')}>
          {rows.map((candidate) => (
            <option key={candidate.period} value={candidate.period}>
              {candidate.period} {candidate.status === 'locked' ? `· ${t('Closed')}` : ''}
            </option>
          ))}
        </Select>
      </label>
      <UnpostedStep />
      <UnreconciledStep />
      <UnpaidStep asOf={bounds.to} />
      <VatStep from={bounds.from} to={bounds.to} />
      <LockStep period={period} status={row.status} note={row.note} />
    </div>
  )
}
