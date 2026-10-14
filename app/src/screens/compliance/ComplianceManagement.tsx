import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { complianceReports } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { OBLIGATION_TRANSITIONS, type ComplianceObligationRow, type ObligationStatus } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { ObligationFormModal } from './ObligationFormModal'
import { IsoDate, Pill, ServerTotalsNote, TransitionActions, formatHalalas, type Tone } from './shared'

/** Compliance Management (BLK-013 wave 2, pack AF).
 *
 *  Was an honest `GapCard`: no collection recorded a single compliance duty.
 *  Two things now:
 *
 *  1. **The obligations register** — `complianceObligations`
 *     (`GET/POST/PATCH /compliance/obligations`): each duty, who imposes it,
 *     who owns it and when it falls due, moved through
 *     `open → in_progress → met | waived` by the buttons below, which offer
 *     only the moves the server's transition table accepts. "Overdue" is not a
 *     status anyone sets: the server derives it from the due date on every
 *     read.
 *  2. **An overview of the other registers** — one tile group per register
 *     the signed-in role may view, each read from that register's own server
 *     aggregate (`/compliance/summary`, `/quality/summary`, `/safety/summary`,
 *     `/contracts/summary`). A role without a module sees no tile for it rather
 *     than a 403; a build with no API sees a note rather than figures counted
 *     from the rows it happens to hold.
 */

const STATUS_TONE: Record<ObligationStatus, Tone> = {
  open: 'blue',
  in_progress: 'bright',
  met: 'navy',
  waived: 'neutral',
}
const STATUS_LABEL: Record<ObligationStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  met: 'Met',
  waived: 'Waived',
}
const MOVE_LABEL: Partial<Record<ObligationStatus, string>> = {
  in_progress: 'Start Work',
  met: 'Mark Met',
  waived: 'Waive',
  open: 'Reopen',
}

/** One headline figure in the overview. */
function Figure({ label, value, attention }: { label: string; value: string | number; attention?: boolean }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-baseline justify-between gap-3 text-[13px]">
      <span className="text-muted">{t(label)}</span>
      <span dir="ltr" className={attention ? 'font-mono font-semibold text-salis-orange' : 'font-mono font-semibold text-heading'}>
        {value}
      </span>
    </div>
  )
}

function OverviewCard({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-2 p-4">
      <p className="m-0 flex items-center gap-2 text-[13px] font-semibold text-heading">
        <Icon name={icon} size={15} className="text-salis-blue" />
        {t(title)}
      </p>
      {children}
    </Card>
  )
}

