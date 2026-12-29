// Design: project/workshop-flow/FleetPlan.dc.html
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { isLive } from '@/data/repository'
import { useCollection, useRecord } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { FleetBulkMaintenance } from './FleetBulkMaintenance'
import { fleetCustomersQuery, fleetHref, joinFleetVehicles, useFleetRef, type FleetRow } from './fleet-account'
import { rowId } from './writes'

/** «صيانة جماعية · Bulk maintenance» — one fleet's planned visit, at
 *  `/fleet-plan?id=`, drawn to `FleetPlan{,.Mobile}.dc.html` and reached from
 *  the fleet account's «Plan maintenance».
 *
 *  Desktop: breadcrumb back to the fleet, title, then `FleetBulkMaintenance`'s
 *  two columns. Phone: the shell's app bar titled «Bulk maintenance» with the
 *  fleet's name as its caption, `PhoneBoard`'s `h1` over the content, and a
 *  `BottomActionBar` holding the booking action.
 *
 *  PLAN.md filed this board as class D ("nothing books several vehicles into
 *  one day against bay capacity"). Half of that was already wrong: the bulk
 *  booking existed as the fleet contract's second tab. The other half holds —
 *  there is no per-day bay capacity and no per-vehicle duration — and
 *  `FleetBulkMaintenance` says what it does instead. */
export function FleetPlan() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const ref = useFleetRef()

  const fleets = useRecord('fleets', ref, { naturalKey: (row) => row.name, orFirst: !isLive })
  const fleet = fleets.data as FleetRow | undefined
  const fleetId = fleet ? rowId(fleet) : undefined
  /* The fleet → vehicles hop (`joinFleetVehicles`), read once the id is known. */
  const fleetCustomers = useCollection('customers', fleetCustomersQuery(fleetId), { enabled: Boolean(fleetId) })
  const allVehicles = useCollection('vehicles', undefined, { enabled: Boolean(fleetId) })

  const title = t('Bulk maintenance')
  const accountHref = fleet ? fleetHref('account', fleet) : '/fleet-management'

  const mobileFrame = (content: ReactNode, action?: ReactNode) => (
    <PhoneBoard title="Bulk maintenance" subtitle={fleet?.name} actionBar={action}>
      {content}
    </PhoneBoard>
  )

  const desktopFrame = (content: ReactNode) => (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-[13px] text-muted">
        <Link to={accountHref} className="text-muted no-underline hover:text-salis-blue">
          {fleet?.name ?? t('Fleet Management')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="text-body">
          {title}
        </span>
      </nav>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{title}</h1>
        {fleet ? <span className="text-[15px] text-muted">{fleet.name}</span> : null}
      </div>
      {content}
    </div>
  )

  const frame = (content: ReactNode) => (isMobile ? mobileFrame(content) : desktopFrame(content))

  if (fleets.isLoading) return frame(<Card className="p-6"><Loading label={t('Loading...')} /></Card>)

  if (fleets.isError) {
    return frame(
      <Card className="p-6">
        <ErrorState description={fleets.error?.message} onRetry={() => void fleets.refetch()} />
      </Card>,
    )
  }

  if (!fleet) {
    return frame(
      <Card className="p-6">
        <EmptyState
          icon="Search"
          title={ref ? 'Fleet not found' : 'No fleet chosen'}
          description="Open bulk maintenance from a fleet account, so it knows which fleet to plan."
          action={
            <Link to="/fleet-management" className="text-sm font-semibold text-salis-blue no-underline">
              {t('Fleet Management')}
            </Link>
          }
        />
      </Card>,
    )
  }

  const bulk = (
    <FleetBulkMaintenance
      vehicles={joinFleetVehicles(fleetCustomers.data, allVehicles.data)}
      loading={Boolean(fleetId) && (fleetCustomers.isLoading || allVehicles.isLoading)}
      canBook={can('appointments', 'c')}
      accountHref={accountHref}
      frame={isMobile ? mobileFrame : undefined}
    />
  )

  return isMobile ? bulk : desktopFrame(bulk)
}
