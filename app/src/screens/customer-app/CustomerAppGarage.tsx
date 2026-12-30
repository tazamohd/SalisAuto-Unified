import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import { ErrorState, Loading } from '@/components/ui/States'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileList,
  MobilePageHeader,
} from '@/components/shell/MobileShell'
import { Bilingual } from '@/components/ui/Bilingual'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { AppNote } from './bits'

/** My Garage (D-CustomerApp.Garage) — the cars this customer owns.
 *
 *  The customer's own cars and nothing else: the server's `r_self` policy
 *  writes `customerId` from the principal and refuses any other row, so the
 *  list the API answers with is already the customer's. Nothing is trimmed in
 *  the browser.
 *
 *  **Where a car comes from.** `vehicles` grants `customer` `vc` — the
 *  customer adds their own car, and the server's `selfColumns` writes
 *  `customerId` from the principal, so the row is theirs by construction.
 *  The note used to say the workshop registers every car, which was not true:
 *  it refused the one action the customer may take. The destination is real —
 *  the customer portal's My Vehicles, which holds the Add Vehicle form.
 *
 *  **The car's own name is data.** `make` is what the customer or the
 *  counter typed, so it is never handed to `t()`: a car called "Active"
 *  would otherwise be renamed in Arabic, because "Active" is a status the
 *  product translates.
 *
 *  Phone: the compact title block and one card per car with its plate,
 *  mileage and last service as labelled lines — the wide row of the desktop
 *  card, laid out as a stack.
 */
export function CustomerAppGarage() {
  return (
    <CustomerOwnPortal>
      <CustomerAppGarageRecords />
    </CustomerOwnPortal>
  )
}

function CustomerAppGarageRecords() {
  const { t } = usePreferences()
  const { data: vehicles = [], isLoading, isError, error, refetch } = useCollection('vehicles')
  const isMobile = useIsMobile()

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        <MobilePageHeader icon="Car" title="My Garage" />
        {vehicles.length === 0 ? (
          <EmptyState
            icon="Car"
            title={t('No vehicles yet')}
            description={t('Add your car once, and every booking starts from it.')}
          />
        ) : (
          <MobileList>
            {vehicles.map((vehicle) => (
              <MobileCard key={vehicle.plate}>
                <MobileCardHeader
                  title={vehicle.make}
                  trailing={
                    vehicle.status === 'service' ? (
                      <StatusChip tone="progress">{t('In Service')}</StatusChip>
                    ) : undefined
                  }
                />
                <MobileCardRow label="Plate" value={<span dir="ltr">{vehicle.plate}</span>} />
                {vehicle.mileage ? (
                  <MobileCardRow
                    label="Mileage"
                    value={<span dir="ltr" className="font-mono">{vehicle.mileage}</span>}
                  />
                ) : null}
                <MobileCardRow label="Last Service" value={vehicle.last} />
              </MobileCard>
            ))}
          </MobileList>
        )}
        <AppNote>
          <span className="flex flex-wrap items-center gap-1.5">
            {t('Add a car in My Vehicles and it appears here.')}
            <Link to="/customer-portal/vehicles" className="font-semibold text-link underline">
              {t('My Vehicles')}
            </Link>
          </span>
        </AppNote>
      </div>
    )
  }

  return (
    <>
      <Bilingual en="My Garage" as="h2" className="block" />
      {vehicles.length === 0 ? (
        <EmptyState
          icon="Car"
          title={t('No vehicles yet')}
          description={t('Add your car once, and every booking starts from it.')}
        />
      ) : null}
      {vehicles.map((vehicle) => (
        <Card key={vehicle.plate} dense className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
              <Icon name="Car" size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-sm font-semibold text-heading">{vehicle.make}</p>
              <p className="m-0 mt-1">
                <PlateTag plate={vehicle.plate} />
              </p>
            </div>
            {vehicle.status === 'service' ? <StatusChip tone="progress">{t('In Service')}</StatusChip> : null}
          </div>
          <div className="flex items-center justify-between border-t border-border pt-2 text-xs text-muted">
            <span dir="ltr" className="font-mono">
              {vehicle.mileage}
            </span>
            <span>
              {t('Last Service')}: {t(vehicle.last)}
            </span>
          </div>
        </Card>
      ))}
      <AppNote>
        <span className="flex flex-wrap items-center gap-1.5">
          {t('Add a car in My Vehicles and it appears here.')}
          <Link to="/customer-portal/vehicles" className="font-semibold text-link underline">
            {t('My Vehicles')}
          </Link>
        </span>
      </AppNote>
    </>
  )
}
