import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { rowId } from '../registry/writes'
import { TechnicianFormModal } from '../registry/TechnicianFormModal'

/** Technicians (BLK-013). Previously invented rows and figures from local
 *  constants (BLK-004 bucket C converted it to an honest GAP state, since
 *  nothing in the repository served it at the time).
 *
 *  `technicians` is real and already carries `name`, `specialty`,
 *  `activeJobs` and `rating` — the same collection `/technicians`
 *  (`Registries.tsx`) lists and the same `TechnicianFormModal` that screen
 *  already creates, edits and deletes through. This screen is that same
 *  collection presented as a management console instead of a plain
 *  registry table: real KPIs computed from the rows themselves rather than
 *  the spec's invented "On Duty" / "Certifications Expiring" figures,
 *  since neither an on-duty clock nor a certifications field exists in the
 *  schema — inventing them would be exactly the fabrication BLK-013 exists
 *  to close. */

type Tech = RowOf<'technicians'>

export function TechnicianManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const { data: techs = [], isLoading, isError, error, refetch } = useCollection('technicians')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Tech | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return techs
    return techs.filter((x) => [x.name, x.specialty].some((v) => (v ?? '').toLowerCase().includes(needle)))
  }, [techs, query])

  const stats = useMemo(() => {
    const total = techs.length
    const avgJobs = total ? techs.reduce((sum, x) => sum + (x.jobs ?? 0), 0) / total : 0
    /* `present()` serves `rating` as a string, and an unrated technician as
     * `''` rather than null (server/src/registry.ts). `Number('')` is 0, not
     * NaN, so parsing first and filtering NaN would count every unrated
     * technician as a zero rating and drag the average down. Filter on the
     * string being present — the same truthiness the Rating column uses to
     * render an em dash. */
    const rated = techs.filter((x) => x.rating).map((x) => Number(x.rating)).filter((n) => !Number.isNaN(n))
    const avgRating = rated.length ? rated.reduce((sum, n) => sum + n, 0) / rated.length : null
    const withSpecialty = techs.filter((x) => x.specialty).length
    return { total, avgJobs, avgRating, withSpecialty }
  }, [techs])

  const canCreate = can('technicians', 'c')
  const canEdit = can('technicians', 'e')

  if (isError) {
    return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>
  }

  const columns: Column<Tech>[] = [
    { header: 'Name', cell: (x) => x.name },
    { header: 'Specialty', cell: (x) => (x.specialty ? t(x.specialty) : '—') },
    { header: 'Active Jobs', cell: (x) => x.jobs ?? 0 },
    {
      header: 'Rating',
      cell: (x) =>
        x.rating ? (
          <span className="inline-flex items-center gap-1">
            <Icon name="Star" size={13} className="text-salis-orange-ink" />
            <span className="font-mono text-[13px]" dir="ltr">{x.rating}</span>
          </span>
        ) : (
          '—'
        ),
    },
  ]

  const kpis = [
    { label: t('Technicians'), value: String(stats.total), icon: 'UserCog' },
    { label: t('Avg Active Jobs'), value: stats.avgJobs.toFixed(1), icon: 'Wrench', mono: true },
    { label: t('Avg Rating'), value: stats.avgRating != null ? stats.avgRating.toFixed(1) : '—', icon: 'Star', mono: true },
    { label: t('With Specialty'), value: String(stats.withSpecialty), icon: 'Tag' },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" mono={'mono' in k ? k.mono : undefined} />
      ))}
    </div>
  )

  const table = (
    <DataTable
      caption="Technician records"
      columns={columns}
      rows={filtered}
      rowKey={(x) => rowId(x) ?? x.name}
      loading={isLoading}
      empty={
        query.trim() ? (
          <EmptyState icon="Search" title={t('No technicians found')} description={t('Try a different search term.')} />
        ) : (
          <EmptyState icon="UserCog" title={t('No technicians yet')} description={t('Add a technician to start assigning work.')} />
        )
      }
      onRowClick={canEdit ? (x) => setEditing(x) : undefined}
      mobileCard={(x) => (
        <MobileCardHeader
          title={x.name}
          trailing={
            x.rating ? (
              <span className="inline-flex items-center gap-1">
                <Icon name="Star" size={13} className="text-salis-orange-ink" />
                <span className="font-mono text-[13px]" dir="ltr">{x.rating}</span>
              </span>
            ) : null
          }
        />
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader
          icon="UserCog"
          title={t('Technicians')}
          subtitle={t('Technician Management')}
          actions={
            canCreate ? (
              <Button size="md" onClick={() => setCreating(true)}>
                <Icon name="Plus" size={16} />
                {t('Add Technician')}
              </Button>
            ) : null
          }
        />
        {kpiRow}
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search technicians...')}
          aria-label={t('Search technicians')}
          inputSize="sm"
        />
        {table}
        {creating ? <TechnicianFormModal open onClose={() => setCreating(false)} /> : null}
        {editing ? <TechnicianFormModal open existingRecord={editing} onClose={() => setEditing(null)} /> : null}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="UserCog" title={t('Technicians')} subtitle={t('Technician Management')} />
      {kpiRow}
      <div className="flex items-center gap-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search technicians...')}
          aria-label={t('Search technicians')}
          className="max-w-xs"
        />
        <div className="flex-1" />
        {canCreate ? (
          <Button size="md" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={16} />
            {t('Add Technician')}
          </Button>
        ) : null}
      </div>
      {table}
      {creating ? <TechnicianFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <TechnicianFormModal open existingRecord={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}
