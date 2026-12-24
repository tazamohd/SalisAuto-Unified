import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { useModal } from '@/components/ui/Modal'
import { Money, formatSar } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, type PurchaseOrderRow } from '@/data/repository'
import { approvalLimit, canApprove as roleCanApprove } from '@/data/rbac'
import { errorText } from '@/lib/errorMessage'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { type ProcurementApi } from '../Procurement'
import { ExpectedDateModal, ReceiveLineModal } from './modals'

/* ═══════════════════════════════════════════ orders awaiting approval/receipt */

type PoStatus = PurchaseOrderRow['status']

/** Status tone — blue for active/approved states, orange while receiving, muted
 *  for draft and closed. No green, no red (README §7). */
const PO_STATUS_TONE: Record<PoStatus, readonly [string, string]> = {
  draft: ['var(--tint-neutral)', 'var(--text-muted)'],
  approved: ['var(--tint-blue)', 'var(--salis-blue)'],
  sent: ['var(--tint-blue)', 'var(--salis-blue)'],
  receiving: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  received: ['var(--tint-blue)', 'var(--salis-blue)'],
  closed: ['var(--tint-neutral)', 'var(--text-muted)'],
}

const RECEIVABLE: readonly PoStatus[] = ['approved', 'sent', 'receiving', 'received']

/** One purchase order: approve within the ceiling (server-enforced), then
 *  receive line by line once approved.
 *
 *  The ceiling and segregation of duties are the server's to enforce — the
 *  raiser may not approve their own order, and a total above the role's ceiling
 *  escalates rather than passes. `canApprove` is surfaced here so the button
 *  reads honestly, but the approve call always goes to the server and its
 *  refusal (`approval_required` / `forbidden`) is shown in the server's own
 *  words. */
