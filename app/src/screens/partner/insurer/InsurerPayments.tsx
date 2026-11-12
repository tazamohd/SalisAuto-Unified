import { useState } from 'react'
import type { InsurerBatch, InsurerPayments as Payments, InsurerSettlementItem, InsurerSettlementState } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { insurerApi } from '@/data/repository/apis-partner-insurer'
import { LoadGate, NoteDialog, useAct, useInsurerGrants, useInsurerLoad } from './shared'

/** Payments and settlements, `/partner/insurer/payments` (INSPayments, module
 *  `partnerinsurer`, finance grant `x`).
 *
 *  Approved claims whose workshop invoice matches what the insurer owes can be
 *  put into a batch. A batch is made by one person and approved by another;
 *  recording the transfer needs the bank reference a person typed. The
 *  platform does not move money: releasing a batch to a bank goes through the
 *  payout rail port, which answers that it is not connected until a bank file
 *  format is agreed (docs/gov-access/insurer-portal.md). */

const STATE_TONE: Record<InsurerSettlementState, StatusTone> = {
  ready: 'done',
  mismatch: 'attention',
  no_invoice: 'neutral',
  batched: 'progress',
  paid: 'done',
}

const BATCH_TONE: Record<InsurerBatch['status'], StatusTone> = {
  draft: 'neutral',
  approved: 'progress',
  paid: 'done',
  cancelled: 'neutral',
}

export function InsurerPayments() {
  const { t } = usePreferences()
  const loader = useInsurerLoad((api) => api.payments())
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('Payments and settlements')}
        titleEn="Payments and settlements"
        subtitle={t('Pay the workshops for approved claims.')}
      />
      <LoadGate loader={loader}>{(data) => <PaymentsBody data={data} reload={loader.reload} />}</LoadGate>
    </div>
  )
}

