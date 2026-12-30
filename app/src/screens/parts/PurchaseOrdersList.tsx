import { useNavigate } from 'react-router'
import { OPEN_PURCHASE_ORDER_STATUSES } from '@contract/procurement'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Money } from '@/components/ui/Money'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Loading, ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { formatDate, todayIso } from '@/lib/formatDate'
import { RECEIVABLE_ORDER_STATUSES, goodsReceiptPath, mayReceiveGoods } from '@/screens/network/receivable'
import { storedDay, useWorkshopTimeZone } from '@/lib/workshopTimeZone'

/** All purchase orders raised against the workshop's own suppliers (BLK-004):
 *  read through the repository seam from `purchaseOrders` — the same
 *  `GET /procurement/purchase-orders` collection `Procurement.tsx` raises and
 *  receives orders against — rather than the seven fictional orders (with an
 *  invented item count and delivery date) this screen carried before.
 *
 *  The server's own status vocabulary (draft/approved/sent/receiving/
 *  received/closed) is used as-is rather than the design's unrelated one
 *  (Pending/Shipped/Cancelled, none of which the lifecycle in Procurement.tsx
 *  actually has). There is no per-line item count on this collection without
 *  a second request per order, so "Items" is dropped rather than shown as 1
 *  or guessed at; the order total is the server's own subtotal + VAT. */

type PurchaseOrder = RowOf<'purchaseOrders'>

/** Order status → chip tone (MASTER §2): receiving is under way, a received
 *  order is finished, draft and closed are neutral. */
const STATUS_TONE: Record<PurchaseOrder['status'], StatusTone> = {
  draft: 'neutral',
  approved: 'progress',
  sent: 'progress',
  receiving: 'progress',
  received: 'done',
  closed: 'neutral',
}

const STATUS_LABEL: Record<PurchaseOrder['status'], string> = {
  draft: 'Draft',
  approved: 'Approved',
  sent: 'Sent',
  receiving: 'Receiving',
  received: 'Received',
  closed: 'Closed',
}

/** Whether this order's goods are late.
 *
 *  The expected date is a calendar day and "today" is the workshop's own
 *  day, so the comparison is between days and not between instants. Only an
 *  open order (the contract's one list) can be late: a draft is not an order
 *  yet, so nobody is waiting on its goods; an order whose goods have arrived
 *  is done, and a closed one has been received on its way there. */
function isOverdue(po: PurchaseOrder, timeZone: string): boolean {
  if (!OPEN_PURCHASE_ORDER_STATUSES.includes(po.status)) return false
  const expected = storedDay(po.expectedAt)
  if (!expected) return false
  return expected < todayIso(new Date(), timeZone)
}


/** The expected date as the day it names. It is stored at UTC midnight, so it
 *  is handed to the formatter as that day: formatting the instant would show
 *  the day before to a reader west of Greenwich. */
function expectedDay(po: PurchaseOrder): string | null {
  const day = storedDay(po.expectedAt)
  return day ? `${day}T00:00:00` : null
}

