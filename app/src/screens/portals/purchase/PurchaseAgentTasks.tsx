import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Task = RowOf<'purchaseTasks'>
type StatusFilter = 'all' | Task['status']

const STATUS_TONE: Record<string, [string, string]> = {
  open: ['var(--tint-neutral)', 'var(--text-muted)'],
  in_progress: ['var(--tint-blue)', 'var(--salis-blue)'],
  done: ['var(--tint-blue)', 'var(--salis-blue)'],
  cancelled: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

const PRIORITY_TONE: Record<string, [string, string]> = {
  low: ['var(--tint-neutral)', 'var(--text-muted)'],
  normal: ['var(--tint-neutral)', 'var(--text-muted)'],
  high: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  urgent: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value.replace(/_/g, ' '))}</Badge>
}

function PriorityPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = PRIORITY_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function PurchaseAgentTasks() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="ListChecks" title={t('Tasks')} subtitle={t('Pending purchase actions')} />
        <Card className="p-4">
          <EmptyState
            icon="ListChecks"
            title={t('No tasks to show')}
            description={t('Tasks are read from the purchaseTasks collection, which needs the API.')}
          />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">purchaseTasks</span>
          </p>
        </Card>
      </div>
    )
  }

  return <TasksLive />
}

function TasksLive() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search
  if (status !== 'all') query['filter[status]'] = status

  const tasks = usePagedCollection('purchaseTasks', query, { keepPrevious: true })
  const rows = (tasks.data?.rows ?? []) as Task[]
  const total = tasks.data?.page?.total ?? 0

  const fmtDate = (v: string | null) => (v ? formatDate(v, language) : '—')

  const columns: Column<Task>[] = [
    { header: t('Title'), cell: (r) => r.title },
    { header: t('Assigned To'), cell: (r) => r.assignedTo ?? '—' },
    { header: t('Priority'), cell: (r) => <PriorityPill value={r.priority} /> },
    { header: t('Status'), cell: (r) => <StatusPill value={r.status} /> },
    { header: t('Due'), cell: (r) => fmtDate(r.dueAt) },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="ListChecks" title={t('Tasks')} subtitle={t('Pending purchase actions')} />
    : <PageHeader icon="ListChecks" title={t('Tasks')} subtitle={t('Pending purchase actions')} />

  if (tasks.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load tasks')} onRetry={() => tasks.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <Search value={search} onChange={setSearch} placeholder={t('Search tasks…')} className="w-60" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1) }}>
          <option value="all">{t('All statuses')}</option>
          <option value="open">{t('Open')}</option>
          <option value="in_progress">{t('In progress')}</option>
          <option value="done">{t('Done')}</option>
          <option value="cancelled">{t('Cancelled')}</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={tasks.isLoading}
        empty={<EmptyState icon="ListChecks" title={t('No tasks')} description={t('Create tasks to track purchasing actions and follow-ups.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.title} leading={<span className="text-xs text-muted">{r.assignedTo ?? '—'}</span>} trailing={<StatusPill value={r.status} />} />
            <MobileCardRow label={t('Priority')} value={<PriorityPill value={r.priority} />} />
            <MobileCardRow label={t('Due')} value={fmtDate(r.dueAt)} />
          </Card>
        )}
      />
    </div>
  )
}
