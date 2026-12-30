// Design: none — composed from the Shift rota screen's own controls.
import { useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useModal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { roleMeta } from '@/data/rbac'
import { bilingualReason } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { addDays } from './roster-week'
import {
  useRotationOverview,
  useRotationRun,
  useRotationWrite,
  type RotationAssignment,
  type RotationPattern,
  type RotationResource,
  type RotationResult,
  type ShiftTemplate,
} from './rotation-api'

/** Shift templates, rotation patterns, who is on them, and generating the draft
 *  roster from them.
 *
 *  The server decides what may be written and what a generation does — see
 *  `server/src/modules/rotation`. Generated shifts are drafts; they are
 *  published from the Roster view like any other. */

const CYCLE_MAX = 56
const RANGE_MAX = 62

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]))

/** Minutes from midnight as `HH:MM`, wrapping an overnight end. */
const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))

function todayIso(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

interface Rights {
  create: boolean
  edit: boolean
  remove: boolean
}

export function StaffRotation() {
  const { t } = usePreferences()
  const { can, user, role } = useSession()
  const rights = { create: can('technicians', 'c'), edit: can('technicians', 'e'), remove: can('technicians', 'd') }
  const wholeOrganisation = roleMeta(role).scope === 'all'
  const branches = useCollection('branches', { pageSize: MAX_PAGE_SIZE })
  const [picked, setPicked] = useState('')
  const branchRows = branches.data ?? []
  const branchId = wholeOrganisation
    ? picked || user?.branchId || rowId(branchRows[0] ?? {}) || ''
    : (user?.branchId ?? '')
  const overview = useRotationOverview(branchId)

  if (wholeOrganisation && branches.isError) {
    return <ErrorState description={branches.error?.message} onRetry={() => void branches.refetch()} />
  }
  if (!branchId) {
    return wholeOrganisation && branches.isLoading ? (
      <Loading label="Loading rotation..." />
    ) : (
      <EmptyState icon="Calendar" title={t('No branch to plan for')} description={t('A rotation belongs to a branch.')} />
    )
  }

  return (
    <>
      {wholeOrganisation && branchRows.length > 1 ? (
        <Card className="p-4">
          <Field label={t('Branch')}>
            <Select value={branchId} onChange={(event) => setPicked(event.target.value)}>
              {branchRows.map((branch) => (
                <option key={rowId(branch)} value={rowId(branch) ?? ''}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </Field>
        </Card>
      ) : null}
      {overview.isError ? (
        <ErrorState description={overview.error?.message} onRetry={() => void overview.refetch()} />
      ) : !overview.data ? (
        <Loading label="Loading rotation..." />
      ) : (
        /* Keyed, so a form half-filled for one branch never saves into another. */
        <div key={branchId} className="flex flex-col gap-3">
          <Templates rows={overview.data.templates} branchId={branchId} rights={rights} wholeOrganisation={wholeOrganisation} />
          <Patterns rows={overview.data.patterns} templates={overview.data.templates} branchId={branchId} rights={rights} />
          <Assignments rows={overview.data.assignments} patterns={overview.data.patterns} rights={rights} />
          {rights.create && rights.edit ? <Generate branchId={branchId} /> : null}
        </div>
      )}
    </>
  )
}

/* ──────────────────────────────────────────────────────────── shared parts */

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">
      {label}
      {children}
    </label>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="font-display text-base font-black text-heading">{title}</h2>
      {children}
    </Card>
  )
}

/** Said after a save that leaves the roster behind what was just saved. */
function Regenerate({ text }: { text: string }) {
  return (
    <p role="status" className="m-0 flex items-center gap-1 text-xs text-salis-orange-ink">
      <Icon name="TriangleAlert" size={13} />
      {text}
    </p>
  )
}

/** One list line: what it is, then the edit and delete buttons. */
function Row({
  name,
  children,
  onEdit,
  onRemove,
}: {
  name: string
  children: ReactNode
  onEdit?: () => void
  onRemove?: () => void
}) {
  const { t } = usePreferences()
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 last:border-b-0">
      <div className="min-w-0 text-sm text-body">{children}</div>
      <div className="flex gap-2">
        {onEdit ? (
          <Button variant="ghost" aria-label={`${t('Edit')} ${name}`} onClick={onEdit}>
            <Icon name="Pencil" size={13} />
          </Button>
        ) : null}
        {onRemove ? (
          <Button variant="ghost" aria-label={`${t('Delete')} ${name}`} onClick={onRemove}>
            <Icon name="Trash2" size={13} />
          </Button>
        ) : null}
      </div>
    </li>
  )
}

/** Saving and removing for one resource, with the refusal kept for the form. */
function useWriter(resource: RotationResource) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const write = useRotationWrite()
  const [error, setError] = useState('')

  const message = (cause: unknown) => {
    const bilingual = bilingualReason(cause, rtl)
    if (bilingual) return bilingual
    if (cause instanceof RepositoryError && cause.code === 'conflict' && cause.field === 'effectiveFrom') {
      return t('This employee is already on a rotation for some of those days.')
    }
    return cause instanceof Error ? cause.message : String(cause)
  }

  return {
    error,
    pending: write.isPending,
    clear: () => setError(''),
    async save(body: unknown, id?: string): Promise<boolean> {
      setError('')
      try {
        await write.mutateAsync({ resource, id, body })
        toast.show({ title: t('Saved') })
        return true
      } catch (cause) {
        setError(message(cause))
        return false
      }
    },
    async remove(id: string, title: string, description: string) {
      if (!(await confirm({ title, description, confirmLabel: 'Delete', destructive: true }))) return
      try {
        await write.mutateAsync({ resource, id })
        toast.show({ title: t('Deleted') })
      } catch (cause) {
        toast.show({ title: t('Could not delete'), description: message(cause), error: true })
      }
    },
  }
}

