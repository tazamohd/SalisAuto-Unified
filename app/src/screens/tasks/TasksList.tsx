import { useMemo, useState } from 'react'
import { KpiCard } from '@/components/ui/KpiCard'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Search } from '@/components/ui/Search'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { rowId } from '../registry/writes'

/** Tasks (F-230, BLK-004) — the real `crm_tasks` collection.
 *
 *  ### What this screen used to be
 *
 *  Eight invented tasks. `TASKS` named real-looking staff ("Yusuf Ibrahim",
 *  "Sara Al-Mutairi"), specific customer vehicles ("Replace brake pads - Toyota
 *  Camry", "Inspect BMW X5 suspension") and specific due dates, and the four KPI
 *  cards counted *those* literals — so "Overdue 1" was a count of a constant,
 *  not of anything overdue. A task list is a work queue: a fabricated one tells
 *  a service advisor to chase a customer who does not exist.
 *
 *  It now reads `crmTasks` (`GET /crm/tasks`), the table that already backs the
 *  CRM task views, with loading, error and empty states.
 *
 *  ### The KPI that could not survive
 *
 *  "Completed Today" is gone. `crm_tasks` records a `status` and nothing about
 *  *when* it changed — no completion timestamp, and `updatedAt` moves on any
 *  edit, so it cannot stand in for one. Counting today's completions is not
 *  possible, and a count labelled "today" that actually means "ever" is the same
 *  class of lie as the literals this replaces. It is now "Completed", which is
 *  what the status column can answer.
 *
 *  "Overdue" is kept because it is genuinely derivable: a due date in the past
 *  with a status that is not done. It is computed here from real rows rather
 *  than stored, so it cannot drift from the dates beside it.
 *
 *  ### On `assigned` and `due`
 *
 *  `crm_tasks` stores `assigned_to` and `due_date`, but the API does not serve
 *  those names: `registry.ts`'s `present()` for this collection projects them as
 *  `assigned` and `due`, running the date through `dateUS` on the way out. The
 *  design fixture uses the same two names, so the fixture and the API agree and
 *  a screen reads one spelling either way.
 *
 *  This screen briefly carried an `assignedTo ?? assigned` fallback, added on
 *  the mistaken belief that the API sent the column names. It never fired, and
 *  it is gone.
 *
 *  What does matter is that both fields arrive as the **empty string** rather
 *  than null when unset — `assigned: row.assignedTo ?? ''` and `dateUS(null)`
 *  returning `''`. So the fallbacks below test truthiness, not nullishness: `??`
 *  would pass `''` straight through and print an empty cell where the reader
 *  needs "Unassigned". */

type CrmTask = RowOf<'crmTasks'>

/** `priority` and `status` are stored lowercase (`medium`, `in_progress`), and
 *  the fixture agrees. Labels live here; the values stay the server's. */
const PRIORITY_LABEL: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

const PRIORITY_STYLES: Record<string, { bg: string; fg: string }> = {
  low: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  medium: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  high: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  urgent: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
}

const STATUS_LABEL: Record<string, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
  cancelled: 'Cancelled',
}

const STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  todo: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  in_progress: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  done: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  cancelled: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
}

