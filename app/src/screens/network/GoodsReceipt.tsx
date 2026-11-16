// Design: project/workshop-flow/GoodsReceipt.dc.html (desktop), project/workshop-flow/GoodsReceipt.Mobile.dc.html (phone)
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useModal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { ValidationSummary, type ValidationIssue } from '@/components/ui/ValidationSummary'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import {
  partRequestsApi,
  repository,
  RepositoryError,
  type PartRequest,
  type PartRequestsApi,
  type PurchaseOrderLineRow,
  type PurchaseOrderRow,
} from '@/data/repository'
import { canApprove as roleCanApprove } from '@/data/rbac'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  procurementApi,
  procurementIdempotencyKey,
  procurementUnavailableReason,
  type ProcurementApi,
} from './Procurement'
import { checkReceive } from './purchase-order/shared'
import { PartsStageHeader, partsFlowHrefs } from './parts-flow'

type PoStatus = PurchaseOrderRow['status']

/** Order status → chip tone (MASTER §2). Receiving is under way, so blue-tint;
 *  a fully received order is finished. */
const PO_TONE: Record<PoStatus, StatusTone> = {
  draft: 'neutral',
  approved: 'progress',
  sent: 'progress',
  receiving: 'progress',
  received: 'done',
  closed: 'neutral',
}

const PO_LABEL: Record<PoStatus, string> = {
  draft: 'Draft',
  approved: 'Approved',
  sent: 'Sent',
  receiving: 'Receiving',
  received: 'Received',
  closed: 'Closed',
}

/** The order statuses the receiving route accepts a receipt against. A draft
 *  is not yet approved and a closed order is finished. */
const RECEIVABLE: readonly PoStatus[] = ['approved', 'sent', 'receiving', 'received']

const remainingOf = (line: PurchaseOrderLineRow) => Math.max(0, line.qty - line.receivedQty)

/** The input's DOM id, so the validation summary can link to it. */
const qtyFieldId = (line: PurchaseOrderLineRow) => `gr-qty-${line._id}`

function defaultLoadOrder(id: string): Promise<PurchaseOrderRow> {
  return repository.purchaseOrders.get(id)
}

/** 4 · الاستلام والصرف · Receive & issue — `GoodsReceipt.dc.html`.
 *
 *  One purchase order's lines, each with a "receiving now" quantity prefilled
 *  to what is still outstanding, booked in one `POST
 *  /procurement/purchase-orders/:id/receive` under an Idempotency-Key. Then the
 *  approved technician part requests waiting on those SKUs, each issued from
 *  stock through `POST /part-requests/:id/issue`.
 *
 *  Over-receipt is never silent. A line taken past its ordered quantity is
 *  refused here for a role without procurement approval authority, and for a
 *  role with it goes through the same confirmation the purchase-order screen's
 *  receive dialog uses before `overReceiptApproved` is sent. The server runs
 *  the same check and owns the boundary.
 *
 *  `api`, `loadOrder` and `partRequests` are injected only by tests. */
