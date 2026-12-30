// Design: project/workshop-flow/ShiftRoster.dc.html
import { useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { BoardPage } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { cn } from '@/lib/cn'
import { bilingualReason } from '@/lib/refusal-text'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Search } from '@/components/ui/Search'
import { Tab, TabList, Tabs } from '@/components/ui/Tabs'
import { StaffRotation } from './StaffRotation'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { isLive, repository } from '@/data/repository'
import {
  MAX_PAGE_SIZE,
  RepositoryError,
  useBulk,
  useCollection,
  useCreate,
  useDelete,
  usePagedCollection,
  queryKeys,
  useUpdate,
  type RowOf,
} from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import {
  addDays,
  buildGrid,
  draftShiftIds,
  onShiftCount,
  weekDays,
  weekStartOf,
  type GridShift,
} from './roster-week'

/** Staff Scheduling (BLK-013, pack U) — the day's roster.
 *
 *  Reads `staffSchedules` (`GET /staff-schedules?filter[workDate]=…`) a day at a
 *  time, and writes it through the same collection: add a shift, publish or
 *  unpublish one (or every draft on the day at once), delete one. It replaced
 *  the honest gap shell in `StaffGap.tsx`, which named this collection before
 *  anything served it.
 *
 *  Who may write the roster also gets a Rotation view (`StaffRotation.tsx`):
 *  shift templates, repeating patterns and generating drafts from them.
 *
 *  What the server decides, so this screen does not:
 *
 *   - **Overlap.** One employee's shifts may touch but never overlap. The
 *     writer names the clash (a 422 on `startMinute`, shown on the form), and a
 *     database constraint holds the rule across branches this screen cannot see
 *     (a 409). Nothing here pre-checks it — a partial client check would be a
 *     second, weaker copy of the rule.
 *   - **Branch.** A shift belongs to the employee's branch; it is never sent. A
 *     branch manager only sees, and so only schedules, their own branch's
 *     people — that is RLS, not a filter here.
 *   - **Who sees drafts.** A technician's read returns published shifts only,
 *     so a draft roster never reaches the floor. The screen says so rather than
 *     leaving a technician to wonder why a colleague's shift is missing.
 *   - **`publishedAt`.** Derived from the flag server-side.
 *
 *  Times are minutes from the day's midnight on the wire and `HH:MM` on screen.
 *  An end at or before the start means the next day (an overnight shift), which
 *  the form says before it is sent and the row marks with "+1 day".
 *
 *  With no API the screen shows the roster as a `NotAvailable` region — never
 *  an invented roster.
 */

type Shift = RowOf<'staffSchedules'>
type Employee = RowOf<'employees'>
type PublishedFilter = 'all' | 'published' | 'draft'

const WEEKDAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const

const ROTA_CRUMBS = [{ label: 'Technicians & bays', to: '/service-bay-dashboard' }] as const

const MINUTES_PER_DAY = 1440

/** Today in the device's own calendar — the day a roster screen opens on. */
function todayIso(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** `'08:30'` → 510; null for anything that is not a time. */
function toMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const minutes = Number(match[1]) * 60 + Number(match[2])
  return minutes < MINUTES_PER_DAY ? minutes : null
}

export function StaffScheduling() {
  const { can } = useSession()

  if (!isLive) {
    return (
      <BoardPage
        crumbs={ROTA_CRUMBS}
        title="Shift rota"
        subtitle="Shift and roster planning"
        backTo="/service-bay-dashboard"
      >
        <NotAvailable
          title="Roster"
          reason="Shifts are kept on the workshop's server, which this build is not connected to."
        />
      </BoardPage>
    )
  }

  return <LiveSchedule mayCreate={can('technicians', 'c')} mayEdit={can('technicians', 'e')} mayDelete={can('technicians', 'd')} />
}

