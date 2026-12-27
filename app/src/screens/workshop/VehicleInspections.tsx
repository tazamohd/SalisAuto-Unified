import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { KpiCard } from '@/components/ui/KpiCard'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Pagination } from '@/components/ui/Pagination'
import { MAX_PAGE_SIZE, useCollection, usePagedCollection, type Query, type RowOf } from '@/data/useCollection'
import type { JobRow } from './stages'
import { isLive } from '@/data/repository'
import { getInspectionFindingsSummary } from './inspection-api'
import { FindingReviewModal, ReviewStageBadge } from './FindingReviewModal'

/** Vehicle Inspections (BLK-013). Previously an honest GAP state (BLK-004
 *  bucket C) on the belief that no collection served it.
 *
 *  `inspectionFindings` is real and already used by `WorkshopInspection.tsx`,
 *  which reads it filtered to one job's multi-point checklist. This screen
 *  reads the same collection unfiltered — every recorded finding across every
 *  job — as a fleet-wide inspection log, joined against `jobs` (also real,
 *  used by `TechnicianAppHome.tsx` and others) for the vehicle and customer a
 *  finding's `jobCardId` belongs to. There is no per-vehicle inspection
 *  *summary* (pass/fail history by vehicle over time) modelled anywhere, so
 *  this stays a findings log rather than inventing that aggregate.
 *
 *  GL-06: each finding also carries its review stage (photo finding →
 *  supervisor → service advisor → customer). Opening a row shows the one
 *  action that stage allows the signed-in role (`FindingReviewModal.tsx`). */

type Finding = RowOf<'inspectionFindings'>

const SEVERITY_LABEL: Record<Finding['severity'], string> = {
  ok: 'Pass',
  monitor: 'Monitor',
  attention: 'Attention',
  urgent: 'Urgent',
  unsafe: 'Unsafe',
  na: 'N/A',
}

/* Brand permits blue and orange only (`check-tokens.mjs`) — the same ladder
 * `DeclinedJobs.tsx` and `WorkshopInspection.tsx` use for this exact
 * severity enum. */
/** Severity → the design's four status tones (MASTER §2): sound is finished
 *  blue, monitor is in progress, and every rung of "needs repair" is
 *  attention. The rungs are told apart by the word on the chip, never by a
 *  third hue the palette does not have. */
const SEVERITY_TONE: Record<Finding['severity'], StatusTone> = {
  ok: 'done',
  monitor: 'progress',
  attention: 'attention',
  urgent: 'attention',
  unsafe: 'attention',
  na: 'neutral',
}

const PAGE_SIZE = 25

function countQuery(filter?: Record<string, string>): Query {
  return { page: 1, pageSize: 1, ...(filter ? { filter } : {}) }
}

