import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { InsurerClaimSummary } from '@contract'
import { Chip } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LoadGate, ReviewStatusChip, useInsurerLoad } from './shared'

/** The claims board, `/partner/insurer/claims` (INSClaims, module `partnerinsurer`).
 *
 *  The workshop estimates waiting on this insurer, in the four phases the
 *  server derives (review, repair, completed, rejected). Counts and deadlines
 *  come from the server's own list response; nothing is totalled here. A row
 *  opens the claim. On a phone the table becomes the stacked card list. */

const PHASES = [
  { id: 'review', label: 'Under review' },
  { id: 'repair', label: 'In repair' },
  { id: 'completed', label: 'Completed' },
  { id: 'rejected', label: 'Rejected' },
] as const

export function InsurerClaims() {
  const { t, language } = usePreferences()
  const navigate = useNavigate()
  const [phase, setPhase] = useState<string>('review')
  const [mine, setMine] = useState(false)
  const loader = useInsurerLoad((api) => api.claims({ phase, mine }), `${phase}:${mine}`)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('Claims')}
        titleEn="Claims"
        subtitle={t('Estimates your linked workshops have sent for a decision.')}
      />
      <LoadGate loader={loader}>
        {(list) => {
          const open = (row: InsurerClaimSummary) => navigate(`/partner/insurer/claim?id=${row.id}`)
          const columns: Column<InsurerClaimSummary>[] = [
            { header: 'Claim', cell: (r) => r.claimRef, kind: 'id' },
            { header: 'Workshop', cell: (r) => r.workshopName },
            { header: 'Vehicle', cell: (r) => r.vehicleLabel, code: true },
            { header: 'Status', cell: (r) => <ReviewStatusChip status={r.status} /> },
            {
              header: 'Decision due',
              cell: (r) => (r.dueAt ? formatDate(r.dueAt, language, DATE_TIME) : '-'),
            },
            { header: 'Assigned to', cell: (r) => r.assignedToName ?? t('Nobody yet') },
            { header: 'Estimate', cell: (r) => BigInt(r.estimateHalalas), kind: 'money' },
            { header: 'Flags', cell: (r) => <Flags row={r} /> },
          ]
          return (
            <>
              <section aria-label={t('Summary')} className="grid grid-cols-2 gap-4 desktop:grid-cols-4">
                <KpiCard label={t('Open claims')} labelEn="Open claims" value={list.counts.open} icon="ClipboardList" />
                <KpiCard label={t('Assigned to me')} labelEn="Assigned to me" value={list.counts.mine} icon="User" />
                <KpiCard
                  label={t('Due today')}
                  labelEn="Due today"
                  value={list.counts.dueToday}
                  tone={list.counts.dueToday > 0 ? 'attention' : 'default'}
                  icon="Clock"
                />
                <KpiCard label={t('Waiting for a decision')} labelEn="Waiting for a decision" value={list.counts.needsDecision} icon="Scale" />
              </section>

              <div className="flex flex-wrap items-center gap-3">
                <FilterChips label="Claim phase" options={PHASES} value={phase} onChange={setPhase} />
                <Chip multi label={t('Assigned to me')} selected={mine} onToggle={() => setMine((v) => !v)} />
              </div>

              <DataTable
                caption="Claims"
                columns={columns}
                rows={list.items}
                rowKey={(r) => r.id}
                onRowClick={open}
                mobileCard={(r) => (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
                        {r.claimRef}
                      </span>
                      <ReviewStatusChip status={r.status} />
                    </div>
                    <span className="text-sm text-body">{r.workshopName}</span>
                    <span dir="ltr" className="text-xs text-muted">
                      {r.vehicleLabel}
                    </span>
                    <Flags row={r} />
                  </div>
                )}
                emptyState={{
                  title: mine ? 'Nothing is assigned to you' : 'No claims in this phase',
                  description: mine
                    ? 'Open a claim and assign it to yourself to see it here.'
                    : 'When a linked workshop sends an estimate, it appears here.',
                  onClearFilters: mine ? () => setMine(false) : undefined,
                }}
              />
              <p className="text-xs text-muted">
                {t('Decision window')}: {list.deadlines.estimateDecisionHours} {t('hours')} · {t('Survey window')}:{' '}
                {list.deadlines.surveyHours} {t('hours')}
              </p>
            </>
          )
        }}
      </LoadGate>
    </div>
  )
}

/** The flags a person asked to see on the row: referred, repeat, over limit. */
function Flags({ row }: { row: InsurerClaimSummary }) {
  const { t } = usePreferences()
  if (!row.flagged && !row.repeatClaim && !row.aboveMyLimit) return <span className="text-muted">-</span>
  return (
    <span className="flex flex-wrap gap-1.5">
      {row.flagged ? (
        <StatusChip tone="attention" icon={<Icon name="Flag" size={12} />}>
          {t('Referred')}
        </StatusChip>
      ) : null}
      {row.repeatClaim ? (
        <StatusChip tone="attention" icon={<Icon name="History" size={12} />}>
          {t('Repeat claim')}
        </StatusChip>
      ) : null}
      {row.aboveMyLimit ? (
        <StatusChip tone="neutral" icon={<Icon name="Lock" size={12} />}>
          {t('Above your limit')}
        </StatusChip>
      ) : null}
    </span>
  )
}
