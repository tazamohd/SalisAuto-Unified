// Design: project/workshop-flow/Claims.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { ErrorState, Loading } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, productReports, type InsuranceClaimRow, type InsurancePolicyRow } from '@/data/repository'
import { insuranceEn } from './en-labels'
import { StatusPill } from './bits'
import { IncidentsPanel, ProvidersPanel } from './CaseBrowse'
import { RepairAuthorizationPanel } from './RepairAuthorization'
import { LoansPanel, PoliciesPanel } from './ProductBrowsing'
import {
  ClaimsCrumbs,
  LINK_BUTTON,
  OPEN_STATUSES,
  claimHref,
  claimKey,
  usePolicyIndex,
} from './claims-shared'

/** The insurance workspace (`Insurance-Claims`, `/insurance-claims`), ported
 *  from the workshop-flow board `Claims{,.Mobile}.dc.html`.
 *
 *  The claims list is the board: open-claim and due-from-insurer tiles, the
 *  claim stages as a row of counts that filter, the filter rail, and one row
 *  per claim — number, policy holder and vehicle, insurer, stage, value and
 *  the server's next action. A row opens the claim's own screen
 *  (`/claims/detail`, the `ClaimDetail` board); «New claim» opens
 *  `/claims/new` (the `ClaimSubmit` board); «Settlements» opens
 *  `/claims/settlements`. The other five sections of the workspace (repair
 *  authorization, incidents, providers, policies, loans) are kept behind the
 *  section rail: the board draws only the claims, and removing working
 *  surfaces to match it would lose them.
 *
 *  The collections and every action are gated on the `insurance` module
 *  (F-034), the module the server enforces on every claim route. The server
 *  is the boundary; the client gates are UX.
 *
 *  What the board draws and this screen does NOT, recorded in WAVE-0:
 *  - the «Avg insurer reply» and «Approved ÷ requested, last 90 days» tiles:
 *    no claim row carries when the insurer replied, and the server summary is
 *    all-time, so neither figure can be computed without inventing a date.
 *  - the «Draft» stage: the server has no draft claim — a claim is created
 *    `submitted` — so there is nothing to count or open.
 *  - the board's seven stages (survey, decision, repair, invoicing): the
 *    claim lifecycle is submitted → under review → approved → paid, or
 *    rejected. Those five are the stages drawn here, in that order.
 *  - «overdue» on the due-from-insurers tile: nothing records when a payment
 *    falls due.
 */

type Tab = 'claims' | 'repairs' | 'incidents' | 'providers' | 'policies' | 'loans'

const TABS: readonly [Tab, string][] = [
  ['claims', 'Claims'],
  ['repairs', 'Repair authorization'],
  ['incidents', 'Incidents'],
  ['providers', 'Providers'],
  ['policies', 'Policies'],
  ['loans', 'Loans'],
]

/** The lifecycle as the stage rail draws it, left to right. */
const STAGES: readonly InsuranceClaimRow['status'][] = ['submitted', 'under_review', 'approved', 'paid', 'rejected']

type Filter = 'open' | 'all' | InsuranceClaimRow['status']

const SUMMARY_KEY = ['insurance', 'claims', 'summary'] as const

