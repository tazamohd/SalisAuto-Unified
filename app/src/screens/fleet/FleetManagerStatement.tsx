import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  FLEET_DISPUTE_REASON_LABELS,
  rules,
  type FleetDisputeReason,
  type FleetInvoicePaymentStatus,
  type FleetPaymentAmountMode,
  type FleetPaymentMethod,
  type FleetPaymentNoticeView,
  type FleetStatementInvoice,
  type FleetStatementView,
} from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusVariant } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import { Field, FleetFlowUnavailable, ReadError, WriteError, fleetRetry, stackedCard, useErrorText, useFleetMessage, useLocalized } from './fleetFlowBits'

/** F3 · Statement and payment (`/fleet-manager/statement?id=<statementId>`) —
 *  the fleet manager's monthly statement (HANDOFF §5,
 *  `screens/fleet/Fleet-Statement.html`).
 *
 *  Every figure — opening balance, invoiced, credit notes, payments, balance
 *  due, overdue and its days — is the server's, computed from the invoices
 *  (`balance = opening + invoiced − credit notes − payments`). The payment
 *  amount for "overdue only" and "full balance" is computed here by the same
 *  contract rule (`fleetPaymentAmount`) so the figure shown is the figure the
 *  server will take. A cleared invoice is never edited: a dispute asks the
 *  garage for a credit note, and the rest of the invoice stays due. Paying by
 *  bank transfer sends a notice that finance confirms against the bank; SADAD
 *  and mada refuse in the server's words until a provider is contracted. */

const PAYMENT_VARIANT: Record<FleetInvoicePaymentStatus, StatusVariant> = {
  unpaid: 'neutral',
  partial: 'attention',
  paid: 'final',
  overdue: 'attention',
  credited: 'final',
}
const PAYMENT_LABEL: Record<FleetInvoicePaymentStatus, string> = {
  unpaid: 'Unpaid',
  partial: 'Partly paid',
  paid: 'Paid',
  overdue: 'Overdue',
  credited: 'Credited',
}
const METHOD_LABEL: Record<FleetPaymentMethod, string> = { bank_transfer: 'Bank transfer', sadad: 'SADAD', mada: 'mada' }
const MODES: readonly FleetPaymentAmountMode[] = ['overdue_only', 'full', 'other']
const MODE_LABEL: Record<FleetPaymentAmountMode, string> = { overdue_only: 'Overdue only', full: 'Full balance', other: 'Another amount' }
const REASONS: readonly FleetDisputeReason[] = ['more_hours_than_approved', 'billed_twice', 'not_done']

export function FleetManagerStatement() {
  const [params, setParams] = useSearchParams()
  const { t } = usePreferences()
  const id = params.get('id')
  const list = useQuery({ queryKey: ['fleet-statements'], retry: fleetRetry, queryFn: () => fleetFlowApi!.statements(), enabled: !!fleetFlowApi })
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  if (list.isLoading) return <Loading label="Loading your statements" />
  if (list.isError) return <ReadError error={list.error} onRetry={() => void list.refetch()} title="Couldn't load your statements" />
  const all = [...(list.data ?? [])].sort((a, b) => (a.month < b.month ? 1 : -1))
  if (all.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Statement" titleEn="Statement and payment" back={{ to: '/fleet-manager', label: 'Fleet dashboard' }} />
        <Card>
          <EmptyState icon="FileText" title="No statement yet" description="Your first statement appears after the end of the month in which a garage invoiced you." />
        </Card>
      </div>
    )
  }
  const current = all.find((statement) => statement.id === id) ?? all[0]!
  return (
    <div className="flex flex-col gap-4" data-testid="fleet-statement">
      <PageHeader
        title="Statement"
        titleEn="Statement and payment"
        subtitle={current.code}
        back={{ to: '/fleet-manager', label: 'Fleet dashboard' }}
        actions={
          all.length > 1 ? (
            <label className="flex items-center gap-2">
              <span className="text-sm text-muted">{t('Past statements')}</span>
              <Select
                aria-label={t('Past statements')}
                value={current.id}
                onChange={(event) => setParams({ id: event.target.value })}
              >
                {all.map((statement) => (
                  <option key={statement.id} value={statement.id}>
                    {statement.code} · {statement.month}
                  </option>
                ))}
              </Select>
            </label>
          ) : undefined
        }
      />
      <Statement id={current.id} key={current.id} />
    </div>
  )
}