export function GoodsReceipt({
  api: injectedApi,
  loadOrder = defaultLoadOrder,
  partRequests: injectedRequests,
}: {
  api?: ProcurementApi | null
  loadOrder?: (id: string) => Promise<PurchaseOrderRow>
  partRequests?: PartRequestsApi | null
} = {}) {
  const { t } = usePreferences()
  const { poId = '' } = useParams()
  const api = injectedApi === undefined ? procurementApi() : injectedApi
  const requestsApi = injectedRequests === undefined ? partRequestsApi : injectedRequests

  const orderQuery = useQuery({
    queryKey: ['purchase-order', poId],
    queryFn: () => loadOrder(poId),
    enabled: Boolean(api && poId),
  })
  const order = orderQuery.data
  const hrefs = partsFlowHrefs({ poId: order?.code ?? poId })

  const header = (
    <PartsStageHeader
      stage="Receive & issue"
      title="Goods receipt"
      titleEn="Goods receipt"
      back={{ to: '/purchase-order', label: 'Back to purchase orders' }}
      hrefs={hrefs}
      identity={
        order ? (
          <>
            <MonoId id={order.code} />
            <span className="font-semibold text-heading">{order.supplierName}</span>
            <StatusChip tone={PO_TONE[order.status]}>{t(PO_LABEL[order.status])}</StatusChip>
            <Money halalas={order.totalHalalas} className="text-sm font-semibold text-heading" />
          </>
        ) : null
      }
    />
  )

  if (!api) {
    return (
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        {header}
        <Card padded>
          <EmptyState
            icon="PackageCheck"
            title="Receiving needs the live server"
            description={procurementUnavailableReason()}
          />
        </Card>
      </div>
    )
  }

  if (orderQuery.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        {header}
        <Card>
          <Loading label="Loading the purchase order" />
        </Card>
      </div>
    )
  }

  if (orderQuery.isError || !order) {
    const missing = orderQuery.error instanceof RepositoryError && orderQuery.error.code === 'not_found'
    return (
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        {header}
        <Card padded>
          {missing ? (
            <EmptyState
              icon="PackageCheck"
              title="Purchase order not found"
              description="No purchase order with this number is visible to you."
            />
          ) : (
            <ErrorState title={t("Couldn't load the purchase order")} onRetry={() => void orderQuery.refetch()} />
          )}
        </Card>
      </div>
    )
  }

  /* The board's order: the lines to count on the left, what the receipt
   * compares against and does on the right, then the issue step below. */
  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
      {header}
      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_560px]">
          <ReceivePanel order={order} api={api} />
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <ReceiptMatch order={order} api={api} />
          <AfterReceipt order={order} />
        </aside>
      </div>
      <IssuePanel order={order} api={api} requestsApi={requestsApi} />
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════ receive lines */

/** What one press of «تسجيل الاستلام» would book, before anything is sent.
 *
 *  Per line, the typed quantity is one of:
 *  - blank or 0 → not part of this receipt;
 *  - not a whole number → refused (`not_whole`);
 *  - within the outstanding quantity → booked;
 *  - past the ordered quantity → booked as an over-receipt when the role may
 *    approve one, refused (`over`) when it may not.
 *  `checkReceive` is the same rule the purchase-order receive dialog applies;
 *  the server runs it again and owns the boundary. */
export function planReceipt(
  lines: readonly PurchaseOrderLineRow[],
  typedQty: (line: PurchaseOrderLineRow) => string,
  mayApproveOver: boolean,
): {
  booking: { lineId: string; qty: number }[]
  overLines: { line: PurchaseOrderLineRow; overBy: number }[]
  refused: { line: PurchaseOrderLineRow; reason: 'not_whole' | 'invalid' | 'over'; overBy?: number }[]
} {
  const booking: { lineId: string; qty: number }[] = []
  const overLines: { line: PurchaseOrderLineRow; overBy: number }[] = []
  const refused: { line: PurchaseOrderLineRow; reason: 'not_whole' | 'invalid' | 'over'; overBy?: number }[] = []
  for (const line of lines) {
    const raw = typedQty(line).trim()
    if (raw === '' || raw === '0') continue
    if (!/^\d+$/.test(raw)) {
      refused.push({ line, reason: 'not_whole' })
      continue
    }
    const qty = Number(raw)
    const outcome = checkReceive({ ordered: line.qty, received: line.receivedQty, qty })
    if (outcome.kind === 'invalid') {
      refused.push({ line, reason: 'invalid' })
      continue
    }
    if (outcome.kind === 'over') {
      if (!mayApproveOver) {
        refused.push({ line, reason: 'over', overBy: outcome.overBy })
        continue
      }
      overLines.push({ line, overBy: outcome.overBy })
    }
    booking.push({ lineId: line._id, qty })
  }
  return { booking, overLines, refused }
}



