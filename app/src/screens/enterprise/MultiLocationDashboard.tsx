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

/** Multi-Location (BLK-013). Previously invented rows and figures from local
 *  constants (BLK-004 bucket C converted it to an honest GAP state, since
 *  nothing in the repository was believed to serve it).
 *
 *  `branches` is real and already used by `admin/Branches.tsx` and
 *  `auth/WorkspaceSelection.tsx`. It carries only `name`, `nameAr`, `city`
 *  and `isMain` — no staff count, bay count or revenue column exists on it
 *  (`branches` is not `writable` through the generic router either; it is
 *  created by an administration flow that does not exist yet). Rather than
 *  invent the figures the design's dashboard shows, this reads exactly
 *  those four real fields as a branch directory. */

type Branch = RowOf<'branches'>

export function MultiLocationDashboard() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: branches = [], isLoading, isError, error, refetch } = useCollection('branches')

  const cities = useMemo(() => new Set(branches.map((b) => b.city).filter(Boolean)).size, [branches])
  const mainBranch = useMemo(() => branches.find((b) => b.isMain), [branches])

  const kpis = [
    { label: t('Total Branches'), value: String(branches.length), icon: 'Building2' },
    { label: t('Cities'), value: String(cities), icon: 'MapPin' },
    { label: t('Main Branch'), value: mainBranch?.name ?? '—', icon: 'Star' },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
      ))}
    </div>
  )

  if (isError) {
    return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>
  }

  const columns: Column<Branch>[] = [
    { header: t('Branch'), cell: (b) => b.name },
    { header: t('City'), cell: (b) => b.city || '—' },
    { header: t('Main'), cell: (b) => (b.isMain ? <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Main')}</Badge> : null) },
  ]

  const table = (
    <DataTable
      caption="Branch directory"
      columns={columns}
      rows={branches}
      rowKey={(b) => b.name}
      loading={isLoading}
      empty={<EmptyState icon="Building2" title={t('No branches yet')} />}
      mobileCard={(b) => (
        <>
          <MobileCardHeader title={b.name} trailing={b.isMain ? <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Main')}</Badge> : null} />
          <MobileCardRow label={t('City')}>{b.city || '—'}</MobileCardRow>
        </>
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Building2" title={t('Multi-Location')} subtitle={t('Branch overview')} />
        {kpiRow}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Building2" title={t('Multi-Location')} subtitle={t('Branch overview')} />
      {kpiRow}
      {table}
    </div>
  )
}
