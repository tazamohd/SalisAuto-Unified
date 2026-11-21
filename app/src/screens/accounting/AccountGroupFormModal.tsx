/** Add / Edit Account Group modal (finance F1-01).
 *
 *  An account group is Odoo's `account.group`: a heading over a range of
 *  account codes by prefix (`1` to `1` holds every code starting with 1;
 *  `11` to `13` holds 11xx through 13xx), nested under a parent group. It
 *  holds no balance of its own — the chart sums the accounts inside it — and
 *  nothing is ever posted to it. Validates against `accountGroupCreate`, the
 *  schema the server uses. */
import { z } from 'zod'
import { accountGroupCreate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import {
  Field,
  Form,
  FormErrorSummary,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import {
  RepositoryError,
  useCollection,
  useCreate,
  useDelete,
  useUpdate,
  type RowOf,
} from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '@/screens/registry/writes'
import { refusalMessage } from './AccountFormModal'

type AccountGroup = RowOf<'accountGroups'>

const groupForm = z
  .object({
    codePrefixStart: z.string(),
    codePrefixEnd: z.string(),
    name: z.string(),
    nameAr: z.string(),
    parentId: z.string(),
  })
  .transform((v) => ({
    codePrefixStart: v.codePrefixStart.trim(),
    codePrefixEnd: (v.codePrefixEnd.trim() || v.codePrefixStart).trim(),
    name: v.name.trim(),
    nameAr: v.nameAr.trim() ? v.nameAr.trim() : null,
    parentId: v.parentId ? v.parentId : null,
  }))
  .pipe(accountGroupCreate as unknown as z.ZodType<z.output<typeof accountGroupCreate>, any>)

type GroupFormValues = z.input<typeof groupForm>

export function AccountGroupFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: AccountGroup
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('accountGroups')
  const update = useUpdate('accountGroups')
  const remove = useDelete('accountGroups')
  const { data: groups = [] } = useCollection('accountGroups')
  const editing = Boolean(existingRecord)

  const parentOptions = [
    { value: '', label: t('No parent group') },
    ...groups
      .filter((group) => group._id && group._id !== existingRecord?._id)
      .map((group) => ({
        value: group._id as string,
        label: `${group.codePrefixStart}–${group.codePrefixEnd} · ${rtl && group.nameAr ? group.nameAr : group.name}`,
      })),
  ]

  const form = useZodForm({
    schema: groupForm,
    initial: {
      codePrefixStart: existingRecord?.codePrefixStart ?? '',
      codePrefixEnd: existingRecord?.codePrefixEnd ?? '',
      name: existingRecord?.name ?? '',
      nameAr: existingRecord?.nameAr ?? '',
      parentId: existingRecord?.parentId ?? '',
    } satisfies GroupFormValues,
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<AccountGroup>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<AccountGroup>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalMessage(cause, rtl)) : cause
      }
      toast.show({ title: t(editing ? 'Group updated' : 'Group added'), description: values.name })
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
      title: t('Delete Group?'),
      description: `${existingRecord?.name ?? ''}`,
      icon: 'Trash2',
      confirmLabel: t('Delete'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
    } catch (cause) {
      toast.show({ title: t('Delete failed'), description: refusalMessage(cause, rtl), error: true })
      return
    }
    toast.show({ title: t('Group deleted'), description: existingRecord?.name ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'FolderTree'}
      title={t(editing ? 'Edit Group' : 'Add Group')}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(existingRecord) ? (
            <Button
              variant="subtle"
              size="lg"
              onClick={() => void handleDelete()}
              disabled={busy}
              className={DESTRUCTIVE_BUTTON}
            >
              <Icon name="Trash2" size={14} />
              {t('Delete')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Group')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field
          name="codePrefixStart"
          label="Code Prefix From"
          required
          placeholder="11"
          hint="Accounts whose code starts within this range belong to the group."
        />
        <Field name="codePrefixEnd" label="Code Prefix To" placeholder="13" hint="Leave empty for a single prefix." />
        <Field name="name" label="Group Name (English)" required />
        <Field name="nameAr" label="Group Name (Arabic)" />
        <Field name="parentId" label="Parent Group" kind="select" options={parentOptions} />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Group')}
        </button>
      </Form>
    </Modal>
  )
}
