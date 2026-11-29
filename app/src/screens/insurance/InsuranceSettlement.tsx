import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  INSURANCE_PAYMENT_STATUS_LABELS,
  type InsuranceSettlementInvoice,
  type InsuranceSettlementView,
  type RemittanceCreate,
  type RemittanceView,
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
import { Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { insuranceFlowApi, RepositoryError } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import { ReadError, useErrorText } from '@/screens/parts/partsFlowBits'
import { InsuranceFlowUnavailable, useInsuranceMessage, useLocalized } from './insuranceFlowBits'

/** I3 · Insurer settlement and remittances (`/insurance-settlement`) — HANDOFF
 *  §6, `screens/insurance/Settlement.html`, for finance.
 *
 *  What an insurer owes: the ZATCA B2B invoices raised on release, what has
 *  been received, what the insurer deducted (short-paid) and what is
 *  outstanding. The four tiles are the server's `kpis`, never added up here.
 *
 *  A cleared invoice is never edited. The only ways to deal with a deduction
 *  are billing's own: accept it (a credit note is issued; the invoice itself
 *  is untouched) or dispute it. The policyholder's deductible is a separate
 *  B2C invoice and is not in these figures.
 *
 *  A remittance advice is recorded as a payment from the insurer and allocated
 *  oldest invoice first unless the lines below say otherwise. */

export function InsuranceSettlement() {
  if (!insuranceFlowApi) return <InsuranceFlowUnavailable />
  return <Settlement />
}

function useInsurerOptions() {
  const partners = useCollection('partners', { pageSize: 200 })
  const options = (partners.data ?? [])
    .filter((row) => row.customerKind === 'insurer' && typeof row._id === 'string')
    .map((row) => ({ id: String(row._id), name: row.name }))
  return options
}

function Settlement() {
  const { t } = usePreferences()
  const [params, setParams] = useSearchParams()
  const insurer = params.get('insurer') ?? ''
  const insurers = useInsurerOptions()
  const [remitting, setRemitting] = useState(false)
  const [latest, setLatest] = useState<RemittanceView | null>(null)
  const query = useQuery({
    queryKey: ['insurance-settlement', insurer],
    queryFn: () => insuranceFlowApi!.settlement(insurer || undefined),
  })

  return (
    <div className="flex flex-col gap-4" data-testid="insurance-settlement">
      <PageHeader
        title="Insurer settlement"
        titleEn="Insurer settlement"
        breadcrumb={[{ label: 'Billing & finance' }, { label: 'Insurer settlement' }]}
        subtitle="What insurers owe for approved repairs, what they paid and what they deducted."
        primaryAction={
          <Button icon="Banknote" onClick={() => setRemitting((open) => !open)} aria-expanded={remitting}>
            <BiLabel label="Record a remittance" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        }
        toolbar={
          <label className="flex min-w-0 flex-col gap-1 sm:w-72">
            <BiLabel label="Insurer" size="sm" />
            <Select value={insurer} onChange={(e) => setParams(e.target.value ? { insurer: e.target.value } : {}, { replace: true })}>
              <option value="">{t('All insurers')}</option>
              {insurers.map((option) => (
                <option key={option.id} value={option.id}>{option.name}</option>
              ))}
            </Select>
          </label>
        }
      />

      {remitting ? (
        <RemittanceForm
          view={query.data ?? null}
          insurers={insurers}
          defaultInsurer={insurer}
          onDone={(remittance) => {
            setLatest(remittance)
            setRemitting(false)
          }}
        />
      ) : null}

      {query.isLoading ? (
        <Loading label="Loading the insurer settlement" />
      ) : query.isError || !query.data ? (
        <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the insurer settlement" />
      ) : (
        <SettlementBody view={query.data} latest={latest} />
      )}
    </div>
  )
}

/* ──────────────────────────────────────────────────────────────── body */

function Tile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'orange' }) {
  return (
    <Card padded tint={tone} className="flex min-w-0 flex-col gap-1">
      <BiLabel label={label} size="sm" />
      <span className="text-xl font-bold text-heading">{value}</span>
      {sub ? <span className="text-xs text-muted">{sub}</span> : null}
    </Card>
  )
}

