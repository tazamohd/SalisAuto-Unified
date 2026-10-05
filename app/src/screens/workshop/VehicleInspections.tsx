import { useMemo } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { KpiCard } from '@/components/ui/KpiCard'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import type { JobRow } from './stages'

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
 *  this stays a findings log rather than inventing that aggregate. */

type Finding = RowOf<'inspectionFindings'>

const SEVERITY_LABEL: Record<Finding['severity'], string> = {
  ok: 'Pass',
  monitor: 'Monitor',
  attention: 'Attention',
  urgent: 'Urgent',
  unsafe: 'Unsafe',
}

/* Brand permits blue and orange only (`check-tokens.mjs`) — the same ladder
 * `DeclinedJobs.tsx` and `WorkshopInspection.tsx` use for this exact
 * severity enum. */
const SEVERITY_TONE: Record<Finding['severity'], { bg: string; fg: string }> = {
  ok: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  monitor: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  attention: { bg: 'rgba(249,115,22,.13)', fg: 'var(--salis-orange-ink)' },
  urgent: { bg: 'rgba(249,115,22,.22)', fg: 'var(--salis-orange-hover)' },
  unsafe: { bg: 'var(--warning)', fg: 'var(--warning-fg)' },
}

export function VehicleInspections() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: findings = [], isLoading, isError, error, refetch } = useCollection('inspectionFindings')
  const { data: jobs = [] } = useCollection('jobs')

  const vehicleByJobId = useMemo(() => {
    const map = new Map<string, string>()
    for (const j of jobs as readonly JobRow[]) {
      const id = j._id ?? j.id
      if (id) map.set(id, j.veh)
    }
    return map
  }, [jobs])

  const failCount = useMemo(() => findings.filter((f) => f.severity !== 'ok').length, [findings])
  const unsafeCount = useMemo(() => findings.filter((f) => f.severity === 'unsafe').length, [findings])
  const vehicleCount = useMemo(
    () => new Set(findings.map((f) => f.jobCardId).filter(Boolean)).size,
    [findings],
  )

  const kpis = [
    { label: t('Total Findings'), value: String(findings.length), icon: 'ClipboardCheck' },
    { label: t('Vehicles Inspected'), value: String(vehicleCount), icon: 'Car' },
    { label: t('Failed'), value: String(failCount), icon: 'AlertTriangle' },
    { label: t('Unsafe'), value: String(unsafeCount), icon: 'ShieldAlert' },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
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
        <Badge background={SEVERITY_TONE[f.severity].bg} color={SEVERITY_TONE[f.severity].fg}>
          {t(SEVERITY_LABEL[f.severity])}
        </Badge>
      ),
    },
  ]

  const table = (
    <DataTable
      caption="Vehicle inspection findings"
      columns={columns}
      rows={findings}
      rowKey={(f) => f._id ?? `${f.jobCardId}-${f.category}-${f.item}`}
      loading={isLoading}
      empty={<EmptyState icon="ClipboardCheck" title={t('No inspection findings yet')} />}
      mobileCard={(f) => (
        <>
          <MobileCardHeader
            title={vehicleByJobId.get(f.jobCardId) ?? f.jobCardId}
            trailing={
              <Badge background={SEVERITY_TONE[f.severity].bg} color={SEVERITY_TONE[f.severity].fg}>
                {t(SEVERITY_LABEL[f.severity])}
              </Badge>
            }
          />
          <MobileCardRow label={t('Category')}>{t(f.category)}</MobileCardRow>
          <MobileCardRow label={t('Item')}>{t(f.item)}</MobileCardRow>
        </>
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ClipboardCheck" title={t('Vehicle Inspections')} subtitle={t('Workshop')} />
        {kpiRow}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ClipboardCheck" title={t('Vehicle Inspections')} subtitle={t('Workshop')} />
      {kpiRow}
      {table}
    </div>
  )
}
