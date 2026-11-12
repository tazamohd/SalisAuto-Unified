import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Loading } from '@/components/ui/States'
import { FilterChips } from '@/components/ui/Tabs'
import { fleetWorkshop, type FleetWorkshopApproval } from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApprovalStatusChip, DecisionDetail } from './FleetEstimateApproval'
import { FleetNoPermission, FleetNotLive, FleetReadFailure, FleetTabs, fleetReadBlock, useFleetRead } from './shared'

/** Estimate approvals from fleets (`Workshop-Fleet-Approvals`, `/fleet-approvals`).
 *
 *  Every estimate this workshop sent to a fleet, and what the fleet decided.
 *  The fleet's decision is the fleet's record: it does not change the estimate.
 *  Applying it is the workshop user's own step, on the estimate, through its
 *  existing Approve and Decline actions (SAR ceiling, segregation of duties,
 *  customer signature). This list shows the decision and takes you there; it
 *  never moves an estimate. */

type Filter = 'decided' | 'pending' | 'all'

export function FleetApprovals() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('decided')

  const mayView = can('estimates', 'v')
  const approvals = useFleetRead('approvals', () => fleetWorkshop!.approvals(), mayView)

  const all = approvals.data ?? []
  const shown = useMemo(
    () => all.filter((a) => (filter === 'all' ? true : filter === 'pending' ? a.status === 'pending' : a.status !== 'pending')),
    [all, filter],
  )
  const pending = all.filter((a) => a.status === 'pending').length
  const open = (a: FleetWorkshopApproval) => navigate(`/estimate-detail?id=${encodeURIComponent(a.estimateId)}`)

  const columns: Column<FleetWorkshopApproval>[] = [
    {
      header: 'Estimate',
      cell: (a) => (
        <button
          type="button"
          className="cursor-pointer border-0 bg-transparent p-0 text-start text-link underline"
          aria-label={`${t('Open estimate')} ${a.estimateCode}`}
          onClick={() => open(a)}
        >
          <MonoId id={a.estimateCode} />
        </button>
      ),
    },
    { header: 'Fleet partner', cell: (a) => a.partnerName || '—' },
    { header: 'Total when sent', kind: 'money', cell: (a) => a.totalHalalas },
    { header: 'Fleet decision', cell: (a) => <ApprovalStatusChip status={a.status} /> },
    { header: 'Decided', cell: (a) => <DecisionDetail approval={a} /> },
  ]

  const blocked = fleetReadBlock(mayView)
  const noAccess = t('Ask the owner or a manager to give you access to estimates.')

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Fleet estimate approvals"
        titleEn="Fleet estimate approvals"
        subtitle={t('Estimates you sent to fleets, and what each fleet decided')}
      />
      <FleetTabs current="approvals" />

      {blocked === 'live' ? (
        <FleetNotLive />
      ) : blocked === 'permission' ? (
        <FleetNoPermission note={noAccess} />
      ) : approvals.isLoading ? (
        <Loading label="Loading..." />
      ) : approvals.isError ? (
        <FleetReadFailure error={approvals.error} note={noAccess} onRetry={() => void approvals.refetch()} />
      ) : (
        <>
          <p className="m-0 flex items-start gap-2 text-sm text-muted" role="note">
            <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0" />
            {t('A fleet’s decision does not change your estimate. Open the estimate to approve or decline it yourself.')}
          </p>
          <FilterChips
            label="Filter approvals"
            value={filter}
            onChange={(id) => setFilter(id as Filter)}
            options={[
              { id: 'decided', label: 'Decided' },
              { id: 'pending', label: 'Waiting for the fleet', count: pending },
              { id: 'all', label: 'All' },
            ]}
          />
          <Card className="p-0">
            <DataTable
              caption="Fleet estimate approvals"
              columns={columns}
              rows={shown}
              rowKey={(a) => a.id}
              minWidth={760}
              emptyState={{
                title: filter === 'pending' ? 'Nothing is waiting for a fleet' : 'No fleet has decided yet',
                description: 'Send an estimate to a fleet from the estimate screen. Its decision appears here.',
              }}
              mobileCard={(a) => (
                <button
                  type="button"
                  className="flex w-full cursor-pointer flex-col gap-2 border-0 bg-transparent p-0 text-start"
                  aria-label={`${t('Open estimate')} ${a.estimateCode}`}
                  onClick={() => open(a)}
                >
                  <span className="flex items-center justify-between gap-2">
                    <MonoId id={a.estimateCode} />
                    <ApprovalStatusChip status={a.status} />
                  </span>
                  <span className="text-sm text-heading">{a.partnerName}</span>
                  <Money halalas={a.totalHalalas} className="text-sm text-heading" />
                  {a.decidedAt ? (
                    <span dir="ltr" className="text-xs text-muted">
                      {formatDate(a.decidedAt, language, DATE_TIME)}
                    </span>
                  ) : null}
                  {a.decisionNote ? <span className="text-sm text-body">{a.decisionNote}</span> : null}
                </button>
              )}
            />
          </Card>
        </>
      )}
    </div>
  )
}
