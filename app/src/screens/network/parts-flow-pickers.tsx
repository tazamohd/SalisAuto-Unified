import { useState } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePagedCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What the two parts-flow record screens show when they are opened with no
 *  record in hand, on their static routes (`/goods-receipt`, `/part-detail`).
 *
 *  The record screens address one purchase order or one part by `?po=` /
 *  `?id=`, the way `/claims/detail` addresses a claim. With nothing in the
 *  query there is no record to read, so these list the real ones to choose
 *  from — never a first record picked for the user, and nothing invented. */

const ROW_CLASS =
  'flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3 no-underline ' +
  'hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

const PAGE = 25

const STATUS_LABEL: Record<(typeof RECEIVABLE)[number], string> = {
  approved: 'Approved',
  sent: 'Sent',
  receiving: 'Receiving',
  received: 'Received',
}

/** The purchase orders a receipt can be booked against: approved, sent,
 *  receiving or received — the statuses the receiving route accepts. */
const RECEIVABLE = ['approved', 'sent', 'receiving', 'received'] as const

export function PurchaseOrderPicker() {
  const { t } = usePreferences()
  const [search, setSearch] = useState('')
  const orders = usePagedCollection('purchaseOrders', {
    page: 1,
    pageSize: PAGE,
    sort: 'orderedAt:desc',
    ...(search.trim() ? { q: search.trim() } : {}),
  })
  const rows = (orders.data?.rows ?? []).filter((order) => (RECEIVABLE as readonly string[]).includes(order.status))

  return (
    <Card padded className="flex flex-col gap-4">
      <h2 className="m-0 font-display text-xl font-bold text-heading">{t('Choose a purchase order to receive')}</h2>
      <Search value={search} onChange={setSearch} placeholder={t('Search purchase orders')} />
      {orders.isLoading ? (
        <Loading label="Loading purchase orders" />
      ) : orders.isError ? (
        <ErrorState title={t("Couldn't load the purchase orders")} onRetry={() => void orders.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="PackageCheck"
          title="No purchase orders to receive"
          description="Approved purchase orders appear here to receive against."
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Purchase orders')}>
          {rows.map((order) => (
            <li key={order.id}>
              <Link to={`/goods-receipt?po=${encodeURIComponent(order.code)}`} className={ROW_CLASS}>
                <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <MonoId id={order.code} />
                  <span className="font-semibold text-heading">{order.supplierName}</span>
                  <StatusChip tone="progress">{t(STATUS_LABEL[order.status as (typeof RECEIVABLE)[number]])}</StatusChip>
                </span>
                <Money halalas={order.totalHalalas} className="text-sm font-semibold text-heading" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function PartPicker() {
  const { t } = usePreferences()
  const [search, setSearch] = useState('')
  const parts = usePagedCollection('parts', {
    page: 1,
    pageSize: PAGE,
    ...(search.trim() ? { q: search.trim() } : {}),
  })
  const rows = parts.data?.rows ?? []

  return (
    <Card padded className="flex flex-col gap-4">
      <h2 className="m-0 font-display text-xl font-bold text-heading">{t('Choose a part')}</h2>
      <Search value={search} onChange={setSearch} placeholder={t('Search parts')} />
      {parts.isLoading ? (
        <Loading label="Loading the part" />
      ) : parts.isError ? (
        <ErrorState title={t("Couldn't load the parts")} onRetry={() => void parts.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="Package" title="No parts to show" description="Parts in your inventory appear here to open." />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Parts')}>
          {rows.map((part) => (
            <li key={part._id ?? part.sku}>
              <Link to={`/part-detail?id=${encodeURIComponent(part.sku)}`} className={ROW_CLASS}>
                <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <MonoId id={part.sku} />
                  <span className="font-semibold text-heading">{part.name}</span>
                </span>
                <span dir="ltr" className="font-mono text-sm text-muted">{part.stock}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
