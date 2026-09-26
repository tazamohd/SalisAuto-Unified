import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { can, canApprove } from '@/data/rbac'
import { refundsApi, type RefundMethod, type RefundRow, type RefundStatus, type RefundablePayment } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { fromHalalas } from '@/screens/finance/money'
import { sarInputToHalalas } from '@/screens/compliance/shared'
import { ApiGap, Stamp, Tag, errorText, sar, useRefresh } from '@/screens/crm/channels-ui'

const STATUS_LABEL: Record<RefundStatus, string> = {
  requested: 'Requested',
  approved: 'Approved',
  paid: 'Paid',
  rejected: 'Rejected',
}
const METHOD_LABEL: Record<RefundMethod, string> = {
  cash: 'Cash',
  card: 'Card',
  bank_transfer: 'Bank transfer',
}

/** Refund Management (BLK-013 wave 2, pack AG).
 *
 *  A refund is money given back against a payment the workshop recorded. The
 *  server keeps what is left to refund on each payment (its amount less every
 *  refund that is not rejected) and re-checks it under a lock on every
 *  request, so two people cannot refund the same money twice.
 *
 *  The lifecycle is `REFUND_TRANSITIONS`: requested → approved → paid, or
 *  rejected (with a reason). Approval needs the `payments` approval grant, is
 *  bounded by the role's approval ceiling, and is never by the person who
 *  requested it. Marking a refund paid posts the reversing journal entry —
 *  revenue and VAT back in the invoice's own proportion, cash out — and links
 *  it; the buttons here only hide what the server would refuse. */