function SettlementBody({ view, latest }: { view: InsuranceSettlementView; latest: RemittanceView | null }) {
  const { t } = usePreferences()
  const { kpis } = view
  const shown = latest ?? view.latestRemittance
  const open = view.invoices.filter((invoice) => invoice.shortPayId !== null)
  return (
    <>
      <section aria-label={t('Totals')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="settlement-kpis">
        <Tile
          label="Invoiced"
          value={<Money halalas={kpis.invoicedHalalas} />}
          sub={<><span dir="ltr" className="font-mono">{kpis.invoiceCount}</span> {t('invoices')}</>}
        />
        <Tile
          label="Received"
          value={<Money halalas={kpis.receivedHalalas} className="text-blue-ink" />}
          sub={<><span dir="ltr" className="font-mono">{kpis.paymentCount}</span> {t('payments')}</>}
        />
        <Tile
          label="Deducted by the insurer"
          tone={kpis.shortPaidHalalas > 0 ? 'orange' : undefined}
          value={<Money halalas={kpis.shortPaidHalalas} className={kpis.shortPaidHalalas > 0 ? 'text-orange-ink' : undefined} />}
          sub={kpis.shortPaidHalalas > 0 ? t('Needs a decision') : t('Nothing deducted')}
        />
        <Tile
          label="Outstanding"
          value={<Money halalas={kpis.outstandingHalalas} />}
          sub={
            kpis.oldestOutstandingDays === null ? (
              t('Nothing outstanding')
            ) : (
              <>{t('Oldest outstanding')}: <span dir="ltr" className="font-mono">{kpis.oldestOutstandingDays}</span> {t('days')}</>
            )
          }
        />
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-1 px-4 pt-4 sm:px-6">
          <h2 className="m-0"><BiLabel label="Claim invoices (ZATCA B2B)" size="lg" /></h2>
        </div>
        <DataTable
          caption="Claim invoices (ZATCA B2B)"
          columns={invoiceColumns()}
          rows={view.invoices}
          rowKey={(row) => row.invoiceId}
          emptyState={{ title: 'No insurer invoices yet', description: 'An invoice appears here when an approved repair is released.' }}
          mobileCard={(row) => <InvoiceCard row={row} />}
        />
        <p className="m-0 px-4 pb-4 text-xs text-muted sm:px-6" data-testid="b2c-footnote">
          {t('The policyholder’s deductible is invoiced to the customer separately (B2C) and is not in these figures.')}
        </p>
      </Card>

      {open.map((row) => (
        <ShortPayCard key={row.invoiceId} row={row} />
      ))}

      {shown ? <LatestRemittance remittance={shown} /> : null}
    </>
  )
}

function ZatcaChip({ status }: { status: InsuranceSettlementInvoice['zatcaStatus'] }) {
  const { t } = usePreferences()
  if (status === 'cleared') {
    return <StatusChip variant="positive" icon={<Icon name="Check" size={12} />}>{t('ZATCA cleared')}</StatusChip>
  }
  if (status === 'rejected') {
    return <StatusChip variant="attention" icon={<Icon name="XCircle" size={12} />}>{t('ZATCA rejected')}</StatusChip>
  }
  if (status === 'sending') return <StatusChip variant="neutral">{t('Sending to ZATCA')}</StatusChip>
  return <StatusChip variant="neutral">{t('Not sent to ZATCA')}</StatusChip>
}

function PaymentChip({ row }: { row: InsuranceSettlementInvoice }) {
  const { t } = usePreferences()
  const localized = useLocalized()
  const label = localized(INSURANCE_PAYMENT_STATUS_LABELS[row.paymentStatus])
  const days = row.paymentStatus === 'overdue' || row.paymentStatus === 'within_terms'
  const text = (
    <>
      {label}
      {days ? (
        <>
          {' · '}
          <span dir="ltr" className="font-mono">{row.days}</span> {t('days')}
        </>
      ) : null}
    </>
  )
  switch (row.paymentStatus) {
    case 'paid':
      return <StatusChip variant="final" icon={<Icon name="Check" size={12} />}>{text}</StatusChip>
    case 'short_paid':
      return <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>{text}</StatusChip>
    case 'overdue':
      return <StatusChip variant="attention" icon={<Icon name="Clock" size={12} />}>{text}</StatusChip>
    default:
      return <StatusChip variant="neutral">{text}</StatusChip>
  }
}

function invoiceColumns(): Column<InsuranceSettlementInvoice>[] {
  return [
    { header: 'Claim', key: 'claim', cell: (row) => <MonoId id={row.claimCode} /> },
    { header: 'Invoice', key: 'invoice', cell: (row) => <MonoId id={row.invoiceCode} /> },
    { header: 'ZATCA', key: 'zatca', cell: (row) => <ZatcaChip status={row.zatcaStatus} /> },
    { header: 'Invoiced', key: 'invoiced', kind: 'money', cell: (row) => <Money halalas={row.totalHalalas} bare /> },
    { header: 'Received', key: 'received', kind: 'money', cell: (row) => <Money halalas={row.receivedHalalas} bare /> },
    { header: 'Status', key: 'status', cell: (row) => <PaymentChip row={row} /> },
  ]
}

function InvoiceCard({ row }: { row: InsuranceSettlementInvoice }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-2 p-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MonoId id={row.claimCode} />
        <MonoId id={row.invoiceCode} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ZatcaChip status={row.zatcaStatus} />
        <PaymentChip row={row} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{t('Invoiced')}: <Money halalas={row.totalHalalas} className="text-body" /></span>
        <span>{t('Received')}: <Money halalas={row.receivedHalalas} className="text-body" /></span>
      </div>
    </div>
  )
}