function FormActions({
  editing,
  disabled,
  addLabel,
  error,
  onSave,
  onCancel,
}: {
  editing: boolean
  disabled: boolean
  addLabel: string
  error: string
  onSave: () => void
  onCancel: () => void
}) {
  const { t } = usePreferences()
  return (
    <>
      {error ? (
        <p role="alert" className="flex items-center gap-1 text-xs text-salis-orange-ink">
          <Icon name="TriangleAlert" size={13} />
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        {editing ? (
          <Button variant="ghost" onClick={onCancel}>
            {t('Cancel')}
          </Button>
        ) : null}
        <Button disabled={disabled} onClick={onSave}>
          <Icon name={editing ? 'Check' : 'Plus'} size={13} />
          {editing ? t('Save changes') : addLabel}
        </Button>
      </div>
    </>
  )
}

/* ─────────────────────────────────────────────────────────────── templates */

const NEW_TEMPLATE = { code: '', name: '', nameAr: '', start: '08:00', end: '16:00', breakMinutes: '0', role: '', everyBranch: false }

function Templates({
  rows,
  branchId,
  rights,
  wholeOrganisation,
}: {
  rows: ShiftTemplate[]
  branchId: string
  rights: Rights
  wholeOrganisation: boolean
}) {
  const { t, rtl } = usePreferences()
  const writer = useWriter('shift-templates')
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState(NEW_TEMPLATE)
  /* Set after a change of times: drafts already on the roster keep the old ones. */
  const [stale, setStale] = useState(false)
  const set = (patch: Partial<typeof NEW_TEMPLATE>) => setForm((current) => ({ ...current, ...patch }))
  const reset = () => {
    setEditing(null)
    setForm(NEW_TEMPLATE)
    writer.clear()
  }

  const submit = async () => {
    const start = toMinutes(form.start)
    const end = toMinutes(form.end)
    const body = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      nameAr: form.nameAr.trim() || null,
      startMinute: start,
      /* An end at or before the start is the next morning. */
      endMinute: end <= start ? end + 1440 : end,
      breakMinutes: Number(form.breakMinutes) || 0,
      roleLabel: form.role.trim() || null,
    }
    const was = rows.find((row) => row.id === editing)
    const retimed = Boolean(was && (was.startMinute !== body.startMinute || was.endMinute !== body.endMinute))
    const saved = await writer.save(
      editing ? body : { ...body, branchId: form.everyBranch ? null : branchId },
      editing ?? undefined,
    )
    if (saved) {
      setStale(retimed)
      reset()
    }
  }

  const edit = (row: ShiftTemplate) => {
    setEditing(row.id)
    writer.clear()
    setForm({
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      start: clock(row.startMinute),
      end: clock(row.endMinute),
      breakMinutes: String(row.breakMinutes),
      role: row.roleLabel ?? '',
      everyBranch: row.branchId === null,
    })
  }

  /* A template for every branch is the organisation's to change. */
  const mayChange = (row: ShiftTemplate) => row.branchId !== null || wholeOrganisation

  return (
    <Section title={t('Shift templates')}>
      {rows.length === 0 ? (
        <EmptyState icon="Clock" title={t('No shift templates yet')} description={t('Add the shifts your workshop runs, then build a pattern from them.')} />
      ) : (
        <ul className="m-0 list-none p-0">
          {rows.map((row) => {
            const name = rtl && row.nameAr ? row.nameAr : row.name
            return (
              <Row
                key={row.id}
                name={name}
                onEdit={rights.edit && mayChange(row) ? () => edit(row) : undefined}
                onRemove={
                  rights.remove && mayChange(row)
                    ? () => void writer.remove(row.id, 'Delete this shift template?', 'Shifts already on the roster stay.')
                    : undefined
                }
              >
                <span className="font-semibold text-heading">{name}</span>{' '}
                <span dir="ltr" className="font-mono">{`${row.code} · ${clock(row.startMinute)}–${clock(row.endMinute)}`}</span>
                {row.breakMinutes > 0 ? <span className="ms-2 text-xs text-muted">{fill(t('{count} min break'), { count: row.breakMinutes })}</span> : null}
                {row.branchId === null ? (
                  <span className="ms-2">
                    <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('All branches')}</Badge>
                  </span>
                ) : null}
              </Row>
            )
          })}
        </ul>
      )}
      {stale ? <Regenerate text={t('Drafts already generated keep the old times. Generate the range again.')} /> : null}
      {(editing ? rights.edit : rights.create) ? (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label={t('Code')}>
              <Input dir="ltr" value={form.code} maxLength={16} onChange={(e) => set({ code: e.target.value })} />
            </Field>
            <Field label={t('Template name')}>
              <Input value={form.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label={t('Name in Arabic')}>
              <Input dir="rtl" value={form.nameAr} maxLength={120} onChange={(e) => set({ nameAr: e.target.value })} />
            </Field>
            <Field label={t('Role')}>
              <Input value={form.role} maxLength={80} onChange={(e) => set({ role: e.target.value })} />
            </Field>
            <Field label={t('Starts')}>
              <Input type="time" value={form.start} onChange={(e) => set({ start: e.target.value })} />
            </Field>
            <Field label={t('Ends')}>
              <Input type="time" value={form.end} onChange={(e) => set({ end: e.target.value })} />
            </Field>
            <Field label={t('Break (minutes)')}>
              <Input type="number" min={0} value={form.breakMinutes} onChange={(e) => set({ breakMinutes: e.target.value })} />
            </Field>
            {wholeOrganisation && !editing ? (
              <label className="flex min-h-[44px] items-center gap-2 self-end text-sm text-body">
                <input type="checkbox" checked={form.everyBranch} onChange={(e) => set({ everyBranch: e.target.checked })} />
                {t('For every branch')}
              </label>
            ) : null}
          </div>
          <FormActions
            editing={editing !== null}
            disabled={writer.pending || !form.code.trim() || !form.name.trim() || !form.start || !form.end}
            addLabel={t('Add template')}
            error={writer.error}
            onSave={() => void submit()}
            onCancel={reset}
          />
        </>
      ) : null}
    </Section>
  )
}

/* ──────────────────────────────────────────────────────────────── patterns */

function Patterns({
  rows,
  templates,
  branchId,
  rights,
}: {
  rows: RotationPattern[]
  templates: ShiftTemplate[]
  branchId: string
  rights: Rights
}) {
  const { t, rtl } = usePreferences()
  const writer = useWriter('rotation-patterns')
  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [anchor, setAnchor] = useState(todayIso)
  const [removed, setRemoved] = useState(false)
  /* '' is a rest day. */
  const [days, setDays] = useState<string[]>([''])

  const reset = () => {
    setEditing(null)
    setName('')
    setAnchor(todayIso())
    setDays([''])
    writer.clear()
  }
  const code = (id: string | null) => templates.find((template) => template.id === id)?.code ?? t('Rest')

  const submit = async () => {
    const body = { name: name.trim(), anchorDate: anchor, days: days.map((id) => id || null) }
    const was = rows.find((row) => row.id === editing)
    /* The server removes the drafts when the cycle or its first day changes. */
    const recycled = Boolean(
      was && (was.anchorDate !== body.anchorDate || was.days.join() !== body.days.join()),
    )
    const saved = await writer.save(editing ? body : { ...body, branchId }, editing ?? undefined)
    if (saved) {
      setRemoved(recycled)
      reset()
    }
  }

  return (
    <Section title={t('Rotation patterns')}>
      {rows.length === 0 ? (
        <EmptyState icon="Repeat" title={t('No rotation patterns yet')} description={t('A pattern is a cycle of working and rest days that repeats.')} />
      ) : (
        <ul className="m-0 list-none p-0">
          {rows.map((row) => {
            const label = rtl && row.nameAr ? row.nameAr : row.name
            return (
              <Row
                key={row.id}
                name={label}
                onEdit={
                  rights.edit
                    ? () => {
                        setEditing(row.id)
                        setName(row.name)
                        setAnchor(row.anchorDate)
                        setDays(row.days.map((id) => id ?? ''))
                        writer.clear()
                      }
                    : undefined
                }
                onRemove={
                  rights.remove
                    ? () => void writer.remove(row.id, 'Delete this rotation pattern?', 'Shifts already on the roster stay.')
                    : undefined
                }
              >
                <span className="font-semibold text-heading">{label}</span>
                <span className="ms-2 text-xs text-muted">{fill(t('{count}-day cycle'), { count: row.days.length })}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {row.days.map((id, index) => (
                    <span key={index} className="rounded border border-solid border-border px-1.5 text-[11px]">
                      {code(id)}
                    </span>
                  ))}
                </span>
              </Row>
            )
          })}
        </ul>
      )}
      {removed ? <Regenerate text={t('Unpublished drafts from this pattern were removed. Generate the range again.')} /> : null}
      {(editing ? rights.edit : rights.create) ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Pattern name')}>
              <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t('Date of day 1')}>
              <Input type="date" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {days.map((value, index) => (
              <Field key={index} label={fill(t('Day {count}'), { count: index + 1 })}>
                <Select value={value} onChange={(e) => setDays(days.map((d, i) => (i === index ? e.target.value : d)))}>
                  <option value="">{t('Rest')}</option>
                  {templates
                    .filter((template) => template.active || template.id === value)
                    .map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.code}
                      </option>
                    ))}
                </Select>
              </Field>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={days.length >= CYCLE_MAX} onClick={() => setDays([...days, ''])}>
              <Icon name="Plus" size={13} />
              {t('Add day')}
            </Button>
            <Button variant="outline" disabled={days.length <= 1} onClick={() => setDays(days.slice(0, -1))}>
              <Icon name="Minus" size={13} />
              {t('Remove last day')}
            </Button>
          </div>
          <FormActions
            editing={editing !== null}
            disabled={writer.pending || !name.trim() || !anchor || days.every((d) => !d)}
            addLabel={t('Add pattern')}
            error={writer.error}
            onSave={() => void submit()}
            onCancel={reset}
          />
        </>
      ) : null}
    </Section>
  )
}

