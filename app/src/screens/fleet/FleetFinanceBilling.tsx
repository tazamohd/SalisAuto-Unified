import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  FLEET_AGING_BUCKETS,
  FLEET_AGING_LABELS,
  type FleetAgingRow,
  type FleetBillingOverview,
  type FleetPaymentNoticeView,
  type FleetReleaseOverrideView,
  type InvoiceDisputeView,
} from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { DatePill } from '@/components/ui/DatePill'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import { CheckRow, Field, FleetFlowUnavailable, ReadError, WriteError, fleetRetry, stackedCard, useErrorText, useLocalized } from './fleetFlowBits'

/** X1 · Fleet billing (`/fleet-billing`) — finance's view of every fleet's
 *  invoices, ZATCA clearance, receivables and the decisions waiting for it
 *  (HANDOFF §5, `screens/fleet/Finance-Billing.html`).
 *
 *  All figures come from `GET /fleet/billing`: owed, overdue, the aging
 *  buckets and each fleet's utilisation (`round(total ÷ limit × 100)`) are the
 *  server's. A rejected invoice was never cleared, so it can be fixed and sent
 *  again; a cleared one changes only by credit note, which is what accepting
 *  a dispute issues. A release override is "allow once": it is spent by the
 *  gate pass it unblocks. A bank transfer the fleet reports is a notice here,
 *  allocated to invoices by finance. */

const NEAR_LIMIT_PCT = 90

export function FleetFinanceBilling() {
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  return <Billing />
}