export function RefundManagement() {
  const { t } = usePreferences()
  const { role, user } = useSession()
  const toast = useToast()
  const refresh = useRefresh('refunds')
  const [status, setStatus] = useState<'' | RefundStatus>('')
  const [creating, setCreating] = useState(false)
  const [rejecting, setRejecting] = useState<RefundRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['refunds', 'list', status],
    queryFn: () => refundsApi!.list(status || undefined),
    enabled: refundsApi !== null,
  })
  const mayRequest = can('payments', 'c', role)
  const mayDecide = can('payments', 'a', role)
  const mayPay = can('payments', 'e', role)

  const header = (
    <FeatureHeader
      icon="RotateCcw"
      title="Refund Management"
      subtitle="Refunds against recorded payments, approved and booked to the ledger"
      actions={
        refundsApi && mayRequest ? (
          <Button onClick={() => setCreating(true)}>
            <Icon name="Plus" size={15} />
            {t('Request Refund')}
          </Button>
        ) : null
      }
    />
  )

  if (refundsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ApiGap
          icon="RotateCcw"
          title="Refund Management"
          endpoint="GET /refunds"
          detail="Refunds are recorded, approved and posted to the ledger by the server. This build has no API configured, so none is shown and none can be requested."
        />
      </div>
    )
  }
  if (list.isLoading) return <div className="flex flex-col gap-6">{header}<Loading label={t('Loading refunds...')} /></div>
  if (list.isError || !list.data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorState description={list.error ? errorText(list.error) : undefined} onRetry={() => void list.refetch()} />
      </div>
    )
  }
  const data = list.data

  async function move(row: RefundRow, to: RefundStatus, reason?: string) {
    setBusy(row.id)
    try {
      await refundsApi!.transition(row.id, to, reason)
      await refresh()
      toast.show({ title: t('Refund updated'), description: `${row.code} · ${t(STATUS_LABEL[to])}` })
    } catch (cause) {
      toast.show({ title: t('The refund was not changed'), description: errorText(cause), error: true })
    } finally {
      setBusy(null)
    }
  }

  const total = (s: RefundStatus) => data.totals.find((x) => x.status === s)
  const stats: Stat[] = [
    { label: 'Awaiting Approval', value: total('requested')?.count ?? 0, caption: sar(total('requested')?.amountHalalas ?? 0), tone: 'warning', highlight: true },
    { label: 'Approved, Not Paid', value: total('approved')?.count ?? 0, caption: sar(total('approved')?.amountHalalas ?? 0), tone: 'warning' },
    { label: 'Refunded', value: sar(total('paid')?.amountHalalas ?? 0), caption: `${total('paid')?.count ?? 0} ${t('refunds paid')}`, tone: 'info' },
    { label: 'Rejected', value: total('rejected')?.count ?? 0, caption: sar(total('rejected')?.amountHalalas ?? 0) },
  ]

  const actions = (row: RefundRow) => {
    const pending = busy === row.id
    const mine = Boolean(user?.id) && row.requestedBy === user?.id
    const buttons = []
    if (row.status === 'requested' && mayDecide) {
      const withinCeiling = canApprove(role, fromHalalas(row.amountHalalas), 'payments')
      buttons.push(
        <Button
          key="approve"
          size="sm"
          disabled={pending || mine || !withinCeiling}
          title={mine ? t('You requested this refund, so it needs a different approver.') : !withinCeiling ? t('Above your approval ceiling') : undefined}
          onClick={() => void move(row, 'approved')}
          aria-label={`${t('Approve')}: ${row.code}`}
        >
          {t('Approve')}
        </Button>,
      )
    }
    if (row.status === 'approved' && mayPay) {
      buttons.push(
        <Button key="pay" size="sm" disabled={pending} onClick={() => void move(row, 'paid')} aria-label={`${t('Mark paid')}: ${row.code}`}>
          {t('Mark paid')}
        </Button>,
      )
    }
    if ((row.status === 'requested' || row.status === 'approved') && mayDecide) {
      buttons.push(
        <Button key="reject" size="sm" variant="subtle" disabled={pending} onClick={() => setRejecting(row)} aria-label={`${t('Reject')}: ${row.code}`}>
          {t('Reject')}
        </Button>,
      )
    }
    return buttons.length ? <div className="flex flex-wrap justify-end gap-1.5">{buttons}</div> : null
  }

  const columns: Column<RefundRow>[] = [
    { header: 'Code', cell: (r) => r.code, code: true },
    { header: 'Invoice', cell: (r) => r.invoiceCode ?? '—', code: true },
    { header: 'Customer', cell: (r) => <span className="font-medium text-heading">{r.customerName ?? '—'}</span> },
    { header: 'Amount', cell: (r) => sar(r.amountHalalas), className: 'text-end' },
    { header: 'Method', cell: (r) => t(METHOD_LABEL[r.method]) },
    { header: 'Reason', cell: (r) => r.reason },
    { header: 'Requested', cell: (r) => <Stamp value={r.requestedAt} /> },
    {
      header: 'Status',
      cell: (r) => (
        <Tag tone={r.status === 'paid' ? 'blue' : r.status === 'rejected' ? 'neutral' : 'orange'}>
          {t(STATUS_LABEL[r.status])}
        </Tag>
      ),
    },
    { header: 'Journal', cell: (r) => r.journalCode ?? '—', code: true },
    { header: 'Actions', cell: (r) => actions(r), className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <StatRow stats={stats} />
      <label className="flex w-fit flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Status')}</span>
        <Select id="refund-status-filter" value={status} onChange={(event) => setStatus(event.target.value as '' | RefundStatus)} aria-label={t('Status')}>
          <option value="">{t('All statuses')}</option>
          {(Object.keys(STATUS_LABEL) as RefundStatus[]).map((s) => (
            <option key={s} value={s}>{t(STATUS_LABEL[s])}</option>
          ))}
        </Select>
      </label>
      <DataTable
        caption="Refunds"
        columns={columns}
        rows={data.rows}
        rowKey={(r) => r.id}
        empty={<p className="m-0 p-4 text-center text-[13px] text-muted">{t('No refund has been requested.')}</p>}
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={`${r.code} · ${r.customerName ?? ''}`} trailing={<Tag tone="orange">{t(STATUS_LABEL[r.status])}</Tag>} />
            <MobileCardRow label={t('Invoice')} value={r.invoiceCode ?? '—'} />
            <MobileCardRow label={t('Amount')} value={sar(r.amountHalalas)} />
            <MobileCardRow label={t('Reason')} value={r.reason} />
            {actions(r)}
          </>
        )}
      />
      <p className="m-0 text-[12.5px] text-muted">
        {t('Marking a refund paid posts it to the ledger: revenue and VAT are reversed in the invoice’s own proportion and cash goes out. The invoice keeps the payment it received; a ZATCA credit note is not issued by this system.')}
      </p>
      {creating ? <RequestModal onClose={() => setCreating(false)} /> : null}
      {rejecting ? (
        <RejectModal
          row={rejecting}
          onClose={() => setRejecting(null)}
          onReject={async (reason) => {
            await move(rejecting, 'rejected', reason)
            setRejecting(null)
          }}
        />
      ) : null}
    </div>
  )
}

