import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { mobilityReports } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { TOWING_SUMMARY_KEY, TOW_REQUEST_QUERY, TowRequestModal, TowRequestsTable, TowingFigures } from '../fleet/TowingShared'

/** Towing Assistance (BLK-013 wave 2, pack AD).
 *
 *  Was an honest `GapCard`. It is now the roadside-request desk over the
 *  `towRequests` collection (`/towing/requests`): take a call, record where
 *  the car is (as the caller describes it — no GPS is recorded) and which
 *  branch it is going to, dispatch an operator from the directory, and move
 *  the request along as the operator reports. The figures come from `GET
 *  /towing/summary`, computed on the server from recorded status changes; no
 *  ETA is recorded, so none is shown. Towing Services reads the same register
 *  and also keeps the operator directory. */
export function TowingAssistance() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [creating, setCreating] = useState(false)
  const requests = useCollection('towRequests', TOW_REQUEST_QUERY)
  const summary = useQuery({
    queryKey: TOWING_SUMMARY_KEY,
    queryFn: () => mobilityReports!.towingSummary(),
    enabled: mobilityReports !== null,
  })

  const newButton = can('appointments', 'c') ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New Request')}
    </Button>
  ) : null
  const modal = creating ? <TowRequestModal open onClose={() => setCreating(false)} /> : null

  if (requests.isError) {
    return (
      <Card className="p-6">
        <ErrorState description={requests.error?.message} onRetry={() => void requests.refetch()} />
      </Card>
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Truck" title={t('Towing Assistance')} subtitle={t('Roadside recovery requests and dispatch')} />
        {newButton}
        {modal}
        <TowingFigures variant="assistance" summary={summary} />
        <TowRequestsTable requests={requests} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="Truck" title={t('Towing Assistance')} subtitle={t('Roadside recovery requests and dispatch')} />
        {newButton}
      </div>
      {modal}
      <TowingFigures variant="assistance" summary={summary} />
      <TowRequestsTable requests={requests} />
    </div>
  )
}
