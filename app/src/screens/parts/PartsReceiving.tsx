import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { GoodsReceipt, PartsRequest, PartsRequestLine, PartsIssueSource, SupplierReturn, ThreeWayMatch, ThreeWayMatchLine } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import {
  adminRemainderApi,
  partsFlowApi,
  partsReceiptIdempotencyKey,
  procurement,
  RepositoryError,
} from '@/data/repository'
import type { PurchaseOrderLineRow } from '@/data/repository/rows'
import { useCollection, useEntity, usePagedCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LineChip, PartsFlowUnavailable, ReadError, RefusalAlert, partsRefusal, useErrorText, useTemplate } from './partsFlowBits'

/** P3 · Receive, issue & returns (`/parts-receiving?po=&request=`) — the
 *  storekeeper's side of goods arriving (HANDOFF §7,
 *  `screens/parts/Receiving.html`).
 *
 *  - **Receive** one purchase order: the quantity that came, how many of those
 *    were damaged on arrival, the bin the good ones were put in, and the
 *    inspection photos. Only the good units are stocked; the damaged ones go
 *    back to the supplier.
 *  - **3-way match** PO ↔ receipt ↔ supplier invoice, line by line, with a
 *    mismatch flagged in words and an icon, never by colour alone. A supplier
 *    invoice is never edited: the correction for damaged goods is the
 *    supplier's credit note.
 *  - **Issue** each part of the parts request to the job card, from reserved
 *    stock, from this receipt, or recorded as waiting for a replacement, to
 *    the technician who takes it.
 *  - **Return** the damaged units: a return request and the credit note the
 *    supplier is expected to issue.
 *
 *  `?po=` names the order, `?request=` the parts request; either alone opens
 *  its half of the screen, and with neither the screen lists orders to choose
 *  from. */

export function PartsReceiving() {
  const [params] = useSearchParams()
  const po = params.get('po')
  const requestId = params.get('request')
  if (!partsFlowApi || !procurement) return <PartsFlowUnavailable />
  if (!po && !requestId) return <OrderPicker />
  return <Receiving poId={po} requestId={requestId} />
}

/** Below the table breakpoint a row becomes a card: each column's header over
 *  its cell, so nothing sits past the edge of a narrow screen. */
function stackedCard<TRow>(columns: readonly Column<TRow>[], t: (key: string) => string) {
  return (row: TRow) => (
    <dl className="m-0 flex flex-col gap-3">
      {columns.map((column) => (
        <div key={column.key ?? column.header} className="flex flex-col gap-1">
          <dt className="text-xs text-muted">{t(column.header)}</dt>
          <dd className="m-0 min-w-0">{column.cell(row) as ReactNode}</dd>
        </div>
      ))}
    </dl>
  )
}

const RECEIVABLE = ['approved', 'sent', 'receiving', 'received'] as const

