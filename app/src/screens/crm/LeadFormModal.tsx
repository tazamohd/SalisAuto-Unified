import { z } from 'zod'
import { leadCreate } from '@contract'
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
import { useCreate, useUpdate, useDelete, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, refuseDemoWrite, repositoryMessage, rowId, serverFieldError } from '../registry/writes'
import { refusalText } from '@/lib/refusal-text'

/* Audit H8 (`drizzle/0175`): the live wire carries `phone` and `email` on
 * every lead row (`leadRow` in the contract); the generated design fixture
 * behind `RowOf<'leads'>` predates them, so they widen the type here. */
type Lead = RowOf<'leads'> & { phone?: string; email?: string }

const SOURCE_OPTIONS = [
  { value: 'website', label: 'Website' },
  { value: 'referral', label: 'Referral' },
  { value: 'social', label: 'Social' },
  { value: 'cold-call', label: 'Cold Call' },
  { value: 'other', label: 'Other' },
] as const

const STAGE_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
] as const

const leadForm = z
  .object({
    name: z.string(),
    /* Audit H8: a lead the pipeline cannot call is dead stock. The phone is
     * required on the form (the server stays lenient for legacy rows); the
     * email is offered. Shapes are the contract's own, via the pipe below. */
    phone: z.string().trim().min(1, 'Please enter a phone number.'),
    email: z.string(),
    company: z.string(),
    source: z.string(),
    stage: z.string(),
    score: z.string(),
  })
  .transform((values) => {
    const email = values.email.trim()
    const company = values.company.trim()
    const source = values.source.trim()
    const score = values.score.trim()
    return {
      name: values.name.trim(),
      phone: values.phone.trim(),
      /* A cleared email is sent as `null` (the contract allows it), so an
       * edit that empties the field removes the stored address instead of
       * leaving it untouched by an omitted key. */
      email: email || null,
      ...(company ? { company } : {}),
      ...(source ? { source } : {}),
      stage: values.stage || 'new',
      ...(score ? { score: Number(score) } : {}),
    }
  })
  .pipe(leadCreate as unknown as z.ZodType<z.output<typeof leadCreate>, any>)

type LeadFormValues = z.input<typeof leadForm>

export function LeadFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: Lead
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('leads')
  const update = useUpdate('leads')
  const remove = useDelete('leads')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: leadForm,
    initial: {
      name: existingRecord?.name ?? '',
      phone: existingRecord?.phone ?? '',
      email: existingRecord?.email ?? '',
      company: existingRecord?.company ?? '',
      source: existingRecord?.source ?? '',
      stage: existingRecord?.stage ?? 'new',
      score: existingRecord?.score != null ? String(existingRecord.score) : '',
    } satisfies LeadFormValues,
    async onSubmit(values) {
      try {
        if (existingRecord) {
          /* The demo build cannot save, and a seeded row has no id for the
           * guard below to name — refuse in the user's vocabulary first
           * (SAL-05), keeping the id guard as the live-mode defence. */
          refuseDemoWrite(t)
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Lead>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<Lead>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        const localized = repositoryMessage(cause, t, rtl)
        if (localized) throw new Error(localized)
        throw cause
      }
      toast.show({
        title: t(editing ? 'Lead updated' : 'Lead added'),
        description: values.name,
      })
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
      title: t('Delete Lead?'),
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
      toast.show({
        title: t('Delete failed'),
        description: repositoryMessage(cause, t, rtl) ?? refusalText(cause, t, rtl),
        error: true,
      })
      return
    }
    toast.show({ title: t('Lead deleted'), description: existingRecord?.name ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'UserPlus'}
      title={t(editing ? 'Edit Lead' : 'New Lead')}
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
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Lead')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Name" required placeholder={t('Tariq Al-Dosari')} />
        <Field name="phone" label="Phone" kind="phone" required placeholder="+966 5x xxx xxxx" />
        <Field name="email" label="Email" kind="email" optional placeholder="name@company.com" />
        <Field name="company" label="Company" placeholder={t('Al-Dosari Motors')} />
        <Field name="source" label="Source" kind="select" options={SOURCE_OPTIONS} />
        <Field name="stage" label="Stage" kind="select" options={STAGE_OPTIONS} />
        <Field name="score" label="Score" placeholder="0-100" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Lead')}
        </button>
      </Form>
    </Modal>
  )
}
