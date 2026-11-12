import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { BackLink } from '@/components/ui/BackLink'
import { Card, CardHeader } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { workshopSupplierApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { DeliveryTimeline } from './DeliveryPanel'
import { AccessGate, StageChip, useDay, useFailureText, useSupplierName } from './shared'

/** One order's delivery · توصيل طلب الشراء.
 *
 *  The supplier's progress on a single purchase order as dated steps, with the
 *  proof of delivery once the goods are handed over, and the ways on: receive
 *  the goods, open the supplier's invoice. Opened as `/supplier-delivery?po=PO-0001`
 *  from the deliveries list; read from `GET /procurement/purchase-orders/:id/fulfilment`. */
export function WorkshopSupplierDelivery() {
  const { t } = usePreferences()
  const { can } = useSession()
  const nameOf = useSupplierName()
  const day = useDay()
  const failureText = useFailureText()
  const [params] = useSearchParams()
  const poRef = params.get('po') ?? ''
  useMobileAppBar({ title: t('Supplier delivery') })
  const query = useQuery({
    queryKey: ['workshop-supplier-fulfilment', poRef],
    queryFn: () => workshopSupplierApi!.fulfilment(poRef),
    enabled: Boolean(workshopSupplierApi) && Boolean(poRef) && can('procurement', 'v'),
  })

  const data = query.data
  return (
    <>
      <BackLink to="/supplier-deliveries" label="Back to supplier deliveries" />
      <PageHeader title="Supplier delivery" titleEn="Supplier delivery" subtitle={poRef || undefined} />
      {!poRef ? (
        <Card padded>
          <EmptyState icon="Truck" title="Choose a purchase order" description="Open this screen from the supplier deliveries list." />
        </Card>
      ) : (
        <AccessGate api={workshopSupplierApi} allowed={can('procurement', 'v')}>
          {query.isLoading ? (
            <Card>
              <Loading label={t('Loading the delivery…')} />
            </Card>
          ) : query.isError ? (
            <Card padded>
              <ErrorState title={t("Couldn't load the delivery")} description={failureText(query.error)} onRetry={() => void query.refetch()} />
            </Card>
          ) : data ? (
            data.delivery ? (
              <div className="flex flex-wrap gap-6">
                <Card padded className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
                  <CardHeader icon="Truck" title={<Bilingual en="Delivery progress" inline />} />
                  <DeliveryTimeline delivery={data.delivery} />
                </Card>
                <Card padded className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
                  <CardHeader icon="FileText" title={<Bilingual en="The order" inline />} />
                  <dl className="m-0 flex flex-col gap-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">{t('Purchase order')}</dt>
                      <dd className="m-0"><MonoId id={data.delivery.purchaseOrderCode} /></dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">{t('Supplier')}</dt>
                      <dd className="m-0 font-semibold text-heading">{nameOf(data.delivery)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">{t('Status')}</dt>
                      <dd className="m-0"><StageChip stage={data.delivery.stage} /></dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">{t('Expected')}</dt>
                      <dd className="m-0">{day(data.delivery.etaAt ?? data.delivery.expectedAt)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-border pt-2">
                      <dt className="font-semibold text-heading">{t('Total')}</dt>
                      <dd className="m-0"><Money halalas={data.delivery.totalHalalas} className="font-semibold text-heading" /></dd>
                    </div>
                  </dl>
                  <div className="flex flex-col gap-1 text-sm font-semibold">
                    <Link to={`/goods-receipt/${encodeURIComponent(data.delivery.purchaseOrderCode)}`}>{t('Receive the goods')}</Link>
                    {data.delivery.invoiceId ? (
                      <Link to={`/supplier-invoice?id=${encodeURIComponent(data.delivery.invoiceId)}`}>{t('Open the supplier invoice')}</Link>
                    ) : null}
                  </div>
                </Card>
              </div>
            ) : (
              <Card padded>
                <EmptyState
                  icon="Truck"
                  title="No supplier record"
                  description="This order does not go to a partner supplier, so there is no delivery to follow."
                />
              </Card>
            )
          ) : null}
        </AccessGate>
      )}
    </>
  )
}
