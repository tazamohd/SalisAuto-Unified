import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { complianceReports } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { INCIDENT_TRANSITIONS, type IncidentStatus, type SafetyIncidentRow } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { SEVERITY_OPTIONS, SafetyIncidentFormModal } from './SafetyIncidentFormModal'
import { NotTrackedNote, Pill, ServerTotalsNote, TransitionActions, type Tone } from './shared'

/** Safety Incidents (BLK-013 wave 2, pack AF).
 *
 *  Was an honest `GapCard`. It is now the workplace incident log,
 *  `safetyIncidents` (`GET/POST/PATCH /safety/incidents`), moved through
 *  `reported → investigating → actions → closed` by buttons that offer only the
 *  moves `SAFETY_INCIDENT_TRANSITIONS` allows; the server also refuses to move
 *  an incident to "actions" before its corrective actions are written down.
 *
 *  Branch-scoped by RLS: an incident belongs to the reporter's branch, and a
 *  branch manager sees their own branch's log. HR may read it (an injury at
 *  work is an HR matter) but not write it — D-072 asks the organization to
 *  confirm who may report.
 *
 *  The figures come from `GET /safety/summary`. "Days since the last incident"
 *  is derived from the latest recorded occurrence, and says "none on record"
 *  rather than counting from nowhere. The design's "OSHA recordable" count is
 *  not shown: recordability is a jurisdiction's rule, and what this log can
 *  know is whether anyone was injured, which it counts instead. */

const STATUS_TONE: Record<IncidentStatus, Tone> = {
  reported: 'orange',
  investigating: 'blue',
  actions: 'bright',
  closed: 'neutral',
}
const STATUS_LABEL: Record<IncidentStatus, string> = {
  reported: 'Reported',
  investigating: 'Investigating',
  actions: 'Actions',
  closed: 'Closed',
}
const MOVE_LABEL: Partial<Record<IncidentStatus, string>> = {
  investigating: 'Investigate',
  actions: 'Record Actions',
  closed: 'Close',
}
const SEVERITY_LABEL: Record<string, string> = Object.fromEntries(SEVERITY_OPTIONS.map((o) => [o.value, o.label]))
const SEVERITY_TONE: Record<string, Tone> = { near_miss: 'neutral', minor: 'blue', serious: 'orange', critical: 'orange' }

/** The recorded instant in the reader's own clock, pinned left-to-right. */
function When({ iso }: { iso: string }) {
  if (!iso) return <span className="text-muted">—</span>
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <span dir="ltr" className="font-mono text-[12.5px] text-body">
      {`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`}
    </span>
  )
}

export function SafetyIncidents() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('safetyIncidents')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<SafetyIncidentRow | null>(null)

  const mayCreate = can('safety', 'c')
  const mayEdit = can('safety', 'e')
  const summary = useQuery({
    queryKey: ['compliance-report', 'safety'],
    queryFn: () => complianceReports!.safetySummary(),
    enabled: complianceReports !== null,
  })

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.code, r.location, r.description, r.reportedByName].some((v) => (v ?? '').toLowerCase().includes(needle)),
    )
  }, [rows, query])

  const s = summary.data
  const stats: Stat[] | null = s
    ? [
        { label: 'Total This Year', value: s.thisYear, caption: 'Incidents recorded', highlight: true },
        { label: 'Open', value: s.open, caption: 'Not yet closed', tone: 'warning' },
        { label: 'With Injury', value: s.injuriesThisYear, caption: 'This year', tone: 'warning' },
        {
          label: 'Days Without',
          value: s.daysSinceLast === null ? t('None on record') : s.daysSinceLast,
          caption: 'Since the last recorded incident',
          tone: 'info',
        },
      ]
    : null

  const columns: Column<SafetyIncidentRow>[] = [
    { header: 'Code', cell: (r) => r.code ?? '—', code: true },
    { header: 'Occurred', cell: (r) => <When iso={r.occurredAt} /> },
    { header: 'Location', cell: (r) => r.location || <span className="text-muted">—</span> },
    {
      header: 'Severity',
      cell: (r) => <Pill tone={SEVERITY_TONE[r.severity] ?? 'neutral'}>{t(SEVERITY_LABEL[r.severity] ?? r.severity)}</Pill>,
    },
    { header: 'Injury', cell: (r) => (r.injury ? <Pill tone="orange">{t('Injury')}</Pill> : <span className="text-muted">{t('None')}</span>) },
    { header: 'What Happened', cell: (r) => <span className="line-clamp-2">{r.description}</span> },
    { header: 'Status', cell: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: SafetyIncidentRow) => (
              <div className="flex flex-wrap items-center gap-2">
                <TransitionActions
                  collection="safetyIncidents"
                  row={r}
                  status={r.status}
                  table={INCIDENT_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.code ?? r.description}
                />
                {r.status !== 'closed' ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.code ?? r.description}`}>
                    <Icon name="Pencil" size={13} />
                    {t('Edit')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const figures =
    complianceReports === null ? (
      <ServerTotalsNote endpoint="safety/summary" />
    ) : stats ? (
      <>
        <StatRow stats={stats} />
        <NotTrackedNote>
          {t('No "recordable" count is shown: recordability is a jurisdiction’s rule. The log records whether anyone was injured, and counts that.')}
        </NotTrackedNote>
      </>
    ) : null

  const table = (
    <DataTable
      caption="Safety incidents"
      columns={columns}
      rows={filtered}
      rowKey={(r, index) => rowId(r) ?? `${r.occurredAt}-${index}`}
      loading={isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={r.code ?? t('Incident')}
            code
            trailing={<Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill>}
          />
          <MobileCardRow label={t('Occurred')}>
            <When iso={r.occurredAt} />
          </MobileCardRow>
          <MobileCardRow label={t('Severity')} value={t(SEVERITY_LABEL[r.severity] ?? r.severity)} />
          <MobileCardRow>{r.description}</MobileCardRow>
          {mayEdit ? (
            <MobileCardRow>
              <div className="flex flex-wrap gap-2">
                <TransitionActions
                  collection="safetyIncidents"
                  row={r}
                  status={r.status}
                  table={INCIDENT_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.code ?? r.description}
                />
              </div>
            </MobileCardRow>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="AlertTriangle"
          title={t(rows.length === 0 ? 'No incidents found' : 'No incidents match the search')}
          description={rows.length === 0 ? t('Report every incident and near miss, so the causes can be investigated and fixed.') : undefined}
        />
      }
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Report Incident')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Code, location or description')}
      aria-label={t('Search incidents')}
      inputSize="sm"
    />
  )

  const modals = (
    <>
      {creating ? <SafetyIncidentFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <SafetyIncidentFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="AlertTriangle" title={t('Safety Incidents')} subtitle={t('Track and investigate workplace safety incidents')} />
        {newButton}
        {modals}
        {figures}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="AlertTriangle" title={t('Safety Incidents')} subtitle={t('Track and investigate workplace safety incidents')} />
        {newButton}
      </div>
      {modals}
      {figures}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}
