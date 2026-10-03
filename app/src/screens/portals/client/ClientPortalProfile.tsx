import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Row = RowOf<'clientProfiles'>

const LANG_TONE: Record<string, [string, string]> = {
  ar: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  en: ['var(--tint-blue)', 'var(--salis-blue)'],
}

function LangBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = LANG_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function ClientPortalProfile() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="User" title={t('Client Profiles')} subtitle={t('Customer information and preferences')} />
        <Card className="p-4">
          <EmptyState icon="User" title={t('No profiles')} description={t('Client profiles are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">clientProfiles</span>
          </p>
        </Card>
      </div>
    )
  }

  return <ProfilesLive />
}

function ProfilesLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('clientProfiles', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Name'), cell: (r) => r.fullName },
    { header: t('Email'), cell: (r) => r.email ?? '—' },
    { header: t('Phone'), cell: (r) => r.phone ?? '—' },
    { header: t('Vehicles'), cell: (r) => <span className="font-mono tabular-nums">{r.vehicleCount}</span> },
    { header: t('Language'), cell: (r) => <LangBadge value={r.preferredLanguage} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="User" title={t('Profiles')} subtitle={t('Client profiles')} />
    : <PageHeader icon="User" title={t('Client Profiles')} subtitle={t('Customer information and preferences')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load profiles')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search profiles…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="User" title={t('No profiles')} description={t('No client profiles found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.fullName} trailing={<LangBadge value={r.preferredLanguage} />} />
            <MobileCardRow label={t('Email')} value={r.email ?? '—'} />
            <MobileCardRow label={t('Phone')} value={r.phone ?? '—'} />
            <MobileCardRow label={t('Vehicles')} value={String(r.vehicleCount)} />
          </Card>
        )}
      />
    </div>
  )
}