function Statement({ id }: { id: string }) {
  const query = useQuery({ queryKey: ['fleet-statement', id], retry: fleetRetry, queryFn: () => fleetFlowApi!.statement(id) })
  const payRef = useRef<HTMLDivElement | null>(null)
  const [mode, setMode] = useState<FleetPaymentAmountMode>('full')
  const [disputing, setDisputing] = useState<FleetStatementInvoice | null>(null)
  if (query.isLoading) return <Loading label="Loading the statement" />
  if (query.isError || !query.data) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the statement" backTo="/fleet-manager/statement" />
  const statement = query.data
  return (
    <>
      <Header statement={statement} onPayOverdue={() => { setMode('overdue_only'); payRef.current?.scrollIntoView({ block: 'start' }) }} />
      <Summary statement={statement} />
      <Invoices statement={statement} onDispute={(invoice) => setDisputing(invoice)} />
      {disputing ? <DisputePanel invoice={disputing} statementId={id} onClose={() => setDisputing(null)} /> : null}
      <div ref={payRef}>
        <PaymentPanel statement={statement} mode={mode} onMode={setMode} />
      </div>
    </>
  )
}

function Header({ statement, onPayOverdue }: { statement: FleetStatementView; onPayOverdue: () => void }) {
  const { t } = usePreferences()
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted">
          {t('Period')}
        </span>
        <DatePill date={statement.periodStart} className="px-3 py-1" />
        <span aria-hidden="true">–</span>
        <DatePill date={statement.periodEnd} className="px-3 py-1" />
        <span className="text-sm text-muted">{t('Due')}</span>
        <DatePill date={statement.dueDate} className="px-3 py-1" />
      </div>
      {statement.overdueHalalas > 0 ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-orange-tint-border bg-orange-tint p-4 text-orange-ink">
          <span className="flex items-start gap-2 text-sm">
            <Icon name="AlertTriangle" size={18} className="mt-0.5 shrink-0" />
            <span>
              {t('An earlier statement is overdue')}
              {statement.overdueDays !== null ? (
                <>
                  {' · '}
                  <span dir="ltr" className="font-mono">{statement.overdueDays}</span> {t('days')}
                </>
              ) : null}
              {' · '}
              {t('Remaining')} <Money halalas={statement.overdueHalalas} />. {t('New bookings stay open; release on account may pause if the credit limit is reached.')}
            </span>
          </span>
          <Button onClick={onPayOverdue}>
            <BiLabel label="Pay overdue" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        </div>
      ) : null}
    </>
  )
}

function Summary({ statement }: { statement: FleetStatementView }) {
  const { t } = usePreferences()
  const items: { label: string; value: number; note?: string }[] = [
    { label: 'Opening balance', value: statement.openingHalalas },
    { label: 'Invoiced', value: statement.invoiced.totalHalalas, note: String(statement.invoiced.count) },
    { label: 'Credit notes', value: -statement.creditNotes.totalHalalas, note: String(statement.creditNotes.count) },
    { label: 'Payments', value: statement.paymentsHalalas },
  ]
  return (
    <section aria-label={t('Statement figures')} className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
          <BiLabel label={item.label} size="sm" />
          <Money halalas={item.value} className="text-base font-bold text-heading" />
          {item.note ? <span dir="ltr" className="font-mono text-xs text-muted">{item.note}</span> : null}
        </div>
      ))}
      <div className="flex flex-col gap-1 rounded-lg border border-salis-blue bg-blue-tint p-4">
        <BiLabel label="Balance due" size="sm" />
        <Money halalas={statement.balanceDueHalalas} className="text-base font-bold text-heading" />
      </div>
    </section>
  )
}