/* ───────────────────────────────────────────────────────────── assignments */

const newAssignment = () => ({ employeeId: '', patternId: '', startDay: '1', from: todayIso(), to: '' })

function Assignments({ rows, patterns, rights }: { rows: RotationAssignment[]; patterns: RotationPattern[]; rights: Rights }) {
  const { t, rtl } = usePreferences()
  const writer = useWriter('rotation-assignments')
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState(newAssignment)
  const set = (patch: Partial<ReturnType<typeof newAssignment>>) => setForm((current) => ({ ...current, ...patch }))
  const reset = () => {
    setEditing(null)
    setForm(newAssignment())
    writer.clear()
  }
  const patternName = (id: string) => {
    const pattern = patterns.find((p) => p.id === id)
    return (rtl && pattern?.nameAr) || pattern?.name || '—'
  }

  const submit = async () => {
    const body = { offsetDays: (Number(form.startDay) || 1) - 1, effectiveFrom: form.from, effectiveTo: form.to || null }
    const saved = await writer.save(
      editing ? body : { ...body, patternId: form.patternId, employeeId: form.employeeId },
      editing ?? undefined,
    )
    if (saved) reset()
  }

  return (
    <Section title={t('People on rotation')}>
      {rows.length === 0 ? (
        <EmptyState icon="Users" title={t('Nobody is on a rotation yet')} description={t('Put a person on a pattern to generate their shifts.')} />
      ) : (
        <ul className="m-0 list-none p-0">
          {rows.map((row) => (
            <Row
              key={row.id}
              name={row.employeeName}
              onEdit={
                rights.edit
                  ? () => {
                      setEditing(row.id)
                      setForm({
                        employeeId: row.employeeId,
                        patternId: row.patternId,
                        startDay: String(row.offsetDays + 1),
                        from: row.effectiveFrom,
                        to: row.effectiveTo ?? '',
                      })
                      writer.clear()
                    }
                  : undefined
              }
              onRemove={
                rights.remove
                  ? () =>
                      void writer.remove(
                        row.id,
                        'Take this person off the rotation?',
                        'Their unpublished rotation shifts from today are removed. Published and edited shifts stay.',
                      )
                  : undefined
              }
            >
              <span className="font-semibold text-heading">{row.employeeName}</span>
              <span className="ms-2">{patternName(row.patternId)}</span>
              <span dir="ltr" className="ms-2 font-mono text-xs text-muted">
                {`${row.effectiveFrom} – ${row.effectiveTo ?? '…'}`}
              </span>
              <span className="ms-2 text-xs text-muted">{fill(t('Starts on day {count}'), { count: row.offsetDays + 1 })}</span>
            </Row>
          ))}
        </ul>
      )}
      {(editing ? rights.edit : rights.create) ? (
        <>
          <div className="grid gap-3 sm:grid-cols-5">
            {editing ? null : <PersonAndPattern patterns={patterns} form={form} set={set} />}
            <Field label={t('Start day in cycle')}>
              <Input type="number" min={1} max={CYCLE_MAX} value={form.startDay} onChange={(e) => set({ startDay: e.target.value })} />
            </Field>
            <Field label={t('From')}>
              <Input type="date" value={form.from} onChange={(e) => set({ from: e.target.value })} />
            </Field>
            <Field label={t('Until (optional)')}>
              <Input type="date" value={form.to} onChange={(e) => set({ to: e.target.value })} />
            </Field>
          </div>
          <FormActions
            editing={editing !== null}
            disabled={writer.pending || !form.from || (!editing && (!form.employeeId || !form.patternId))}
            addLabel={t('Assign')}
            error={writer.error}
            onSave={() => void submit()}
            onCancel={reset}
          />
        </>
      ) : null}
    </Section>
  )
}

