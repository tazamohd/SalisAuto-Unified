import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { FilterChips } from '@/components/ui/Tabs'
import { Card } from '@/components/ui/Card'
import { useOnline } from '@/components/ui/OfflineBanner'
import { EmptyState, ErrorState, PermissionDenied } from '@/components/ui/States'
import { fleetWorkshop, RepositoryError } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Shared parts of the workshop's fleet screens: the three lists, the customer
 *  account panel and the estimate panel.
 *
 *  Every read goes through `fleetWorkshop` (`/partner-fleet/**`), live only.
 *  Each read lives under one key root so a write on any of these screens
 *  refreshes all of them. */

export const FLEET_KEY = ['workshop-fleet'] as const

/** Routes of the three lists; the panels link to them. */
export const FLEET_ROUTES = {
  accounts: '/fleet-accounts',
  requests: '/fleet-requests',
  approvals: '/fleet-approvals',
} as const

/** One live read of the workshop's fleet data. Never retries a refusal: a 403
 *  or a dropped connection is an answer the screen explains, and a retry loop
 *  would only delay the explanation. */
export function useFleetRead<T>(name: string, read: () => Promise<T>, enabled = true): UseQueryResult<T, RepositoryError> {
  return useQuery<T, RepositoryError>({
    queryKey: [...FLEET_KEY, name],
    queryFn: read,
    enabled: Boolean(fleetWorkshop) && enabled,
    retry: false,
  })
}

export type ReadFailureKind = 'offline' | 'permission' | 'other'

export function failureKind(error: unknown): ReadFailureKind {
  if (error instanceof RepositoryError) {
    if (error.code === 'network' || error.status === 0) return 'offline'
    if (error.code === 'forbidden') return 'permission'
  }
  return 'other'
}

/** The refusals `workshop-routes.ts` words in English and the screens show
 *  through `t()` (`useFleetErrorText` below). Listed here, as written there, so
 *  each has a source in the app and its Arabic entry is not an orphan: the
 *  server's text is the key, and a change to either side must change both. */
export const FLEET_SERVER_REFUSALS = [
  'This request has already been answered or withdrawn.',
  'Tie a customer account to this fleet before sending it an estimate.',
  'This fleet is no longer linked to your workshop.',
  "That estimate is not for this fleet's customer account.",
  'Only an estimate that has been sent to the customer can go to the fleet for approval.',
  'That customer does not belong to that fleet account.',
  'Only a fleet partner can be tied to a customer account.',
] as const

/** The message a refused action carries, in the reader's language. */
export function useFleetErrorText(): (error: unknown) => string {
  const { language, t } = usePreferences()
  return (error) => {
    if (error instanceof RepositoryError) {
      if (error.code === 'network' || error.status === 0) return t('The server could not be reached. Nothing was saved.')
      if (error.code === 'unauthenticated') return t('Your session has ended. Sign in and try again.')
      return error.messages?.[language === 'ar' ? 'ar' : 'en'] ?? t(error.message)
    }
    return t('Something went wrong. Nothing was saved.')
  }
}

/** Why a list cannot be read at all, before any request is made: there is no
 *  live API behind this build, or the role lacks the module the read needs (the
 *  server would refuse it anyway). Null means go ahead and read. */
export function fleetReadBlock(permitted: boolean): 'live' | 'permission' | null {
  if (!fleetWorkshop) return 'live'
  return permitted ? null : 'permission'
}

export function FleetNotLive() {
  return (
    <Card className="p-6">
      <EmptyState
        icon="Link"
        title="This needs the live API"
        description="Fleet accounts, requests and approvals are records the fleets share with your workshop. Connect a live server to see them."
      />
    </Card>
  )
}

export function FleetNoPermission({ note }: { note?: string }) {
  const { t } = usePreferences()
  return (
    <Card className="p-6">
      <PermissionDenied
        title={t('Your role cannot open this')}
        description={note ?? t('Ask the owner or a manager to give you access to fleet partners.')}
      />
    </Card>
  )
}

/** A failed read: offline, refused for the role, or a plain error, each with
 *  its own wording and (but for a refusal) a retry. */
export function FleetReadFailure({ error, onRetry, note }: { error: unknown; onRetry: () => void; note?: string }) {
  const { t } = usePreferences()
  const online = useOnline()
  const kind = failureKind(error)
  if (kind === 'permission') return <FleetNoPermission note={note} />
  const offline = kind === 'offline' || !online
  return (
    <Card className="p-6">
      <ErrorState
        title={offline ? t('You are offline') : undefined}
        description={
          offline
            ? t('Fleet data needs a connection. It will load when you are back online.')
            : error instanceof Error
              ? error.message
              : undefined
        }
        onRetry={onRetry}
      />
    </Card>
  )
}

/** The note shown beside a write that cannot be made right now, so the reason
 *  is on screen and not only in a tooltip. Null when nothing blocks it. */
export function writeBlock(opts: { allowed: boolean; online: boolean; t: (s: string) => string }): string | null {
  if (!fleetWorkshop) return opts.t('This needs the live API')
  if (!opts.allowed) return opts.t('Your role cannot make this change')
  if (!opts.online) return opts.t('You are offline')
  return null
}

/** The three lists as one chip row, so a user moves between accounts, requests
 *  and approvals without going back to the menu. */
export function FleetTabs({ current }: { current: keyof typeof FLEET_ROUTES }) {
  const navigate = useNavigate()
  return (
    <FilterChips
      label="Fleet partners"
      value={current}
      onChange={(id) => navigate(FLEET_ROUTES[id as keyof typeof FLEET_ROUTES])}
      options={[
        { id: 'requests', label: 'Service requests' },
        { id: 'approvals', label: 'Estimate approvals' },
        { id: 'accounts', label: 'Fleet accounts' },
      ]}
    />
  )
}
