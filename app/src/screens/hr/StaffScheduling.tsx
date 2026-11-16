// Design: project/workshop-flow/ShiftRoster.dc.html
// Design (phone): project/workshop-flow/ShiftRoster.Mobile.dc.html
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { isLive } from '@/data/repository'
import {
  MAX_PAGE_SIZE,
  RepositoryError,
  useBulk,
  useCollection,
  useCreate,
  useDelete,
  useUpdate,
  type RowOf,
} from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ConnectApi, ProvenanceNote } from './bits'
import {
  DayStrip,
  RosterGrid,
  RosterLegend,
  addDays,
  peopleOf,
  useWeekShifts,
  weekOf,
  weekRange,
  type Shift,
} from './staff-scheduling-parts'

/** `bulkUpdateBody.ids` max in packages/contract/src/entities/common.ts. */
const BULK_ID_LIMIT = 200

/** Staff Scheduling (BLK-013, pack U) — the day's roster.
 *
 *  Reads `staffSchedules` (`GET /staff-schedules?filter[workDate]=…`) a day at a
 *  time, and writes it through the same collection: add a shift, publish or
 *  unpublish one (or every draft on the day at once), delete one. It replaced
 *  the honest gap shell in `StaffGap.tsx`, which named this collection before
 *  anything served it.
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
 *  With no API the screen shows `ConnectApi` naming the collection — never an
 *  invented roster.
 */

type Employee = RowOf<'employees'>
type PublishedFilter = 'all' | 'published' | 'draft'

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
  const { t } = usePreferences()
  const { can } = useSession()

  if (!isLive) {
    return (
      <div className="flex max-w-[860px] animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <PageHeader icon="Calendar" title="Staff Scheduling" subtitle={t('Shift and roster planning')} />
        <ProvenanceNote />
        <ConnectApi
          icon="Calendar"
          title="No shifts to show"
          description="The roster is read from the staffSchedules collection, which needs the API. No shift is shown rather than an invented one."
          collection="staffSchedules"
        />
      </div>
    )
  }

  return <LiveSchedule mayCreate={can('technicians', 'c')} mayEdit={can('technicians', 'e')} mayDelete={can('technicians', 'd')} />
}

