import { z } from 'zod'
import { FLEET_PAYMENT_DAYS_MAX, fleetTerms, type FleetTerms } from '@contract'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { fleetAccountApi } from '@/data/repository/apis-fleet-account'
import { usePreferences } from '@/providers/PreferencesProvider'
import { repositoryMessage } from './writes'

/** What was agreed with the fleet (`PUT /fleets/:id/terms`). An empty box is
 *  "not agreed", which is kept apart from an agreed zero. */

/** A typed figure as an integer in the stored unit, or null for an empty box.
 *  Anything that is not a plain figure is refused, never read as zero. */
export function figureIn(perUnit: number, decimals: number, message: string) {
  const shape = decimals > 0 ? new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`) : /^\d+$/
  return z.string().transform((text, ctx) => {
    const plain = text.replace(/[,\s٬]/g, '')
    if (plain === '') return null
    if (!shape.test(plain)) {
      ctx.addIssue({ code: 'custom', message })
      return z.NEVER
    }
    return Math.round(Number(plain) * perUnit)
  })
}

export const AMOUNT_MESSAGE = 'Enter an amount, such as 135 or 135.50.'
const PERCENT_MESSAGE = 'Enter a percentage from 0 to 100.'
const DAYS_MESSAGE = 'Enter whole days, from 0 to 365.'

const termsForm = z
  .object({
    labourRateHalalas: figureIn(100, 2, AMOUNT_MESSAGE),
    partsDiscountBps: figureIn(100, 2, PERCENT_MESSAGE).refine((v) => v === null || v <= 10_000, PERCENT_MESSAGE),
    paymentDays: figureIn(1, 0, DAYS_MESSAGE).refine((v) => v === null || v <= FLEET_PAYMENT_DAYS_MAX, DAYS_MESSAGE),
    creditLimitHalalas: figureIn(100, 2, AMOUNT_MESSAGE),
  })
  .pipe(fleetTerms)

const typed = (value: number | null, perUnit: number) => (value === null ? '' : String(value / perUnit))

export function FleetTermsModal({
  fleetId,
  terms,
  onClose,
  onSaved,
}: {
  fleetId: string
  terms: FleetTerms
  onClose: () => void
  onSaved: () => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const form = useZodForm({
    schema: termsForm,
    initial: {
      labourRateHalalas: typed(terms.labourRateHalalas, 100),
      partsDiscountBps: typed(terms.partsDiscountBps, 100),
      paymentDays: typed(terms.paymentDays, 1),
      creditLimitHalalas: typed(terms.creditLimitHalalas, 100),
    },
    async onSubmit(values) {
      try {
        await fleetAccountApi!.setTerms(fleetId, values)
      } catch (cause) {
        throw new Error(repositoryMessage(cause, t, rtl) ?? t('Not saved. Try again.'))
      }
      onSaved()
      toast.show({ title: t('Agreed terms saved') })
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="FileSignature"
      title={t('Agreed terms')}
      dismissible={!form.pending}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Save')}
          </Button>
        </>
      }
    >
      <p className="m-0 mb-3 text-[13px] text-muted">
        {t('For staff to read while pricing. No estimate or invoice changes by itself. Leave a box empty if nothing was agreed.')}
      </p>
      <Form form={form}>
        <FormErrorSummary />
        <Field name="labourRateHalalas" label="Labour rate per hour, before VAT" kind="currency" placeholder="135.00" />
        <Field name="partsDiscountBps" label="Parts discount off the list price" kind="percentage" placeholder="8" />
        <Field name="paymentDays" label="Days to pay" kind="number" placeholder="30" />
        <Field name="creditLimitHalalas" label="Credit limit" kind="currency" placeholder="50,000" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Save')}
        </button>
      </Form>
    </Modal>
  )
}
