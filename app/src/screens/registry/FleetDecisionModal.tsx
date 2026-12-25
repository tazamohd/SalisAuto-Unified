import { useQueryClient } from '@tanstack/react-query'
import { fleetVersionDecision } from '@contract'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { bilingualReason } from '@/lib/refusal-text'
import { NoWritesNotice, serverFieldError } from './writes'
import { RepositoryError, actionFailureMessage, decideFleetVersion } from '../crm/api'

/** Decide a proposed revision of a fleet contract (MM-06).
 *
 *  Approving puts the revision's terms in force — the same move the renewal
 *  action makes, carrying the price list and the downtime promise with it.
 *  Rejecting leaves the contract exactly as it was. Either way the decision is
 *  written to the contract's history, which is append-only, so a decision
 *  cannot be taken back: a version is answered once.
 *
 *  A rejection must say why. A refusal nobody can act on is not a decision,
 *  and the contract's own schema insists on the reason.
 */

const DECISION_OPTIONS = [
  { value: 'approved', label: 'Approve — the terms go in force' },
  { value: 'rejected', label: 'Reject — the contract stays as it is' },
] as const

export function FleetDecisionModal({
  open,
  onClose,
  fleetRef,
  versionId,
  versionNo,
  onDone,
}: {
  open: boolean
  onClose: () => void
  fleetRef: string
  versionId: string
  /** Shown in the title, so the user knows which revision they are answering. */
  versionNo: number
  onDone: () => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()

  const form = useZodForm({
    schema: fleetVersionDecision,
    initial: { decision: 'approved', reason: '' },
    async onSubmit(values) {
      try {
        await decideFleetVersion(fleetRef, versionId, {
          decision: values.decision,
          ...(values.reason?.trim() ? { reason: values.reason.trim() } : {}),
        })
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw new Error(
          bilingualReason(cause, rtl) ??
            (cause instanceof RepositoryError
              ? actionFailureMessage(cause, t('The revision could not be decided.'))
              : t('The revision could not be decided.')),
        )
      }
      void client.invalidateQueries({ queryKey: ['fleet-versions', fleetRef] })
      void client.invalidateQueries({ queryKey: ['fleet-metrics', fleetRef] })
      void client.invalidateQueries({ queryKey: ['fleets'] })
      toast.show({
        title:
          values.decision === 'approved'
            ? t('Revision approved')
            : t('Revision rejected'),
        description: t('The decision is recorded in the contract’s history.'),
      })
      onDone()
      onClose()
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="crud"
      icon="Check"
      title={`${t('Decide revision')} ${versionNo}`}
      dismissible={!form.pending}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Recording...') : t('Record the decision')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="decision" label="Decision" kind="select" options={DECISION_OPTIONS} required />
        <Field
          name="reason"
          label="Reason"
          kind="textarea"
          rows={3}
          hint="Required when rejecting. A decision is recorded once, so say what it turns on."
        />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Record the decision')}
        </button>
      </Form>
    </Modal>
  )
}
