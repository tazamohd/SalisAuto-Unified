import { useState } from 'react'
import { z } from 'zod'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { RepositoryError, useCollection, useCreate, usePagedCollection } from '@/data/useCollection'
import { STAFF_SHIFT_TRANSITIONS, type StaffShiftRow, type StaffShiftStatus } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { SourceNote } from '@/screens/portals/purchase/insights'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { MoveButtons, OpsPage, Pill, clock, localDate, useRefreshOps, type Tone } from './shared'

/** Staff Scheduling (BLK-013 wave 2, pack AC, feature-map 137). Was an honest
 *  gap: no rota was recorded anywhere.
 *
 *  The rota is now a register a manager records — `staffShifts`
 *  (`/hr/shifts`): one employee, one date, a wall-clock start and end, and
 *  what they cover. The same person cannot be on two overlapping live shifts;
 *  the server refuses it. A shift is planned, then published to the team, and
 *  can be cancelled; the publish time is the server's. Gated on `hr`, the
 *  module that already governs employees and timesheets, so no role sees a
 *  colleague's hours that could not already see their timesheet. The day's
 *  counts are the server's totals for that date, not a tally of the rows
 *  shown. */

const STATUS: Record<StaffShiftStatus, { label: string; tone: Tone }> = {
  planned: { label: 'Planned', tone: 'bright' },
  published: { label: 'Published', tone: 'blue' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}
const MOVE_LABEL: Partial<Record<StaffShiftStatus, string>> = { published: 'Publish', cancelled: 'Cancel Shift' }

function shiftDay(date: string, delta: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

export function StaffScheduling() {
  const { t } = usePreferences()
  const { can } = useSession()
  const [date, setDate] = useState(localDate())
  const [creating, setCreating] = useState(false)
  const shifts = usePagedCollection('staffShifts', { filter: { shiftDate: date }, pageSize: 200, sort: 'startMinute:asc' })
  const published = usePagedCollection('staffShifts', { filter: { shiftDate: date, status: 'published' }, pageSize: 1 })
  const planned = usePagedCollection('staffShifts', { filter: { shiftDate: date, status: 'planned' }, pageSize: 1 })
  const mayCreate = can('hr', 'c')
  const mayEdit = can('hr', 'e')

  const rows = shifts.data?.rows ?? []
  const people = new Set(rows.filter((r) => r.status !== 'cancelled').map((r) => r.employeeId)).size

  const columns: Column<StaffShiftRow>[] = [
    { header: 'Employee', cell: (r) => r.employeeName },
    {
      header: 'Hours',
      cell: (r) => (
        <span dir="ltr" className="font-mono">
          {clock(r.startMinute)}–{clock(r.endMinute)}
        </span>
      ),
    },
    { header: 'Assignment', cell: (r) => r.assignment ?? <span className="text-muted">—</span> },
    { header: 'Status', cell: (r) => <Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: StaffShiftRow) => (
              <div className="flex flex-wrap gap-2">
                <MoveButtons
                  collection="staffShifts"
                  row={r}
                  status={r.status}
                  table={STAFF_SHIFT_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={`${r.employeeName} ${clock(r.startMinute)}`}
                />
              </div>
            ),
          },
        ]
      : []),
  ]

  const action = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Shift')}
    </Button>
  ) : null

  return (
    <OpsPage icon="Calendar" title="Staff Scheduling" subtitle="Shift and roster planning" action={action}>
      {creating ? <ShiftFormModal open date={date} onClose={() => setCreating(false)} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="subtle" onClick={() => setDate(shiftDay(date, -1))} aria-label={t('Previous day')}>
          <Icon name="ChevronLeft" size={14} className="rtl:rotate-180" />
        </Button>
        <Input
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          aria-label={t('Rota date')}
          inputSize="sm"
          className="max-w-[180px]"
        />
        <Button size="sm" variant="subtle" onClick={() => setDate(shiftDay(date, 1))} aria-label={t('Next day')}>
          <Icon name="ChevronRight" size={14} className="rtl:rotate-180" />
        </Button>
      </div>
      {shifts.isError ? (
        <Card className="p-6">
          <ErrorState description={shifts.error?.message} onRetry={() => void shifts.refetch()} />
        </Card>
      ) : (
        <>
          <StatRow
            stats={[
              { label: 'Shifts', value: shifts.data?.page.total ?? '—', caption: 'On this date', highlight: true },
              { label: 'Published', value: published.data?.page.total ?? '—', caption: 'Shared with the team', tone: 'info' },
              { label: 'Planned', value: planned.data?.page.total ?? '—', caption: 'Not yet published', tone: 'warning' },
              {
                label: 'People',
                value: shifts.data && shifts.data.page.total <= rows.length ? people : '—',
                caption: 'On a live shift',
              },
            ]}
          />
          <SourceNote>
            {t('Times are the workshop’s wall-clock hours. One person cannot be on two overlapping shifts; a cancelled shift stays on record.')}
          </SourceNote>
          <DataTable
            caption="Rota"
            columns={columns}
            rows={rows}
            loading={shifts.isLoading}
            rowKey={(r, i) => rowId(r) ?? `${r.employeeId}-${i}`}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.employeeName} trailing={<Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill>} />
                <MobileCardRow label={t('Hours')}>
                  <span dir="ltr">
                    {clock(r.startMinute)}–{clock(r.endMinute)}
                  </span>
                </MobileCardRow>
                <MobileCardRow label={t('Assignment')} value={r.assignment ?? '—'} />
              </>
            )}
            empty={<EmptyState icon="Calendar" title={t('No shifts on this date')} description={t('Add a shift for each person working that day.')} />}
          />
        </>
      )}
    </OpsPage>
  )
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/
const toMinute = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number]
  return h * 60 + m
}