const neutral = { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' }

/** True when a due date has passed and the task is not finished.
 *
 *  Parsed permissively because the two builds format the date differently — an
 *  ISO `due_date` from the server, a display string in the fixture. An
 *  unparseable date is *not* counted as overdue: a task cannot be proven late by
 *  a date nothing could read. */
function isOverdue(task: CrmTask, today: number): boolean {
  if (task.status === 'done' || task.status === 'cancelled') return false
  const raw = task.due
  if (!raw) return false
  const parsed = Date.parse(raw)
  return Number.isFinite(parsed) && parsed < today
}

export function TasksList() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [search, setSearch] = useState('')
  const { data: tasks = [], isLoading, isError, error, refetch } = useCollection('crmTasks')

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return tasks
    return tasks.filter((task) => {
      const assignee = task.assigned
      return (
        task.title.toLowerCase().includes(query) ||
        assignee.toLowerCase().includes(query) ||
        (task.type ?? '').toLowerCase().includes(query)
      )
    })
  }, [tasks, search])

  const kpis = useMemo(() => {
    /* Midnight today, so "overdue" means a date before today rather than a
     * moment a few hours ago. */
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const today = startOfToday.getTime()

    let inProgress = 0
    let overdue = 0
    let done = 0
    for (const task of tasks) {
      if (task.status === 'in_progress') inProgress++
      if (task.status === 'done') done++
      if (isOverdue(task, today)) overdue++
    }

    return [
      { label: t('Total Tasks'), value: String(tasks.length), icon: 'CheckSquare', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
      { label: t('In Progress'), value: String(inProgress), icon: 'Loader', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
      { label: t('Overdue'), value: String(overdue), icon: 'AlertTriangle', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
      /* Not "Completed Today" — nothing records when a task was completed. */
      { label: t('Completed'), value: String(done), icon: 'CheckCircle', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    ]
  }, [tasks, t])

  const columns: Column<CrmTask>[] = [
    { header: 'Task', cell: (task) => <span className="font-medium text-heading">{task.title}</span> },
    { header: 'Assignee', cell: (task) => task.assigned || <span className="text-muted">{t('Unassigned')}</span> },
    {
      header: 'Priority',
      cell: (task) => {
        const style = PRIORITY_STYLES[task.priority] ?? neutral
        return (
          <Badge background={style.bg} color={style.fg}>
            {t(PRIORITY_LABEL[task.priority] ?? task.priority)}
          </Badge>
        )
      },
    },
    { header: 'Due Date', cell: (task) => task.due || <span className="text-muted">{t('No due date')}</span> },
    {
      header: 'Status',
      cell: (task) => {
        const style = STATUS_STYLES[task.status] ?? neutral
        return (
          <Badge background={style.bg} color={style.fg}>
            {t(STATUS_LABEL[task.status] ?? task.status)}
          </Badge>
        )
      },
    },
    { header: 'Type', cell: (task) => (task.type ? t(task.type) : <span className="text-muted">—</span>) },
  ]

  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader icon="CheckSquare" title={t('Tasks')} subtitle={t('Task management and tracking')} />
        <Search
          value={search}
          onChange={setSearch}
          placeholder={t('Search tasks...')}
          className="w-full sm:w-[260px]"
          compact
        />
      </div>

      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-4 gap-4'}>
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <DataTable
        caption="Tasks"
        columns={columns}
        rows={filtered}
        rowKey={(task) => rowId(task) ?? task.title}
        loading={isLoading}
        empty={
          <EmptyState
            icon="CheckSquare"
            title={t(tasks.length === 0 ? 'No tasks yet' : 'No tasks match the search')}
            description={tasks.length === 0 ? t('Tasks raised against customers and jobs appear here.') : undefined}
          />
        }
        mobileCard={(task) => {
          const statusStyle = STATUS_STYLES[task.status] ?? neutral
          const priorityStyle = PRIORITY_STYLES[task.priority] ?? neutral
          return (
            <>
              <MobileCardHeader
                leading={
                  <div className="flex items-center gap-2">
                    <span
                      className="flex rounded-lg p-1.5"
                      style={{ background: statusStyle.bg, color: statusStyle.fg }}
                      aria-hidden
                    >
                      <Icon name="CheckSquare" size={14} />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-heading">{task.title}</p>
                      <p className="text-xs text-muted">{task.assigned || t('Unassigned')}</p>
                    </div>
                  </div>
                }
                trailing={
                  <Badge background={priorityStyle.bg} color={priorityStyle.fg}>
                    {t(PRIORITY_LABEL[task.priority] ?? task.priority)}
                  </Badge>
                }
              />
              <MobileCardRow label={t('Due')} value={task.due || t('No due date')} />
              <MobileCardRow
                label={t('Status')}
                value={
                  <Badge background={statusStyle.bg} color={statusStyle.fg}>
                    {t(STATUS_LABEL[task.status] ?? task.status)}
                  </Badge>
                }
              />
            </>
          )
        }}
      />
    </div>
  )
}