export function InsuranceClaims() {
  const { t } = usePreferences()
  const { role } = useSession()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [tab, setTab] = useState<Tab>('claims')
  const canCreate = can('insurance', 'c', role)

  const newClaim = (
    <Button
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'w-full' : undefined}
      onClick={() => navigate('/claims/new')}
      disabled={!canCreate}
      title={canCreate ? undefined : t('Your role cannot file claims')}
    >
      <Icon name="Plus" size={16} />
      {t('New claim')}
    </Button>
  )
  /* The fixture build has no claim to file against nothing; the panel says so. */
  const showNew = isLive && tab === 'claims'

  const sections = (
    <ChipGroup label={t('Section')}>
      {TABS.map(([key, label]) => (
        <Chip key={key} label={t(label)} selected={tab === key} onToggle={() => setTab(key)} />
      ))}
    </ChipGroup>
  )

  const body =
    tab === 'claims' ? (
      <ClaimsPanel />
    ) : tab === 'repairs' ? (
      <RepairAuthorizationPanel />
    ) : tab === 'incidents' ? (
      <IncidentsPanel />
    ) : tab === 'providers' ? (
      <ProvidersPanel />
    ) : tab === 'policies' ? (
      <PoliciesPanel />
    ) : (
      <LoansPanel />
    )

  if (isMobile) {
    return (
      <PhoneBoard title="Insurance claims" subtitle="Insurance & Finance" actionBar={showNew ? newClaim : undefined}>
        {sections}
        {body}
      </PhoneBoard>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <ClaimsCrumbs trail={[['/dashboard', 'Dashboard']]} current={t('Insurance claims')} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Insurance claims')}</h1>
          <span className="text-[15px] text-muted">{t('Approval, then repair, then settlement')}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/claims/settlements" className={LINK_BUTTON}>
            <Icon name="Banknote" size={16} />
            {t('Insurer settlements')}
          </Link>
          {showNew ? newClaim : null}
        </div>
      </div>
      {sections}
      {body}
    </div>
  )
}

// ── Claims ───────────────────────────────────────────────────────────────────

