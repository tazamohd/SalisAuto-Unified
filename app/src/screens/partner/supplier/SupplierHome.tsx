import { KpiCard } from '@/components/ui/KpiCard'
import { Card, CardHeader } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { PartnerEmpty, PartnerLoading, PartnerState } from '@/components/partner/PartnerStates'
import { usePreferences } from '@/providers/PreferencesProvider'
import { SupplierBoundary, useSupplierGrants, useSupplierQuery } from './shared'

/** The supplier's board - SUPHome, shown on `/partner` above the foundation's
 *  organisation and link panels (registered in `kind-homes.ts`).
 *
 *  Four things that need doing, then four measures of how the supplier is
 *  doing. Every number is read from the server; a measure with nothing behind
 *  it yet is shown as a dash rather than as zero, because «no answered
 *  requests» is not «answered instantly». The board's «win rate» is not
 *  here: the workshop's choice between quotations is not recorded on this
 *  side of the link, so there is no honest figure to show. */

export function SupplierHome() {
  const { t } = usePreferences()
  const { isDriver } = useSupplierGrants()
  const query = useSupplierQuery((api) => api.overview(), 'overview', !isDriver)

  if (isDriver) {
    return (
      <Card padded>
        <PartnerState
          icon="Truck"
          title={t('Your deliveries')}
          description={t('See the orders assigned to you and record each delivery.')}
          action={{ label: t('Open deliveries'), to: '/partner/supplier/delivery' }}
        />
      </Card>
    )
  }

  return (
    <SupplierBoundary query={query} loading={<PartnerLoading />}>
      {(o) => {
        const nothingYet = o.linkedWorkshops === 0
        return (
          <div className="flex flex-col gap-6">
            {nothingYet ? (
              <Card padded>
                <PartnerEmpty
                  icon="Building2"
                  title={t('No workshops are linked to you yet')}
                  description={t('Requests and orders arrive once a workshop links with you and adds you as a vendor.')}
                />
              </Card>
            ) : null}

            <section aria-label={t('To do')} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                label={t('Price requests')}
                labelEn="Price requests"
                value={o.openRequests}
                tone={o.urgentRequests > 0 ? 'attention' : 'default'}
                context={o.urgentRequests > 0 ? `${o.urgentRequests} ${t('urgent')}` : t('Waiting for a price')}
                icon="Package"
                to="/partner/supplier/requests"
              />
              <KpiCard
                label={t('Orders to confirm')}
                labelEn="Orders to confirm"
                value={o.ordersToConfirm}
                tone={o.ordersToConfirm > 0 ? 'attention' : 'default'}
                icon="ClipboardList"
                to="/partner/supplier/orders"
              />
              <KpiCard
                label={t('To deliver')}
                labelEn="To deliver"
                value={o.ordersToDeliver}
                icon="Truck"
                to="/partner/supplier/delivery"
              />
              <KpiCard
                label={t('Owed to you')}
                labelEn="Owed to you"
                value={<Money halalas={o.receivablesHalalas} />}
                tone={o.overdueHalalas > 0 ? 'attention' : 'default'}
                context={o.overdueHalalas > 0 ? t('Some of it is overdue') : undefined}
                icon="Receipt"
                to="/partner/supplier/finance"
              />
            </section>

            <Card padded className="flex flex-col gap-4">
              <CardHeader icon="TrendingUp" title={t('This month')} />
              <section aria-label={t('Measures')} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard label={t('Sales this month')} labelEn="Sales this month" value={<Money halalas={o.salesThisMonthHalalas} />} icon="Wallet" />
                <KpiCard
                  label={t('Average reply time')}
                  labelEn="Average reply time"
                  value={o.averageResponseMinutes === null ? '—' : `${o.averageResponseMinutes} ${t('min')}`}
                  icon="Clock"
                />
                <KpiCard
                  label={t('Delivered on time')}
                  labelEn="Delivered on time"
                  value={o.onTimeDeliveryPercent === null ? '—' : `${o.onTimeDeliveryPercent}%`}
                  icon="CheckCircle"
                />
                <KpiCard
                  label={t('Stock to watch')}
                  labelEn="Stock to watch"
                  value={o.lowStockItems + o.outOfStockItems}
                  tone={o.lowStockItems + o.outOfStockItems > 0 ? 'attention' : 'default'}
                  context={`${o.outOfStockItems} ${t('out of stock')}`}
                  icon="Store"
                  to="/partner/supplier/catalog"
                />
              </section>
            </Card>
          </div>
        )
      }}
    </SupplierBoundary>
  )
}
