import { usePreferences } from '@/providers/PreferencesProvider'
import { GapCard } from '@/components/ui/GapCard'
import { SourceNote } from '@/screens/portals/purchase/insights'
import { PredictivePage } from './predictive-kit'

/** Routing Optimizer (BLK-013 wave 2, pack AJ; feature-map 018) — an honest
 *  gap, on purpose.
 *
 *  Planning routes needs stops with locations. Nothing in this system records
 *  one: there is no towing or mobile-service job with an address or
 *  coordinates, `vehicles` and `customers` carry no location, and no geocoding
 *  or maps service is integrated to turn an address into a point or a pair of
 *  points into a road distance. The kit's tiles ("Routes Planned", "Distance
 *  Saved 0 km") read as measurements of work that was never done, so they are
 *  replaced by this statement of what is missing. */
export function RoutingOptimizer() {
  const { t } = usePreferences()
  return (
    <PredictivePage icon="Route" title="Routing Optimizer" subtitle="Efficient routes for mobile service and vehicle collection">
      <SourceNote>
        {t('No route can be planned: no towing or mobile-service job records a location, vehicles and customers carry no address, and no geocoding or maps service is connected to measure distance between stops. Nothing is estimated in their place.')}
      </SourceNote>
      <GapCard icon="Route" collection="routes" />
    </PredictivePage>
  )
}