function ReceivePanel({ order, api }: { order: PurchaseOrderRow; api: ProcurementApi }) {
  const { t } = usePreferences()
  const { can, role } = useSession()
  const { confirm } = useModal()
  const toast = useToast()
  const client = useQueryClient()
  const isMobile = useIsMobile()

  const mayReceive = can('procurement', 'e')
  const mayApproveOver = roleCanApprove(role, undefined, 'procurement')
  const receivable = RECEIVABLE.includes(order.status)

  const linesQuery = useQuery({
    queryKey: ['purchase-order-lines', order.id],
    queryFn: () => api.purchaseOrderLines(order.id),
  })
  const lines = useMemo(() => linesQuery.data ?? [], [linesQuery.data])

  // What the user typed per line; a line not yet touched shows its remaining.
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [issues, setIssues] = useState<readonly ValidationIssue[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  // The last receipt booked in this visit, for the board's confirmation band.
  const [receivedUnits, setReceivedUnits] = useState<number | null>(null)
  const [scan, setScan] = useState('')
  const [scanMissed, setScanMissed] = useState(false)
  // Where each part is put away: the part's warehouse zone, read off the parts
  // register by SKU. A part not yet put away shows no zone.
  const parts = useCollection('parts', { pageSize: MAX_PAGE_SIZE })
  const zoneBySku = useMemo(() => {
    const map = new Map<string, string>()
    for (const part of parts.data ?? []) if (part.zoneCode) map.set(part.sku.toUpperCase(), part.zoneCode)
    return map
  }, [parts.data])
  // One key per attempt: a retry of the same receipt replays instead of
  // booking twice. Changing a quantity makes it a different receipt, so the
  // key is renewed with it, and again after a receipt lands.
  const attemptKey = useRef(procurementIdempotencyKey())

  const valueOf = (line: PurchaseOrderLineRow) => typed[line._id] ?? String(remainingOf(line))
  const setValue = (line: PurchaseOrderLineRow, value: string) => {
    attemptKey.current = procurementIdempotencyKey()
    setTyped((prev) => ({ ...prev, [line._id]: value }))
  }

  const receive = useMutation({
    mutationFn: (input: { lines: { lineId: string; qty: number }[]; over: boolean }) =>
      api.receivePurchaseOrder(order.id, input.lines, input.over, attemptKey.current),
    onSuccess: (_saved, input) => {
      const units = input.lines.reduce((sum, line) => sum + line.qty, 0)
      toast.show({ title: t('Receipt recorded'), description: `${order.code} — ${units} ${t('units')}` })
      attemptKey.current = procurementIdempotencyKey()
      setTyped({})
      setReceivedUnits(units)
      void client.invalidateQueries({ queryKey: ['purchase-order-lines', order.id] })
      void client.invalidateQueries({ queryKey: ['purchase-order'] })
      void client.invalidateQueries({ queryKey: ['procurement-purchase-orders'] })
      void client.invalidateQueries({ queryKey: ['parts'] })
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : t('The request failed.'))
    },
  })

  async function submit() {
    setFormError(null)
    const plan = planReceipt(lines, valueOf, mayApproveOver)
    setIssues(
      plan.refused.map(({ line, reason, overBy }) => ({
        fieldId: qtyFieldId(line),
        message:
          reason === 'over'
            ? `${line.description}: ${t('Over the ordered quantity by')} ${overBy}. ${t('Over-receipt needs approval by a role with approve authority on procurement.')}`
            : `${line.description}: ${t(reason === 'not_whole' ? 'Quantity must be a whole number of units.' : 'Receive a positive whole number of units.')}`,
      })),
    )
    if (plan.refused.length) return
    const { booking, overLines } = plan
    if (!booking.length) {
      setFormError(t('Enter a quantity on at least one line.'))
      return
    }
    let over = false
    if (overLines.length) {
      const ok = await confirm({
        title: 'Over-receipt needs approval',
        description: `${t('This delivery exceeds the ordered quantity on')} ${overLines
          .map(({ line, overBy }) => `${line.description} (+${overBy})`)
          .join(', ')}. ${t('Approving records the excess explicitly against the order.')}`,
        subject: order.code,
        confirmLabel: 'Approve Over-Receipt',
        cancelLabel: 'Cancel',
        destructive: true,
      })
      if (!ok) {
        setFormError(t('Over-receipt was not approved — nothing was received.'))
        return
      }
      over = true
    }
    receive.mutate({ lines: booking, over })
  }

  /* The board's scan field: a scanner types the part number and presses Enter.
   * The matching line's quantity takes focus; a number no line carries says so. */
  function onScanKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    const wanted = scan.trim().toUpperCase()
    if (!wanted) return
    const hit = lines.find((line) => line.partSku?.toUpperCase() === wanted)
    setScanMissed(!hit)
    if (hit) {
      setScan('')
      document.getElementById(qtyFieldId(hit))?.focus()
    }
  }

  const outstanding = lines.reduce((sum, line) => sum + remainingOf(line), 0)
  const blockedReason = !mayReceive
    ? t('Your role can view this order but not receive against it.')
    : !receivable
      ? t('Only an approved order can be received against.')
      : null

  const resultChip = (line: PurchaseOrderLineRow) =>
    remainingOf(line) === 0 ? (
      <StatusChip tone="done">{t('Fully received')}</StatusChip>
    ) : line.receivedQty > 0 ? (
      <StatusChip tone="progress">
        {t('Partly received')} · <span dir="ltr" className="font-mono">{remainingOf(line)}</span> {t('Outstanding')}
      </StatusChip>
    ) : (
      <StatusChip tone="attention">{t('Awaiting delivery')}</StatusChip>
    )

  // Column order follows `PartsReceive.dc.html`: part, ordered, received,
  // part number, then the line's outcome.
  const columns: Column<PurchaseOrderLineRow>[] = [
    {
      header: 'Item',
      cell: (line) => <span className="font-semibold text-heading">{line.description}</span>,
    },
    { header: 'Ordered', cell: (line) => <span dir="ltr" className="font-mono">{line.qty}</span>, align: 'end' },
    { header: 'Received', cell: (line) => <span dir="ltr" className="font-mono">{line.receivedQty}</span>, align: 'end' },
    {
      header: 'Receiving now',
      cell: (line) => <QtyInput line={line} value={valueOf(line)} onChange={setValue} disabled={Boolean(blockedReason)} invalid={issues.some((i) => i.fieldId === qtyFieldId(line))} />,
    },
    {
      header: 'Zone',
      cell: (line) => {
        const zone = line.partSku ? zoneBySku.get(line.partSku.toUpperCase()) : undefined
        return zone ? <span dir="ltr" className="font-mono">{zone}</span> : <span className="text-muted">—</span>
      },
    },
    {
      header: 'Part number',
      cell: (line) =>
        line.partSku ? <MonoId id={line.partSku} to={`/parts/${encodeURIComponent(line.partSku)}`} /> : <span className="text-muted">—</span>,
    },
    { header: 'Unit cost', kind: 'money', cell: (line) => line.unitPriceHalalas },
    { header: 'Result', cell: resultChip },
  ]

  const primary = (
    <Button
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'flex-1' : undefined}
      loading={receive.isPending}
      disabled={Boolean(blockedReason) || linesQuery.isLoading || lines.length === 0}
      onClick={() => void submit()}
    >
      <Icon name="PackageCheck" size={16} />
      <Bilingual en="Confirm receipt and update stock" inline />
    </Button>
  )

  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader
        icon="PackageCheck"
        title={
          <span>
            <span dir="ltr" className="font-mono">1</span> · <Bilingual en="Confirm receipt" inline />
          </span>
        }
        action={
          lines.length ? (
            <span className="text-[13px] text-muted">
              {t('Outstanding')}: <span dir="ltr" className="font-mono font-semibold text-heading">{outstanding}</span>
            </span>
          ) : null
        }
      />
      {receivedUnits !== null ? (
        <p role="status" className="m-0 flex items-center gap-2 rounded-md bg-blue-tint px-4 py-3 text-sm font-semibold text-blue-ink">
          <Icon name="CheckCircle2" size={16} className="flex-shrink-0" />
          {t('Stock updated')} — <span dir="ltr" className="font-mono">{receivedUnits}</span> {t('units')}
        </p>
      ) : null}
      {lines.length ? (
        <label className="flex h-12 items-center gap-2 rounded-md border-2 border-salis-blue px-3 text-salis-blue focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-salis-blue">
          <Icon name="ScanLine" size={20} className="flex-shrink-0" />
          <input
            dir="ltr"
            className="min-w-0 flex-1 border-0 bg-transparent font-mono text-[15px] text-heading outline-none placeholder:text-muted"
            aria-label={t('Scan part barcode')}
            placeholder={t('Scan part barcode')}
            value={scan}
            disabled={Boolean(blockedReason)}
            onChange={(event) => {
              setScan(event.target.value)
              setScanMissed(false)
            }}
            onKeyDown={onScanKey}
          />
        </label>
      ) : null}
      {scanMissed ? (
        <p role="alert" className="m-0 text-sm font-medium text-orange-ink">
          {t('No line on this order has that part number.')}
        </p>
      ) : null}
      {issues.length ? <ValidationSummary issues={issues} /> : null}
      {formError ? (
        <p role="alert" className="m-0 flex items-start gap-2 text-sm font-medium text-orange-ink">
          <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
          {formError}
        </p>
      ) : null}
      {linesQuery.isError ? (
        <ErrorState title={t("Couldn't load the order lines")} onRetry={() => void linesQuery.refetch()} />
      ) : (
        <DataTable
          caption="Purchase order lines to receive"
          columns={columns}
          rows={lines}
          rowKey={(line) => line._id}
          loading={linesQuery.isLoading}
          minWidth={760}
          empty={<EmptyState icon="PackageCheck" title="This order has no lines" description="Add lines on the purchase order before receiving." />}
          mobileCard={(line) => (
            <>
              <MobileCardHeader title={line.description} trailing={resultChip(line)} />
              {line.partSku ? (
                <MobileCardRow label="Part number">
                  <MonoId id={line.partSku} />
                </MobileCardRow>
              ) : null}
              <MobileCardRow label="Ordered">
                <span dir="ltr" className="font-mono">{line.qty}</span>
              </MobileCardRow>
              <MobileCardRow label="Received">
                <span dir="ltr" className="font-mono">{line.receivedQty}</span>
              </MobileCardRow>
              <MobileCardRow label="Receiving now">
                <QtyInput line={line} value={valueOf(line)} onChange={setValue} disabled={Boolean(blockedReason)} invalid={issues.some((i) => i.fieldId === qtyFieldId(line))} />
              </MobileCardRow>
            </>
          )}
        />
      )}
      {blockedReason ? <ReadOnlyNotice message={blockedReason} /> : null}
      {isMobile ? (
        <BottomActionBar>{primary}</BottomActionBar>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="text-[13px] text-muted">
            {t('Receiving now')}:{' '}
            <span dir="ltr" className="font-mono font-semibold text-heading">
              {lines.reduce((sum, line) => sum + (Number(valueOf(line)) || 0), 0)} / {lines.reduce((sum, line) => sum + line.qty, 0)}
            </span>
            {' · '}
            {t('Taking a line past its ordered quantity asks for over-receipt approval first.')}
          </span>
          {primary}
        </div>
      )}
    </Card>
  )
}