const shiftForm = z
  .object({
    employeeId: z.string(),
    shiftDate: z.string(),
    start: z.string(),
    end: z.string(),
    assignment: z.string(),
    notes: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.employeeId) ctx.addIssue({ code: 'custom', path: ['employeeId'], message: 'Choose the employee' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.shiftDate)) ctx.addIssue({ code: 'custom', path: ['shiftDate'], message: 'Use YYYY-MM-DD' })
    if (!HHMM.test(v.start.trim())) ctx.addIssue({ code: 'custom', path: ['start'], message: 'Use 24-hour HH:MM, such as 08:00' })
    if (!HHMM.test(v.end.trim())) ctx.addIssue({ code: 'custom', path: ['end'], message: 'Use 24-hour HH:MM, such as 16:00' })
    if (HHMM.test(v.start.trim()) && HHMM.test(v.end.trim()) && toMinute(v.end.trim()) <= toMinute(v.start.trim())) {
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'A shift must end after it starts' })
    }
  })

function ShiftFormModal({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshOps()
  const create = useCreate('staffShifts')
  const employees = useCollection('employees', { filter: { status: 'active' }, pageSize: 200, sort: 'name:asc' })
  const options = (employees.data ?? []).map((e) => ({ value: rowId(e) ?? '', label: e.name }))

  const form = useZodForm({
    schema: shiftForm,
    initial: { employeeId: '', shiftDate: date, start: '', end: '', assignment: '', notes: '' },
    async onSubmit(values) {
      const body: Record<string, unknown> = {
        employeeId: values.employeeId,
        shiftDate: values.shiftDate,
        startMinute: toMinute(values.start.trim()),
        endMinute: toMinute(values.end.trim()),
      }
      if (values.assignment.trim()) body.assignment = values.assignment.trim()
      if (values.notes.trim()) body.notes = values.notes.trim()
      try {
        await create.mutateAsync({ input: asPatch<StaffShiftRow>({ ...body, status: 'planned' }) })
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      await refresh()
      toast.show({ title: t('Shift added'), description: `${values.shiftDate} ${values.start}–${values.end}` })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon="Calendar"
      title={t('Add Shift')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Add Shift')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="employeeId" label="Employee" kind="select" required options={options} />
        <Field name="shiftDate" label="Date" kind="date" required />
        <Field name="start" label="Starts" required placeholder="08:00" hint={t('24-hour clock.')} />
        <Field name="end" label="Ends" required placeholder="16:00" />
        <Field name="assignment" label="Assignment" hint={t('What they cover, such as Bay 2 or Reception.')} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Add Shift')}
        </button>
      </Form>
    </Modal>
  )
}