function LiveSchedule({ mayCreate, mayEdit, mayDelete }: { mayCreate: boolean; mayEdit: boolean; mayDelete: boolean }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const [day, setDay] = useState(todayIso)
  /* Planning is for whoever writes the roster; a technician sees the published
   * shifts and has no second view. */
  const [view, setView] = useState('roster')
  const [published, setPublished] = useState<PublishedFilter>('all')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const filter: Record<string, string | boolean> = { workDate: day }
  if (published !== 'all') filter.published = published === 'published'
  const shifts = usePagedCollection('staffSchedules', {
    filter,
    sort: 'startMinute:asc',
    pageSize: MAX_PAGE_SIZE,
    ...(search.trim() ? { q: search.trim() } : {}),
  })

  const update = useUpdate('staffSchedules')
  const remove = useDelete('staffSchedules')
  const bulk = useBulk('staffSchedules')
  const isMobile = useIsMobile()

  /* The week grid. `workDate` filters on equality only, so a week is seven
   * reads under the collection's own key prefix: a write that invalidates
   * `staffSchedules` refreshes the grid with the day table. */
  const days = weekDays(weekStartOf(day))
  const weekReads = useQueries({
    queries: days.map((workDate) => {
      const query = { filter: { workDate }, sort: 'startMinute:asc', pageSize: MAX_PAGE_SIZE }
      return {
        queryKey: queryKeys.list('staffSchedules', query),
        queryFn: () => repository.staffSchedules.list(query),
        enabled: !isMobile,
      }
    }),
  })
  const weekLoading = weekReads.some((read) => read.isLoading)
  const weekFailure = weekReads.find((read) => read.isError)
  const weekShifts = weekReads.flatMap((read) => (read.data?.rows ?? []) as readonly Shift[])
  const grid = buildGrid(weekShifts as readonly GridShift[], days)
  const weekDrafts = draftShiftIds(
    weekShifts.map((row) => ({ ...(row as GridShift), id: rowId(row) ?? undefined })),
  )

  const rows: readonly Shift[] = shifts.data?.rows ?? []
  const total = shifts.data?.page.total ?? rows.length
  const drafts = rows.filter((row) => !row.published)

  const failure = (title: string, cause: unknown) =>
    toast.show({
      title: t(title),
      description: bilingualReason(cause, rtl) ?? (cause instanceof RepositoryError ? cause.message : String(cause)),
      error: true,
    })

  const togglePublished = async (shift: Shift) => {
    const id = rowId(shift)
    if (!id) return
    setBusyId(id)
    try {
      await update.mutateAsync({ id, patch: { published: !shift.published } })
      toast.show({ title: shift.published ? t('Shift unpublished') : t('Shift published'), description: shift.employeeName })
    } catch (cause) {
      failure('Could not update shift', cause)
    } finally {
      setBusyId(null)
    }
  }

  const publishIds = async (ids: string[]) => {
    if (ids.length === 0) return
    setBusyId('bulk')
    try {
      await bulk.mutateAsync({ kind: 'update', ids, patch: { published: true } })
      toast.show({ title: t('Drafts published') })
    } catch (cause) {
      failure('Could not publish shifts', cause)
    } finally {
      setBusyId(null)
    }
  }
  const publishAll = () => publishIds(drafts.map((row) => rowId(row)).filter((id): id is string => Boolean(id)))
  const publishWeek = () => publishIds(weekDrafts)

  const deleteShift = async (shift: Shift) => {
    const id = rowId(shift)
    if (!id) return
    const ok = await confirm({
      title: 'Delete this shift?',
      description: 'The shift is removed from the roster. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    setBusyId(id)
    try {
      await remove.mutateAsync({ id })
      toast.show({ title: t('Shift deleted'), description: shift.employeeName })
    } catch (cause) {
      failure('Could not delete shift', cause)
    } finally {
      setBusyId(null)
    }
  }

  const timeCell = (shift: Shift) => (
    <span className="font-mono text-heading" dir="ltr">
      {shift.startTime}–{shift.endTime}
      {shift.overnight ? <span className="ms-1.5 text-[11px] text-salis-orange-ink">{t('+1 day')}</span> : null}
    </span>
  )

  const statusPill = (shift: Shift) =>
    shift.published ? (
      <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Published')}</Badge>
    ) : (
      <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">{t('Draft')}</Badge>
    )

  const actionCell = (shift: Shift) => {
    const id = rowId(shift)
    const busy = busyId === id
    return (
      <div className="flex flex-wrap gap-2">
        {mayEdit ? (
          <Button variant="subtle" disabled={busy} onClick={() => void togglePublished(shift)}>
            <Icon name={shift.published ? 'EyeOff' : 'Send'} size={13} />
            {shift.published ? t('Unpublish') : t('Publish')}
          </Button>
        ) : null}
        {mayDelete ? (
          <Button
           
            variant="ghost"
            disabled={busy}
            aria-label={`${t('Delete shift')} ${shift.employeeName}`}
            onClick={() => void deleteShift(shift)}
          >
            <Icon name="Trash2" size={13} />
          </Button>
        ) : null}
      </div>
    )
  }

  const columns: Column<Shift>[] = [
    { header: 'Employee', cell: (shift) => <span className="font-medium text-heading">{shift.employeeName}</span> },
    { header: 'Time', cell: timeCell },
    { header: 'Role', cell: (shift) => <span className="text-body">{shift.roleLabel ?? '—'}</span> },
    { header: 'Bay', cell: (shift) => <span className="text-body">{shift.bay ?? '—'}</span> },
    { header: 'Status', cell: statusPill },
    ...(mayEdit || mayDelete ? [{ header: 'Actions', cell: actionCell }] : []),
  ]

  const publishRota = mayEdit ? (
    <Button disabled={weekDrafts.length === 0 || busyId === 'bulk'} onClick={() => void publishWeek()}>
      <Icon name="Send" size={14} />
      {t('Publish rota')}
      {weekDrafts.length > 0 ? ` (${weekDrafts.length})` : ''}
    </Button>
  ) : null

  const weekNav = (
    <>
      <Button variant="outline" aria-label={t('Previous week')} onClick={() => setDay((d) => addDays(d, -7))}>
        <Icon name="ChevronLeft" size={15} className="rtl:rotate-180" />
      </Button>
      <span dir="ltr" className="font-mono text-label text-muted">{`${days[0]} – ${days[6]}`}</span>
      <Button variant="outline" aria-label={t('Next week')} onClick={() => setDay((d) => addDays(d, 7))}>
        <Icon name="ChevronRight" size={15} className="rtl:rotate-180" />
      </Button>
    </>
  )

  const dayButton = (iso: string, index: number, compact: boolean) => (
    <button
      type="button"
      aria-pressed={iso === day}
      onClick={() => setDay(iso)}
      className={cn(
        'flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-px rounded-lg border border-solid px-1 text-xs font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        compact ? '' : 'w-full',
        iso === day ? 'border-salis-blue bg-salis-blue text-white' : 'border-border bg-card text-heading',
      )}
    >
      <span>{t(WEEKDAYS[index])}</span>
      <span dir="ltr" className="text-[11px] font-normal">{compact ? iso.slice(8) : iso.slice(5)}</span>
    </button>
  )

  const weekGrid = weekFailure ? (
    <ErrorState description={weekFailure.error?.message} onRetry={() => weekReads.forEach((read) => void read.refetch())} />
  ) : weekLoading ? (
    <Loading label="Loading the week..." />
  ) : grid.length === 0 ? (
    <EmptyState icon="Calendar" title={t('No shifts this week')} description={t('Shifts added to this week appear here.')} />
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-separate border-spacing-1.5 text-sm">
        <caption className="sr-only">{t('Shift rota for the week')}</caption>
        <thead>
          <tr>
            <th scope="col" className="p-1 text-start font-semibold text-heading">{t('Technician')}</th>
            {days.map((iso, index) => (
              <th key={iso} scope="col" className="p-0">{dayButton(iso, index, false)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row) => (
            <tr key={row.employeeId}>
              <th scope="row" className="p-1 text-start font-normal">
                <span className="flex flex-col">
                  <span className="font-semibold text-heading">{row.name}</span>
                  {row.role ? <span className="text-xs text-muted">{row.role}</span> : null}
                </span>
              </th>
              {row.cells.map((cell, index) => (
                <td key={days[index]} className="p-0">
                  <span
                    className={cn(
                      'flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-semibold',
                      cell.length === 0
                        ? 'border border-solid border-border bg-inset text-muted'
                        : cell.every((shift) => shift.published)
                          ? 'bg-tint-blue text-salis-blue'
                          : 'bg-tint-orange text-salis-orange-ink',
                      days[index] === day && 'outline outline-2 outline-offset-1 outline-salis-navy',
                    )}
                  >
                    {cell.length === 0 ? (
                      <span>{t('Rest')}</span>
                    ) : (
                      cell.map((shift) => (
                        <span key={`${shift.startTime}-${shift.endTime}`} dir="ltr" className="font-mono">
                          {shift.startTime}–{shift.endTime}
                        </span>
                      ))
                    )}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 mt-2 flex flex-wrap gap-4 text-xs text-muted">
        <span>{t('Blue: published')}</span>
        <span>{t('Orange: draft')}</span>
        <span>{`${t('On shift')} ${onShiftCount(grid, days.indexOf(day))} / ${grid.length}`}</span>
      </p>
    </div>
  )

  const viewTabs =
    mayCreate || mayEdit ? (
      <Tabs value={view} onChange={setView}>
        <TabList label="Shift rota views">
          <Tab id="roster">{t('Roster')}</Tab>
          <Tab id="rotation">{t('Rotation')}</Tab>
        </TabList>
      </Tabs>
    ) : null

  if (view === 'rotation') {
    return (
      <BoardPage crumbs={ROTA_CRUMBS} title="Shift rota" subtitle="Shift and roster planning" backTo="/service-bay-dashboard">
        {viewTabs}
        <StaffRotation />
      </BoardPage>
    )
  }

  return (
    <BoardPage
      crumbs={ROTA_CRUMBS}
      title="Shift rota"
      subtitle="Shift and roster planning"
      backTo="/service-bay-dashboard"
      actions={
        <>
          {weekNav}
          {publishRota}
        </>
      }
      actionBar={publishRota}
    >
      {viewTabs}
      {isMobile ? (
        <>
          <div className="flex items-center justify-center gap-2">{weekNav}</div>
          <div role="group" aria-label={t('Day of the week')} className="grid grid-cols-7 gap-1">
            {days.map((iso, index) => (
              <span key={iso} className="contents">{dayButton(iso, index, true)}</span>
            ))}
          </div>
        </>
      ) : (
        <Card className="p-3">{weekGrid}</Card>
      )}

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="flex items-end gap-2">
          <Button variant="outline" aria-label={t('Previous day')} onClick={() => setDay((d) => addDays(d, -1))}>
            <Icon name="ChevronLeft" size={15} className="rtl:rotate-180" />
          </Button>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Day')}
            <Input
              type="date"
             
              value={day}
              onChange={(event) => event.target.value && setDay(event.target.value)}
              aria-label={t('Roster day')}
            />
          </label>
          <Button variant="outline" aria-label={t('Next day')} onClick={() => setDay((d) => addDays(d, 1))}>
            <Icon name="ChevronRight" size={15} className="rtl:rotate-180" />
          </Button>
        </div>
        <ChipGroup label={t('Filter shifts by status')}>
          <Chip label={t('All')} selected={published === 'all'} onToggle={() => setPublished('all')} />
          <Chip label={t('Published')} selected={published === 'published'} onToggle={() => setPublished('published')} />
          <Chip label={t('Draft')} selected={published === 'draft'} onToggle={() => setPublished('draft')} />
        </ChipGroup>
        <Search value={search} onChange={setSearch} placeholder={t('Search shifts...')} className="w-full sm:w-[240px]" compact />
      </Card>

      {!mayEdit ? (
        <p className="text-xs text-muted">
          {t('You are seeing the published roster. Draft shifts appear here once a manager publishes them.')}
        </p>
      ) : null}

      {shifts.isError ? (
        <ErrorState description={shifts.error?.message} onRetry={() => void shifts.refetch()} />
      ) : shifts.isLoading ? (
        <Loading label="Loading shifts..." />
      ) : (
        <>
          {mayEdit && drafts.length > 0 ? (
            <div className="flex justify-end">
              <Button variant="outline" disabled={busyId === 'bulk'} onClick={() => void publishAll()}>
                <Icon name="Send" size={13} />
                {t('Publish all drafts')} ({drafts.length})
              </Button>
            </div>
          ) : null}
          <DataTable
            caption="Shifts on the selected day"
            columns={columns}
            rows={rows}
            rowKey={(shift, index) => rowId(shift) ?? `shift-${index}`}
            empty={
              <EmptyState
                icon="Calendar"
                title={t('No shifts on this day')}
                description={t(mayCreate ? 'Add a shift below, or pick another day.' : 'Pick another day to see its roster.')}
              />
            }
            mobileCard={(shift) => (
              <>
                <MobileCardHeader title={shift.employeeName} trailing={statusPill(shift)} />
                <MobileCardRow label={t('Time')}>{timeCell(shift)}</MobileCardRow>
                <MobileCardRow label={t('Role')} value={shift.roleLabel ?? '—'} />
                <MobileCardRow label={t('Bay')} value={shift.bay ?? '—'} />
                {mayEdit || mayDelete ? <div className="pt-2">{actionCell(shift)}</div> : null}
              </>
            )}
          />
          {total > rows.length ? (
            <p className="text-xs text-muted">{`${t('Showing the first')} ${rows.length} ${t('of')} ${total} ${t('shifts')}`}</p>
          ) : null}
        </>
      )}

      {mayCreate ? <AddShiftForm day={day} /> : null}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <NotAvailable
          title="Shift swap requests"
          reason="Swap requests are not recorded yet, so there is nothing to approve or decline here."
        />
        <NotAvailable
          title="Copy last week"
          reason="Copying a whole week needs a server action that does not exist yet. Add shifts one by one above."
        />
      </div>
    </BoardPage>
  )
}

/** The add-shift form. The employee list is read only for a role that may
 *  create — a technician never asks for the directory it could not use. */
function AddShiftForm({ day }: { day: string }) {
  const { t } = usePreferences()
  const toast = useToast()
  const employees = useCollection('employees', { filter: { status: 'active' }, pageSize: MAX_PAGE_SIZE })
  const create = useCreate('staffSchedules')
  const [employeeId, setEmployeeId] = useState('')
  const [start, setStart] = useState('08:00')
  const [end, setEnd] = useState('16:00')
  const [roleLabel, setRoleLabel] = useState('')
  const [bay, setBay] = useState('')
  const [notes, setNotes] = useState('')
  const [fieldError, setFieldError] = useState<{ field?: string; message: string } | null>(null)

  const startMinute = toMinutes(start)
  const rawEnd = toMinutes(end)
  /* An end at or before the start is the next morning — an overnight shift. */
  const endMinute = startMinute !== null && rawEnd !== null ? (rawEnd <= startMinute ? rawEnd + MINUTES_PER_DAY : rawEnd) : null
  const overnight = endMinute !== null && endMinute > MINUTES_PER_DAY
  const employeeRows: readonly Employee[] = employees.data ?? []
  const valid = Boolean(employeeId) && startMinute !== null && endMinute !== null

  const submit = async () => {
    if (!valid || startMinute === null || endMinute === null) return
    setFieldError(null)
    try {
      await create.mutateAsync({
        input: {
          employeeId,
          workDate: day,
          startMinute,
          endMinute,
          ...(roleLabel.trim() ? { roleLabel: roleLabel.trim() } : {}),
          ...(bay.trim() ? { bay: bay.trim() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        } as Partial<Shift>,
      })
      toast.show({ title: t('Shift added') })
      setNotes('')
    } catch (cause) {
      const message = cause instanceof RepositoryError ? cause.message : String(cause)
      setFieldError({ field: cause instanceof RepositoryError ? cause.field : undefined, message })
      toast.show({ title: t('Could not add shift'), description: message, error: true })
    }
  }

  const invalidOn = (field: string) => fieldError?.field === field

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="font-display text-base font-black text-heading">{t('Add shift')}</h2>
      {employees.isError ? (
        <ErrorState description={employees.error?.message} onRetry={() => void employees.refetch()} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Employee')}
            <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} aria-invalid={invalidOn('employeeId') || undefined}>
              <option value="">{employees.isLoading ? t('Loading...') : t('Select an employee')}</option>
              {employeeRows.map((employee) => (
                <option key={rowId(employee) ?? employee.employeeNumber} value={rowId(employee) ?? ''}>
                  {employee.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Starts')}
            <Input type="time" value={start} invalid={invalidOn('startMinute')} onChange={(event) => setStart(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Ends')}
            <Input type="time" value={end} invalid={invalidOn('endMinute')} onChange={(event) => setEnd(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Role')}
            <Input value={roleLabel} maxLength={80} onChange={(event) => setRoleLabel(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Bay')}
            <Input value={bay} maxLength={32} onChange={(event) => setBay(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Notes')}
            <Input value={notes} maxLength={2000} onChange={(event) => setNotes(event.target.value)} />
          </label>
        </div>
      )}
      {overnight ? (
        <p className="text-xs text-salis-orange-ink">{t('The end is before the start, so this shift ends the next day.')}</p>
      ) : null}
      {fieldError ? (
        <p role="alert" className="text-xs text-salis-orange-ink">
          {fieldError.message}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button disabled={!valid || create.isPending} onClick={() => void submit()}>
          <Icon name="Plus" size={13} />
          {create.isPending ? t('Saving...') : t('Add shift')}
        </Button>
      </div>
    </Card>
  )
}
