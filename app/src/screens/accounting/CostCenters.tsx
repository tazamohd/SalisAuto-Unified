import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'

/** Cost Centers (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  on the belief that no `costCenters` collection exists anywhere.
 *
 *  `departments` is real and already used by `StaffDirectory.tsx` and
 *  `Accounting.tsx`'s own `Departments` screen, which already lists this
 *  exact data (name, head, headcount, cost center, branch) under the
 *  "Departments" heading. There is no budget, spend or variance figure
 *  anywhere behind a cost center — the design's "budget tracking" framing
 *  has no backing data — so this reads the same real fields as a cost-center
 *  directory rather than inventing the numbers. It stays read-only: creating
 *  a department is `Departments.tsx`'s own action, and duplicating it here
 *  risks the two screens disagreeing about what a department is. */

/* `_id` is the row's own identity from `meta()`; the cost-center code is not
 * unique (a department may carry none, and `present()` then serves `''`) and
 * neither is the name, so keying on either risks two React rows sharing a key. */
type Department = RowOf<'departments'> & { _id?: string }

export function CostCenters() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [search, setSearch] = useState('')
  const { data: departments = [], isLoading, isError, error, refetch } = useCollection('departments')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return departments
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.costCenter ?? '').toLowerCase().includes(q) ||
        (d.head ?? '').toLowerCase().includes(q),
    )
  }, [departments, search])

  const totalHeadcount = useMemo(() => departments.reduce((sum, d) => sum + (d.headcount ?? 0), 0), [departments])
  const withCostCenter = useMemo(() => departments.filter((d) => d.costCenter).length, [departments])

  const kpis = [
    { label: t('Cost Centers'), value: String(withCostCenter), icon: 'Target' },
    { label: t('Departments'), value: String(departments.length), icon: 'Building2' },
    { label: t('Total Headcount'), value: String(totalHeadcount), icon: 'Users' },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-3 gap-3 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
      ))}
    </div>
  )

  if (isError) {
    return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>
  }

  const columns: Column<Department>[] = [
    { header: t('Cost Center'), cell: (d) => d.costCenter || '—', code: true },
    {
      header: t('Department'),
      cell: (d) => (
        <span className="flex items-center gap-2">
          <Icon name={d.icon} size={15} className="text-salis-blue" />
          {t(d.name)}
        </span>
      ),
    },
    { header: t('Department Head'), cell: (d) => d.head || '—' },
    { header: t('Headcount'), cell: (d) => d.headcount },
    { header: t('Branch'), cell: (d) => t(d.branch) },
  ]

  const table = (
    <DataTable
      caption="Cost centers by department"
      columns={columns}
      rows={filtered}
      rowKey={(d, index) => d._id ?? `${d.costCenter || d.name}-${index}`}
      loading={isLoading}
      empty={<EmptyState icon="Target" title={t('No cost centers yet')} />}
      mobileCard={(d) => (
        <>
          <MobileCardHeader
            title={t(d.name)}
            trailing={<span className="font-mono text-xs text-muted" dir="ltr">{d.costCenter || '—'}</span>}
          />
          <MobileCardRow label={t('Department Head')}>{d.head || '—'}</MobileCardRow>
          <MobileCardRow label={t('Headcount')}>{d.headcount}</MobileCardRow>
          <MobileCardRow label={t('Branch')}>{t(d.branch)}</MobileCardRow>
        </>
      )}
    />
  )

  const searchInput = (
    <Input
      icon="Search"
      inputSize="sm"
      value={search}
      onChange={(e) => setSearch(e.target.value)}
      placeholder={t('Search cost centers...')}
      className="w-full sm:w-64"
      aria-label={t('Search cost centers')}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Target" title={t('Cost Centers')} subtitle={t('Departments and their cost centers')} />
        {kpiRow}
        {searchInput}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Target" title={t('Cost Centers')} subtitle={t('Departments and their cost centers')} />
      {kpiRow}
      {searchInput}
      {table}
    </div>
  )
}
