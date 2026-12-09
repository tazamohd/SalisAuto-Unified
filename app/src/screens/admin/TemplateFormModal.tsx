import { useMemo, useState } from 'react'
import { z } from 'zod'
import {
  checkTemplatePlaceholders,
  TEMPLATE_PLACEHOLDERS,
  templateCreate,
  type TemplateKind,
} from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { adminRemainderApi, type TemplatePreviewResult } from '@/data/repository'
import { useCreate, useDelete, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, refuseDemoWrite, repositoryMessage, rowId, serverFieldError } from '../registry/writes'
import { refusalText } from '@/lib/refusal-text'

type Template = RowOf<'documentTemplates'>

export const TEMPLATE_KIND_OPTIONS = [
  { value: 'estimate', label: 'Estimate' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'job-card', label: 'Job Card' },
  { value: 'sms', label: 'SMS' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
] as const

export const TEMPLATE_LOCALE_OPTIONS = [
  { value: 'ar', label: 'Arabic' },
  { value: 'en', label: 'English' },
] as const

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
] as const

/* The form's own shape, piped through the contract's `templateCreate` so the
 * placeholder allowlist the server enforces is the one the form enforces. */
const templateForm = z
  .object({
    name: z.string(),
    kind: z.string(),
    locale: z.string(),
    subject: z.string(),
    body: z.string(),
    status: z.string(),
  })
  .transform((values) => {
    const subject = values.subject.trim()
    return {
      name: values.name.trim(),
      kind: values.kind,
      locale: values.locale,
      body: values.body,
      status: values.status || 'draft',
      ...(values.kind === 'email' && subject ? { subject } : {}),
    }
  })
  .pipe(templateCreate as unknown as z.ZodType<z.output<typeof templateCreate>, any>)

type TemplateFormValues = z.input<typeof templateForm>

/** Create / edit a template. The allowlist for the chosen kind is shown beside
 *  the text, names the text uses that the kind does not allow are listed as
 *  they are typed, and "Preview" renders the draft with the server's labelled
 *  sample values — never a real record. */
export function TemplateFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: Template
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('documentTemplates')
  const update = useUpdate('documentTemplates')
  const remove = useDelete('documentTemplates')
  const editing = Boolean(existingRecord)
  const [preview, setPreview] = useState<TemplatePreviewResult | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)

  const form = useZodForm({
    schema: templateForm,
    initial: {
      name: existingRecord?.name ?? '',
      kind: existingRecord?.kind ?? 'sms',
      locale: existingRecord?.locale ?? 'ar',
      subject: existingRecord?.subject ?? '',
      body: existingRecord?.body ?? '',
      status: existingRecord?.status ?? 'draft',
    } satisfies TemplateFormValues,
    async onSubmit(values) {
      try {
        if (existingRecord) {
          /* The demo build cannot save, and a seeded row has no id for the
           * guard below to name — refuse in the user's vocabulary first
           * (SAL-05), keeping the id guard as the live-mode defence. */
          refuseDemoWrite(t)
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Template>({ ...values, subject: values.subject ?? null }) })
        } else {
          await create.mutateAsync({ input: asPatch<Template>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        const localized = repositoryMessage(cause, t, rtl)
        if (localized) throw new Error(localized)
        throw cause
      }
      toast.show({ title: (editing ? t('Template updated') : t('Template created')), description: values.name })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const kind = (String(form.values.kind) || 'sms') as TemplateKind
  const text = `${kind === 'email' ? String(form.values.subject ?? '') : ''}\n${String(form.values.body ?? '')}`
  const check = useMemo(() => checkTemplatePlaceholders(kind, text), [kind, text])

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    setPreview(null)
    onClose()
  }

  const runPreview = async () => {
    if (!adminRemainderApi) return
    setPreviewing(true)
    setPreviewError(null)
    try {
      setPreview(
        await adminRemainderApi.previewTemplate({
          kind,
          locale: (String(form.values.locale) || 'ar') as 'ar' | 'en',
          body: String(form.values.body ?? ''),
          ...(kind === 'email' && form.values.subject ? { subject: String(form.values.subject) } : {}),
        }),
      )
    } catch (cause) {
      setPreview(null)
      setPreviewError(refusalText(cause, t, rtl))
    } finally {
      setPreviewing(false)
    }
  }

  const handleDelete = async () => {
    const id = rowId(existingRecord)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete template?'),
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
      toast.show({
        title: t('Delete failed'),
        description: repositoryMessage(cause, t, rtl) ?? refusalText(cause, t, rtl),
        error: true,
      })
      return
    }
    toast.show({ title: t('Template deleted'), description: existingRecord?.name ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'FileCode'}
      title={(editing ? t('Edit template') : t('New template'))}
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
            {form.pending ? t('Saving...') : (editing ? t('Save Changes') : t('Create template'))}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Name" required />
        <Field name="kind" label="Kind" kind="select" options={TEMPLATE_KIND_OPTIONS} />
        <Field name="locale" label="Language" kind="select" options={TEMPLATE_LOCALE_OPTIONS} />
        {kind === 'email' ? <Field name="subject" label="Subject" /> : null}
        <Field name="body" label={t('Template text')} kind="textarea" rows={6} required />
        <Field name="status" label="Status" kind="select" options={STATUS_OPTIONS} />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {(editing ? t('Save Changes') : t('Create template'))}
        </button>
      </Form>

      <div className="mt-3 rounded-lg border border-border bg-inset px-3 py-2 text-[12.5px]">
        <p className="m-0 font-semibold text-heading">{t('Placeholders this kind can use')}</p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {TEMPLATE_PLACEHOLDERS[kind].map((name) => (
            <li key={name} dir="ltr" translate="no" className="rounded bg-tint-blue px-1.5 py-0.5 font-mono text-[11px] text-salis-blue">
              {`{{${name}}}`}
            </li>
          ))}
        </ul>
        {check.unknown.length > 0 || check.malformed.length > 0 ? (
          <p role="alert" className="mt-2 text-salis-orange">
            {t('Not allowed for this kind:')}{' '}
            <span dir="ltr" translate="no" className="font-mono">
              {[...check.unknown, ...check.malformed].join(', ')}
            </span>
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {adminRemainderApi ? (
          <Button variant="subtle" size="md" onClick={() => void runPreview()} disabled={previewing}>
            <Icon name="Eye" size={14} />
            {previewing ? t('Rendering preview...') : t('Preview with sample values')}
          </Button>
        ) : (
          <p className="m-0 text-[12px] text-muted">{t("The preview needs the workshop's server, which this build is not connected to.")}</p>
        )}
        {previewError ? <p role="alert" className="m-0 text-[12.5px] text-salis-orange">{previewError}</p> : null}
        {preview ? (
          <section aria-label={t('Template preview')} className="rounded-lg border border-dashed border-salis-blue/40 px-3 py-2">
            <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-salis-blue">
              {t('Preview — sample values, not a real record')}
            </p>
            {preview.subject ? <p className="mt-1 text-[13px] font-semibold text-heading">{preview.subject}</p> : null}
            <p className="mt-1 whitespace-pre-wrap text-[13px] text-body" dir={preview.locale === 'ar' ? 'rtl' : 'ltr'}>
              {preview.body}
            </p>
          </section>
        ) : null}
      </div>
    </Modal>
  )
}