function QtyInput({
  line,
  value,
  onChange,
  disabled,
  invalid,
}: {
  line: PurchaseOrderLineRow
  value: string
  onChange: (line: PurchaseOrderLineRow, value: string) => void
  disabled: boolean
  invalid: boolean
}) {
  const { t } = usePreferences()
  const current = /^\d+$/.test(value.trim()) ? Number(value.trim()) : 0
  const step = (by: number) => onChange(line, String(Math.max(0, current + by)))
  const stepClass =
    'inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card font-mono text-lg text-body ' +
    'hover:bg-row-hover disabled:cursor-not-allowed disabled:text-muted ' +
    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'
  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        className={stepClass}
        disabled={disabled || current === 0}
        aria-label={`${t('One fewer')}: ${line.description}`}
        onClick={() => step(-1)}
      >
        −
      </button>
      <Input
        id={qtyFieldId(line)}
        inputMode="numeric"
        dir="ltr"
        className="w-20 text-center font-mono"
        aria-label={`${t('Receiving now')}: ${line.description}`}
        value={value}
        invalid={invalid}
        disabled={disabled}
        onChange={(event) => onChange(line, event.target.value)}
      />
      <button
        type="button"
        className={stepClass}
        disabled={disabled}
        aria-label={`${t('One more')}: ${line.description}`}
        onClick={() => step(1)}
      >
        +
      </button>
    </span>
  )
}