function LiveSchedule({ mayCreate, mayEdit, mayDelete }: { mayCreate: boolean; mayEdit: boolean; mayDelete: boolean }) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const isMobile = useIsMobile()
  const [day, setDay] = useState(todayIso)
  const [published, setPublished] = useState<PublishedFilter>('all')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const days = weekOf(day)
  const week = useWeekShifts(days)
  const selected = week[days.indexOf(day)]!
  const loading = week.some((q) => q.isLoading)
  const failed = week.find((q) => q.isError)

  const update = useUpdate('staffSchedules')
  const remove = useDelete('staffSchedules')
  const bulk = useBulk('staffSchedules')

  const weekRows: readonly (readonly Shift[])[] = week.map((q) => q.data?.rows ?? [])
  const dayRows: readonly Shift[] = selected.data?.rows ?? []
  const needle = search.trim().toLowerCase()
  const rows = dayRows.filter(
    (row) =>
      (published === 'all' || row.published === (published === 'published')) &&
      (!needle || [row.employeeName, row.roleLabel, row.bay].some((field) => field?.toLowerCase().includes(needle))),
  )
  const total = selected.data?.page.total ?? dayRows.length
  const drafts = dayRows.filter((row) => !row.published)
  const weekDrafts = weekRows.flat().filter((row) => !row.published)

  const failure = (title: string, cause: unknown) =>
    toast.show({
      title: t(title),
      description: cause instanceof RepositoryError ? cause.message : String(cause),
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

  const publishMany = async (list: readonly Shift[], title: string) => {
    const ids = list.map((row) => rowId(row)).filter((id): id is string => Boolean(id))
    if (ids.length === 0) return
    setBusyId('bulk')
    try {
      /* The bulk route takes at most BULK_ID_LIMIT ids (bulkUpdateBody in the
       * contract) and refuses a larger body outright, so a full week goes in
       * batches, and success is reported only once every batch has landed. */
      for (let start = 0; start < ids.length; start += BULK_ID_LIMIT) {
        await bulk.mutateAsync({ kind: 'update', ids: ids.slice(start, start + BULK_ID_LIMIT), patch: { published: true } })
      }
      toast.show({ title: t(title) })
    } catch (cause) {
      failure('Could not publish shifts', cause)
    } finally {
      setBusyId(null)
    }
  }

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
          <Button size="sm" variant="subtle" disabled={busy} onClick={() => void togglePublished(shift)}>
            <Icon name={shift.published ? 'EyeOff' : 'Send'} size={13} />
            {shift.published ? t('Unpublish') : t('Publish')}
          </Button>
        ) : null}
        {mayDelete ? (
          <Button
            size="sm"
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

  return (
    <div className="flex animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      <PageHeader
        title="Staff Scheduling"
        subtitle={`${t('Shift and roster planning')} · ${weekRange(days, language)}`}
        compact={isMobile}
        breadcrumb={isMobile ? undefined : [{ label: 'Technicians & bays', to: '/service-bay-dashboard' }, { label: 'Shift rota' }]}
        primaryAction={
          mayEdit && weekDrafts.length > 0 ? (
            <Button disabled={busyId === 'bulk'} onClick={() => void publishMany(weekDrafts, 'Rota published')}>
              <Icon name="Send" size={16} />
              {t('Publish rota')}
            </Button>
          ) : undefined
        }
      />
      <ProvenanceNote />

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="flex items-end gap-2">
          <Button size="sm" variant="outline" aria-label={t('Previous week')} onClick={() => setDay((d) => addDays(d, -7))}>
            <Icon name="ChevronLeft" size={15} className="rtl:rotate-180" />
          </Button>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Day')}
            <Input
              type="date"
              inputSize="sm"
              value={day}
              onChange={(event) => event.target.value && setDay(event.target.value)}
              aria-label={t('Roster day')}
            />
          </label>
          <Button size="sm" variant="outline" aria-label={t('Next week')} onClick={() => setDay((d) => addDays(d, 7))}>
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

      {failed ? (
        <ErrorState
          description={failed.error?.message}
          onRetry={() => week.forEach((q) => void q.refetch())}
        />
      ) : loading ? (
        <Loading label="Loading shifts..." />
      ) : (
        <>
          {isMobile ? (
            <DayStrip days={days} selected={day} onPick={setDay} />
          ) : (
            <RosterGrid days={days} people={peopleOf(weekRows)} selected={day} onPick={setDay} />
          )}
          <RosterLegend />
          {mayEdit && drafts.length > 0 ? (
            <div className="flex justify-end">
              <Button size="sm" variant="outline" disabled={busyId === 'bulk'} onClick={() => void publishMany(drafts, 'Drafts published')}>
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
          {total > dayRows.length ? (
            <p className="text-xs text-muted">{`${t('Showing the first')} ${dayRows.length} ${t('of')} ${total} ${t('shifts')}`}</p>
          ) : null}
        </>
      )}

      {mayCreate ? <AddShiftForm day={day} /> : null}
    </div>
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
            <Input type="time" inputSize="sm" value={start} invalid={invalidOn('startMinute')} onChange={(event) => setStart(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Ends')}
            <Input type="time" inputSize="sm" value={end} invalid={invalidOn('endMinute')} onChange={(event) => setEnd(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Role')}
            <Input inputSize="sm" value={roleLabel} maxLength={80} onChange={(event) => setRoleLabel(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Bay')}
            <Input inputSize="sm" value={bay} maxLength={32} onChange={(event) => setBay(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Notes')}
            <Input inputSize="sm" value={notes} maxLength={2000} onChange={(event) => setNotes(event.target.value)} />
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
        <Button size="sm" disabled={!valid || create.isPending} onClick={() => void submit()}>
          <Icon name="Plus" size={13} />
          {create.isPending ? t('Saving...') : t('Add shift')}
        </Button>
      </div>
    </Card>
  )
}
