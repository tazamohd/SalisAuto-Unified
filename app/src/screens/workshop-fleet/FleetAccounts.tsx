import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { useOnline } from '@/components/ui/OfflineBanner'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Loading } from '@/components/ui/States'
import { fleetWorkshop, type FleetAccountRow } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { FleetNoPermission, FleetNotLive, FleetReadFailure, FleetTabs, fleetReadBlock, useFleetRead, writeBlock } from './shared'
import { TieAccountModal } from './TieAccountModal'

/** Fleet accounts (`Workshop-Fleet-Accounts`, `/fleet-accounts`).
 *
 *  Which of this workshop's customer accounts is which fleet partner. The
 *  fleet portal reads this workshop's vehicles, job cards, estimates and
 *  invoices only through these ties, so a fleet with no tie can send a request
 *  but cannot be sent an estimate or an invoice.
 *
 *  Tying is a link decision (`partnerlinks`), the same module that links the
 *  partner at all. A name the server could not resolve arrives as an empty
 *  string and shows as a dash, never as a guess. */
export function FleetAccounts() {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const online = useOnline()
  const [tying, setTying] = useState(false)

  const mayView = can('partnerlinks', 'v')
  const mayTie = can('partnerlinks', 'e')
  const accounts = useFleetRead('accounts', () => fleetWorkshop!.accounts(), mayView)
  const block = writeBlock({ allowed: mayTie, online, t })

  const rows = accounts.data ?? []
  const dash = '—'

  const columns: Column<FleetAccountRow>[] = [
    { header: 'Fleet partner', cell: (r) => r.partnerName || dash },
    { header: 'Fleet record', cell: (r) => r.fleetName || dash },
    {
      header: 'Customer account',
      cell: (r) =>
        r.customerName ? (
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-0 text-start text-link underline"
            onClick={() => navigate(`/customer-detail?id=${encodeURIComponent(r.customerId)}`)}
          >
            {r.customerName}
          </button>
        ) : (
          dash
        ),
    },
  ]

  const blocked = fleetReadBlock(mayView)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Fleet accounts"
        titleEn="Fleet accounts"
        subtitle={t('Which customer account is which fleet partner')}
        primaryAction={
          <Button disabled={Boolean(block)} onClick={() => setTying(true)}>
            <Icon name="Link" size={16} />
            {t('Tie an account')}
          </Button>
        }
      />
      {block ? (
        <p className="m-0 text-sm text-muted" role="note">
          {block}
        </p>
      ) : null}
      <FleetTabs current="accounts" />

      {blocked === 'live' ? (
        <FleetNotLive />
      ) : blocked === 'permission' ? (
        <FleetNoPermission />
      ) : accounts.isLoading ? (
        <Loading label="Loading..." />
      ) : accounts.isError ? (
        <FleetReadFailure error={accounts.error} onRetry={() => void accounts.refetch()} />
      ) : rows.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="Link"
            title="No account is tied to a fleet yet"
            description="Tie a customer account to a linked fleet so it can be sent estimates and invoices."
          />
        </Card>
      ) : (
        <Card className="p-0">
          <DataTable
            caption="Fleet accounts"
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            minWidth={560}
            mobileCard={(r) => (
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-heading">{r.partnerName || dash}</span>
                <span className="text-xs text-muted">{r.fleetName || dash}</span>
                <span className="text-sm text-body">{r.customerName || dash}</span>
              </div>
            )}
          />
        </Card>
      )}

      {tying ? <TieAccountModal open onClose={() => setTying(false)} /> : null}
    </div>
  )
}
