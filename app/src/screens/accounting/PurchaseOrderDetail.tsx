/** One purchase order — the Odoo purchase-order form, to the extent the data
 *  allows.
 *
 *  A finance user opens an order and needs three things, in three tabs,
 *  without leaving it:
 *
 *   - **Products** — what was ordered, line by line, against what has arrived,
 *     with the untaxed/VAT/total block at the foot;
 *   - **Journal Items** — what the order posted to the ledger when its goods
 *     were received (the accrual into accounts payable), and which accounts
 *     it moved;
 *   - **Other Information** — the supplier, the requisition behind it, the
 *     approval that released it and where it is to be delivered.
 *
 *  **Every figure is the server's.** The order's totals are the server's
 *  subtotal and VAT of its lines; the lines are the server's; the ledger is
 *  the server's. The screen adds no total of its own.
 *
 *  The screen is the finance lane's read of a procurement document: the
 *  accountant may open an order (`procurement:v`), and the order it sits
 *  behind is the one a bill clears. Raising and approving an order stay on the
 *  procurement screen; receiving opens the goods receipt, for a role that may
 *  receive and an order that can be received against. */
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { DetailPage, type DetailSection, type DetailStat } from '@/components/shell/DetailPage'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useRecord } from '@/data/useCollection'
import { DeliveryBranch } from '@/components/ui/RecordLabel'
import { useIsMobile } from '@/lib/useMediaQuery'
import {
  isLive,
  procurement,
  type PurchaseOrderLineRow,
  type PurchaseOrderRow,
} from '@/data/repository'
import { mayReceiveGoods, goodsReceiptPath } from '@/screens/network/receivable'
import { JournalItemsPanel } from './journal-items-panel'

/** The order's status, as a pill. Odoo words these differently; ours are the
 *  lifecycle `rules/transitions.ts` enforces. */
const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  approved: 'Approved',
  sent: 'Sent',
  receiving: 'Receiving',
  received: 'Received',
  closed: 'Closed',
}

const STATUS_TONE: Record<string, string> = {
  draft: 'var(--salis-blue)',
  approved: 'var(--salis-blue)',
  sent: 'var(--salis-blue)',
  receiving: 'var(--salis-orange-ink)',
  received: 'var(--salis-blue)',
  closed: 'var(--salis-blue)',
}

/** The order's lines. The procurement seam owns this read; it is null on a
 *  fixture build, which has no orders to read. */
function useOrderLines(order: PurchaseOrderRow | undefined) {
  const id = order?._id
  return useQuery({
    queryKey: ['purchase-order-lines', id ?? null],
    queryFn: async () => (await procurement!.purchaseOrderLines(id as string)).rows,
    enabled: isLive && Boolean(procurement) && Boolean(id),
    retry: false,
  })
}

