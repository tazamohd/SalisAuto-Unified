import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useOnline } from '@/components/ui/OfflineBanner'
import { fleetWorkshop } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { FLEET_ROUTES, failureKind, useFleetRead, writeBlock } from './shared'
import { TieAccountModal } from './TieAccountModal'

/** The fleet-partner part of a customer account: which linked fleet this
 *  customer is tied to, and the action that ties it.
 *
 *  Sits on the customer screen because the tie is a statement about one
 *  customer account; the full list is `/fleet-accounts`. Renders its own
 *  loading, offline, permission and empty states, since a customer screen is
 *  open to roles that cannot see fleet partners at all. */
export function FleetAccountPanel({ customerId }: { customerId: string | undefined }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const online = useOnline()
  const [tying, setTying] = useState(false)

  const mayView = can('partnerlinks', 'v')
  const accounts = useFleetRead('accounts', () => fleetWorkshop!.accounts(), mayView)
  const block = writeBlock({ allowed: can('partnerlinks', 'e'), online, t })

  if (!fleetWorkshop) {
    return <p className="m-0 text-sm text-muted">{t('Fleet partners need the live API.')}</p>
  }
  if (!mayView) {
    return <p className="m-0 text-sm text-muted">{t('Your role cannot see fleet partners.')}</p>
  }
  if (accounts.isLoading) {
    return (
      <p role="status" className="m-0 text-sm text-muted">
        {t('Loading...')}
      </p>
    )
  }
  if (accounts.isError) {
    const offline = failureKind(accounts.error) === 'offline'
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="m-0 text-sm text-orange-ink">
          {offline ? t('You are offline. Fleet ties load when you are back online.') : t('Fleet ties could not be loaded.')}
        </p>
        <Button variant="secondary" size="sm" onClick={() => void accounts.refetch()}>
          {t('Retry')}
        </Button>
      </div>
    )
  }

  const mine = (accounts.data ?? []).filter((a) => a.customerId === customerId)

  return (
    <div className="flex flex-col gap-4">
      {mine.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('This account is not tied to a fleet partner.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {mine.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-heading">{a.partnerName || '—'}</span>
              <span className="text-muted">{a.fleetName || '—'}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {customerId ? (
          <Button variant="secondary" size="sm" disabled={Boolean(block)} onClick={() => setTying(true)}>
            <Icon name="Link" size={14} />
            {t('Tie to a fleet partner')}
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={() => navigate(FLEET_ROUTES.accounts)}>
          {t('All fleet accounts')}
        </Button>
      </div>
      {block ? <p className="m-0 text-[13px] text-muted">{block}</p> : null}
      {tying && customerId ? <TieAccountModal open onClose={() => setTying(false)} customerId={customerId} /> : null}
    </div>
  )
}