/* ═══════════════════════════════════════════════ order against receipt */

/** «الأمر مقابل المستلم · Order vs. received» — the design's 3-way-match card
 *  without its third leg: supplier invoices are not recorded against a
 *  purchase order in this system, so only the order and what arrived are
 *  compared. The order subtotal is the server's; the received value is each
 *  line's booked quantity at its own unit cost, before VAT like the subtotal.
 *  Approved over-receipts count in full, as the server books them, so a
 *  received total above the ordered total shows the excess. */
function ReceiptMatch({ order, api }: { order: PurchaseOrderRow; api: ProcurementApi }) {
  const { t } = usePreferences()
  const linesQuery = useQuery({
    queryKey: ['purchase-order-lines', order.id],
    queryFn: () => api.purchaseOrderLines(order.id),
  })
  const lines = linesQuery.data ?? []
  const unavailable = linesQuery.isLoading || linesQuery.isError
  const receivedValue = lines.reduce((sum, line) => sum + line.receivedQty * line.unitPriceHalalas, 0)
  const ordered = lines.reduce((sum, line) => sum + line.qty, 0)
  const received = lines.reduce((sum, line) => sum + line.receivedQty, 0)
  return (
    <Card padded className="flex min-w-0 flex-col gap-4">
      <CardHeader icon="Scale" title={<Bilingual en="Order vs. received" inline />} />
      <dl className="m-0 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(160px,1fr))]">
        <div className="flex flex-col gap-1 rounded-md bg-chip px-4 py-3">
          <dt className="text-[13px] text-muted">{t('Order subtotal')}</dt>
          <dd className="m-0">
            <Money halalas={order.subtotalHalalas} className="text-lg font-semibold text-heading" />
          </dd>
        </div>
        <div className="flex flex-col gap-1 rounded-md bg-blue-tint px-4 py-3">
          <dt className="text-[13px] text-blue-ink">{t('Received value before VAT')}</dt>
          <dd className="m-0">
            {unavailable ? '—' : <Money halalas={receivedValue} className="text-lg font-semibold text-heading" />}
          </dd>
        </div>
        <div className="flex flex-col gap-1 rounded-md bg-chip px-4 py-3">
          <dt className="text-[13px] text-muted">{t('Units received')}</dt>
          <dd className="m-0 font-mono text-lg font-semibold text-heading" dir="ltr">
            {unavailable ? '—' : `${received} / ${ordered}`}
          </dd>
        </div>
      </dl>
      {linesQuery.isError ? (
        <ErrorState title={t("Couldn't load the order lines")} onRetry={() => void linesQuery.refetch()} />
      ) : null}
      <p className="m-0 text-sm text-muted">{t('Supplier invoices are not recorded against purchase orders, so only the order and the receipt are compared.')}</p>
    </Card>
  )
}