function RequestModal({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefresh('refunds')
  const [search, setSearch] = useState('')
  const [paymentId, setPaymentId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<RefundMethod>('cash')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const payments = useQuery({
    queryKey: ['refunds', 'payments', search.trim()],
    queryFn: () => refundsApi!.payments(search.trim() || undefined),
    enabled: refundsApi !== null,
  })
  const picked: RefundablePayment | undefined = payments.data?.rows.find((p) => p.paymentId === paymentId)
  const halalas = sarInputToHalalas(amount)
  const valid = picked !== undefined && halalas !== null && halalas > 0 && halalas <= picked.remainingHalalas && reason.trim() !== ''

  async function save() {
    if (!valid || halalas === null) return
    setSaving(true)
    setError(null)
    try {
      const row = await refundsApi!.request({ paymentId, amountHalalas: halalas, method, reason: reason.trim() })
      await refresh()
      toast.show({ title: t('Refund requested'), description: row.code })
      onClose()
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="RotateCcw"
      title={t('Request Refund')}
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t('Cancel')}</Button>
          <Button onClick={() => void save()} disabled={!valid || saving}>{saving ? t('Saving...') : t('Request refund')}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Find the payment (invoice or customer)')}</span>
          <Input id="refund-search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t('Find the payment (invoice or customer)')} />
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Payment')}</span>
          <Select id="refund-payment" value={paymentId} onChange={(event) => setPaymentId(event.target.value)} aria-label={t('Payment')}>
            <option value="">{payments.isLoading ? t('Loading...') : t('Choose a payment')}</option>
            {(payments.data?.rows ?? []).map((p) => (
              <option key={p.paymentId} value={p.paymentId} disabled={p.remainingHalalas <= 0}>
                {`${p.invoiceCode} · ${p.customerName} · ${p.paidOn} · ${sar(p.amountHalalas)} (${t('refundable')} ${sar(p.remainingHalalas)})`}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Amount (SAR)')}</span>
          <Input id="refund-amount" dir="ltr" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} aria-label={t('Amount (SAR)')} />
          {picked ? <span className="text-[12px] text-muted">{t('Up to')} {sar(picked.remainingHalalas)}</span> : null}
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Refund method')}</span>
          <Select id="refund-method" value={method} onChange={(event) => setMethod(event.target.value as RefundMethod)} aria-label={t('Refund method')}>
            {(Object.keys(METHOD_LABEL) as RefundMethod[]).map((m) => (
              <option key={m} value={m}>{t(METHOD_LABEL[m])}</option>
            ))}
          </Select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Reason')}</span>
          <Textarea id="refund-reason" rows={2} value={reason} onChange={(event) => setReason(event.target.value)} aria-label={t('Reason')} />
        </label>
        {error ? <p role="alert" className="m-0 text-[13px] text-salis-orange">{error}</p> : null}
      </div>
    </Modal>
  )
}

function RejectModal({ row, onClose, onReject }: { row: RefundRow; onClose: () => void; onReject: (reason: string) => Promise<void> }) {
  const { t } = usePreferences()
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="XCircle"
      title={t('Reject refund')}
      description={`${row.code} · ${sar(row.amountHalalas)}`}
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t('Cancel')}</Button>
          <Button
            disabled={!reason.trim() || saving}
            onClick={async () => {
              setSaving(true)
              await onReject(reason.trim())
              setSaving(false)
            }}
          >
            {t('Reject')}
          </Button>
        </>
      }
    >
      <label className="grid gap-1.5">
        <span className="text-[12px] font-medium text-muted">{t('Why is it rejected?')}</span>
        <Textarea id="refund-reject-reason" rows={2} value={reason} onChange={(event) => setReason(event.target.value)} aria-label={t('Why is it rejected?')} />
      </label>
    </Modal>
  )
}