function ClaimsPanel() {
  const { t } = usePreferences()
  const claims = useCollection('insuranceClaims', { pageSize: MAX_PAGE_SIZE, sort: 'createdAt:desc' })
  const policies = usePolicyIndex()
  const [filter, setFilter] = useState<Filter>('open')

  const summary = useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: () => productReports!.insuranceClaimsSummary(),
    enabled: Boolean(productReports),
    retry: false,
  })

  const rows = (claims.data ?? []) as readonly InsuranceClaimRow[]
  const shown = useMemo(
    () =>
      rows.filter((r) =>
        filter === 'all' ? true : filter === 'open' ? OPEN_STATUSES.includes(r.status) : r.status === filter,
      ),
    [rows, filter],
  )

  if (!isLive) {
    return (
      <NotAvailable
        title="Claims"
        reason="Insurance claims are kept on the workshop's server, which this build is not connected to."
      />
    )
  }

  if (claims.isLoading) return <Loading label="Loading claims..." />
  if (claims.isError) {
    return <ErrorState description={claims.error?.message} onRetry={() => void claims.refetch()} />
  }

  const open = rows.filter((r) => OPEN_STATUSES.includes(r.status))
  const openHalalas = open.reduce((sum, r) => sum + (r.amountApprovedHalalas ?? r.amountClaimedHalalas), 0)
  const totals = summary.data
  const dueHalalas = totals ? totals.approvedHalalas - totals.paidHalalas : null
  const count = (status: InsuranceClaimRow['status']) => rows.filter((r) => r.status === status).length

  const policyOf = (claim: InsuranceClaimRow): InsurancePolicyRow | undefined =>
    claim.policyId ? policies.get(claim.policyId) : undefined

  const columns: Column<InsuranceClaimRow>[] = [
    { header: 'Claim', kind: 'id', cell: (c) => c.claimNumber, to: claimHref },
    {
      header: 'Customer · vehicle',
      cell: (c) => (
        <span className="flex flex-col">
          <span className="font-semibold text-heading">{policyOf(c)?.holder ?? c.policyNumber}</span>
          <span dir="ltr" className="text-xs text-muted">
            {c.vehicleLabel}
          </span>
        </span>
      ),
    },
    { header: 'Insurer', cell: (c) => policyOf(c)?.insurer ?? <span className="text-muted">—</span> },
    { header: 'Stage', cell: (c) => <StatusPill value={c.status} /> },
    { header: 'Value', kind: 'money', cell: (c) => c.amountApprovedHalalas ?? c.amountClaimedHalalas },
    { header: 'Next', cell: (c) => <NextAction claim={c} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <KpiGrid label="Key figures">
        <KpiCard
          label={t('Open claims')}
          labelEn="Open claims"
          icon="FileText"
          value={<span>{open.length}</span>}
          context={<Money halalas={openHalalas} />}
        />
        <KpiCard
          label={t('Approved')}
          labelEn="Approved"
          icon="CheckCircle"
          value={totals ? <Money halalas={totals.approvedHalalas} /> : '—'}
          context={
            totals ? (
              <>
                {t('Claimed')}: <Money halalas={totals.claimedHalalas} />
              </>
            ) : (
              t('Totals could not be loaded')
            )
          }
        />
        <KpiCard
          label={t('Due from insurers')}
          labelEn="Due from insurers"
          icon="Banknote"
          tone="attention"
          to="/claims/settlements"
          value={dueHalalas != null ? <Money halalas={dueHalalas} /> : '—'}
          context={dueHalalas != null ? t('Approved but not yet paid') : t('Totals could not be loaded')}
        />
      </KpiGrid>

      <section aria-label={t('Claim stages')} className="flex gap-1.5 overflow-x-auto">
        {STAGES.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={filter === status}
            onClick={() => setFilter(status)}
            className={cn(
              'flex min-h-16 min-w-[96px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 font-ui',
              'focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
              filter === status
                ? 'border-2 border-solid border-salis-blue bg-tint-blue text-salis-blue'
                : 'border border-solid border-border bg-card text-heading hover:border-salis-blue',
            )}
          >
            <span dir="ltr" className="font-mono text-xl font-semibold">
              {count(status)}
            </span>
            <span className="text-xs font-semibold">{t(insuranceEn(status))}</span>
          </button>
        ))}
      </section>

      <ChipGroup label={t('Filter by status')}>
        <Chip label={`${t('Open')} (${open.length})`} selected={filter === 'open'} onToggle={() => setFilter('open')} />
        <Chip label={`${t('All')} (${rows.length})`} selected={filter === 'all'} onToggle={() => setFilter('all')} />
      </ChipGroup>

      <DataTable
        caption="Insurance claims"
        columns={columns}
        rows={shown}
        rowKey={(c) => claimKey(c)}
        minWidth={980}
        emptyState={{
          title: filter === 'all' ? 'No claims here' : 'No claims at this stage',
          description:
            filter === 'all'
              ? 'No claims have been filed yet. File one to start the lifecycle.'
              : 'No claims match this status.',
          onClearFilters: filter === 'all' ? undefined : () => setFilter('all'),
        }}
        mobileCard={(c) => (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <MonoId id={c.claimNumber} to={claimHref(c)} />
              <StatusPill value={c.status} />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-heading">{policyOf(c)?.holder ?? c.policyNumber}</span>
              <Money
                halalas={c.amountApprovedHalalas ?? c.amountClaimedHalalas}
                className="text-sm font-semibold text-heading"
              />
            </div>
            <span className="text-xs text-muted">
              <span dir="ltr">{c.vehicleLabel}</span>
              {policyOf(c)?.insurer ? ` · ${policyOf(c)?.insurer}` : null}
            </span>
            <NextAction claim={c} />
          </div>
        )}
      />
    </div>
  )
}

/** The «Next» column: the server's own next action where it has one, the
 *  stage's plain consequence where it does not. Never a deadline the data
 *  does not hold. */
function NextAction({ claim }: { claim: InsuranceClaimRow }) {
  const { t } = usePreferences()
  const needsUs = claim.status === 'approved'
  const text: ReactNode = claim.nextAction
    ? claim.nextAction
    : claim.status === 'approved'
      ? t('Approved and awaiting settlement')
      : claim.status === 'paid' || claim.status === 'rejected'
        ? t('The lifecycle is complete')
        : t('Awaiting the insurer’s decision')
  return <span className={cn('text-xs', needsUs ? 'font-semibold text-salis-orange-ink' : 'text-muted')}>{text}</span>
}