export function VehicleInspections() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const {
    data: paged,
    isLoading,
    isError,
    error,
    refetch,
  } = usePagedCollection(
    'inspectionFindings',
    { sort: 'createdAt:desc', page, pageSize: PAGE_SIZE },
    { keepPrevious: true },
  )
  const findings = useMemo(() => paged?.rows ?? [], [paged])
  const [reviewing, setReviewing] = useState<Finding | null>(null)

  /* Label exactly the jobs the visible page refers to. A read of `jobs` is
   * itself paged (25, oldest first), so a finding on a newer job would
   * otherwise be labelled with the card's internal id. */
  const jobIds = useMemo(() => [...new Set(findings.map((f) => f.jobCardId).filter(Boolean))], [findings])
  const { data: jobs = [] } = useCollection(
    'jobs',
    { filter: { id: jobIds.join(',') }, pageSize: MAX_PAGE_SIZE },
    { enabled: jobIds.length > 0, keepPrevious: true },
  )

  const vehicleByJobId = useMemo(() => {
    const map = new Map<string, string>()
    for (const j of jobs as readonly JobRow[]) {
      if (j._id) map.set(j._id, j.veh)
      if (j.id) map.set(j.id, j.veh)
    }
    return map
  }, [jobs])

  /* The tiles count the whole log, not the page on screen. A paged read caps
   * its `total` at `COUNT_CEILING` and flags it as a lower bound, so two of
   * them subtracted can say "0 failed" on a log with thousands: 5,100 ok of
   * 5,200 reads as 5,000 − 5,000. Live, the counts come from the server's own
   * aggregates; the fixture build has no server and no such ceiling, so the
   * paged envelope is exact there. */
  const pagedTotal = usePagedCollection('inspectionFindings', countQuery(), { enabled: !isLive }).data?.page.total ?? 0
  /* The log lists a check marked not applicable, but it found nothing, so no
   * tile counts it; the server's aggregates leave it out the same way. */
  const pagedNa =
    usePagedCollection('inspectionFindings', countQuery({ severity: 'na' }), { enabled: !isLive }).data?.page.total ?? 0
  const pagedOk =
    usePagedCollection('inspectionFindings', countQuery({ severity: 'ok' }), { enabled: !isLive }).data?.page.total ?? 0
  const pagedUnsafe =
    usePagedCollection('inspectionFindings', countQuery({ severity: 'unsafe' }), { enabled: !isLive }).data?.page
      .total ?? 0
  const pagedRequested =
    usePagedCollection('inspectionFindings', countQuery({ reviewStatus: 'check_requested' }), { enabled: !isLive }).data
      ?.page.total ?? 0
  const pagedApproved =
    usePagedCollection('inspectionFindings', countQuery({ reviewStatus: 'supervisor_approved' }), { enabled: !isLive })
      .data?.page.total ?? 0

  /* Vehicles inspected is a DISTINCT count over the whole log, which a row
   * count cannot give. Live, the server answers it; the fixture build has no
   * server, so it reads every fixture finding (the fixture sends all rows when
   * no `pageSize` is asked) and counts the distinct vehicles of their jobs. */
  const summary = useQuery({
    queryKey: ['inspectionFindings', 'summary'],
    queryFn: getInspectionFindingsSummary,
    enabled: isLive,
  })
  const fixtureFindings = useCollection('inspectionFindings', {}, { enabled: !isLive }).data
  const fixtureJobs = useCollection('jobs', {}, { enabled: !isLive }).data
  const fixtureVehicleCount = useMemo(() => {
    const vehicleOfJob = new Map<string, string>()
    for (const j of (fixtureJobs ?? []) as readonly JobRow[]) {
      if (j._id) vehicleOfJob.set(j._id, j.veh)
      if (j.id) vehicleOfJob.set(j.id, j.veh)
    }
    return new Set(
      (fixtureFindings ?? [])
        .filter((f) => f.severity !== 'na')
        .map((f) => vehicleOfJob.get(f.jobCardId) ?? f.jobCardId),
    ).size
  }, [fixtureFindings, fixtureJobs])
  const vehicleCount = isLive ? (summary.data?.vehicles ?? 0) : fixtureVehicleCount
  const total = isLive ? (summary.data?.total ?? 0) : Math.max(0, pagedTotal - pagedNa)
  const failCount = isLive ? (summary.data?.failed ?? 0) : Math.max(0, pagedTotal - pagedNa - pagedOk)
  const unsafeCount = isLive ? (summary.data?.unsafe ?? 0) : pagedUnsafe
  const awaitingCount = isLive ? (summary.data?.awaitingReview ?? 0) : pagedRequested + pagedApproved

  const kpis = [
    { label: t('Total Findings'), value: String(total), icon: 'ClipboardCheck' },
    { label: t('Vehicles Inspected'), value: String(vehicleCount), icon: 'Car' },
    { label: t('Failed'), value: String(failCount), icon: 'AlertTriangle' },
    { label: t('Unsafe'), value: String(unsafeCount), icon: 'ShieldAlert' },
    { label: t('Awaiting review'), value: String(awaitingCount), icon: 'ClipboardCheck' },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
      ))}
    </div>
  )

  if (isError) {
    return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>
  }

  const columns: Column<Finding>[] = [
    { header: t('Vehicle'), cell: (f) => vehicleByJobId.get(f.jobCardId) ?? f.jobCardId },
    { header: t('Category'), cell: (f) => t(f.category) },
    { header: t('Item'), cell: (f) => t(f.item) },
    {
      header: t('Severity'),
      cell: (f) => (
        <StatusChip tone={SEVERITY_TONE[f.severity]}>
          {t(SEVERITY_LABEL[f.severity])}
        </StatusChip>
      ),
    },
    { header: t('Review'), cell: (f) => <ReviewStageBadge stage={f.reviewStatus} /> },
  ]

  const table = (
    <>
    <DataTable
      caption="Vehicle inspection findings"
      columns={columns}
      rows={findings}
      rowKey={(f) => f._id ?? `${f.jobCardId}-${f.category}-${f.item}`}
      onRowClick={(f) => setReviewing(f)}
      loading={isLoading}
      empty={
        <EmptyState
          icon="ClipboardCheck"
          title={t('No inspection findings yet')}
          description={t('Findings appear here once an inspection records them.')}
        />
      }
      mobileCard={(f) => (
        <>
          <MobileCardHeader
            title={vehicleByJobId.get(f.jobCardId) ?? f.jobCardId}
            trailing={
              <StatusChip tone={SEVERITY_TONE[f.severity]}>
                {t(SEVERITY_LABEL[f.severity])}
              </StatusChip>
            }
          />
          <MobileCardRow label={t('Category')}>{t(f.category)}</MobileCardRow>
          <MobileCardRow label={t('Item')}>{t(f.item)}</MobileCardRow>
          <MobileCardRow label={t('Review')}>
            <ReviewStageBadge stage={f.reviewStatus} />
          </MobileCardRow>
        </>
      )}
    />
    {paged && paged.page.total > PAGE_SIZE ? (
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={paged.page.total}
        totalIsLowerBound={paged.page.totalIsLowerBound}
        onPageChange={setPage}
      />
    ) : null}
    </>
  )

  const review = reviewing ? <FindingReviewModal finding={reviewing} onClose={() => setReviewing(null)} /> : null

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ClipboardCheck" title={t('Vehicle Inspections')} subtitle={t('Workshop')} />
        {kpiRow}
        {table}
        {review}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ClipboardCheck" title={t('Vehicle Inspections')} subtitle={t('Workshop')} />
      {kpiRow}
      {table}
      {review}
    </div>
  )
}