/** «بعد التأكيد · After confirmation» — what a receipt does, stated as the
 *  routes do it: stock first, then the job cards in a separate step below. */
function AfterReceipt({ order }: { order: PurchaseOrderRow }) {
  const { t } = usePreferences()
  return (
    <Card padded tint="blue" className="flex min-w-0 flex-col gap-3">
      <CardHeader icon="Info" title={<Bilingual en="After confirmation" inline />} />
      <p className="m-0 text-sm text-body">
        {t('Confirming books the received quantities into stock against %code.')
          .split('%code')
          .flatMap((part, index) => (index === 0 ? [part] : [<MonoId key="code" id={order.code} />, part]))}{' '}
        {t('Approved part requests waiting on these parts are then issued to their job cards below.')}
      </p>
    </Card>
  )
}

/* ═════════════════════════════════════════ issue to the job cards waiting */

function IssuePanel({
  order,
  api,
  requestsApi,
}: {
  order: PurchaseOrderRow
  api: ProcurementApi
  requestsApi: PartRequestsApi | null
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()

  const linesQuery = useQuery({
    queryKey: ['purchase-order-lines', order.id],
    queryFn: () => api.purchaseOrderLines(order.id),
  })
  const skus = useMemo(
    () => new Set((linesQuery.data ?? []).map((line) => line.partSku?.toUpperCase()).filter(Boolean) as string[]),
    [linesQuery.data],
  )

  const queue = useQuery({
    queryKey: ['part-requests', 'approved'],
    queryFn: () => requestsApi!.list('approved'),
    enabled: Boolean(requestsApi),
  })
  const waiting = (queue.data?.rows ?? []).filter(
    (row) => row.status === 'approved' && row.partSku && skus.has(row.partSku.toUpperCase()),
  )

  const issue = useMutation({
    mutationFn: (row: PartRequest) => requestsApi!.issue(row.id, row.partSku ?? undefined),
    onSuccess: (_result, row) => {
      toast.show({ title: t('Issued to the job card'), description: `${row.code} → ${row.jobCode}` })
      void client.invalidateQueries({ queryKey: ['part-requests'] })
      void client.invalidateQueries({ queryKey: ['parts'] })
    },
  })

  const columns: Column<PartRequest>[] = [
    { header: 'Request', kind: 'id', cell: (row) => row.code },
    {
      header: 'Job card',
      cell: (row) => <MonoId id={row.jobCode} to={`/job-card-detail?id=${encodeURIComponent(row.jobCode)}`} />,
    },
    {
      header: 'Part',
      cell: (row) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold text-heading">{row.description}</span>
          {row.partSku ? <MonoId id={row.partSku} className="text-xs" /> : null}
        </div>
      ),
    },
    { header: 'Qty', cell: (row) => <span dir="ltr" className="font-mono">{row.qty}</span>, align: 'end' },
    { header: 'Technician', cell: (row) => row.technicianName },
    {
      header: 'Action',
      cell: (row) =>
        queue.data?.canIssue ? (
          <Button
            variant="secondary"
            size="sm"
            loading={issue.isPending && issue.variables?.id === row.id}
            disabled={issue.isPending}
            onClick={() => issue.mutate(row)}
          >
            <Icon name="Wrench" size={14} />
            {t('Issue to job card')}
          </Button>
        ) : (
          <span className="text-xs text-muted">{t('Issuing needs inventory edit rights')}</span>
        ),
    },
  ]

  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon="Wrench" title={
          <span>
            <span dir="ltr" className="font-mono">2</span> · <Bilingual en="Issue to job" inline />
          </span>
        } />
      <p className="m-0 text-sm text-muted">
        {t('Approved technician part requests for the parts on this order. Issuing books a stock-out movement against the job.')}
      </p>
      {issue.isError ? (
        <p role="alert" className="m-0 flex items-start gap-2 text-sm font-medium text-orange-ink">
          <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
          {issue.error instanceof Error ? issue.error.message : t('The part could not be issued.')}
        </p>
      ) : null}
      {!requestsApi ? (
        <ReadOnlyNotice message={t('Part requests need a live server')} />
      ) : queue.isError ? (
        <ErrorState title={t("Couldn't load the part requests")} onRetry={() => void queue.refetch()} />
      ) : (
        <DataTable
          caption="Job cards waiting on these parts"
          columns={columns}
          rows={waiting}
          rowKey={(row) => row.id}
          loading={queue.isLoading || linesQuery.isLoading}
          minWidth={720}
          empty={
            <EmptyState
              icon="ClipboardList"
              title="No job cards are waiting on these parts"
              description="Approved part requests for this order's SKUs appear here to issue."
            />
          }
          mobileCard={(row) => (
            <>
              <MobileCardHeader title={row.description} />
              <MobileCardRow label="Job card">
                <MonoId id={row.jobCode} />
              </MobileCardRow>
              <MobileCardRow label="Qty">
                <span dir="ltr" className="font-mono">{row.qty}</span>
              </MobileCardRow>
              {queue.data?.canIssue ? (
                <Button variant="secondary" size="sm" disabled={issue.isPending} onClick={() => issue.mutate(row)}>
                  {t('Issue to job card')}
                </Button>
              ) : null}
            </>
          )}
        />
      )}
    </Card>
  )
}