export function PurchaseOrderDetail() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { can } = useSession()
  const [params] = useSearchParams()
  const orderId = params.get('id')

  const record = useRecord('purchaseOrders', orderId, { orFirst: !isLive })
  const order = record.data
  const lines = useOrderLines(order)

  if (record.isLoading) return <Loading label={t('Loading the purchase order...')} />
  if (record.isError) {
    return (
      <Card className="p-6">
        <ErrorState
          title={t("Couldn't load this purchase order")}
          description={record.error?.message}
          onRetry={record.refetch}
        />
      </Card>
    )
  }
  if (!order) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="FileQuestion"
          title={t(orderId ? 'Purchase order not found' : 'No purchase order chosen')}
          description={t(
            orderId ? 'It may have been deleted, or the link is out of date.' : 'Open one from the list of purchase orders.',
          )}
          action={
            <Link to="/purchase-orders" className="font-action text-[13px] font-medium">
              {t('Purchase Orders')}
            </Link>
          }
        />
      </Card>
    )
  }

  const orderLines = lines.data ?? []
  const ordered = orderLines.reduce((sum, line) => sum + line.qty, 0)
  const received = orderLines.reduce((sum, line) => sum + line.receivedQty, 0)

  const stats: DetailStat[] = [
    { label: t('Untaxed amount'), value: <Money sar={order.subtotalHalalas / 100} />, icon: 'Receipt' },
    { label: t('VAT'), value: <Money sar={order.taxHalalas / 100} />, icon: 'Percent' },
    { label: t('Total'), value: <Money sar={order.totalHalalas / 100} />, icon: 'Wallet' },
    { label: t('Received'), value: `${received} / ${ordered}`, icon: 'Package' },
  ]

  const lineColumns: Column<PurchaseOrderLineRow>[] = [
    {
      header: 'Product',
      cell: (line) => (
        <span className="font-mono text-xs text-muted" dir="ltr">
          {line.partSku ?? '—'}
        </span>
      ),
    },
    {
      header: 'Description',
      cell: (line) => (
        <span className="text-[13px] text-body">
          {rtl && line.descriptionAr ? line.descriptionAr : line.description}
        </span>
      ),
    },
    {
      header: 'Ordered qty',
      cell: (line) => (
        <span className="font-mono text-[13px] text-body" dir="ltr">
          {line.qty}
        </span>
      ),
      className: 'text-end',
    },
    {
      header: 'Received',
      cell: (line) => (
        <span className="font-mono text-[13px] text-body" dir="ltr">
          {line.receivedQty}
        </span>
      ),
      className: 'text-end',
    },
    {
      header: 'Unit price',
      cell: (line) => <Money sar={line.unitPriceHalalas / 100} />,
      className: 'text-end',
    },
    {
      header: 'Subtotal',
      cell: (line) => <Money sar={line.lineTotalHalalas / 100} />,
      className: 'text-end',
    },
  ]

  const sections: DetailSection[] = [
    {
      id: 'products',
      tab: 'products',
      title: t('Products'),
      icon: 'Package',
      span: 'full',
      children: (
        <div className="flex flex-col gap-3">
          {lines.isError ? (
            <ErrorState
              title={t("Couldn't load the order lines")}
              description={lines.error?.message}
              onRetry={() => void lines.refetch()}
            />
          ) : orderLines.length === 0 ? (
            <EmptyState
              icon="Package"
              title={t('This order has no products')}
              description={t('The order records no lines.')}
            />
          ) : (
            <DataTable
              caption={t('Purchase order products')}
              columns={lineColumns}
              rows={orderLines}
              rowKey={(line) => line._id}
              footer={
                /* Under the cards on a phone the totals stack, one full-width
                 * line each, so the figures line up at the inline end. */
                <div
                  className={
                    isMobile
                      ? 'flex flex-col gap-2 rounded-lg border border-border bg-card p-4'
                      : 'flex flex-wrap items-center justify-end gap-6'
                  }
                >
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="text-muted">{t('Untaxed Amount')}</span>
                    <Money sar={order.subtotalHalalas / 100} className="font-semibold text-heading" />
                  </div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="text-muted">{t('VAT Taxes')}</span>
                    <Money sar={order.taxHalalas / 100} className="font-semibold text-heading" />
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm font-bold">
                    <span className="text-heading">{t('Total')}</span>
                    <Money sar={order.totalHalalas / 100} className="font-bold text-heading" />
                  </div>
                </div>
              }
              mobileCard={(line) => (
                <>
                  <MobileCardHeader
                    title={rtl && line.descriptionAr ? line.descriptionAr : line.description}
                    trailing={
                      <Money sar={line.lineTotalHalalas / 100} className="font-bold text-heading" />
                    }
                  />
                  <MobileCardRow label={t('Product')}>
                    <span className="font-mono" dir="ltr">
                      {line.partSku ?? '—'}
                    </span>
                  </MobileCardRow>
                  <MobileCardRow label={t('Ordered qty')}>
                    <span className="font-mono" dir="ltr">
                      {line.qty}
                    </span>
                  </MobileCardRow>
                  <MobileCardRow label={t('Received')}>
                    <span className="font-mono" dir="ltr">
                      {line.receivedQty}
                    </span>
                  </MobileCardRow>
                  <MobileCardRow label={t('Unit price')}>
                    <Money sar={line.unitPriceHalalas / 100} />
                  </MobileCardRow>
                </>
              )}
            />
          )}
        </div>
      ),
    },
    {
      id: 'journal',
      tab: 'journal',
      title: t('Journal Items'),
      icon: 'BookOpen',
      span: 'full',
      children: <JournalItemsPanel kind="purchase-order" documentId={order._id} />,
    },
    {
      id: 'other',
      tab: 'other',
      title: t('Other Information'),
      icon: 'FileText',
      span: 'full',
      children: (
        <div className="flex flex-col gap-4">
          <dl className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3 md:grid-cols-3'}>
            <Fact label={t('Supplier')} value={order.supplierName} />
            <Fact label={t('Requisition')} value={order.requisitionId ?? '—'} code />
            <Fact label={t('Expected date')} value={order.expectedAt ? order.expectedAt.slice(0, 10) : '—'} code />
            <Fact label={t('Ordered on')} value={order.orderedAt ? order.orderedAt.slice(0, 10) : '—'} code />
            <Fact label={t('Approved on')} value={order.approvedAt ? order.approvedAt.slice(0, 10) : '—'} code />
            <Fact label={t('Received on')} value={order.receivedAt ? order.receivedAt.slice(0, 10) : '—'} code />
          </dl>
          <div className="flex flex-col gap-1">
            <DeliveryBranch id={order.branchId} />
            <p className="text-[11px] text-muted">
              {t(
                'The branch is the workshop the goods are delivered to. The order records the branch it belongs to; it holds no delivery address of its own.',
              )}
            </p>
          </div>
        </div>
      ),
    },
  ]

  return (
    <DetailPage
      back={{ to: '/purchase-orders', label: 'Purchase Orders' }}
      title={order.code}
      titleCode
      subtitle={order.supplierName}
      avatar={{ icon: 'ShoppingCart' }}
      status={
        <Badge background="var(--tint-blue)" color={STATUS_TONE[order.status] ?? 'var(--salis-blue)'}>
          {t(STATUS_LABEL[order.status] ?? order.status)}
        </Badge>
      }
      meta={[
        { icon: 'Building2', label: t('Supplier'), value: order.supplierName },
        { icon: 'Calendar', label: t('Expected date'), value: order.expectedAt ? order.expectedAt.slice(0, 10) : '—', code: true },
      ]}
      summary={stats}
      actions={
        mayReceiveGoods(order.status, can) ? (
          <Button onClick={() => navigate(goodsReceiptPath(order.code))}>
            <Icon name="PackageCheck" size={16} />
            {t('Receive goods')}
          </Button>
        ) : undefined
      }
      tabs={[
        { id: 'products', label: 'Products', icon: 'Package' },
        { id: 'journal', label: 'Journal Items', icon: 'BookOpen' },
        { id: 'other', label: 'Other Information', icon: 'FileText' },
      ]}
      sections={sections}
    />
  )
}

function Fact({
  label,
  value,
  code,
}: {
  label: string
  value: ReactNode
  /** Latin content — pinned LTR and monospaced. */
  code?: boolean
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd
        dir={code ? 'ltr' : undefined}
        className={code ? 'm-0 font-mono text-[13px] text-body' : 'm-0 text-[13px] text-body'}
      >
        {value}
      </dd>
    </div>
  )
}
