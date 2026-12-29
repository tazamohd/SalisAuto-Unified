import { Field, useFormContext } from '@/components/ui/Form'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The buyer's national address, asked for only when there is a VAT number:
 *  an invoice to an individual carries none. Inside a `<Form>` whose values are
 *  the ones in `buyer.ts`. */
export function BuyerAddressFields({ readOnly = false, failed = false }: {
  readOnly?: boolean
  /** The customer's record could not be read. */
  failed?: boolean
}) {
  const { t } = usePreferences()
  const { values } = useFormContext()
  const hasVat = typeof values.buyerVatNumber === 'string' && values.buyerVatNumber.trim() !== ''

  return (
    <>
      {failed && !readOnly ? (
        <p role="status" className="m-0 mt-3 text-xs text-salis-orange-ink">
          {t('The customer’s VAT number and address could not be read. If you enter none, the ones on record are added when the draft is saved.')}
        </p>
      ) : null}
      {hasVat ? (
        <fieldset className="m-0 mt-4 flex min-w-0 flex-col gap-3 border-0 border-t border-solid border-border p-0 pt-4">
          <legend className="sr-only">{t('Buyer’s national address')}</legend>
          <div>
            <p aria-hidden="true" className="m-0 text-sm font-semibold text-heading">{t('Buyer’s national address')}</p>
            <p className="m-0 mt-0.5 text-xs text-muted">
              {t('An invoice to a company needs it before it can be issued through ZATCA e-invoicing.')}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field name="buyerBuildingNumber" label="Building number" readOnly={readOnly} />
            <Field name="buyerStreet" label="Street" readOnly={readOnly} />
            <Field name="buyerDistrict" label="District" readOnly={readOnly} />
            <Field name="buyerCity" label="City" readOnly={readOnly} />
            <Field name="buyerPostalCode" label="Postal code" readOnly={readOnly} />
            <Field name="buyerAdditionalNumber" label="Additional number (optional)" readOnly={readOnly} />
          </div>
        </fieldset>
      ) : null}
    </>
  )
}