function Billing() {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-billing'], retry: fleetRetry, queryFn: () => fleetFlowApi!.billing() })
  if (query.isLoading) return <Loading label="Loading fleet billing" />
  if (query.isError || !query.data) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load fleet billing" />
  const data = query.data
  const overrides = data.overrides.filter((o) => o.status === 'pending')
  const disputes = data.disputes.filter((d) => d.status === 'open')
  const notices = data.paymentNotices.filter((n) => n.status === 'submitted')
  const waiting = overrides.length + disputes.length + notices.length
  return (
    <div className="flex flex-col gap-4" data-testid="fleet-billing">
      <PageHeader
        title="Fleet billing"
        titleEn="Fleet billing, ZATCA clearance & collections"
        subtitle={t('Invoices, receivables and the decisions waiting for finance')}
      >
        <DatePill />
      </PageHeader>
      <IssueStatements />
      <section aria-label={t('Fleet billing figures')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Owed by fleets" value={<Money halalas={data.kpis.owedHalalas} />} />
        <Kpi
          label="Overdue"
          value={<Money halalas={data.kpis.overdueHalalas} />}
          note={
            <>
              <span dir="ltr" className="font-mono">{data.kpis.overdueFleetCount}</span> {t('fleets')}
            </>
          }
          attention={data.kpis.overdueHalalas > 0}
        />
        <Kpi label="Waiting for ZATCA" value={<span dir="ltr" className="font-mono">{data.kpis.awaitingZatcaCount}</span>} />
        <Kpi label="Rejected by ZATCA" value={<span dir="ltr" className="font-mono">{data.kpis.rejectedCount}</span>} attention={data.kpis.rejectedCount > 0} />
      </section>
      <Invoices data={data} />
      <Aging rows={data.aging} />
      <Card padded className="flex flex-col gap-3" data-testid="fleet-decisions">
        <span className="flex items-center gap-3">
          <BiLabel label="Needs your decision" size="md" />
          <span dir="ltr" className="font-mono text-sm font-semibold">{waiting}</span>
        </span>
        {waiting === 0 ? (
          <EmptyState icon="CheckCircle2" title="Nothing waits for finance" description="Release overrides, disputes and incoming payments appear here." />
        ) : null}
        <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label={t('Needs your decision')}>
          {overrides.map((override) => (
            <li key={override.id}>
              <OverrideDecision override={override} />
            </li>
          ))}
          {disputes.map((dispute) => (
            <li key={dispute.id}>
              <DisputeDecision dispute={dispute} invoiceCode={data.invoices.find((invoice) => invoice.id === dispute.invoiceId)?.code ?? ''} />
            </li>
          ))}
          {notices.map((notice) => (
            <li key={notice.id}>
              <NoticeDecision notice={notice} data={data} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function Kpi({ label, value, note, attention }: { label: string; value: ReactNode; note?: ReactNode; attention?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 rounded-lg border p-4 ${attention ? 'border-orange-tint-border bg-orange-tint' : 'border-border bg-card'}`}>
      <BiLabel label={label} size="sm" />
      <span className="text-[24px] font-bold leading-8 text-heading">{value}</span>
      {note ? <span className="text-xs text-muted">{note}</span> : null}
    </div>
  )
}

function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function IssueStatements() {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const [month, setMonth] = useState(currentMonth())
  const [error, setError] = useState<unknown>(null)
  const issue = useMutation({
    mutationFn: () => fleetFlowApi!.issueStatements({ month }),
    onSuccess: (result) => {
      setError(null)
      toast.show({ title: `${t('Statements issued')}: ${result.issued.length} · ${t('already issued')}: ${result.skipped.length}` })
      void client.invalidateQueries({ queryKey: ['fleet-billing'] })
    },
    onError: setError,
  })
  return (
    <Card padded className="flex flex-col gap-3">
      <form
        className="flex flex-wrap items-end gap-3"
        aria-label={t('Issue statements')}
        onSubmit={(event) => {
          event.preventDefault()
          if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) issue.mutate()
        }}
      >
        <Field label="Month">
          <Input type="month" dir="ltr" value={month} onChange={(event) => setMonth(event.target.value)} />
        </Field>
        <Button variant="secondary" type="submit" loading={issue.isPending} disabled={!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)}>
          <BiLabel label="Issue this month's statements" size="sm" inline className="[&>span]:text-inherit" />
        </Button>
      </form>
      <WriteError error={error} title="Couldn't issue the statements" text={errorText} />
    </Card>
  )
}

/* ─────────────────────────────────────────────────── ZATCA */

type InvoiceRow = FleetBillingOverview['invoices'][number]

function Invoices({ data }: { data: FleetBillingOverview }) {
  const { t } = usePreferences()
  const [fixing, setFixing] = useState<InvoiceRow | null>(null)
  const columns: Column<InvoiceRow>[] = [
    {
      header: 'Invoice',
      key: 'invoice',
      cell: (row) => (
        <span className="flex flex-col gap-0.5">
          <MonoId id={row.code} />
          <span dir="ltr" className="font-mono text-xs text-muted">{row.jobCode}</span>
        </span>
      ),
    },
    { header: 'Fleet', key: 'fleet', cell: (row) => row.fleetName },
    { header: 'Amount (SAR, incl. VAT)', key: 'amount', numeric: true, cell: (row) => <Money halalas={row.totalHalalas} bare /> },
    {
      header: 'ZATCA',
      key: 'zatca',
      cell: (row) => (
        <span className="flex flex-col items-start gap-1">
          {row.billingStatus === 'cleared' ? (
            <StatusChip variant="positive">{t('Cleared')}</StatusChip>
          ) : row.billingStatus === 'rejected' ? (
            <StatusChip variant="attention">{t('Rejected')}</StatusChip>
          ) : (
            <StatusChip variant="neutral">{t(row.billingStatus === 'draft' ? 'Draft' : 'Sending')}</StatusChip>
          )}
          {row.billingStatus === 'rejected'
            ? row.rejectionReasons.map((reason, index) => (
                <span key={index} className="flex flex-col gap-0.5 text-xs text-orange-ink">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <BiLabel label="Rejection reason" size="sm" inline />
                    {reason.code ? (
                      <span dir="ltr" className="font-mono">
                        {reason.code}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-muted">{reason.message}</span>
                </span>
              ))
            : null}
        </span>
      ),
    },
    {
      header: 'Action',
      key: 'action',
      cell: (row) =>
        row.billingStatus === 'rejected' ? (
          <Button size="sm" className="min-h-11" aria-label={`${t('Fix and resubmit')} · ${row.code}`} onClick={() => setFixing(row)}>
            <BiLabel label="Fix and resubmit" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ]
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-1 border-b border-border px-6 py-4">
        <BiLabel label="ZATCA clearance" size="md" />
        <p className="m-0 text-sm text-muted">
          {t('A rejected invoice was never cleared, so it can be fixed. A cleared one changes only by credit note.')}
        </p>
      </div>
      <DataTable
        caption="Fleet invoices and ZATCA clearance"
        columns={columns}
        rows={data.invoices}
        rowKey={(row) => row.id}
        minWidth={760}
        mobileCard={stackedCard(columns, t)}
        empty={<EmptyState icon="FileText" title="No fleet invoices yet" description="B2B invoices appear here once a fleet vehicle is released on account." />}
      />
      {fixing ? <FixForm invoice={fixing} onClose={() => setFixing(null)} /> : null}
    </Card>
  )
}

function FixForm({ invoice, onClose }: { invoice: InvoiceRow; onClose: () => void }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const [vat, setVat] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<unknown>(null)
  const fix = useMutation({
    mutationFn: () => fleetFlowApi!.fixAndResubmit(invoice.id, { patch: { buyerVatNumber: vat.trim() }, reason: reason.trim() }),
    onSuccess: () => {
      toast.show({ title: t('Invoice fixed and sent again') })
      void client.invalidateQueries({ queryKey: ['fleet-billing'] })
      onClose()
    },
    onError: setError,
  })
  return (
    <form
      className="flex flex-col gap-3 border-t border-border px-6 py-4"
      aria-label={`${t('Fix and resubmit')} · ${invoice.code}`}
      onSubmit={(event) => {
        event.preventDefault()
        if (vat.trim() && reason.trim()) fix.mutate()
      }}
    >
      <span className="flex items-center gap-2">
        <BiLabel label="Fix and resubmit" size="md" />
        <MonoId id={invoice.code} />
      </span>
      <WriteError error={error} title="Couldn't resubmit the invoice" text={errorText} />
      <Field label="Buyer VAT number">
        <Input dir="ltr" inputMode="numeric" className="font-mono" value={vat} maxLength={15} onChange={(event) => setVat(event.target.value)} />
      </Field>
      <Field label="Why it is corrected">
        <Textarea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={fix.isPending} disabled={!vat.trim() || !reason.trim()}>
          <BiLabel label="Resubmit to ZATCA" size="sm" inline className="[&>span]:text-inherit" />
        </Button>
        <Button variant="secondary" onClick={onClose}>
          {t('Cancel')}
        </Button>
      </div>
    </form>
  )
}

/* ─────────────────────────────────────────────────── aging */

function Aging({ rows }: { rows: readonly FleetAgingRow[] }) {
  const { t } = usePreferences()
  const local = useLocalized()
  const columns: Column<FleetAgingRow>[] = [
    { header: 'Fleet', key: 'fleet', cell: (row) => row.name },
    ...FLEET_AGING_BUCKETS.map<Column<FleetAgingRow>>((bucket) => ({
      header: local(FLEET_AGING_LABELS[bucket]),
      key: bucket,
      numeric: true,
      cell: (row) => <Money halalas={row.buckets[bucket] ?? 0} bare />,
    })),
    { header: 'Total', key: 'total', numeric: true, cell: (row) => <Money halalas={row.totalHalalas} bare className="font-bold" /> },
    {
      header: 'Credit limit',
      key: 'limit',
      cell: (row) =>
        row.limitHalalas === null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <StatusChip variant={(row.utilisationPct ?? 0) >= NEAR_LIMIT_PCT ? 'attention' : 'positive'}>
              <span dir="ltr" className="font-mono">{row.utilisationPct ?? 0}%</span>
            </StatusChip>
            <Money halalas={row.limitHalalas} bare />
          </span>
        ),
    },
  ]
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-6 py-4">
        <BiLabel label="Receivables by fleet · SAR" size="md" />
      </div>
      <DataTable
        caption="Receivables by fleet"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.fleetId}
        minWidth={980}
        mobileCard={stackedCard(columns, t)}
        empty={<EmptyState icon="Wallet" title="No receivables" description="Fleet balances appear here once statements are issued." />}
      />
    </Card>
  )
}

/* ─────────────────────────────────────────────────── decisions */

function DecisionBox({ chip, title, children }: { chip: ReactNode; title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <span className="flex flex-wrap items-center gap-3">
        {chip}
        {title}
      </span>
      {children}
    </div>
  )
}

function OverrideDecision({ override }: { override: FleetReleaseOverrideView }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const [declining, setDeclining] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<unknown>(null)
  const decide = useMutation({
    mutationFn: (decision: 'allow_once' | 'decline') => fleetFlowApi!.decideOverride(override.id, { decision, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: (_result, decision) => {
      toast.show({ title: t(decision === 'allow_once' ? 'Release allowed once' : 'Override declined') })
      void client.invalidateQueries({ queryKey: ['fleet-billing'] })
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey: ['fleet-billing'] })
    },
  })
  return (
    <DecisionBox
      chip={<StatusChip variant="attention">{t('Release override')}</StatusChip>}
      title={
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <MonoId id={override.jobCode} /> · {override.fleetName}
        </span>
      }
    >
      <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-body">
        <Money halalas={override.invoiceTotalHalalas} />
        {override.overLimitHalalas > 0 ? (
          <>
            · {t('takes the fleet over its limit by')} <Money halalas={override.overLimitHalalas} />
          </>
        ) : null}
        {override.overdueDays !== null && override.overdueDays > 0 ? (
          <>
            · {t('statement overdue')} <span dir="ltr" className="font-mono">{override.overdueDays}</span> {t('days')}
          </>
        ) : null}
        {override.onHold ? <>· {t('account on hold')}</> : null}
      </p>
      <p className="m-0 text-sm text-muted">
        {t('Reason given')}: {override.reason}
      </p>
      <WriteError error={error} title="Couldn't record the decision" text={errorText} />
      {declining ? (
        <Field label="Why it is declined">
          <Textarea value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} />
        </Field>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button loading={decide.isPending} onClick={() => decide.mutate('allow_once')}>
          <BiLabel label="Allow once" size="sm" inline className="[&>span]:text-inherit" />
        </Button>
        {declining ? (
          <Button variant="secondary" loading={decide.isPending} disabled={note.trim() === ''} onClick={() => decide.mutate('decline')}>
            <BiLabel label="Decline with reason" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setDeclining(true)}>
            <BiLabel label="Decline" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        )}
      </div>
    </DecisionBox>
  )
}

function DisputeDecision({ dispute, invoiceCode }: { dispute: InvoiceDisputeView; invoiceCode: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const [mode, setMode] = useState<'accept' | 'decline' | null>(null)
  const [credit, setCredit] = useState(dispute.amountHalalas === null ? '' : (dispute.amountHalalas / 100).toFixed(2))
  const [note, setNote] = useState('')
  const [error, setError] = useState<unknown>(null)
  const creditHalalas = credit.trim() === '' ? null : toHalalas(credit)
  const resolve = useMutation({
    mutationFn: () =>
      mode === 'accept'
        ? fleetFlowApi!.resolveDispute(dispute.id, { outcome: 'credit_note', note: note.trim(), creditHalalas: creditHalalas ?? 0 })
        : fleetFlowApi!.resolveDispute(dispute.id, { outcome: 'no_change', note: note.trim() }),
    onSuccess: () => {
      toast.show({ title: t(mode === 'accept' ? 'Credit note issued' : 'Dispute declined') })
      void client.invalidateQueries({ queryKey: ['fleet-billing'] })
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey: ['fleet-billing'] })
    },
  })
  const ready = note.trim() !== '' && (mode === 'decline' || (creditHalalas !== null && creditHalalas > 0))
  return (
    <DecisionBox
      chip={<StatusChip variant="attention">{t('Dispute')}</StatusChip>}
      title={
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <MonoId id={invoiceCode || dispute.invoiceId} />
        </span>
      }
    >
      <p className="m-0 text-sm text-body">«{dispute.note}»</p>
      <WriteError error={error} title="Couldn't resolve the dispute" text={errorText} />
      {mode ? (
        <div className="flex flex-col gap-3">
          {mode === 'accept' ? (
            <Field label="Credit amount (SAR, including VAT)">
              <Input dir="ltr" inputMode="decimal" className="font-mono" value={credit} onChange={(event) => setCredit(event.target.value)} />
            </Field>
          ) : null}
          <Field label={mode === 'accept' ? 'Note for the credit note' : 'Why it is declined'}>
            <Textarea value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} />
          </Field>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {mode ? (
          <>
            <Button loading={resolve.isPending} disabled={!ready} onClick={() => resolve.mutate()}>
              <BiLabel label={mode === 'accept' ? 'Issue credit note' : 'Send decline'} size="sm" inline className="[&>span]:text-inherit" />
            </Button>
            <Button variant="secondary" onClick={() => setMode(null)}>
              {t('Back')}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setMode('accept')}>
              <BiLabel label="Accept and issue credit note" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
            <Button variant="secondary" onClick={() => setMode('decline')}>
              <BiLabel label="Decline with reason" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
          </>
        )}
      </div>
    </DecisionBox>
  )
}

function NoticeDecision({ notice, data }: { notice: FleetPaymentNoticeView; data: FleetBillingOverview }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const open = data.invoices.filter((invoice) => invoice.fleetId === notice.fleetId && invoice.balanceHalalas > 0)
  const fleetName = data.aging.find((row) => row.fleetId === notice.fleetId)?.name ?? open[0]?.fleetName ?? ''
  const [mode, setMode] = useState<'choose' | 'reject' | null>(null)
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [reason, setReason] = useState('')
  const [error, setError] = useState<unknown>(null)
  const done = () => {
    void client.invalidateQueries({ queryKey: ['fleet-billing'] })
  }
  const allocate = useMutation({
    mutationFn: (body: Parameters<NonNullable<typeof fleetFlowApi>['allocateNotice']>[1]) => fleetFlowApi!.allocateNotice(notice.id, body),
    onSuccess: () => {
      toast.show({ title: t('Payment allocated') })
      done()
    },
    onError: (cause) => {
      setError(cause)
      done()
    },
  })
  const reject = useMutation({
    mutationFn: () => fleetFlowApi!.rejectNotice(notice.id, { reason: reason.trim() }),
    onSuccess: () => {
      toast.show({ title: t('Payment notice rejected') })
      done()
    },
    onError: (cause) => {
      setError(cause)
      done()
    },
  })
  const allocations = Object.entries(picked).map(([invoiceId, text]) => ({ invoiceId, amountHalalas: toHalalas(text) ?? 0 }))
  const allocated = allocations.reduce((sum, row) => sum + row.amountHalalas, 0)
  const explicitOk = allocations.length > 0 && allocations.every((row) => row.amountHalalas > 0) && allocated <= notice.amountHalalas
  return (
    <DecisionBox
      chip={<StatusChip variant="neutral">{t('Incoming payment')}</StatusChip>}
      title={
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <MonoId id={notice.reference} /> · <Money halalas={notice.amountHalalas} /> · {fleetName}
        </span>
      }
    >
      <p className="m-0 text-sm text-muted">{t('The fleet reported this bank transfer. Allocate it to the oldest invoices, or choose the invoices.')}</p>
      <WriteError error={error} title="Couldn't record the payment" text={errorText} />
      {mode === 'choose' ? (
        <div className="flex flex-col gap-2">
          {open.length === 0 ? (
            <Alert variant="info">{t('This fleet has no open invoice.')}</Alert>
          ) : (
            open.map((invoice) => (
              <div key={invoice.id} className="flex flex-wrap items-center gap-3">
                <CheckRow
                  checked={invoice.id in picked}
                  ariaLabel={`${t('Allocate to')} · ${invoice.code}`}
                  label={`${invoice.code}`}
                  onChange={(on) =>
                    setPicked((current) => {
                      const next = { ...current }
                      if (on) next[invoice.id] = (Math.min(invoice.balanceHalalas, notice.amountHalalas) / 100).toFixed(2)
                      else delete next[invoice.id]
                      return next
                    })
                  }
                />
                <Money halalas={invoice.balanceHalalas} className="text-sm text-muted" />
                {invoice.id in picked ? (
                  <Input
                    dir="ltr"
                    inputMode="decimal"
                    className="w-32 font-mono"
                    aria-label={`${t('Amount')} · ${invoice.code}`}
                    value={picked[invoice.id]}
                    onChange={(event) => setPicked((current) => ({ ...current, [invoice.id]: event.target.value }))}
                  />
                ) : null}
              </div>
            ))
          )}
          <p className="m-0 flex flex-wrap items-center gap-2 text-sm">
            {t('Allocated')} <Money halalas={allocated} /> / <Money halalas={notice.amountHalalas} />
          </p>
          <div className="flex flex-wrap gap-2">
            <Button loading={allocate.isPending} disabled={!explicitOk} onClick={() => allocate.mutate({ mode: 'explicit', allocations })}>
              <BiLabel label="Allocate to the chosen invoices" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
            <Button variant="secondary" onClick={() => setMode(null)}>
              {t('Back')}
            </Button>
          </div>
        </div>
      ) : mode === 'reject' ? (
        <div className="flex flex-col gap-3">
          <Field label="Why it matches no money">
            <Textarea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button loading={reject.isPending} disabled={reason.trim() === ''} onClick={() => reject.mutate()}>
              <BiLabel label="Reject the notice" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
            <Button variant="secondary" onClick={() => setMode(null)}>
              {t('Back')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button loading={allocate.isPending} onClick={() => allocate.mutate({ mode: 'oldest_first' })}>
            <BiLabel label="Allocate" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
          <Button variant="secondary" onClick={() => setMode('choose')}>
            <BiLabel label="Choose invoices" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
          <Button variant="secondary" onClick={() => setMode('reject')}>
            <BiLabel label="Reject the notice" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        </div>
      )}
    </DecisionBox>
  )
}
