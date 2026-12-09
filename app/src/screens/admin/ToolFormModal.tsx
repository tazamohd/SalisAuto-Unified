import { z } from 'zod'
import { workshopToolCreate, workshopToolUpdate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { MAX_PAGE_SIZE, RepositoryError, useCollection, useCreate, useDelete, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { refusalText } from '@/lib/refusal-text'

type Tool = RowOf<'workshopTools'>

export const TOOL_CATEGORY_OPTIONS = [
  { value: 'hand', label: 'Hand tool' },
  { value: 'power', label: 'Power tool' },
  { value: 'diagnostic', label: 'Diagnostic' },
  { value: 'lifting', label: 'Lifting' },
  { value: 'measuring', label: 'Measuring' },
  { value: 'specialty', label: 'Specialty' },
  { value: 'other', label: 'Other' },
] as const

/* `checked_out` is deliberately not offered: only a checkout sets it. */
const STATUS_OPTIONS = [
  { value: 'available', label: 'Available' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'retired', label: 'Retired' },
] as const

const shape = z.object({
  name: z.string(),
  category: z.string(),
  serialNumber: z.string(),
  location: z.string(),
  assignedTechnicianId: z.string(),
  calibrationDue: z.string(),
  maintenanceIntervalDays: z.string(),
  warrantyId: z.string(),
  status: z.string(),
  notes: z.string(),
})

const createForm = shape
  .transform((v) => ({
    name: v.name.trim(),
    category: v.category || 'other',
    ...(v.serialNumber.trim() ? { serialNumber: v.serialNumber.trim() } : {}),
    ...(v.location.trim() ? { location: v.location.trim() } : {}),
    ...(v.assignedTechnicianId ? { assignedTechnicianId: v.assignedTechnicianId } : {}),
    ...(v.calibrationDue ? { calibrationDue: v.calibrationDue } : {}),
    ...(v.maintenanceIntervalDays.trim() ? { maintenanceIntervalDays: Number(v.maintenanceIntervalDays) } : {}),
    ...(v.warrantyId ? { warrantyId: v.warrantyId } : {}),
    status: v.status || 'available',
    ...(v.notes.trim() ? { notes: v.notes.trim() } : {}),
  }))
  .pipe(workshopToolCreate as unknown as z.ZodType<z.output<typeof workshopToolCreate>, any>)

/* On edit an emptied field is a cleared field, sent as null. `status` is left
 * out for a tool that is checked out — only its return may change that. */
const updateForm = (checkedOut: boolean) =>
  shape
    .transform((v) => ({
      name: v.name.trim(),
      category: v.category || 'other',
      serialNumber: v.serialNumber.trim() || null,
      location: v.location.trim() || null,
      assignedTechnicianId: v.assignedTechnicianId || null,
      calibrationDue: v.calibrationDue || null,
      /* An emptied interval takes the tool off the service schedule, which is
       * not the same as saying its next service is far away (GL-10). */
      maintenanceIntervalDays: v.maintenanceIntervalDays.trim() ? Number(v.maintenanceIntervalDays) : null,
      warrantyId: v.warrantyId || null,
      ...(checkedOut ? {} : { status: v.status || 'available' }),
      notes: v.notes.trim() || null,
    }))
    .pipe(workshopToolUpdate as unknown as z.ZodType<z.output<typeof workshopToolUpdate>, any>)

/** The technician picker, mounted only for a role that may read the roster
 *  (`technicians:v`). A role without it — parts, procurement — can register
 *  the tool but not name its assignee: no roster read is widened for this. */
export function useTechnicianOptions(emptyLabel: string) {
  const { data: technicians = [], isError } = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })
  return {
    isError,
    options: [
      { value: '', label: emptyLabel },
      ...technicians.map((tech) => ({ value: rowId(tech) ?? '', label: tech.name })).filter((o) => o.value),
    ],
  }
}

function TechnicianField() {
  const { t } = usePreferences()
  const { options } = useTechnicianOptions(t('Not assigned'))
  return (
    <Field
      name="assignedTechnicianId"
      label={t('Issued to')}
      kind="select"
      options={options}
      hint={t('A technician’s own box, if the tool lives with one person.')}
    />
  )
}