function OrderPicker() {
  const { t } = usePreferences()
  const orders = usePagedCollection('purchaseOrders', { page: 1, pageSize: 25, sort: 'createdAt:desc' })
  const rows = (orders.data?.rows ?? []).filter((order) => (RECEIVABLE as readonly string[]).includes(order.status))
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Receive & issue parts" titleEn="Receive & issue parts" subtitle="Choose the purchase order that arrived." />
      <Card padded>
        {orders.isLoading ? (
          <Loading label="Loading purchase orders" />
        ) : orders.isError ? (
          <ReadError error={orders.error} onRetry={() => void orders.refetch()} title="Couldn't load the purchase orders" />
        ) : rows.length === 0 ? (
          <EmptyState icon="PackageCheck" title="No purchase orders to receive" description="Approved purchase orders appear here to receive against." />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Purchase orders')}>
            {rows.map((order) => (
              <li key={String(order._id)}>
                <Link
                  to={`/parts-receiving?po=${encodeURIComponent(String(order._id))}`}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3 no-underline hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                >
                  <MonoId id={order.code} />
                  <span className="text-sm text-body">{order.supplierName}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

/* ──────────────────────────────────────────────────────────── the screen */

function Receiving({ poId, requestId }: { poId: string | null; requestId: string | null }) {
  const order = useEntity('purchaseOrders', poId ?? undefined)
  const [receipt, setReceipt] = useState<GoodsReceipt | null>(null)
  const [poLines, setPoLines] = useState<readonly PurchaseOrderLineRow[]>([])
  const descriptionOf = useMemo(() => new Map(poLines.map((line) => [line._id, line.description])), [poLines])
  const match = useQuery({
    queryKey: ['parts-match', poId],
    queryFn: () => partsFlowApi!.match(poId!),
    enabled: Boolean(poId),
  })
  const row = order.data

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Receive & inspect"
        titleEn="Receive & inspect"
        breadcrumb={[
          { label: 'Purchasing', to: '/purchase-orders' },
          ...(row ? [{ label: row.code, code: true }] : []),
          { label: 'Receiving' },
        ]}
        subtitle={row ? row.supplierName : undefined}
        meta={row ? [{ label: 'Purchase order', value: row.code, code: true }] : undefined}
      />

      {poId ? (
        <>
          <StatusRow poStatus={row?.status ?? null} match={match.data ?? null} receiptDamaged={Boolean(receipt?.lines.some((line) => line.damagedQty > 0))} />
          {order.isLoading ? (
            <Loading label="Loading the purchase order" />
          ) : order.isError ? (
            <ReadError error={order.error} onRetry={() => void order.refetch()} title="Couldn't load the purchase order" />
          ) : (
            <ReceiveCard poId={poId} status={row?.status ?? null} onReceived={setReceipt} onLines={setPoLines} />
          )}
          {receipt ? <ReturnCard receipt={receipt} descriptionOf={descriptionOf} /> : null}
          <MatchCard query={match} />
        </>
      ) : null}

      {requestId ? <IssueCard requestId={requestId} /> : <IssueHint />}
    </div>
  )
}

function IssueHint() {
  const { t } = usePreferences()
  return (
    <Card padded dense className="text-sm text-muted">
      <Link to="/parts-desk" className="font-semibold text-link">
        {t('Open a parts request')}
      </Link>{' '}
      {t('to issue its parts to the job card.')}
    </Card>
  )
}

function StatusRow({
  poStatus,
  match,
  receiptDamaged,
}: {
  poStatus: string | null
  match: ThreeWayMatch | null
  receiptDamaged: boolean
}) {
  const { t } = usePreferences()
  const invoice =
    match === null
      ? null
      : match.status === 'mismatch'
        ? { variant: 'attention' as const, label: 'Supplier invoice · quantity or price differs' }
        : match.status === 'matched'
          ? { variant: 'positive' as const, label: 'Supplier invoice · matches' }
          : { variant: 'neutral' as const, label: 'Supplier invoice · not recorded yet' }
  return (
    <ul className="m-0 flex list-none flex-wrap items-center gap-2 p-0" aria-label={t('Receiving status')}>
      <li>
        <StatusChip variant="final" icon={<Icon name="Check" size={12} />}>
          {t('Purchase order')}
        </StatusChip>
      </li>
      {poStatus ? (
        <li>
          <StatusChip variant="positive">
            {t(poStatus === 'received' ? 'Receiving · complete' : 'Receiving · under inspection')}
          </StatusChip>
        </li>
      ) : null}
      {receiptDamaged ? (
        <li>
          <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>
            {t('Damaged on arrival')}
          </StatusChip>
        </li>
      ) : null}
      {invoice ? (
        <li>
          <StatusChip variant={invoice.variant} icon={invoice.variant === 'attention' ? <Icon name="AlertTriangle" size={12} /> : undefined}>
            {t(invoice.label)}
          </StatusChip>
        </li>
      ) : null}
      <li>
        <StatusChip variant="neutral">{t('3-way match · PO ↔ receipt ↔ invoice')}</StatusChip>
      </li>
    </ul>
  )
}

/* ─────────────────────────────────────────────────────────── receiving */

interface Entry {
  qty: string
  damaged: string
  bin: string
}

function ReceiveCard({
  poId,
  status,
  onReceived,
  onLines,
}: {
  poId: string
  status: string | null
  onReceived: (receipt: GoodsReceipt) => void
  onLines: (lines: readonly PurchaseOrderLineRow[]) => void
}) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const template = useTemplate()
  const toast = useToast()
  const client = useQueryClient()
  const linesQuery = useQuery({
    queryKey: ['parts-po-lines', poId],
    queryFn: async () => {
      const result = await procurement!.purchaseOrderLines(poId)
      onLines(result.rows)
      return result.rows
    },
  })
  const [entries, setEntries] = useState<Readonly<Record<string, Entry>>>({})
  const [photos, setPhotos] = useState<readonly { ref: string; name: string }[]>([])
  const [uploadError, setUploadError] = useState<unknown>(null)
  const [uploading, setUploading] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<unknown>(null)
  const keyRef = useRef<string | null>(null)

  const lines = linesQuery.data ?? []
  const remainingOf = (line: PurchaseOrderLineRow) => Math.max(0, line.qty - line.receivedQty)
  const entryOf = (line: PurchaseOrderLineRow): Entry => entries[line._id] ?? { qty: String(remainingOf(line)), damaged: '0', bin: '' }
  const patch = (line: PurchaseOrderLineRow, change: Partial<Entry>) =>
    setEntries((current) => ({ ...current, [line._id]: { ...entryOf(line), ...change } }))

  const parsed = lines.map((line) => {
    const entry = entryOf(line)
    const qty = Number(entry.qty)
    const damaged = Number(entry.damaged || '0')
    const valid = Number.isInteger(qty) && qty >= 0 && Number.isInteger(damaged) && damaged >= 0 && damaged <= qty
    return { line, entry, qty, damaged, valid }
  })
  const arriving = parsed.filter((row) => row.valid && row.qty > 0)
  const allValid = parsed.every((row) => row.valid)
  const receivedValue = arriving.reduce((sum, row) => sum + row.qty * row.line.unitPriceHalalas, 0)

  const [receivedReceipt, setReceivedReceipt] = useState<GoodsReceipt | null>(null)
  const showServerValue = receivedReceipt !== null && arriving.length === 0
  const receive = useMutation({
    mutationFn: () => {
      keyRef.current ??= partsReceiptIdempotencyKey()
      return partsFlowApi!.receive(
        poId,
        {
          lines: arriving.map((row) => ({
            lineId: row.line._id,
            qty: row.qty,
            ...(row.damaged > 0 ? { damagedQty: row.damaged } : {}),
            ...(row.entry.bin.trim() ? { binLocation: row.entry.bin.trim() } : {}),
          })),
          ...(photos.length ? { photoRefs: photos.map((photo) => photo.ref) } : {}),
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        },
        keyRef.current,
      )
    },
    onSuccess: (result) => {
      keyRef.current = null
      setError(null)
      setPhotos([])
      setEntries({})
      setReceivedReceipt(result.goodsReceipt)
      onReceived(result.goodsReceipt)
      toast.show({ title: t('Goods receipt recorded') })
      void client.invalidateQueries({ queryKey: ['parts-po-lines', poId] })
      void client.invalidateQueries({ queryKey: ['parts-match', poId] })
      void client.invalidateQueries({ queryKey: ['purchaseOrders'] })
    },
    onError: (cause) => {
      /* A dropped connection keeps its key, so a retry cannot book twice. */
      if (!(cause instanceof RepositoryError && cause.code === 'network')) keyRef.current = null
      setError(cause)
    },
  })

  async function addPhotos(files: FileList | null) {
    if (!files || files.length === 0 || !adminRemainderApi) return
    setUploading(true)
    setUploadError(null)
    try {
      const added: { ref: string; name: string }[] = []
      for (const file of Array.from(files)) {
        const document = await adminRemainderApi.uploadDocument(file, { title: file.name, category: 'other' })
        const ref = String((document as { _id?: string })._id ?? '')
        if (ref) added.push({ ref, name: file.name })
      }
      setPhotos((current) => [...current, ...added])
    } catch (cause) {
      setUploadError(cause)
    } finally {
      setUploading(false)
    }
  }

  const columns: readonly Column<(typeof parsed)[number]>[] = [
    {
      header: 'Part',
      key: 'part',
      cell: (row) => (
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-heading">{row.line.description}</span>
          {row.line.partSku ? <span dir="ltr" className="font-mono text-xs text-muted">{row.line.partSku}</span> : null}
        </div>
      ),
    },
    { header: 'Still to arrive', key: 'remaining', numeric: true, cell: (row) => remainingOf(row.line) },
    {
      header: 'Received quantity',
      key: 'qty',
      cell: (row) => (
        <Input
          dir="ltr"
          inputMode="numeric"
          className="w-20 font-mono"
          aria-label={`${t('Received quantity')} · ${row.line.description}`}
          value={row.entry.qty}
          invalid={!row.valid}
          onChange={(event) => patch(row.line, { qty: event.target.value })}
        />
      ),
    },
    {
      header: 'Damaged on arrival',
      key: 'damaged',
      cell: (row) => (
        <Input
          dir="ltr"
          inputMode="numeric"
          className="w-20 font-mono"
          aria-label={`${t('Damaged on arrival')} · ${row.line.description}`}
          value={row.entry.damaged}
          invalid={!row.valid}
          onChange={(event) => patch(row.line, { damaged: event.target.value })}
        />
      ),
    },
    {
      header: 'Inspection',
      key: 'inspection',
      cell: (row) =>
        !row.valid ? (
          <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>{t('Check the quantities')}</StatusChip>
        ) : row.damaged > 0 ? (
          <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>
            {template('{good} good · {damaged} damaged', { good: row.qty - row.damaged, damaged: row.damaged })}
          </StatusChip>
        ) : row.qty > 0 ? (
          <StatusChip variant="positive">{t('Intact')}</StatusChip>
        ) : (
          <StatusChip variant="neutral">{t('Not arrived')}</StatusChip>
        ),
    },
    {
      header: 'Bin location',
      key: 'bin',
      cell: (row) => (
        <Input
          dir="ltr"
          className="w-32 font-mono"
          aria-label={`${t('Bin location')} · ${row.line.description}`}
          value={row.entry.bin}
          maxLength={32}
          onChange={(event) => patch(row.line, { bin: event.target.value })}
        />
      ),
    },
  ]

  const closed = status === 'draft' || status === 'closed'

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5">
        <h2 className="m-0 font-display text-xl font-bold text-heading">
          <BiLabel label="Received lines" size="md" inline />
        </h2>
        <Button
          icon="PackageCheck"
          loading={receive.isPending}
          disabled={closed || arriving.length === 0 || !allValid || uploading}
          onClick={() => receive.mutate()}
        >
          <BiLabel label="Confirm receipt" size="sm" inline className="[&>span]:text-inherit" />
        </Button>
      </div>
      {closed ? (
        <p className="m-0 px-6 pt-2 text-sm text-muted">{t('This order is not open for receiving.')}</p>
      ) : null}
      {error ? (
        <div className="px-6 pt-3">
          <Alert variant="error" title={t("Couldn't record the receipt")}>
            {errorText(error)}
          </Alert>
        </div>
      ) : null}
      {linesQuery.isError ? (
        <ReadError error={linesQuery.error} onRetry={() => void linesQuery.refetch()} title="Couldn't load the order lines" />
      ) : (
        <DataTable
          caption="Purchase order lines to receive"
          columns={columns}
          rows={parsed}
          rowKey={(row) => row.line._id}
          loading={linesQuery.isLoading}
          minWidth={820}
          mobileCard={stackedCard(columns, t)}
          empty={<EmptyState icon="PackageCheck" title="This order has no lines" description="Add lines on the purchase order before receiving." />}
        />
      )}
      <div className="flex flex-col gap-3 border-t border-border px-6 py-4">
        <label className="flex flex-col gap-1">
          <BiLabel label="Inspection note" size="sm" />
          <Textarea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold text-link">
            <Icon name="Camera" size={16} />
            <BiLabel label="Add inspection photos" size="sm" inline />
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              aria-label={t('Add inspection photos')}
              onChange={(event) => {
                void addPhotos(event.target.files)
                event.target.value = ''
              }}
            />
          </label>
          <span className="text-sm text-muted" aria-live="polite">
            {uploading ? t('Uploading…') : `${t('Inspection photos attached')} · ${photos.length}`}
          </span>
        </div>
        {uploadError ? (
          <Alert variant="warning" title={t("Couldn't attach the photo")}>
            {uploadError instanceof RepositoryError && uploadError.status === 403
              ? t('Your role cannot upload files. Ask an administrator to attach the photos.')
              : uploadError instanceof RepositoryError
                ? errorText(uploadError)
                : t('The request failed.')}
          </Alert>
        ) : null}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          {showServerValue ? (
            <>
              <BiLabel label="Value received" size="sm" />
              <Money halalas={receivedReceipt.receivedValueHalalas} className="text-base font-bold text-heading" />
            </>
          ) : (
            <>
              <BiLabel label="Estimated value received (before you confirm)" size="sm" />
              <Money halalas={receivedValue} className="text-base font-bold text-heading" />
            </>
          )}
        </div>
      </div>
    </Card>
  )
}

/* ─────────────────────────────────────────────────── damaged → return */

function ReturnCard({ receipt, descriptionOf }: { receipt: GoodsReceipt; descriptionOf: ReadonlyMap<string, string> }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const damagedLines = receipt.lines.filter((line) => line.damagedQty > 0)
  const [returns, setReturns] = useState<Readonly<Record<string, SupplierReturn>>>({})
  const [error, setError] = useState<unknown>(null)
  const create = useMutation({
    mutationFn: (input: { lineId: string; qty: number }) => partsFlowApi!.returnDamaged(input.lineId, { qty: input.qty }),
    onSuccess: (result, input) => {
      setError(null)
      setReturns((current) => ({ ...current, [input.lineId]: result }))
      toast.show({ title: t('Return request created') })
    },
    onError: setError,
  })
  if (damagedLines.length === 0) return null
  return (
    <Card padded className="flex flex-col gap-3 border-dashed border-orange-tint-border" aria-label={t('Return to supplier')} data-testid="parts-return">
      <h2 className="m-0 font-display text-xl font-bold text-heading">
        <BiLabel label="Return to supplier" size="md" inline />
      </h2>
      {error ? (
        <Alert variant="error" title={t("Couldn't create the return")}>
          {errorText(error)}
        </Alert>
      ) : null}
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {damagedLines.map((line) => {
          const made = returns[line.id]
          return (
            <li key={line.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-heading">
                  {descriptionOf.get(line.purchaseOrderLineId) ?? ''} <span dir="ltr">× {line.damagedQty}</span>
                </span>
                <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>
                  {t('Damaged on arrival')}
                </StatusChip>
              </div>
              {made ? (
                <div className="flex flex-col gap-1" data-testid="parts-expected-credit">
                  <BiLabel label="Expected credit note" size="sm" />
                  <MoneySummary
                    lines={[]}
                    serverTotals={{
                      subtotalHalalas: made.expectedCreditNote.subtotalHalalas,
                      vatHalalas: made.expectedCreditNote.vatHalalas,
                      totalHalalas: made.expectedCreditNote.totalHalalas,
                    }}
                  />
                  <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <MonoId id={made.code} />
                    <StatusChip variant="neutral">{t(made.expectedCreditNote.status === 'received' ? 'Credit note received' : 'Credit note expected')}</StatusChip>
                  </span>
                </div>
              ) : (
                <div>
                  <Button variant="outline" loading={create.isPending} onClick={() => create.mutate({ lineId: line.id, qty: line.damagedQty })}>
                    <BiLabel label="Create return request" size="sm" inline />
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="m-0 flex items-start gap-2 text-xs text-muted">
        <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0" />
        {t('Corrected by a credit note only. The supplier invoice is never edited.')}
      </p>
    </Card>
  )
}

/* ──────────────────────────────────────────────────────────── 3-way match */

function MatchCard({ query }: { query: { isLoading: boolean; isError: boolean; error: unknown; data?: ThreeWayMatch; refetch: () => unknown } }) {
  const { t } = usePreferences()
  const match = query.data
  const columns: readonly Column<ThreeWayMatchLine>[] = [
    {
      header: 'Part',
      key: 'part',
      cell: (line) => (
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-heading">{line.description}</span>
          {line.partSku ? <span dir="ltr" className="font-mono text-xs text-muted">{line.partSku}</span> : null}
        </div>
      ),
    },
    { header: 'Ordered', key: 'ordered', numeric: true, cell: (line) => line.orderedQty },
    { header: 'Received', key: 'received', numeric: true, cell: (line) => `${line.acceptedQty} + ${line.damagedQty}` },
    { header: 'Invoiced', key: 'invoiced', numeric: true, cell: (line) => (line.invoicedQty === null ? '—' : line.invoicedQty) },
    {
      header: 'Order price',
      key: 'orderPrice',
      numeric: true,
      cell: (line) => <Money halalas={line.orderedUnitHalalas} className="text-sm" />,
    },
    {
      header: 'Invoice price',
      key: 'invoicePrice',
      numeric: true,
      cell: (line) => (line.invoicedUnitHalalas === null ? '—' : <Money halalas={line.invoicedUnitHalalas} className="text-sm" />),
    },
    {
      header: 'Match',
      key: 'status',
      cell: (line) => (
        <div className="flex flex-wrap items-center gap-1">
          {line.status === 'matched' ? <StatusChip variant="positive" icon={<Icon name="Check" size={12} />}>{t('Matches')}</StatusChip> : null}
          {line.status === 'awaiting_invoice' ? <StatusChip variant="neutral">{t('Waiting for the invoice')}</StatusChip> : null}
          {line.qtyMismatch ? (
            <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>{t('Quantity differs from the receipt')}</StatusChip>
          ) : null}
          {line.priceMismatch ? (
            <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>{t('Price differs from the order')}</StatusChip>
          ) : null}
        </div>
      ),
    },
  ]
  return (
    <Card className="overflow-hidden" aria-label={t('3-way match')}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-5">
        <h2 className="m-0 font-display text-xl font-bold text-heading">
          <BiLabel label="3-way match" size="md" inline />
        </h2>
        {match ? (
          <span data-testid="parts-match-status">
            <StatusChip
              variant={match.status === 'mismatch' ? 'attention' : match.status === 'matched' ? 'positive' : 'neutral'}
              icon={match.status === 'mismatch' ? <Icon name="AlertTriangle" size={12} /> : undefined}
            >
              {t(match.status === 'mismatch' ? 'Mismatch' : match.status === 'matched' ? 'Matched' : 'Waiting for the invoice')}
            </StatusChip>
          </span>
        ) : null}
      </div>
      <p className="m-0 px-6 pt-1 text-xs text-muted">
        {t('Damaged goods are corrected by the supplier credit note, never by editing the invoice.')}
      </p>
      {query.isError ? (
        <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the match" />
      ) : (
        <DataTable
          caption="3-way match lines"
          columns={columns}
          rows={match?.lines ?? []}
          rowKey={(line) => line.purchaseOrderLineId}
          loading={query.isLoading}
          minWidth={860}
          mobileCard={stackedCard(columns, t)}
          empty={<EmptyState icon="Scale" title="Nothing to match yet" description="Lines appear here once the order has lines." />}
        />
      )}
    </Card>
  )
}

/* ─────────────────────────────────────────────────────── issue to the job */

function sourcesFor(line: PartsRequestLine): readonly PartsIssueSource[] {
  switch (line.state) {
    case 'reserved':
      return ['reserved']
    case 'received':
      return ['receipt', 'waiting_replacement']
    case 'ordered':
      return ['waiting_replacement']
    case 'waiting_replacement':
      return ['receipt']
    default:
      return []
  }
}

const SOURCE_LABEL: Record<PartsIssueSource, string> = {
  reserved: 'From reserved stock',
  receipt: 'From this receipt',
  waiting_replacement: 'Waiting for replacement',
}

function IssueCard({ requestId }: { requestId: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const key = ['parts-request', requestId] as const
  const query = useQuery({ queryKey: key, queryFn: () => partsFlowApi!.getRequest(requestId) })
  const technicians = useCollection('technicians', { pageSize: 200 })
  const [technicianId, setTechnicianId] = useState('')
  const [sources, setSources] = useState<Readonly<Record<string, PartsIssueSource>>>({})
  const [error, setError] = useState<unknown>(null)
  const issue = useMutation({
    mutationFn: (input: { lineId: string; source: PartsIssueSource }) =>
      partsFlowApi!.issue({ lineId: input.lineId, source: input.source, technicianId }),
    onSuccess: () => {
      setError(null)
      toast.show({ title: t('Issued to the job card') })
      void client.invalidateQueries({ queryKey: key })
    },
    onError: setError,
  })

  const request: PartsRequest | undefined = query.data
  const refusal = partsRefusal(error)
  return (
    <Card padded className="flex flex-col gap-4" aria-label={t('Issue to job card')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 font-display text-xl font-bold text-heading">
          <BiLabel label="Issue to job card" size="md" inline />
        </h2>
        {request ? <MonoId id={request.jobCode} /> : null}
      </div>
      {query.isLoading ? (
        <Loading label="Loading the parts request" />
      ) : query.isError || !request ? (
        <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the parts request" />
      ) : (
        <>
          <label className="flex max-w-sm flex-col gap-1">
            <BiLabel label="Technician who takes the parts" size="sm" />
            <Select value={technicianId} onChange={(event) => setTechnicianId(event.target.value)}>
              <option value="">{t('Choose a technician')}</option>
              {(technicians.data ?? [])
                .filter((row) => typeof row._id === 'string')
                .map((row) => (
                  <option key={String(row._id)} value={String(row._id)}>
                    {String(row.name ?? '')}
                  </option>
                ))}
            </Select>
          </label>
          {refusal ? <RefusalAlert kind={refusal.kind} messages={refusal.messages} /> : null}
          {error && !refusal ? (
            <Alert variant="error" title={t("Couldn't issue the part")}>
              {errorText(error)}
            </Alert>
          ) : null}
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Parts to issue')}>
            {request.lines.map((line) => {
              const options = sourcesFor(line)
              const source = sources[line.id] ?? options[0]
              return (
                <li key={line.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm font-semibold text-heading">
                      {line.description} <span dir="ltr">× {line.qty}</span>
                    </span>
                    <LineChip state={line.state} quoteCount={line.rfq?.quotes.length ?? 0} />
                  </div>
                  {options.length > 0 && source ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {options.length > 1 ? (
                        <Select
                          aria-label={`${t('Issue source')} · ${line.description}`}
                          value={source}
                          onChange={(event) => setSources((current) => ({ ...current, [line.id]: event.target.value as PartsIssueSource }))}
                        >
                          {options.map((option) => (
                            <option key={option} value={option}>
                              {t(SOURCE_LABEL[option])}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <span className="text-sm text-muted">{t(SOURCE_LABEL[source])}</span>
                      )}
                      <Button
                        variant="secondary"
                        disabled={technicianId === ''}
                        loading={issue.isPending && issue.variables?.lineId === line.id}
                        onClick={() => issue.mutate({ lineId: line.id, source })}
                      >
                        {t(source === 'waiting_replacement' ? 'Record waiting' : 'Issue')}
                      </Button>
                    </div>
                  ) : null}
                  {line.state === 'issued' ? <ReturnUnused line={line} onDone={() => void client.invalidateQueries({ queryKey: key })} /> : null}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Card>
  )
}

function ReturnUnused({ line, onDone }: { line: PartsRequestLine; onDone: () => void }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [destination, setDestination] = useState<'stock' | 'supplier'>('stock')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<unknown>(null)
  const give = useMutation({
    mutationFn: () => partsFlowApi!.returnLine(line.id, { destination, reason: reason.trim() }),
    onSuccess: () => {
      setOpen(false)
      toast.show({ title: t('Part returned') })
      onDone()
    },
    onError: setError,
  })
  if (!open) {
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        {t('Not fitted · return')}
      </Button>
    )
  }
  return (
    <div className="flex w-full flex-col gap-2 rounded-md border border-border p-3">
      <label className="flex flex-col gap-1">
        <BiLabel label="Return to" size="sm" />
        <Select value={destination} onChange={(event) => setDestination(event.target.value as 'stock' | 'supplier')}>
          <option value="stock">{t('The shelf')}</option>
          <option value="supplier">{t('The supplier')}</option>
        </Select>
      </label>
      <label className="flex flex-col gap-1">
        <BiLabel label="Reason" size="sm" />
        <Input value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
      </label>
      {error ? (
        <Alert variant="error" title={t("Couldn't return the part")}>
          {errorText(error)}
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={give.isPending} disabled={reason.trim() === ''} onClick={() => give.mutate()}>
          {t('Return the part')}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t('Cancel')}
        </Button>
      </div>
    </div>
  )
}
