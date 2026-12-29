import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { VehicleRegisterFigures, VehicleRegisterView, VehicleStatus } from '@contract'
import { vehicleRegisterApi, type RegisterVehicle } from '@/data/repository/apis-vehicle-register'
import { formatCount, registerKey, useFixtureCount, useRegisterList } from './register-list'

/** Where the Vehicles list gets its rows and figures.
 *
 *  With a server: `GET /vehicle-register`, which says of each vehicle whether
 *  it is in the shop, when it last came, what is due and which paper is ending,
 *  and narrows by any of them over every row. In the demo build: the `vehicles`
 *  fixtures, which hold only a status, so that is what it narrows by. */

export type VehicleView = VehicleRegisterView | Extract<VehicleStatus, 'service' | 'active'>

const LIVE = vehicleRegisterApi !== null

/** The chips of this build, in the board's order. «Inactive» is not on the
 *  board; without it a retired car could not be found among the rest. */
export const VIEWS: readonly [VehicleView, string][] = LIVE
  ? [
      ['all', 'All'],
      ['shop', 'In shop'],
      ['due', 'Service due'],
      ['papers', 'Docs expiring'],
      ['fleet', 'Fleet'],
      ['ownerless', 'No owner on record'],
      ['inactive', 'Inactive'],
    ]
  : [
      ['all', 'All'],
      ['service', 'In Service'],
      ['active', 'Active'],
      ['inactive', 'Inactive'],
    ]

export function useVehiclesList(view: VehicleView) {
  const filter = useMemo(() => (view === 'all' ? undefined : { status: view }), [view])
  return useRegisterList<VehicleView, RegisterVehicle>(
    'vehicles',
    view,
    /* `VIEWS` offers only the register's own views when there is a server. */
    vehicleRegisterApi ? (query) => vehicleRegisterApi!.list({ ...query, view: query.view as VehicleRegisterView }) : null,
    filter,
  )
}

export interface VehicleFigures {
  /** How many vehicles each view holds, or null while unknown or not for this
   *  person to see. */
  counts: Partial<Record<VehicleView, string | null>>
  /** The server's figures; null in the demo build and until they arrive. */
  live: VehicleRegisterFigures | null
  /** The figures could not be read. */
  failed: boolean
}

export function useVehicleFigures(): VehicleFigures {
  const figures = useQuery({
    queryKey: [...registerKey('vehicles'), 'figures'],
    queryFn: () => vehicleRegisterApi!.figures(),
    enabled: LIVE,
  })
  const all = useFixtureCount('vehicles', !LIVE)
  const service = useFixtureCount('vehicles', !LIVE, { status: 'service' })
  const active = useFixtureCount('vehicles', !LIVE, { status: 'active' })
  const inactive = useFixtureCount('vehicles', !LIVE, { status: 'inactive' })
  if (!LIVE) return { counts: { all, service, active, inactive }, live: null, failed: false }

  const live = figures.data ?? null
  const count = (value: number | null | undefined) => (value == null ? null : formatCount(value))
  return {
    counts: {
      all: count(live?.vehicles),
      shop: count(live?.inShop),
      due: count(live?.serviceDue),
      papers: count(live?.papersExpiring),
      fleet: count(live?.fleet),
      ownerless: count(live?.ownerless),
      inactive: count(live?.inactive),
    },
    live,
    failed: figures.isError,
  }
}