function PaymentsBody({ data, reload }: { data: Payments; reload: () => Promise<void> }) {
  const { t, language } = usePreferences()
  const act = useAct()
  const grants = useInsurerGrants()
  const mayPay = grants.has('x')
  const api = insurerApi
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [correction, setCorrection] = useState<InsurerSettlementItem | null>(null)
  const [paying, setPaying] = useState<InsurerBatch | null>(null)
  const [reference, setReference] = useState('')
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10))
  const [busy, setBusy] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)
  if (!api) return null

  const items = data.ready.flatMap((w) => w.items)
  const readyTotal = data.ready.reduce((a, w) => a + w.readyHalalas, 0)
  const mismatches = items.filter((i) => i.state === 'mismatch').length
  const stateLabel: Record<InsurerSettlementState, string> = {
    ready: t('Ready to pay'),
    mismatch: t('Invoice differs'),
    no_invoice: t('No invoice yet'),
    batched: t('In a batch'),
    paid: t('Paid'),
  }
  const batchLabel: Record<InsurerBatch['status'], string> = {
    draft: t('Draft'),
    approved: t('Approved'),
    paid: t('Paid'),
    cancelled: t('Cancelled'),
  }

  const toggle = (id: string) =>
    setPicked((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  async function run(work: () => Promise<unknown>, done: string): Promise<boolean> {
    const ok = await act(work, done)
    if (ok) await reload()
    return ok
  }

  async function createBatch() {
    const ok = await run(() => api!.createBatch({ reviewIds: [...picked] }), t('Batch created'))
    if (ok) setPicked(new Set())
  }

  async function recordPaid() {
    if (!paying) return
    if (reference.trim().length < 3) {
      setPayError(t('Enter the bank reference.'))
      return
    }
    setPayError(null)
    setBusy(true)
    const ok = await run(() => api!.markBatchPaid(paying.id, { reference: reference.trim(), paidOn }), t('Payment recorded'))
    setBusy(false)
    if (ok) {
      setPaying(null)
      setReference('')
    }
  }

  const itemColumns: Column<InsurerSettlementItem>[] = [
    {
      header: 'Pay',
      cell: (i) =>
        mayPay && i.state === 'ready' ? (
          <input
            type="checkbox"
            className="h-5 w-5 cursor-pointer accent-[var(--salis-blue)]"
            aria-label={`${t('Include')} ${i.claimRef}`}
            checked={picked.has(i.reviewId)}
            onChange={() => toggle(i.reviewId)}
          />
        ) : null,
    },
    { header: 'Claim', cell: (i) => i.claimRef, kind: 'id' },
    { header: 'Workshop', cell: (i) => i.workshopName },
    { header: 'Status', cell: (i) => <StatusChip tone={STATE_TONE[i.state]}>{stateLabel[i.state]}</StatusChip> },
    { header: 'We owe', cell: (i) => BigInt(i.payableHalalas), kind: 'money' },
    {
      header: 'Invoice',
      cell: (i) => (i.invoiceTotalHalalas === null ? <span className="text-muted">-</span> : <Money halalas={i.invoiceTotalHalalas} />),
    },
    {
      header: 'Action',
      cell: (i) =>
        mayPay && i.state === 'mismatch' ? (
          <Button size="sm" variant="outline" onClick={() => setCorrection(i)}>
            {t('Ask for a corrected invoice')}
          </Button>
        ) : null,
    },
  ]

  const batchColumns: Column<InsurerBatch>[] = [
    { header: 'Batch', cell: (b) => b.batchNumber, kind: 'id' },
    { header: 'Status', cell: (b) => <StatusChip tone={BATCH_TONE[b.status]}>{batchLabel[b.status]}</StatusChip> },
    { header: 'Claims', cell: (b) => `${b.itemCount} · ${b.workshopCount} ${t('workshops')}` },
    { header: 'Created by', cell: (b) => b.createdByName ?? '-' },
    { header: 'Approved by', cell: (b) => b.approvedByName ?? '-' },
    { header: 'Bank reference', cell: (b) => b.paymentReference ?? '-', code: true },
    { header: 'Total', cell: (b) => BigInt(b.totalHalalas), kind: 'money' },
    { header: 'Action', cell: (b) => batchActions(b) },
  ]

  function batchActions(batch: InsurerBatch) {
    if (!mayPay) return null
    return (
      <span className="flex flex-wrap gap-2">
        {batch.status === 'draft' ? (
          <Button size="sm" onClick={() => void run(() => api!.approveBatch(batch.id), t('Batch approved'))}>
            {t('Approve')}
          </Button>
        ) : null}
        {batch.status === 'approved' ? (
          <>
            <Button size="sm" onClick={() => setPaying(batch)}>
              {t('Record the transfer')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => void run(() => api!.releaseBatch(batch.id), t('Batch released'))}>
              {t('Send to the bank')}
            </Button>
          </>
        ) : null}
        {batch.status === 'draft' || batch.status === 'approved' ? (
          <Button size="sm" variant="outline" onClick={() => void run(() => api!.cancelBatch(batch.id), t('Batch cancelled'))}>
            {t('Cancel batch')}
          </Button>
        ) : null}
      </span>
    )
  }

  return (
    <>
      <section aria-label={t('Summary')} className="grid grid-cols-2 gap-4 desktop:grid-cols-3">
        <KpiCard label={t('Ready to pay')} labelEn="Ready to pay" value={<Money halalas={readyTotal} />} icon="Wallet" />
        <KpiCard
          label={t('Invoices that differ')}
          labelEn="Invoices that differ"
          value={mismatches}
          tone={mismatches > 0 ? 'attention' : 'default'}
          icon="GitCompareArrows"
        />
        <KpiCard
          label={t('Payment terms')}
          labelEn="Payment terms"
          value={`${data.paymentTermsDays} ${t('days')}`}
          icon="CalendarClock"
        />
      </section>

      <Alert variant="info" title={t('Money moves outside SALIS')}>
        {t('Record the transfer once the bank has made it. Sending a batch to the bank directly is not connected yet.')}
      </Alert>

      <Card padded className="flex flex-col gap-4">
        <CardHeader
          icon="Receipt"
          title={t('Approved claims')}
          action={
            mayPay ? (
              <Button variant="primary" disabled={picked.size === 0} onClick={() => void createBatch()}>
                {t('Create a batch')} {picked.size > 0 ? `(${picked.size})` : ''}
              </Button>
            ) : undefined
          }
        />
        <DataTable
          caption="Approved claims"
          columns={itemColumns}
          rows={items}
          rowKey={(i) => i.reviewId}
          mobileCard={(i) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
                  {i.claimRef}
                </span>
                <StatusChip tone={STATE_TONE[i.state]}>{stateLabel[i.state]}</StatusChip>
              </div>
              <span className="text-sm text-body">{i.workshopName}</span>
              <Money halalas={i.payableHalalas} />
              {mayPay && i.state === 'ready' ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-5 w-5 accent-[var(--salis-blue)]" checked={picked.has(i.reviewId)} onChange={() => toggle(i.reviewId)} />
                  {t('Include in the batch')}
                </label>
              ) : null}
              {mayPay && i.state === 'mismatch' ? (
                <Button size="sm" variant="outline" onClick={() => setCorrection(i)}>
                  {t('Ask for a corrected invoice')}
                </Button>
              ) : null}
            </div>
          )}
          emptyState={{ title: 'No approved claims to settle', description: 'Approved claims appear here once the workshop invoices them.' }}
        />
      </Card>

      <Card padded className="flex flex-col gap-4">
        <CardHeader icon="Layers" title={t('Payment batches')} />
        {data.batches.length === 0 ? (
          <PartnerEmpty icon="Layers" title={t('No batches yet')} description={t('Choose approved claims above to make the first one.')} />
        ) : (
          <DataTable
            caption="Payment batches"
            columns={batchColumns}
            rows={data.batches}
            rowKey={(b) => b.id}
            mobileCard={(b) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
                    {b.batchNumber}
                  </span>
                  <StatusChip tone={BATCH_TONE[b.status]}>{batchLabel[b.status]}</StatusChip>
                </div>
                <Money halalas={b.totalHalalas} />
                <span className="text-xs text-muted">{formatDate(b.createdAt, language, DATE_TIME)}</span>
                {batchActions(b)}
              </div>
            )}
          />
        )}
      </Card>

      <NoteDialog
        open={correction !== null}
        onClose={() => setCorrection(null)}
        title="Ask for a corrected invoice"
        label="What should the workshop change?"
        hint="Optional. The workshop sees the amount we owe and your note."
        required={false}
        submitLabel="Send request"
        onSubmit={(note) =>
          correction
            ? run(() => api.requestCorrection(correction.reviewId, note ? { note } : {}), t('Request sent to the workshop'))
            : Promise.resolve(false)
        }
      />

      <Modal
        open={paying !== null}
        onClose={() => setPaying(null)}
        title="Record the transfer"
        variant="actions"
        subject={paying?.batchNumber}
        footer={
          <>
            <Button variant="outline" onClick={() => setPaying(null)}>
              {t('Cancel')}
            </Button>
            <Button variant="primary" loading={busy} onClick={() => void recordPaid()}>
              {t('Record payment')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <PartnerField label={t('Bank reference')} error={payError}>
            {(props) => <Input {...props} dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t('Date of the transfer')}>
            {({ invalid: _invalid, ...props }) => <Input {...props} type="date" dir="ltr" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />}
          </PartnerField>
        </div>
      </Modal>
    </>
  )
}
