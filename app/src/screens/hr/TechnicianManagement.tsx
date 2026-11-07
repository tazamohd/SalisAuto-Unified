import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Search } from '@/components/ui/Search'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { ListToolbar } from '@/components/shell/ListPage'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { rowId } from '../registry/writes'
import { TechnicianFormModal } from '../registry/TechnicianFormModal'
import { TechnicianProfile } from './TechnicianProfile'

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
  const [params] = useSearchParams()
  const profileRef = params.get('tech')
  useMobileAppBar({ title: profileRef ? undefined : t('Technicians') })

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

  const editForm = editing ? <TechnicianFormModal open existingRecord={editing} onClose={() => setEditing(null)} /> : null

  /* The profile view (TechnicianProfile.dc.html) is `?tech=<id or name>` on
   * this route, so the list and the profile share one registered screen. */
  if (profileRef) {
    return (
      <>
        <TechnicianProfile techRef={profileRef} onEdit={canEdit ? (x) => setEditing(x as Tech) : undefined} />
        {editForm}
      </>
    )
  }

  if (isError) {
    return <Card><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>
  }

  const profileHref = (x: Tech) => `/technician-management?tech=${encodeURIComponent(rowId(x) ?? x.name)}`

  const columns: Column<Tech>[] = [
    { header: 'Name', cell: (x) => <span className="font-semibold text-heading">{x.name}</span> },
    { header: 'Specialty', cell: (x) => (x.specialty ? t(x.specialty) : '—') },
    { header: 'Active Jobs', cell: (x) => x.jobs ?? 0 },
    {
      header: 'Rating',
      cell: (x) =>
        x.rating ? (
          <span className="inline-flex items-center gap-1">
            <Icon name="Star" size={14} className="text-orange-ink" />
            <span className="font-mono text-sm font-semibold" dir="ltr">{x.rating}</span>
          </span>
        ) : (
          '—'
        ),
    },
    {
      header: 'Profile',
      cell: (x) => (
        /* The row opens the edit form; this link opens the profile, so it
           stops the row's click. */
        <Link
          to={profileHref(x)}
          onClick={(event) => event.stopPropagation()}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-link no-underline hover:underline"
        >
          {t('View profile')}
        </Link>
      ),
    },
  ]

  const kpis = [
    { label: 'Technicians', value: String(stats.total) },
    { label: 'Avg Active Jobs', value: stats.avgJobs.toFixed(1) },
    { label: 'Avg Rating', value: stats.avgRating != null ? stats.avgRating.toFixed(1) : '—' },
    { label: 'With Specialty', value: String(stats.withSpecialty) },
  ] as const

  const kpiRow = (
    <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
      {kpis.map((k) => (
        <KpiCard key={k.label} label={t(k.label)} labelEn={k.label} value={k.value} />
      ))}
    </KpiGrid>
  )

  const addButton = canCreate ? (
    <Button onClick={() => setCreating(true)}>
      <Icon name="Plus" size={18} />
      {t('Add Technician')}
    </Button>
  ) : undefined

  const table = (
    <DataTable
      caption="Technician records"
      columns={columns}
      rows={filtered}
      rowKey={(x) => rowId(x) ?? x.name}
      loading={isLoading}
      toolbar={
        <ListToolbar className={isMobile ? 'px-4 py-3' : undefined}>
          <Search
            value={query}
            onChange={setQuery}
            label="Search technicians"
            placeholder={t('Search technicians...')}
            className="min-w-[220px] flex-1 sm:max-w-sm"
          />
        </ListToolbar>
      }
      empty={
        <EmptyState
          icon="Users"
          title={t(techs.length === 0 ? 'No technicians yet' : 'No technicians match this search')}
          description={t(techs.length === 0 ? 'Technicians appear here once they are added to the roster.' : 'Try a different name or specialty.')}
        />
      }
      onRowClick={canEdit ? (x) => setEditing(x) : undefined}
      mobileCard={(x) => (
        <>
          <MobileCardHeader
            title={x.name}
            trailing={
              x.rating ? (
                <span className="inline-flex items-center gap-1">
                  <Icon name="Star" size={14} className="text-orange-ink" />
                  <span className="font-mono text-sm font-semibold" dir="ltr">{x.rating}</span>
                </span>
              ) : null
            }
          />
          {x.specialty ? <MobileCardRow>{t(x.specialty)}</MobileCardRow> : null}
          <Link to={profileHref(x)} onClick={(event) => event.stopPropagation()} className="text-sm font-semibold text-link">
            {t('View profile')}
          </Link>
        </>
      )}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Technicians"
        titleEn="Technicians"
        subtitle="Technician Management"
        compact={isMobile}
        breadcrumb={isMobile ? undefined : [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Technicians' }]}
        primaryAction={addButton}
      />
      {kpiRow}
      {table}
      {creating ? <TechnicianFormModal open onClose={() => setCreating(false)} /> : null}
      {editForm}
    </div>
  )
}
