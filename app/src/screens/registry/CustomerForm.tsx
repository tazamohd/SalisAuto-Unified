import { useState } from 'react'
import { z } from 'zod'
import { customerCreate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Bilingual } from '@/components/ui/Bilingual'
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
import { grantCustomerPortalAccess } from './customer-portal-access'
import { NoWritesNotice, asPatch, refuseDemoWrite, repositoryMessage, rowId, serverFieldError } from './writes'

/** Add / Edit Customer — the "Add New Customer" panel of
 *  `UI.Modals.CRUD.dc.html`, which carries exactly three fields: Full Name,
 *  Phone, Email. The contract's other customer columns (`type`, `fleetId`,
 *  `notes`) are optional with server defaults and have no designed control, so
 *  this form does not invent one.
 *
 *  The rules are not restated here. `customerCreate` in `packages/contract` is
 *  what the API validates against, so it is what this form validates against —
 *  a second copy would drift, and the drift would show as a form that accepts
 *  what the server refuses. The wrapper below does only the two things a form
 *  has to do that an API body does not: every control produces a string, and an
 *  untouched optional field produces an empty one that must be dropped rather
 *  than sent as `""`. */
/** `email` and entity metadata are typed on `Repository` itself now (F-020),
 *  so this already carries the columns the API returns beyond the three the
 *  fixture-derived shape used to be limited to. */
type Customer = RowOf<'customers'>

const customerForm = z
  .object({
    name: z.string(),
    phone: z.string(),
    email: z.string(),
  })
  .transform((values) => {
    const email = values.email.trim()
    return {
      name: values.name.trim(),
      phone: values.phone.trim(),
      ...(email ? { email } : {}),
    }
  })
  .pipe(customerCreate)

type CustomerFormValues = z.input<typeof customerForm>

export function CustomerFormModal({
  open,
  onClose,
  /** Absent to create, present to edit. */
  customer,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  customer?: Customer
  /** The customer just added, for a form that opened this one to add them. */
  onCreated?: (customer: Customer) => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('customers')
  const update = useUpdate('customers')
  const remove = useDelete('customers')
  const editing = Boolean(customer)

  const form = useZodForm({
    schema: customerForm,
    initial: {
      name: customer?.name ?? '',
      phone: customer?.phone ?? '',
      email: customer?.email ?? '',
    } satisfies CustomerFormValues,
    async onSubmit(values) {
      try {
        if (customer) {
          /* The demo build cannot save, and a seeded row has no id for the
           * guard below to name — refuse in the user's vocabulary first
           * (SAL-05), keeping the id guard as the live-mode defence. */
          refuseDemoWrite(t)
          const id = rowId(customer)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Customer>(values) })
        } else {
          const saved = await create.mutateAsync({ input: asPatch<Customer>(values) })
          onCreated?.(saved)
        }
      } catch (cause) {
        // A rejection the server attributed to a field belongs on that field,
        // not in a toast that vanishes while the user is still reading it.
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        const localized = repositoryMessage(cause, t, rtl)
        if (localized) throw new Error(localized)
        throw cause
      }
      toast.show({
        title: t(editing ? 'Customer updated' : 'Customer added'),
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
    const id = rowId(customer)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete Customer?'),
      description: `${customer?.name ?? ''}`,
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
        description: repositoryMessage(cause, t, rtl) ?? String(cause),
        error: true,
      })
      return
    }
    toast.show({ title: t('Customer deleted'), description: customer?.name ?? '' })
    onClose()
  }

  const [grantingAccess, setGrantingAccess] = useState(false)

  const handleGrantPortalAccess = async () => {
    const id = rowId(customer)
    if (!id) return
    setGrantingAccess(true)
    try {
      const result = await grantCustomerPortalAccess(id)
      toast.show({
        title: t('Portal access granted'),
        description: t('An invite email is on its way to') + ` ${result.user.email}.`,
      })
    } catch (cause) {
      toast.show({
        title: t('Could not grant portal access'),
        description: repositoryMessage(cause, t, rtl) ?? String(cause),
        error: true,
      })
    } finally {
      setGrantingAccess(false)
    }
  }

  const busy = form.pending || remove.isPending || grantingAccess

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'UserPlus'}
      title={t(editing ? 'Edit Customer' : 'Add New Customer')}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(customer) ? (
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
          {editing && rowId(customer) && customer?.email ? (
            <Button
              variant="secondary"
              size="lg"
              onClick={() => void handleGrantPortalAccess()}
              disabled={busy}
            >
              <Icon name="UserPlus" size={14} />
              {grantingAccess ? t('Granting...') : t('Grant Portal Access')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? (
              t('Saving...')
            ) : (
              <Bilingual inline en={editing ? 'Save Changes' : 'Add Customer'} subClassName="text-current opacity-80" />
            )}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Full Name" required />
        <Field name="phone" label="Phone" kind="phone" required placeholder="+966 55 210 4471" />
        <Field name="email" label="Email" kind="email" hint="Optional. Used for service reminders." />
        {/* The visible actions are in the modal's footer bar, as the design
            draws them. This keeps Enter working from any field — a form with no
            submit control inside it does not submit from the keyboard. It is
            aria-hidden, which also takes it out of the dialog's focus trap. */}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Customer')}
        </button>
      </Form>
    </Modal>
  )
}
