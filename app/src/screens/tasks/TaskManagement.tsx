import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { KanbanView, type KanbanColumn } from '@/components/ui/KanbanView'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { rowId } from '../registry/writes'
import { CrmTaskFormModal } from '../crm/CrmTaskFormModal'

/** Task Board (BLK-013). Previously invented rows and figures from local
 *  constants (BLK-004 bucket C converted it to an honest GAP state, since
 *  nothing in the repository served it at the time).
 *
 *  `crm_tasks` is not actually CRM-specific in the schema — `title`,
 *  `assignedTo`, `dueDate`, `priority`, `status`, `type`, nothing links it
 *  to a lead or opportunity — it is the same generic work-queue table
 *  `TasksList.tsx` (F-230) already reads as a flat list. This screen is
 *  that same collection as a status board instead: one column per
 *  `status`, using the same `CrmTaskFormModal` the CRM calendar already
 *  creates and edits tasks through, so a status change is a real
 *  `PATCH /crm/tasks/:id` like everywhere else this collection is
 *  edited. */

type Task = RowOf<'crmTasks'>

const COLUMNS: { status: string; title: string; icon: string }[] = [
  { status: 'todo', title: 'To Do', icon: 'Circle' },
  { status: 'in_progress', title: 'In Progress', icon: 'Clock' },
  { status: 'done', title: 'Done', icon: 'CheckCircle' },
  { status: 'cancelled', title: 'Cancelled', icon: 'XCircle' },
]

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

export function TaskManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const { data: tasks = [], isLoading, isError, error, refetch } = useCollection('crmTasks')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)

  const canCreate = can('crm', 'c')
  const canEdit = can('crm', 'e')

  const byId = useMemo(() => {
    const map = new Map<string, Task>()
    for (const task of tasks) {
      const id = rowId(task)
      if (id) map.set(id, task)
    }
    return map
  }, [tasks])

  const columns: KanbanColumn[] = COLUMNS.map((col) => ({
    id: col.status,
    title: col.title,
    icon: col.icon,
    cards: tasks
      .filter((task) => task.status === col.status)
      .map((task) => {
        const id = rowId(task) ?? task.title
        const style = PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.medium
        return {
          id,
          content: (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-medium text-heading">{task.title}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>{task.assigned || t('Unassigned')}</span>
                {task.due ? <span>{t(task.due)}</span> : null}
              </div>
              <Badge background={style.bg} color={style.fg}>
                {t(PRIORITY_LABEL[task.priority] ?? task.priority)}
              </Badge>
            </div>
          ),
        }
      }),
  }))

  const handleCardClick = canEdit
    ? (cardId: string) => {
        const task = byId.get(cardId)
        if (task) setEditing(task)
      }
    : undefined

  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const header = canCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New Task')}
    </Button>
  ) : null

  /* The board's own states (BLK-013 pack U): a read in flight says so rather
   * than showing nothing, and an organisation with no tasks at all is told
   * how to start — the empty columns stay, as the place a new task lands. */
  const board = isLoading ? (
    <Loading label="Loading tasks..." />
  ) : (
    <>
      {tasks.length === 0 ? (
        <EmptyState
          icon="ListTodo"
          title={t('No tasks yet')}
          description={t(canCreate ? 'Create one with New Task; it lands in To Do.' : 'Tasks appear here once someone creates one.')}
        />
      ) : null}
      <KanbanView columns={columns} onCardClick={handleCardClick} />
    </>
  )

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {isMobile ? (
        <MobilePageHeader icon="ListTodo" title={t('Task Board')} subtitle={t('Manage tasks')} actions={header} />
      ) : (
        <div className="flex items-center justify-between">
          <PageHeader icon="ListTodo" title={t('Task Board')} subtitle={t('Manage tasks')} />
          {header}
        </div>
      )}

      {board}

      {creating ? <CrmTaskFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? (
        <CrmTaskFormModal open onClose={() => setEditing(null)} existingRecord={editing} />
      ) : null}
    </div>
  )
}