/* ──────────────────────────────────────────────────────────── short-pay */

function ShortPayCard({ row }: { row: InsuranceSettlementInvoice }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [done, setDone] = useState<'accept' | 'dispute' | null>(null)
  const resolve = useMutation({
    mutationFn: (resolution: 'accept' | 'dispute') =>
      insuranceFlowApi!.shortPay(row.invoiceId, {
        receivedHalalas: row.receivedHalalas,
        reason: reason.trim(),
        resolution,
        ...(resolution === 'dispute' ? { reasonCode: 'short_pay' as const } : {}),
      }),
    onSuccess: (_result, resolution) => {
      setError(null)
      setDone(resolution)
      toast.show({ title: t(resolution === 'accept' ? 'Credit note issued' : 'Dispute opened') })
      void client.invalidateQueries({ queryKey: ['insurance-settlement'] })
    },
    onError: (cause) => {
      setError(cause)
      if (cause instanceof RepositoryError && cause.status === 409) void client.invalidateQueries({ queryKey: ['insurance-settlement'] })
    },
  })
  const act = (resolution: 'accept' | 'dispute') => {
    if (reason.trim() === '') {
      setMissing(true)
      return
    }
    setMissing(false)
    resolve.mutate(resolution)
  }
  return (
    <Card padded tint="orange" className="flex flex-col gap-3" data-testid={`short-pay-${row.claimCode}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0"><BiLabel label="Deduction needs a decision" size="lg" /></h2>
        <span className="flex items-center gap-2"><MonoId id={row.claimCode} /><MonoId id={row.invoiceCode} /></span>
      </div>
      <p className="m-0 text-sm text-body">
        {t('The insurer deducted')}: <Money halalas={row.shortPaidHalalas} className="font-bold text-orange-ink" />
      </p>
      {done ? (
        <p role="status" className="m-0 flex items-center gap-2 text-sm text-blue-ink">
          <Icon name="CircleCheck" size={16} />
          {t(done === 'accept' ? 'Credit note issued' : 'Dispute opened')}
        </p>
      ) : (
        <>
          <label className="flex flex-col gap-1">
            <BiLabel label="Reason for your decision" size="sm" />
            <Textarea
              rows={2}
              maxLength={500}
              value={reason}
              invalid={missing && reason.trim() === ''}
              aria-describedby={missing ? `short-pay-reason-${row.invoiceId}` : undefined}
              onChange={(e) => {
                setReason(e.target.value)
                if (e.target.value.trim() !== '') setMissing(false)
              }}
            />
          </label>
          {missing ? (
            <p id={`short-pay-reason-${row.invoiceId}`} role="alert" className="m-0 flex items-center gap-2 text-sm text-orange-ink">
              <Icon name="AlertTriangle" size={16} />
              {t('Say why.')}
            </p>
          ) : null}
          {error ? (
            <Alert variant="error" title={t("Couldn't record your decision")}>
              {errorText(error)}
            </Alert>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" loading={resolve.isPending} onClick={() => act('accept')}>
              <BiLabel label="Accept · credit note" size="sm" inline />
            </Button>
            <Button loading={resolve.isPending} onClick={() => act('dispute')}>
              <BiLabel label="Dispute" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
          </div>
        </>
      )}
      <p className="m-0 text-xs text-muted">
        {t('Accepting issues a credit note. The cleared invoice itself is never edited.')}
      </p>
    </Card>
  )
}

/* ─────────────────────────────────────────────────────── remittances */

function LatestRemittance({ remittance }: { remittance: RemittanceView }) {
  const { t } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-2" data-testid="latest-remittance">
      <h2 className="m-0"><BiLabel label="Latest remittance" size="lg" /></h2>
      <div className="flex flex-wrap items-center gap-3 text-sm text-body">
        <MonoId id={remittance.code} />
        <Money halalas={remittance.amountHalalas} className="font-bold text-heading" />
        <StatusChip variant="positive" icon={<Icon name="Check" size={12} />}>
          {t('Matched to')} <span dir="ltr" className="font-mono">{remittance.matchedInvoiceIds.length}</span> {t('invoices')}
        </StatusChip>
        {remittance.unallocatedHalalas > 0 ? (
          <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>
            {t('Unallocated')}: <Money halalas={remittance.unallocatedHalalas} bare />
          </StatusChip>
        ) : null}
      </div>
      <DatePill date={remittance.receivedOn} className="self-start" />
    </Card>
  )
}

function RemittanceForm({
  view,
  insurers,
  defaultInsurer,
  onDone,
}: {
  view: InsuranceSettlementView | null
  insurers: { id: string; name: string }[]
  defaultInsurer: string
  onDone: (remittance: RemittanceView) => void
}) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const message = useInsuranceMessage()
  const toast = useToast()
  const client = useQueryClient()
  const [insurer, setInsurer] = useState(defaultInsurer)
  const [receivedOn, setReceivedOn] = useState(() => new Date().toISOString().slice(0, 10))
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [allocations, setAllocations] = useState<Readonly<Record<string, string>>>({})
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const owed = (view?.invoices ?? []).filter((invoice) => invoice.totalHalalas - invoice.receivedHalalas - invoice.shortPaidHalalas > 0)
  const amountHalalas = toHalalas(amount)
  const lines = owed
    .map((invoice) => ({ invoiceId: invoice.invoiceId, amountHalalas: toHalalas(allocations[invoice.invoiceId] ?? '') ?? 0 }))
    .filter((line) => line.amountHalalas > 0)
  const allocated = lines.reduce((sum, line) => sum + line.amountHalalas, 0)
  const over = amountHalalas !== null && allocated > amountHalalas
  const problems = {
    insurer: insurer === '',
    amount: amountHalalas === null || amountHalalas <= 0,
    reference: reference.trim() === '',
    receivedOn: !/^\d{4}-\d{2}-\d{2}$/.test(receivedOn),
  }
  const incomplete = Object.values(problems).some(Boolean)

  const create = useMutation({
    mutationFn: (body: RemittanceCreate) => insuranceFlowApi!.createRemittance(body),
    onSuccess: (remittance) => {
      setError(null)
      toast.show({ title: t('Remittance recorded') })
      void client.invalidateQueries({ queryKey: ['insurance-settlement'] })
      onDone(remittance)
    },
    onError: (cause) => setError(cause),
  })

  const submit = () => {
    setTouched(true)
    if (incomplete || over || amountHalalas === null) return
    create.mutate({
      insurerPartnerId: insurer,
      receivedOn,
      amountHalalas,
      reference: reference.trim(),
      ...(lines.length > 0 ? { allocations: lines } : {}),
    })
  }

  return (
    <Card padded className="flex flex-col gap-4" data-testid="remittance-form">
      <h2 className="m-0"><BiLabel label="Record a remittance" size="lg" /></h2>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <label className="flex flex-col gap-1">
          <BiLabel label="Insurer" size="sm" />
          <Select value={insurer} invalid={touched && problems.insurer} onChange={(e) => setInsurer(e.target.value)}>
            <option value="">{t('Choose an insurer')}</option>
            {insurers.map((option) => (
              <option key={option.id} value={option.id}>{option.name}</option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <BiLabel label="Received on" size="sm" />
          <Input type="date" dir="ltr" value={receivedOn} invalid={touched && problems.receivedOn} onChange={(e) => setReceivedOn(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <BiLabel label="Amount received (SAR)" size="sm" />
          <Input dir="ltr" inputMode="decimal" className="font-mono" value={amount} invalid={touched && problems.amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <BiLabel label="Remittance reference" size="sm" />
          <Input dir="ltr" className="font-mono" maxLength={60} value={reference} invalid={touched && problems.reference} onChange={(e) => setReference(e.target.value)} />
        </label>

        {owed.length > 0 ? (
          <fieldset className="m-0 flex flex-col gap-2 rounded-md border border-border p-3 sm:col-span-2">
            <legend className="px-1"><BiLabel label="Allocate to invoices (optional)" size="sm" /></legend>
            <p className="m-0 text-xs text-muted">{t('Leave these empty and the payment is allocated to the oldest invoices first.')}</p>
            {owed.map((invoice) => (
              <label key={invoice.invoiceId} className="grid min-h-11 grid-cols-[1fr_9rem] items-center gap-3">
                <span className="flex flex-wrap items-center gap-2 text-sm text-body">
                  <MonoId id={invoice.invoiceCode} />
                  <Money halalas={invoice.totalHalalas - invoice.receivedHalalas - invoice.shortPaidHalalas} className="text-xs text-muted" />
                </span>
                <Input
                  dir="ltr"
                  inputMode="decimal"
                  className="font-mono"
                  aria-label={`${t('Allocate to invoices (optional)')} · ${invoice.invoiceCode}`}
                  value={allocations[invoice.invoiceId] ?? ''}
                  onChange={(e) => setAllocations((current) => ({ ...current, [invoice.invoiceId]: e.target.value }))}
                />
              </label>
            ))}
          </fieldset>
        ) : null}

        {over ? (
          <p role="alert" className="m-0 flex items-center gap-2 text-sm text-orange-ink sm:col-span-2" data-testid="remittance-over">
            <Icon name="AlertTriangle" size={16} />
            {message('remittanceOverAmount')}
          </p>
        ) : null}
        {touched && incomplete ? (
          <p role="alert" className="m-0 flex items-center gap-2 text-sm text-orange-ink sm:col-span-2">
            <Icon name="AlertTriangle" size={16} />
            {t('Complete the highlighted fields.')}
          </p>
        ) : null}
        {error ? (
          <div className="sm:col-span-2" data-testid="remittance-error">
            <Alert variant="error" title={t("The remittance was not recorded")}>
              {errorText(error)}
            </Alert>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" loading={create.isPending}>
            <BiLabel label="Record the remittance" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        </div>
      </form>
    </Card>
  )
}
