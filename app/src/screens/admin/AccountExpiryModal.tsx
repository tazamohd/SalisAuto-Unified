import { useEffect } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { actionFailureMessage, setStaffExpiry, type StaffUser } from './api'

/** The last instant of `YYYY-MM-DD` in the viewer's own time zone, or null.
 *
 *  End of day, not midnight, for the reason `AddStaffModal` gives: an
 *  administrator who types somebody's last working day means the account works
 *  *on* that day, and midnight would cut them off the night before. */
function endOfDay(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const at = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999)
  return Number.isNaN(at.getTime()) ? null : at
}

/** `YYYY-MM-DD` in local time, for pre-filling the date input from an ISO
 *  instant. `toISOString().slice(0, 10)` would be a UTC date and can be the
 *  day before for anyone east of Greenwich — which is everyone here. */
function localDate(iso: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const month = String(at.getMonth() + 1).padStart(2, '0')
  const day = String(at.getDate()).padStart(2, '0')
  return `${at.getFullYear()}-${month}-${day}`
}

const expiryForm = z
  .object({ expiresOn: z.string(), reason: z.string() })
  .refine((values) => values.expiresOn === '' || endOfDay(values.expiresOn) !== null, {
    message: 'Please enter the end date as YYYY-MM-DD.',
    path: ['expiresOn'],
  })
  .transform((values) => ({
    /* Empty clears the expiry, and `null` is how the server is told so —
     * distinct from omitting the field, which it refuses. "Make this
     * permanent" and "I forgot to send a value" must not look the same. */
    expiresAt: values.expiresOn === '' ? null : (endOfDay(values.expiresOn)?.toISOString() ?? null),
    reason: values.reason.trim() || undefined,
  }))

type ExpiryFormValues = z.input<typeof expiryForm>

/** Set, move or clear one account's end date — `PATCH /admin/staff/:id/expiry`
 *  (OC-07).
 *
 *  The staff list could show an expiry but offered no way to change one, so an
 *  administrator could pick a date when creating an account and never again,
 *  although the route has always supported all three operations. A reviewer
 *  found that in review; this is the missing half.
 *
 *  **A past date is accepted here**, unlike on the create form. Cutting an
 *  account off *now* is what an administrator reaches for when somebody leaves
 *  mid-shift, and the server revokes that account's sessions when the date it
 *  is given has already passed — so the modal says so plainly rather than
 *  refusing and sending them to the status field, which revokes nothing.
 */
export function AccountExpiryModal({
  user,
  onClose,
  onSaved,
}: {
  /** The account being re-dated, or null when the modal is closed. */
  user: StaffUser | null
  onClose: () => void
  /** Called after a successful save, so the list reloads. */
  onSaved: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()

  const form = useZodForm({
    schema: expiryForm,
    initial: { expiresOn: '', reason: '' } as ExpiryFormValues,
    async onSubmit(values) {
      if (!user) return
      try {
        await setStaffExpiry(user.id, values.expiresAt, values.reason)
      } catch (cause) {
        throw new Error(actionFailureMessage(cause, 'Could not change that end date.'))
      }
      toast.show({
        title: t(values.expiresAt === null ? 'End date cleared' : 'End date saved'),
        description: t(
          values.expiresAt === null
            ? 'This account no longer expires.'
            : 'The account stops working at the end of that day.',
        ),
      })
      onSaved()
      onClose()
    },
  })

  /* Pre-filled from the account being edited, so opening the modal on somebody
   * who already has a date shows it rather than an empty field that would
   * clear it on save. */
  useEffect(() => {
    if (!user) return
    form.reset({
      expiresOn: user.expiresAt ? localDate(user.expiresAt) : '',
      reason: '',
    } as ExpiryFormValues)
    /* `form` is recreated per render by `useZodForm`; keying on the account is
     * what this effect is actually about. */
  }, [user?.id, user?.expiresAt])

  return (
    <Modal
      open={user !== null}
      onClose={onClose}
      variant="crud"
      icon="CalendarClock"
      title={t('Account end date')}
      dismissible={!form.pending}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Save end date')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <p className="text-[13px] text-muted">
          {user?.name} · {user?.email}
        </p>
        <Form form={form}>
          <FormErrorSummary />
          <Field
            name="expiresOn"
            label="Last day this account works"
            kind="date"
            hint="Leave empty to remove the end date. A date that has already passed signs the account out now."
          />
          <Field
            name="reason"
            label="Why (optional)"
            hint="Recorded in the audit trail beside the change."
          />
          <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
            {t('Save end date')}
          </button>
        </Form>
      </div>
    </Modal>
  )
}