function OrderCard({
  order,
  api,
  mayApprove,
  mayReceive,
  maySend,
}: {
  order: PurchaseOrderRow
  api: ProcurementApi
  mayApprove: boolean
  mayReceive: boolean
  maySend: boolean
}) {
  const { t, language } = usePreferences()
  const { role } = useSession()
  const { confirm } = useModal()
  const toast = useToast()
  const client = useQueryClient()
  const [receivingLineId, setReceivingLineId] = useState<string | null>(null)
  const [movingDate, setMovingDate] = useState(false)

  const receivable = RECEIVABLE.includes(order.status)

  const linesQuery = useQuery({
    queryKey: ['purchase-order-lines', order.id],
    queryFn: () => api.purchaseOrderLines(order.id),
    enabled: receivable,
  })
  const lines = linesQuery.data ?? []

  const [bg, fg] = PO_STATUS_TONE[order.status]
  const totalSar = order.totalHalalas / 100
  const withinCeiling = roleCanApprove(role, totalSar, 'procurement')
  const ceiling = approvalLimit(role)

  const refreshLines = useCallback(
    () => void client.invalidateQueries({ queryKey: ['purchase-order-lines', order.id] }),
    [client, order.id]
  )
  const refreshOrders = useCallback(
    () => void client.invalidateQueries({ queryKey: ['procurement-purchase-orders'] }),
    [client]
  )

  async function approve() {
    const ok = await confirm({
      title: t('Approve this purchase order?'),
      description: t('Approval commits the order total against the budget and releases it to the supplier.'),
      icon: 'CheckCircle2',
      confirmLabel: t('Approve'),
    })
    if (!ok) return
    try {
      await api.approvePurchaseOrder(order.id)
      toast.show({ title: t('Purchase order approved'), description: order.code })
      refreshOrders()
    } catch (error) {
      // The server names which rule refused — the ceiling, or self-approval.
      // Surface its words rather than a generic failure.
      const refusal = error instanceof RepositoryError
      const title =
        error instanceof RepositoryError && error.code === 'approval_required'
          ? 'Above the approval ceiling'
          : error instanceof RepositoryError && error.code === 'forbidden'
            ? 'Approval refused'
            : 'Error'
      toast.show({
        title: t(title),
        description: refusal
          ? (error as RepositoryError).message
          : error instanceof Error
            ? error.message
            : t('The request failed.'),
        error: true,
      })
    }
  }

  /* Sending publishes the order to the supplier's portal. Until it is sent,
   * the supplier cannot see the order at all — the server refuses the send
   * on an order that is not approved, and says so in its own words. */
  async function send() {
    const ok = await confirm({
      title: t('Send this order to the supplier?'),
      description: t(
        'Sending publishes the order to the supplier portal, where they can act on it.',
      ),
      icon: 'Send',
      confirmLabel: t('Send the order'),
    })
    if (!ok) return
    try {
      await api.sendPurchaseOrder(order.id)
      toast.show({ title: t('Purchase order sent'), description: order.code })
      refreshOrders()
    } catch (error) {
      /* The server's refusal, in the reader's language: the send step's
       * date rule is one of the sentences `errorText` knows. */
      toast.show({
        title: t('The order was not sent'),
        description:
          error instanceof Error ? errorText(error.message, t, language) : t('The request failed.'),
        error: true,
      })
    }
  }

  const receivingLine = receivingLineId
    ? lines.find((line) => line._id === receivingLineId) ?? null
    : null

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-inset p-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <span dir="ltr" className="font-mono text-[13px] font-semibold text-salis-blue">
          {order.code}
        </span>
        <span className="text-[13px] text-heading">{order.supplierName}</span>
        <Badge background={bg} color={fg}>
          {t(order.status[0].toUpperCase() + order.status.slice(1))}
        </Badge>
        <span className="flex-1" />
        <Money sar={totalSar} className="font-semibold text-heading" />
        {receivable ? (
          <Link
            to={`/goods-receipt/${encodeURIComponent(order.code)}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-[13px] font-semibold text-link no-underline hover:bg-blue-tint focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          >
            <Icon name="PackageCheck" size={14} />
            <Bilingual en="Receive & issue" inline />
          </Link>
        ) : null}
        {order.status === 'draft' && mayApprove ? (
          <Button variant="secondary" size="sm" onClick={() => void approve()}>
            <Icon name="CheckCircle2" size={14} />
            {t('Approve')}
          </Button>
        ) : null}
        {order.status === 'approved' && maySend ? (
          <Button variant="outline" size="sm" onClick={() => setMovingDate(true)}>
            <Icon name="Calendar" size={14} />
            {t('Change expected date')}
          </Button>
        ) : null}
        {order.status === 'approved' && maySend ? (
          <Button variant="secondary" size="sm" onClick={() => void send()}>
            <Icon name="Send" size={14} />
            {t('Send to supplier')}
          </Button>
        ) : null}
      </div>

      {order.status === 'draft' && mayApprove && !withinCeiling ? (
        <p className="flex items-start gap-2 text-[11px] text-body">
          <Icon name="AlertTriangle" size={13} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
          <span>
            {t('This total is above your approval ceiling')}
            {' ('}
            <span dir="ltr" className="font-mono">
              {ceiling === null ? '∞' : formatSar(ceiling)}
            </span>
            {'). '}
            {t('The server will escalate it; approving here will be refused.')}
          </span>
        </p>
      ) : null}

      {receivable ? (
        linesQuery.isLoading ? (
          <Loading />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {lines.map((line) => (
              <li
                key={line._id}
                className="flex flex-wrap items-center gap-3 rounded border border-border bg-card px-3 py-2"
              >
                <span className="min-w-0 flex-1 text-[13px] text-body">{line.description}</span>
                <span dir="ltr" className="font-mono text-[12px] text-muted">
                  {line.receivedQty} / {line.qty}
                </span>
                {line.receivedQty >= line.qty ? (
                  <Badge background="var(--tint-blue)" color="var(--salis-blue)">
                    {t('Fully received')}
                  </Badge>
                ) : mayReceive ? (
                  <Button variant="outline" size="sm" onClick={() => setReceivingLineId(line._id)}>
                    <Icon name="PackageCheck" size={14} />
                    {t('Receive')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )
      ) : null}

      {movingDate ? (
        <ExpectedDateModal
          order={order}
          api={api}
          onClose={() => setMovingDate(false)}
          onSaved={() => {
            setMovingDate(false)
            refreshOrders()
          }}
        />
      ) : null}

      {receivingLine ? (
        <ReceiveLineModal
          order={order}
          line={receivingLine}
          api={api}
          onClose={() => setReceivingLineId(null)}
          onReceived={() => {
            setReceivingLineId(null)
            refreshLines()
            refreshOrders()
          }}
        />
      ) : null}
    </div>
  )
}

export function OrdersPanel({ api }: { api: ProcurementApi }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayApprove = can('procurement', 'a')
  const mayReceive = can('procurement', 'e') || can('receiving', 'e')
  /* Sending is the procurement officer's act (`procurement:e`), the same right
   * that edits the order — the approval right is a different person's. */
  const maySend = can('procurement', 'e')

  const {
    data: orders = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['procurement-purchase-orders'],
    queryFn: () => api.listPurchaseOrders(),
  })

  if (isLoading) return <Loading />
  if (isError) return <ErrorState title={t("Couldn't load purchase orders")} onRetry={() => void refetch()} />
  if (!orders.length) {
    return (
      <EmptyState
        icon="ShoppingCart"
        title={t('No purchase orders yet')}
        description={t('Orders you raise appear here for approval and receiving.')}
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          api={api}
          mayApprove={mayApprove}
          mayReceive={mayReceive}
          maySend={maySend}
        />
      ))}
    </div>
  )
}