/** The warranty picker, mounted only for a role that may read warranties so
 *  no other role fires a read the server would refuse. */
function WarrantyField() {
  const { t } = usePreferences()
  const { data: warranties = [] } = useCollection('equipmentWarranties', { pageSize: MAX_PAGE_SIZE })
  const options = [
    { value: '', label: t('No warranty linked') },
    ...warranties.map((w) => ({ value: rowId(w) ?? '', label: `${w.warrantyNumber} · ${w.itemName}` })).filter((o) => o.value),
  ]
  return <Field name="warrantyId" label={t('Warranty')} kind="select" options={options} />
}

/** Register or edit a tool. The permanent assignee is picked from the
 *  technician roster and the warranty from `equipmentWarranties` (shown only
 *  to a role that may read warranties) — a link, not a copy of its terms. */
export function ToolFormModal({ open, onClose, existingRecord }: { open: boolean; onClose: () => void; existingRecord?: Tool }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const { can } = useSession()
  const create = useCreate('workshopTools')
  const update = useUpdate('workshopTools')
  const remove = useDelete('workshopTools')
  const mayReadRoster = can('technicians', 'v')
  const mayReadWarranties = can('accounting', 'v')
  const editing = Boolean(existingRecord)
  const checkedOut = existingRecord?.status === 'checked_out'


  const form = useZodForm({
    schema: (editing ? updateForm(checkedOut) : createForm) as typeof createForm,
    initial: {
      name: existingRecord?.name ?? '',
      category: existingRecord?.category ?? 'other',
      serialNumber: existingRecord?.serialNumber ?? '',
      location: existingRecord?.location ?? '',
      assignedTechnicianId: existingRecord?.assignedTechnicianId ?? '',
      calibrationDue: existingRecord?.calibrationDue ?? '',
      maintenanceIntervalDays:
        existingRecord?.maintenanceIntervalDays === null || existingRecord?.maintenanceIntervalDays === undefined
          ? ''
          : String(existingRecord.maintenanceIntervalDays),
      warrantyId: existingRecord?.warrantyId ?? '',
      status: checkedOut ? 'available' : (existingRecord?.status ?? 'available'),
      notes: existingRecord?.notes ?? '',
    },
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Tool>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<Tool>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      toast.show({ title: (editing ? t('Tool updated') : t('Tool registered')), description: values.name })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const handleDelete = async () => {
    const id = rowId(existingRecord)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete tool?'),
      description: existingRecord?.name ?? '',
      icon: 'Trash2',
      confirmLabel: t('Delete'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
    } catch (cause) {
      toast.show({ title: t('Delete failed'), description: refusalText(cause, t, rtl), error: true })
      return
    }
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Wrench'}
      title={(editing ? t('Edit tool') : t('Add tool'))}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(existingRecord) && !checkedOut ? (
            <Button variant="subtle" size="lg" onClick={() => void handleDelete()} disabled={busy} className={DESTRUCTIVE_BUTTON}>
              <Icon name="Trash2" size={14} />
              {t('Delete')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? t('Saving...') : (editing ? t('Save Changes') : t('Add tool'))}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Name" required />
        <Field name="category" label="Category" kind="select" options={TOOL_CATEGORY_OPTIONS} />
        <Field name="serialNumber" label={t('Serial number')} />
        <Field name="location" label={t('Location or bay')} />
        {mayReadRoster ? <TechnicianField /> : null}
        <Field name="calibrationDue" label={t('Calibration due')} kind="date" hint={t('Leave empty for a tool that is not calibrated.')} />
        <Field
          name="maintenanceIntervalDays"
          label={t('Service every')}
          kind="number"
          min={1}
          unit={t('days')}
          hint={t('Leave empty for a tool that is not on a service schedule. Record a service to move its next due date.')}
        />
        {mayReadWarranties ? <WarrantyField /> : null}
        {checkedOut ? (
          <p className="m-0 text-[12.5px] text-muted">{t('This tool is checked out. Record its return to change its status.')}</p>
        ) : (
          <Field name="status" label="Status" kind="select" options={STATUS_OPTIONS} />
        )}
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {(editing ? t('Save Changes') : t('Add tool'))}
        </button>
      </Form>
    </Modal>
  )
}