export function PurchaseOrdersList() {
  const { t, language } = usePreferences()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const timeZone = useWorkshopTimeZone()
  const { data: orders = [], isLoading, isError, error, refetch } = useCollection('purchaseOrders')

  /* Raising an order is the procurement module's create. Only a role that
   * holds it may do it, so the button is not offered to a role the server
   * would refuse — and the list is where the person who holds it looks for
   * the orders they raised. */
  const mayRaise = can('procurement', 'c')
  const raiseOrder = (
    <Button size="md" onClick={() => navigate('/purchase-order')}>
      <Icon name="ShoppingCart" size={16} />
      {t('New PO')}
    </Button>
  )

  const columns: Column<PurchaseOrder>[] = [
    {
      header: 'PO Number',
      // An approved order is received on its own screen (stage 4 of the parts flow).
      cell: (po) => (
        <MonoId
          id={po.code}
          to={RECEIVABLE_ORDER_STATUSES.includes(po.status) ? goodsReceiptPath(po.code) : undefined}
        />
      ),
    },
    { header: 'Supplier', cell: (po) => po.supplierName },
    { header: 'Total', cell: (po) => <Money halalas={po.totalHalalas} className="font-medium text-heading" /> },
    { header: 'Ordered', cell: (po) => <span className="text-muted">{formatDate(po.orderedAt, language)}</span> },
    {
      header: 'Expected',
      cell: (po) => (
        <span className="flex items-center gap-2">
          <span className="text-muted">{formatDate(expectedDay(po), language)}</span>
          {isOverdue(po, timeZone) ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
        </span>
      ),
    },
    { header: 'Status', cell: (po) => <StatusChip tone={STATUS_TONE[po.status]}>{t(STATUS_LABEL[po.status])}</StatusChip> },
  ]

  if (isLoading) return <Loading label={t('Loading purchase orders...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const table = (
    <DataTable
      caption="All Purchase Orders"
      columns={columns}
      rows={orders}
      rowKey={(po) => po.id}
      /* The row opens the order: an order is a thing you go and read, not a
       * thing you read a row of. The PO number keeps its own link to the
       * goods receipt, which is the other thing you do with an order. */
      onRowClick={(po) => navigate(`/purchase-order-detail?id=${encodeURIComponent(po.id)}`)}
      empty={<p className="py-8 text-center text-sm text-muted">{t('No purchase orders found')}</p>}
      mobileCard={(po) => (
        <>
          <MobileCardHeader
            title={po.code}
            code
            trailing={<StatusChip tone={STATUS_TONE[po.status]}>{t(STATUS_LABEL[po.status])}</StatusChip>}
          />
          <MobileCardRow label={t('Supplier')} value={po.supplierName} />
          <MobileCardRow label={t('Total')}>
            <Money halalas={po.totalHalalas} />
          </MobileCardRow>
          <MobileCardRow label={t('Expected')}>
            <span className="flex items-center gap-2">
              <span>{formatDate(expectedDay(po), language)}</span>
              {isOverdue(po, timeZone) ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
            </span>
          </MobileCardRow>
          {mayReceiveGoods(po.status, can) ? (
            <Button
              variant="secondary"
              aria-label={`${t('Receive goods')} ${po.code}`}
              onClick={(event) => {
                /* The card itself opens the order. */
                event.stopPropagation()
                navigate(goodsReceiptPath(po.code))
              }}
            >
              <Icon name="PackageCheck" size={16} />
              {t('Receive goods')}
            </Button>
          ) : null}
        </>
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader
          icon="ShoppingCart"
          title={t('Purchase Orders')}
          subtitle={t('Parts procurement')}
          actions={mayRaise ? raiseOrder : undefined}
        />
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        icon="ShoppingCart"
        title={t('Purchase Orders')}
        subtitle={t('Parts procurement and supplier orders')}
        actions={mayRaise ? raiseOrder : undefined}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          { label: 'Total Orders', value: orders.length.toString(), icon: 'ShoppingCart' },
          { label: 'Approved', value: orders.filter((p) => p.status === 'approved').length.toString(), icon: 'Clock' },
          { label: 'Receiving', value: orders.filter((p) => p.status === 'receiving').length.toString(), icon: 'Truck' },
          { label: 'Received', value: orders.filter((p) => p.status === 'received').length.toString(), icon: 'PackageCheck' },
        ].map((stat) => (
          <Card key={stat.label} className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex rounded-xl p-2.5 bg-tint-blue text-salis-blue" aria-hidden>
                <Icon name={stat.icon} size={20} />
              </span>
              <div>
                <p className="text-xs text-muted">{t(stat.label)}</p>
                <p className="text-xl font-bold text-heading">{stat.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {table}
    </div>
  )
}