/** The directory is read only by someone who may assign. */
function PersonAndPattern({
  patterns,
  form,
  set,
}: {
  patterns: RotationPattern[]
  form: { employeeId: string; patternId: string }
  set: (patch: { employeeId?: string; patternId?: string }) => void
}) {
  const { t } = usePreferences()
  const employees = useCollection('employees', { filter: { status: 'active' }, pageSize: MAX_PAGE_SIZE })
  if (employees.isError) {
    return <ErrorState description={employees.error?.message} onRetry={() => void employees.refetch()} />
  }
  return (
    <>
      <Field label={t('Employee')}>
        <Select value={form.employeeId} onChange={(e) => set({ employeeId: e.target.value })}>
          <option value="">{employees.isLoading ? t('Loading...') : t('Select an employee')}</option>
          {(employees.data ?? []).map((employee) => (
            <option key={rowId(employee) ?? employee.employeeNumber} value={rowId(employee) ?? ''}>
              {employee.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('Pattern')}>
        <Select value={form.patternId} onChange={(e) => set({ patternId: e.target.value })}>
          <option value="">{t('Select a pattern')}</option>
          {patterns
            .filter((pattern) => pattern.active)
            .map((pattern) => (
              <option key={pattern.id} value={pattern.id}>
                {pattern.name}
              </option>
            ))}
        </Select>
      </Field>
    </>
  )
}

/* ────────────────────────────────────────────────────────────── generation */

function Generate({ branchId }: { branchId: string }) {
  const { t, rtl } = usePreferences()
  const run = useRotationRun()
  const [from, setFrom] = useState(todayIso)
  const [to, setTo] = useState(() => addDays(todayIso(), 27))
  const tooLong = to > addDays(from, RANGE_MAX - 1)
  const invalid = !from || !to || to < from || tooLong
  const go = (action: 'preview' | 'generate') => run.mutate({ action, input: { branchId, from, to } })
  /* A result describes one range; changing the dates discards it. */
  const change = (set: (value: string) => void) => (value: string) => {
    set(value)
    run.reset()
  }

  return (
    <Section title={t('Generate shifts')}>
      <p className="m-0 text-xs text-muted">
        {t('Shifts are added as drafts. Publish them from the Roster view. Published and edited shifts are never changed.')}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('From')}>
          <Input type="date" min={todayIso()} value={from} onChange={(e) => change(setFrom)(e.target.value)} />
        </Field>
        <Field label={t('To')}>
          <Input type="date" min={from} value={to} onChange={(e) => change(setTo)(e.target.value)} />
        </Field>
      </div>
      {tooLong ? <p className="m-0 text-xs text-salis-orange-ink">{t('Generate at most 62 days at a time.')}</p> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={invalid || run.isPending} onClick={() => go('preview')}>
          <Icon name="Eye" size={13} />
          {t('Preview')}
        </Button>
        <Button disabled={invalid || run.isPending} onClick={() => go('generate')}>
          <Icon name="CalendarPlus" size={13} />
          {t('Generate drafts')}
        </Button>
      </div>
      {run.isPending ? <Loading label="Working out the shifts..." /> : null}
      {run.isError ? (
        <p role="alert" className="m-0 flex items-center gap-1 text-xs text-salis-orange-ink">
          <Icon name="TriangleAlert" size={13} />
          {bilingualReason(run.error, rtl) ?? run.error.message}
        </p>
      ) : null}
      {run.data ? <Outcome result={run.data} preview={run.variables?.action === 'preview'} /> : null}
    </Section>
  )
}

function Outcome({ result, preview }: { result: RotationResult; preview: boolean }) {
  const { t } = usePreferences()
  const skipped = [
    [result.skippedClash, t('{count} not generated (clash)')],
    [result.skippedLeave, t('{count} not generated (approved leave)')],
    [result.kept, t('{count} days kept as published, edited or removed')],
    [result.skippedPeople, t('{count} people no longer active at this branch')],
  ] as const

  return (
    <div role="status" className="flex flex-col gap-2">
      <p className="m-0 flex items-center gap-1 text-sm font-semibold text-salis-blue">
        <Icon name={preview ? 'Eye' : 'Check'} size={14} />
        {fill(preview ? t('Preview: {count} draft shifts would be added') : t('{count} draft shifts added'), {
          count: result.created,
        })}
      </p>
      {result.replaced > 0 ? (
        <p className="m-0 text-xs text-muted">{fill(t('{count} earlier rotation drafts replaced'), { count: result.replaced })}</p>
      ) : null}
      {skipped.map(([count, text]) =>
        count > 0 ? (
          <p key={text} className="m-0 flex items-center gap-1 text-xs text-salis-orange-ink">
            <Icon name="TriangleAlert" size={12} />
            {fill(text, { count })}
          </p>
        ) : null,
      )}
      {preview && result.shifts.length > 0 ? (
        <ul tabIndex={0} aria-label={t('Shifts in this preview')} className="m-0 max-h-64 list-none overflow-y-auto p-0 text-xs">
          {result.shifts.map((shift, index) => (
            <li key={index} className="flex flex-wrap justify-between gap-2 border-b border-border py-1 last:border-b-0">
              <span className="text-heading">{shift.employeeName}</span>
              <span dir="ltr" className="font-mono text-muted">
                {`${shift.workDate} ${clock(shift.startMinute)}–${clock(shift.endMinute)}`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