function Invoices({ statement, onDispute }: { statement: FleetStatementView; onDispute: (invoice: FleetStatementInvoice) => void }) {
  const { t } = usePreferences()
  const columns: Column<FleetStatementInvoice>[] = [
    {
      header: 'Invoice',
      key: 'invoice',
      cell: (row) => (
        <span className="flex flex-col gap-1">
          <MonoId id={row.code} />
          <DatePill date={row.issueDate} className="px-3 py-1" />
        </span>
      ),
    },
    {
      header: 'Vehicle · garage',
      key: 'vehicle',
      cell: (row) => (
        <span className="flex flex-col gap-0.5 text-sm">
          <span dir="ltr" className="font-mono font-semibold">{row.plate}</span>
          <span className="text-muted">{row.garageName}</span>
          <span dir="ltr" className="font-mono text-xs text-muted">{row.jobCode}</span>
        </span>
      ),
    },
    {
      header: 'ZATCA',
      key: 'zatca',
      cell: (row) =>
        row.zatcaStatus === 'cleared' ? (
          <StatusChip variant="positive">{t('Cleared')}</StatusChip>
        ) : row.zatcaStatus === 'rejected' ? (
          <StatusChip variant="attention">{t('Rejected')}</StatusChip>
        ) : (
          <StatusChip variant="neutral">{t('Sending')}</StatusChip>
        ),
    },
    { header: 'Amount (SAR, incl. VAT)', key: 'amount', numeric: true, cell: (row) => <Money halalas={row.totalHalalas} bare /> },
    {
      header: 'Status',
      key: 'status',
      cell: (row) => (
        <span className="flex flex-col items-start gap-1">
          <StatusChip variant={PAYMENT_VARIANT[row.paymentStatus]}>{t(PAYMENT_LABEL[row.paymentStatus])}</StatusChip>
          {row.creditNoteCode ? <MonoId id={row.creditNoteCode} /> : null}
          {row.dispute ? (
            <StatusChip variant={row.dispute.status === 'open' ? 'attention' : 'neutral'}>
              {t(row.dispute.status === 'open' ? 'Dispute open' : 'Dispute answered')}
            </StatusChip>
          ) : null}
        </span>
      ),
    },
    {
      header: 'Action',
      key: 'action',
      cell: (row) =>
        row.zatcaStatus === 'cleared' && !row.dispute ? (
          <Button variant="secondary" aria-label={`${t('Dispute')} · ${row.code}`} onClick={() => onDispute(row)}>
            <BiLabel label="Dispute" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ]
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-6 py-4">
        <BiLabel label="Invoices · cleared with ZATCA" size="md" />
      </div>
      <DataTable
        caption="Statement invoices"
        columns={columns}
        rows={statement.invoices}
        rowKey={(row) => row.invoiceId}
        minWidth={820}
        mobileCard={stackedCard(columns, t)}
        empty={<EmptyState icon="FileText" title="No invoices this month" description="Invoices appear here once the garage releases a vehicle on account." />}
      />
    </Card>
  )
}

function DisputePanel({ invoice, statementId, onClose }: { invoice: FleetStatementInvoice; statementId: string; onClose: () => void }) {
  const { t } = usePreferences()
  const local = useLocalized()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const [reason, setReason] = useState<FleetDisputeReason | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<unknown>(null)
  const send = useMutation({
    mutationFn: () => fleetFlowApi!.dispute(invoice.invoiceId, { invoiceLineId: null, reasonCode: reason!, note: note.trim() }),
    onSuccess: () => {
      toast.show({ title: t('Dispute sent to the garage') })
      void client.invalidateQueries({ queryKey: ['fleet-statement', statementId] })
      onClose()
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey: ['fleet-statement', statementId] })
    },
  })
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-dispute">
      <form
        className="flex flex-col gap-3"
        aria-label={`${t('Dispute')} · ${invoice.code}`}
        onSubmit={(event) => {
          event.preventDefault()
          if (reason && note.trim()) send.mutate()
        }}
      >
        <span className="flex flex-wrap items-center gap-2">
          <BiLabel label="Dispute an invoice" size="md" />
          <MonoId id={invoice.code} />
        </span>
        <WriteError error={error} title="Couldn't send the dispute" text={errorText} />
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1">
            <BiLabel label="Reason" size="sm" />
          </legend>
          {REASONS.map((code) => (
            <label key={code} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-salis-blue dark:has-[:focus-visible]:outline-salis-bright">
              <input type="radio" name="dispute-reason" className="size-5 shrink-0" checked={reason === code} onChange={() => setReason(code)} />
              <span className="text-sm text-body">{local(FLEET_DISPUTE_REASON_LABELS[code])}</span>
            </label>
          ))}
        </fieldset>
        <Field label="What is wrong">
          <Textarea value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <p className="m-0 text-sm text-muted">
          {t('A cleared invoice is never edited: if the garage accepts, it issues a credit note. The rest of the invoice stays due.')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={send.isPending} disabled={!reason || note.trim() === ''}>
            <BiLabel label="Send dispute" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function PaymentPanel({ statement, mode, onMode }: { statement: FleetStatementView; mode: FleetPaymentAmountMode; onMode: (mode: FleetPaymentAmountMode) => void }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const message = useFleetMessage()
  const client = useQueryClient()
  const toast = useToast()
  const [other, setOther] = useState('')
  const [method, setMethod] = useState<FleetPaymentMethod>('bank_transfer')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [sent, setSent] = useState<FleetPaymentNoticeView | null>(null)

  const otherHalalas = other.trim() === '' ? undefined : (toHalalas(other) ?? undefined)
  const amount = rules.fleetPaymentAmount(mode, statement, otherHalalas)
  const pay = useMutation({
    mutationFn: () =>
      fleetFlowApi!.pay({
        statementId: statement.id,
        amountMode: mode,
        ...(mode === 'other' && otherHalalas !== undefined ? { amountHalalas: otherHalalas } : {}),
        method,
        reference: reference.trim(),
      }),
    onSuccess: (notice) => {
      setError(null)
      setSent(notice)
      setReference('')
      toast.show({ title: t('Payment notice sent') })
      void client.invalidateQueries({ queryKey: ['fleet-statement', statement.id] })
    },
    onError: setError,
  })
  const ready = amount !== null && reference.trim() !== ''
  const amountOf = (option: FleetPaymentAmountMode) => (option === 'other' ? null : rules.fleetPaymentAmount(option, statement))
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-payment">
      <form
        className="flex flex-col gap-3"
        aria-label={t('Make a payment')}
        onSubmit={(event) => {
          event.preventDefault()
          if (ready) pay.mutate()
        }}
      >
        <BiLabel label="Make a payment" size="lg" />
        {sent ? (
          <Alert variant="info" title={t('Payment notice sent')}>
            <span className="flex flex-wrap items-center gap-2">
              <Money halalas={sent.amountHalalas} /> · <MonoId id={sent.reference} /> · {t('Finance confirms it against the bank, then your balance drops.')}
            </span>
          </Alert>
        ) : null}
        <WriteError error={error} title="Couldn't send the payment" text={errorText} />
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1">
            <BiLabel label="Amount" size="sm" />
          </legend>
          {MODES.map((option) => {
            const value = amountOf(option)
            return (
              <label key={option} className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-salis-blue dark:has-[:focus-visible]:outline-salis-bright">
                <input type="radio" name="pay-mode" className="size-5 shrink-0" checked={mode === option} onChange={() => onMode(option)} />
                <span className="text-sm text-body">{t(MODE_LABEL[option])}</span>
                {option !== 'other' ? (
                  value === null ? (
                    <span className="text-xs text-muted">{message('nothingToPay')}</span>
                  ) : (
                    <Money halalas={value} className="text-sm font-semibold" />
                  )
                ) : null}
              </label>
            )
          })}
        </fieldset>
        {mode === 'other' ? (
          <>
            <Field label="Amount (SAR)">
              <Input dir="ltr" inputMode="decimal" className="font-mono" value={other} onChange={(event) => setOther(event.target.value)} />
            </Field>
            {other.trim() !== '' && amount === null ? <p role="alert" className="m-0 text-sm text-orange-ink">{message('amountOverBalance')}</p> : null}
          </>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Payment method">
            <Select value={method} onChange={(event) => setMethod(event.target.value as FleetPaymentMethod)}>
              {(Object.keys(METHOD_LABEL) as FleetPaymentMethod[]).map((option) => (
                <option key={option} value={option}>
                  {t(METHOD_LABEL[option])}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Transfer reference">
            <Input dir="ltr" className="font-mono" value={reference} maxLength={60} onChange={(event) => setReference(event.target.value)} />
          </Field>
        </div>
        <p className="m-0 text-sm text-muted">{t('The amount is applied to the oldest invoices first unless finance is told otherwise.')}</p>
        <div>
          <Button type="submit" loading={pay.isPending} disabled={!ready}>
            <BiLabel label="Confirm payment" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        </div>
      </form>
    </Card>
  )
}
