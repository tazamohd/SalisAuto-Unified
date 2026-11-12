import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { FilterChips } from '@/components/ui/Tabs'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import {
  workshopSupplierApi,
  type WorkshopDeliveryFilter,
  type WorkshopDeliveryView,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AccessGate, StageChip, useDay, useFailureText, useSupplierName, useWhen } from './shared'

/** Supplier deliveries · تتبّع توصيل الموردين.
 *
 *  Every sent purchase order whose supplier is a SALIS partner, with where the
 *  supplier has got to: awaiting an answer, confirmed, on the road, delivered
 *  (with the receiver's name as proof) or declined. Read from
 *  `GET /procurement/supplier-deliveries`; the supplier's record never changes
 *  the order's own status, so receiving goods stays a decision of this
 *  workshop. */
export function WorkshopSupplierDeliveries() {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const nameOf = useSupplierName()
  const day = useDay()
  const when = useWhen()
  const failureText = useFailureText()
  const [filter, setFilter] = useState<WorkshopDeliveryFilter>('all')
  useMobileAppBar({ title: t('Supplier deliveries') })
  const query = useQuery({
    queryKey: ['workshop-supplier-deliveries', filter],
    queryFn: () => workshopSupplierApi!.deliveries(filter),
    enabled: Boolean(workshopSupplierApi) && can('procurement', 'v'),
  })

  const data = query.data
  const open = (row: WorkshopDeliveryView) => navigate(`/supplier-delivery?po=${encodeURIComponent(row.purchaseOrderCode)}`)

  const columns: Column<WorkshopDeliveryView>[] = [
    {
      header: 'Purchase order',
      kind: 'id',
      cell: (d) => d.purchaseOrderCode,
      to: (d) => `/supplier-delivery?po=${encodeURIComponent(d.purchaseOrderCode)}`,
    },
    { header: 'Supplier', cell: (d) => nameOf(d) },
    { header: 'Status', cell: (d) => <StageChip stage={d.stage} /> },
    { header: 'Expected', sortKey: 'expected', sortValue: (d) => d.expectedAt ?? '', cell: (d) => day(d.etaAt ?? d.expectedAt) },
    { header: 'Delivered', cell: (d) => when(d.deliveredAt) },
    { header: 'Total', kind: 'money', sortKey: 'total', sortValue: (d) => d.totalHalalas, cell: (d) => <Money halalas={d.totalHalalas} /> },
  ]

  return (
    <>
      <PageHeader title="Supplier deliveries" titleEn="Supplier deliveries" subtitle="Where each order sent to a partner supplier has got to" />
      <AccessGate api={workshopSupplierApi} allowed={can('procurement', 'v')}>
        {query.isLoading ? (
          <Card>
            <Loading label={t('Loading the supplier deliveries…')} />
          </Card>
        ) : query.isError ? (
          <Card padded>
            <ErrorState title={t("Couldn't load the supplier deliveries")} description={failureText(query.error)} onRetry={() => void query.refetch()} />
          </Card>
        ) : data ? (
          <>
            <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
              <KpiCard
                label={t('Awaiting supplier')}
                labelEn="Awaiting supplier"
                value={data.counts.awaiting}
                context={t('Sent, not yet answered')}
                tone={data.counts.awaiting > 0 ? 'attention' : 'default'}
              />
              <KpiCard label={t('Confirmed')} labelEn="Confirmed" value={data.counts.confirmed} context={t('Supplier will deliver')} />
              <KpiCard label={t('On the road')} labelEn="On the road" value={data.counts.on_the_road} context={t('Handed to a driver')} />
              <KpiCard label={t('Delivered')} labelEn="Delivered" value={data.counts.delivered} context={t('With proof of delivery')} />
            </div>
            <Card padded className="flex flex-col gap-4">
              <FilterChips
                label="Filter deliveries"
                value={filter}
                onChange={(id) => setFilter(id as WorkshopDeliveryFilter)}
                options={[
                  { id: 'all', label: 'All', count: data.counts.all },
                  { id: 'awaiting', label: 'Awaiting supplier', count: data.counts.awaiting },
                  { id: 'confirmed', label: 'Confirmed', count: data.counts.confirmed },
                  { id: 'on_the_road', label: 'On the road', count: data.counts.on_the_road },
                  { id: 'delivered', label: 'Delivered', count: data.counts.delivered },
                  { id: 'declined', label: 'Declined by supplier', count: data.counts.declined },
                ]}
              />
              <DataTable
                caption="Purchase orders sent to partner suppliers"
                columns={columns}
                rows={data.deliveries}
                rowKey={(d) => d.purchaseOrderId}
                onRowClick={open}
                minWidth={820}
                empty={
                  <EmptyState
                    icon="Truck"
                    title="No supplier deliveries"
                    description="Orders you send to a partner supplier appear here with their delivery progress."
                  />
                }
                mobileCard={(d) => (
                  <>
                    <MobileCardHeader title={d.purchaseOrderCode} trailing={<StageChip stage={d.stage} />} />
                    <MobileCardRow label="Supplier">{nameOf(d)}</MobileCardRow>
                    <MobileCardRow label="Expected">{day(d.etaAt ?? d.expectedAt)}</MobileCardRow>
                    <MobileCardRow label="Total">
                      <Money halalas={d.totalHalalas} />
                    </MobileCardRow>
                  </>
                )}
              />
            </Card>
          </>
        ) : null}
      </AccessGate>
    </>
  )
}
