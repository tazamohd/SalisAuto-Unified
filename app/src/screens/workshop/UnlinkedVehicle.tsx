import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { isOwnWorkScope } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { JobRow } from './stages'

/** The address parameter that opens the job card on its edit form. */
export const EDIT_PARAM = 'edit'

/** A job card tied to no vehicle in the register (audit W11): its work is in no
 *  car's history. The demo rows carry no link at all, so nothing is claimed
 *  about them, and a cancelled card has nothing left to link. */
export const isUnlinked = (job: JobRow): boolean => job.vehicleId === null && job.st !== 'cancelled'

/** Whether this person may link a card: `jobcards:e`, and not a technician, who
 *  works on a card and cannot change its details. */
export function useMayLinkVehicle(): boolean {
  const { can, roleMeta } = useSession()
  return can('jobcards', 'e') && !isOwnWorkScope(roleMeta.scope)
}

/** The mark on the job cards list, with the way to fix it. */
export function UnlinkedMark({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const mayLink = useMayLinkVehicle()
  if (!isUnlinked(job)) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <StatusChip tone="attention">{t('No vehicle linked')}</StatusChip>
      {mayLink ? (
        <Link
          to={`/job-card-detail?id=${encodeURIComponent(job.id)}&${EDIT_PARAM}=1`}
          aria-label={`${t('Link vehicle')} ${job.id}`}
          onClick={(event) => event.stopPropagation()}
          className="inline-flex min-h-11 items-center rounded-sm text-xs font-semibold text-link no-underline hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
        >
          {t('Link vehicle')}
        </Link>
      ) : null}
    </span>
  )
}

/** The same on the job card itself, under whatever else the card has to say. */
export function UnlinkedNotice({ job, onLink, children }: { job: JobRow; onLink: () => void; children?: ReactNode }) {
  const { t } = usePreferences()
  const mayLink = useMayLinkVehicle()
  return (
    <>
      {children}
      {isUnlinked(job) ? (
        <Card tint="orange" role="status" className="flex flex-wrap items-center gap-3 p-4">
          <Icon name="AlertTriangle" size={18} className="flex-shrink-0 text-orange-ink" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="m-0 font-semibold text-orange-ink">{t('No vehicle linked')}</p>
            <p className="m-0 text-body">{t('This job card is not in any vehicle’s history until it is linked to a vehicle in the register.')}</p>
          </div>
          {mayLink ? (
            <Button variant="secondary" size="md" icon="Car" onClick={onLink}>
              {t('Link vehicle')}
            </Button>
          ) : null}
        </Card>
      ) : null}
    </>
  )
}
