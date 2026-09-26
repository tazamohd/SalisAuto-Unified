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
import { NONCONFORMITY_TRANSITIONS, type NonconformityRow, type NonconformityStatus } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { NonconformityFormModal } from './NonconformityFormModal'
import { IsoDate, NotTrackedNote, Pill, ServerTotalsNote, TransitionActions, type Tone } from './shared'

/** ISO Quality Management (BLK-013 wave 2, pack AF).
 *
 *  Was an honest `GapCard`. It is now the nonconformity and corrective-action
 *  (CAPA) register, `qualityNonconformities`
 *  (`GET/POST/PATCH /quality/nonconformities`), walked through
 *  `raised → investigating → action → verified → closed` by buttons that offer
 *  only the moves `NONCONFORMITY_TRANSITIONS` allows. The server holds the
 *  same table and two rules besides: no record reaches `action` without a
 *  corrective action written down, and none is verified without its root
 *  cause. Who verified it and when are the server's, from the move itself.
 *
 *  A nonconformity found on a job links to it by the job card's code, which
 *  the server resolves to one of this organization's job cards or refuses.
 *
 *  The four figures come from `GET /quality/summary`, over every record.
 *  The design's "compliance score" is not shown: no audit result is recorded
 *  anywhere to score, and the endpoint says so (`complianceScoreTracked`). */

const STATUS_TONE: Record<NonconformityStatus, Tone> = {
  raised: 'orange',
  investigating: 'blue',
  action: 'bright',
  verified: 'navy',
  closed: 'neutral',
}
const STATUS_LABEL: Record<NonconformityStatus, string> = {
  raised: 'Raised',
  investigating: 'Investigating',
  action: 'Action',
  verified: 'Verified',
  closed: 'Closed',
}
const MOVE_LABEL: Partial<Record<NonconformityStatus, string>> = {
  investigating: 'Investigate',
  action: 'Start Action',
  verified: 'Verify',
  closed: 'Close',
}
const SEVERITY_TONE: Record<string, Tone> = { minor: 'neutral', major: 'orange', critical: 'orange' }
const SEVERITY_LABEL: Record<string, string> = { minor: 'Minor', major: 'Major', critical: 'Critical' }

export function ISOQualityManagement() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('qualityNonconformities')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<NonconformityRow | null>(null)

  const mayCreate = can('quality', 'c')
  const mayEdit = can('quality', 'e')
  const summary = useQuery({
    queryKey: ['compliance-report', 'quality'],
    queryFn: () => complianceReports!.qualitySummary(),
    enabled: complianceReports !== null,
  })

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.code, r.title, r.jobCardCode, r.raisedByName].some((v) => (v ?? '').toLowerCase().includes(needle)),
    )
  }, [rows, query])

  const stats: Stat[] | null = summary.data
    ? [
        { label: 'Total NCs', value: summary.data.nonconformities.total, caption: 'All records', highlight: true },
        { label: 'Open', value: summary.data.nonconformities.open, caption: 'Raised, investigating or in action', tone: 'warning' },
        { label: 'Overdue Actions', value: summary.data.nonconformities.overdue, caption: 'Action due date passed', tone: 'warning' },
        { label: 'Closed This Month', value: summary.data.nonconformities.closedThisMonth, caption: 'Verified and closed', tone: 'info' },
      ]
    : null

  const columns: Column<NonconformityRow>[] = [
    { header: 'Code', cell: (r) => r.code ?? '—', code: true },
    { header: 'Nonconformity', cell: (r) => r.title },
    {
      header: 'Severity',
      cell: (r) => <Pill tone={SEVERITY_TONE[r.severity] ?? 'neutral'}>{t(SEVERITY_LABEL[r.severity] ?? r.severity)}</Pill>,
    },
    { header: 'Job Card', cell: (r) => r.jobCardCode ?? '—', code: true },
    {
      header: 'Action Due',
      cell: (r) => (
        <span className="flex items-center gap-2">
          <IsoDate value={r.actionDueDate} />
          {r.overdue ? <Pill tone="orange">{t('Overdue')}</Pill> : null}
        </span>
      ),
    },
    { header: 'Status', cell: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: NonconformityRow) => (
              <div className="flex flex-wrap items-center gap-2">
                <TransitionActions
                  collection="qualityNonconformities"
                  row={r}
                  status={r.status}
                  table={NONCONFORMITY_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.title}
                />
                {r.status !== 'closed' ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.title}`}>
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

  const figures = complianceReports === null ? (
    <ServerTotalsNote endpoint="quality/summary" />
  ) : stats ? (
    <>
      <StatRow stats={stats} />
      <NotTrackedNote>
        {t('No compliance score is shown: no audit result is recorded anywhere to score.')}
      </NotTrackedNote>
    </>
  ) : null

  const table = (
    <DataTable
      caption="Nonconformities"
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
          <MobileCardRow label={t('Severity')} value={t(SEVERITY_LABEL[r.severity] ?? r.severity)} />
          <MobileCardRow label={t('Action Due')}>
            <IsoDate value={r.actionDueDate} />
          </MobileCardRow>
          {mayEdit ? (
            <MobileCardRow>
              <div className="flex flex-wrap gap-2">
                <TransitionActions
                  collection="qualityNonconformities"
                  row={r}
                  status={r.status}
                  table={NONCONFORMITY_TRANSITIONS}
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
          icon="Award"
          title={t(rows.length === 0 ? 'No nonconformities recorded' : 'No nonconformities match the search')}
          description={rows.length === 0 ? t('Raise one when an inspection, an audit or a customer finds work that did not meet the standard.') : undefined}
        />
      }
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Report Non-Conformance')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Code, nonconformity or job card')}
      aria-label={t('Search nonconformities')}
      inputSize="sm"
    />
  )

  const modals = (
    <>
      {creating ? <NonconformityFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <NonconformityFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Award" title={t('ISO Quality Management')} subtitle={t('Quality control and non-conformance tracking')} />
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
        <PageHeader icon="Award" title={t('ISO Quality Management')} subtitle={t('Quality control and non-conformance tracking')} />
        {newButton}
      </div>
      {modals}
      {figures}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}
