import { z } from 'zod'
import { playbookEntryCreate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCreate, useDelete, useUpdate, type RowOf } from '@/data/useCollection'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'

type Entry = RowOf<'salesPlaybookEntries'>

export const PLAYBOOK_CATEGORY_OPTIONS = [
  { value: 'prospecting', label: 'Prospecting' },
  { value: 'discovery', label: 'Discovery' },
  { value: 'objection', label: 'Objection handling' },
  { value: 'closing', label: 'Closing' },
  { value: 'upsell', label: 'Upselling' },
  { value: 'follow-up', label: 'Follow-up' },
  { value: 'other', label: 'Other' },
] as const

const LOCALE_OPTIONS = [
  { value: 'ar', label: 'Arabic' },
  { value: 'en', label: 'English' },
] as const

const PUBLISHED_OPTIONS = [
  { value: 'no', label: 'Draft' },
  { value: 'yes', label: 'Published' },
] as const

const entryForm = z
  .object({
    title: z.string(),
    category: z.string(),
    locale: z.string(),
    body: z.string(),
    position: z.string(),
    published: z.string(),
  })
  .transform((v) => ({
    title: v.title.trim(),
    category: v.category || 'other',
    locale: v.locale,
    body: v.body.trim(),
    position: v.position.trim() === '' ? 0 : Number(v.position),
    published: v.published === 'yes',
  }))
  .pipe(playbookEntryCreate as unknown as z.ZodType<z.output<typeof playbookEntryCreate>, any>)

/** Author or edit a playbook entry. `publishedAt` is never sent — the server
 *  derives it from `published`. */
export function PlaybookEntryFormModal({ open, onClose, existingRecord }: { open: boolean; onClose: () => void; existingRecord?: Entry }) {
  const { t, language, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('salesPlaybookEntries')
  const update = useUpdate('salesPlaybookEntries')
  const remove = useDelete('salesPlaybookEntries')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: entryForm,
    initial: {
      title: existingRecord?.title ?? '',
      category: existingRecord?.category ?? 'other',
      locale: existingRecord?.locale ?? (language === 'ar' ? 'ar' : 'en'),
      body: existingRecord?.body ?? '',
      position: existingRecord ? String(existingRecord.position) : '0',
      published: existingRecord?.published ? 'yes' : 'no',
    },
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Entry>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<Entry>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      toast.show({ title: (editing ? t('Guide entry updated') : t('Guide entry created')), description: values.title })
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
      title: t('Delete guide entry?'),
      description: existingRecord?.title ?? '',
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
      icon={editing ? 'Pencil' : 'BookOpen'}
      title={(editing ? t('Edit guide entry') : t('New guide entry'))}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(existingRecord) ? (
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
            {form.pending ? t('Saving...') : (editing ? t('Save Changes') : t('Create entry'))}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="title" label="Title" required />
        <Field name="category" label="Category" kind="select" options={PLAYBOOK_CATEGORY_OPTIONS} />
        <Field name="locale" label="Language" kind="select" options={LOCALE_OPTIONS} />
        <Field name="body" label={t('Guidance')} kind="textarea" rows={6} required />
        <Field name="position" label={t('Order')} hint={t('Lower numbers are shown first.')} />
        <Field name="published" label={t('Visibility')} kind="select" options={PUBLISHED_OPTIONS} />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {(editing ? t('Save Changes') : t('Create entry'))}
        </button>
      </Form>
    </Modal>
  )
}