export function ComplianceManagement() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('complianceObligations')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<ComplianceObligationRow | null>(null)

  const mayCreate = can('compliance', 'c')
  const mayEdit = can('compliance', 'e')
  const live = complianceReports !== null

  /* One aggregate per register, each only for a role that may view it. */
  const compliance = useQuery({
    queryKey: ['compliance-report', 'compliance'],
    queryFn: () => complianceReports!.complianceSummary(),
    enabled: live && can('compliance', 'v'),
  })
  const quality = useQuery({
    queryKey: ['compliance-report', 'quality'],
    queryFn: () => complianceReports!.qualitySummary(),
    enabled: live && can('quality', 'v'),
  })
  const safety = useQuery({
    queryKey: ['compliance-report', 'safety'],
    queryFn: () => complianceReports!.safetySummary(),
    enabled: live && can('safety', 'v'),
  })
  const contracts = useQuery({
    queryKey: ['compliance-report', 'contracts'],
    queryFn: () => complianceReports!.contractsSummary(),
    enabled: live && can('accounting', 'v'),
  })

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.code, r.title, r.regulator, r.reference, r.ownerName].some((v) => (v ?? '').toLowerCase().includes(needle)),
    )
  }, [rows, query])

  const columns: Column<ComplianceObligationRow>[] = [
    { header: 'Code', cell: (r) => r.code ?? '—', code: true },
    { header: 'Obligation', cell: (r) => r.title },
    { header: 'Regulator', cell: (r) => r.regulator },
    { header: 'Owner', cell: (r) => r.ownerName || <span className="text-muted">—</span> },
    {
      header: 'Due Date',
      cell: (r) => (
        <span className="flex items-center gap-2">
          <IsoDate value={r.dueDate} />
          {r.overdue ? <Pill tone="orange">{t('Overdue')}</Pill> : null}
        </span>
      ),
    },
    { header: 'Status', cell: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: ComplianceObligationRow) => (
              <div className="flex flex-wrap items-center gap-2">
                <TransitionActions
                  collection="complianceObligations"
                  row={r}
                  status={r.status}
                  table={OBLIGATION_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.title}
                />
                <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.title}`}>
                  <Icon name="Pencil" size={13} />
                  {t('Edit')}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ]

  const overview = !live ? (
    <ServerTotalsNote endpoint="compliance/summary" />
  ) : (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {compliance.data ? (
        <OverviewCard title="Obligations" icon="ShieldCheck">
          <Figure label="Open" value={compliance.data.obligations.open + compliance.data.obligations.inProgress} />
          <Figure label="Overdue" value={compliance.data.obligations.overdue} attention={compliance.data.obligations.overdue > 0} />
          <Figure label="Met" value={compliance.data.obligations.met} />
        </OverviewCard>
      ) : null}
      {quality.data ? (
        <OverviewCard title="Quality" icon="Award">
          <Figure label="Open nonconformities" value={quality.data.nonconformities.open} />
          <Figure label="Overdue actions" value={quality.data.nonconformities.overdue} attention={quality.data.nonconformities.overdue > 0} />
          <Figure label="Calibration overdue" value={quality.data.calibration.counts.overdue} attention={quality.data.calibration.counts.overdue > 0} />
        </OverviewCard>
      ) : null}
      {compliance.data ? (
        <OverviewCard title="Environment" icon="Leaf">
          <Figure label="Awaiting manifest" value={compliance.data.waste.awaitingManifest} attention={compliance.data.waste.awaitingManifest > 0} />
          <Figure label="Pending collection" value={compliance.data.waste.pendingCollection} />
          <Figure label="Disposal cost this month" value={formatHalalas(compliance.data.waste.costThisMonthHalalas)} />
        </OverviewCard>
      ) : null}
      {safety.data ? (
        <OverviewCard title="Safety" icon="AlertTriangle">
          <Figure label="Open incidents" value={safety.data.open} attention={safety.data.open > 0} />
          <Figure label="Incidents this year" value={safety.data.thisYear} />
          <Figure
            label="Days since last incident"
            value={safety.data.daysSinceLast === null ? t('None on record') : safety.data.daysSinceLast}
          />
        </OverviewCard>
      ) : null}
      {contracts.data ? (
        <OverviewCard title="Contracts" icon="FileText">
          <Figure label="Active" value={contracts.data.active} />
          <Figure label="Expiring" value={contracts.data.expiring} attention={contracts.data.expiring > 0} />
          <Figure label="Lapsed" value={contracts.data.lapsed} attention={contracts.data.lapsed > 0} />
        </OverviewCard>
      ) : null}
    </div>
  )

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const table = (
    <DataTable
      caption="Compliance obligations"
      columns={columns}
      rows={filtered}
      rowKey={(r, index) => rowId(r) ?? `${r.title}-${index}`}
      loading={isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={r.title}
            trailing={<Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill>}
          />
          <MobileCardRow label={t('Regulator')} value={r.regulator} />
          <MobileCardRow label={t('Due Date')}>
            <IsoDate value={r.dueDate} />
            {r.overdue ? <Pill tone="orange">{t('Overdue')}</Pill> : null}
          </MobileCardRow>
          {mayEdit ? (
            <MobileCardRow>
              <div className="flex flex-wrap gap-2">
                <TransitionActions
                  collection="complianceObligations"
                  row={r}
                  status={r.status}
                  table={OBLIGATION_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.title}
                />
              </div>
            </MobileCardRow>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="ShieldCheck"
          title={t(rows.length === 0 ? 'No obligations recorded yet' : 'No obligations match the search')}
          description={rows.length === 0 ? t('Record each licence, permit, inspection and filing the workshop must keep, with its due date.') : undefined}
        />
      }
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New Obligation')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Code, obligation, regulator or owner')}
      aria-label={t('Search obligations')}
      inputSize="sm"
    />
  )

  const modals = (
    <>
      {creating ? <ObligationFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <ObligationFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ShieldCheck" title={t('Compliance Management')} subtitle={t('Regulatory tracking')} />
        {newButton}
        {modals}
        {overview}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="ShieldCheck" title={t('Compliance Management')} subtitle={t('Regulatory tracking')} />
        {newButton}
      </div>
      {modals}
      {overview}
      <div className="flex flex-col gap-3">
        <h2 className="font-display text-base font-bold text-heading">{t('Obligations Register')}</h2>
        <div className="max-w-sm">{search}</div>
        {table}
      </div>
    </div>
  )
}
