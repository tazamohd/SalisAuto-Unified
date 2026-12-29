import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import type { BuyerAddress } from '@contract'
import { Button } from '@/components/ui/Button'
import { Field, Form, FormErrorSummary, ServerValidationError, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { queryKeys } from '@/data/useCollection'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { updateInvoice } from './api'
import { BuyerAddressFields } from './BuyerFields'
import {
  UNTYPED_BUYER,
  buyerInput,
  buyerProblems,
  buyerShape,
  buyerText,
  shownBuyer,
  useCustomerBuyer,
  type BuyerText,
} from './buyer'

export interface BuyerInvoice {
  id: string
  customerId?: string | null
  buyerVatNumber?: string | null
  buyerAddress?: BuyerAddress | null
}

/** The page of a draft with its buyer's details open for editing: where a
 *  refusal for a missing address sends the reader. */
export const editBuyerPath = (invoiceId: string): string =>
  `/invoice-detail?id=${encodeURIComponent(invoiceId)}&edit=buyer`

/** The buyer's VAT number and national address on an invoice's own page. A
 *  draft's can be added or corrected (`PATCH /invoices/:id`, `invoices:e`); an
 *  issued invoice is immutable and only shows them. */
export function InvoiceBuyer({ invoice, invoiceRef, editable }: {
  invoice: BuyerInvoice
  /** The row's own id, which the API is asked to change. */
  invoiceRef: string
  editable: boolean
}) {
  const { t } = usePreferences()
  const [params, setParams] = useSearchParams()
  const [opened, setOpened] = useState(false)
  const address = invoice.buyerAddress ?? null
  if (!editable && !invoice.buyerVatNumber) return null

  function close() {
    setOpened(false)
    if (!params.has('edit')) return
    const next = new URLSearchParams(params)
    next.delete('edit')
    setParams(next, { replace: true })
  }

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3.5 text-sm">
      <div className="min-w-0">
        <p className="m-0 text-xs font-semibold text-muted">{t('Buyer’s VAT number and address')}</p>
        <p className="m-0 mt-0.5 font-semibold text-heading">
          {invoice.buyerVatNumber ? (
            <span dir="ltr" className="font-mono">{invoice.buyerVatNumber}</span>
          ) : (
            t('No buyer VAT number on file.')
          )}
        </p>
        {address ? (
          <p className="m-0 mt-0.5 text-body">
            <bdi>{address.buildingNumber}</bdi> <bdi>{address.street}</bdi> · <bdi>{address.district}</bdi> ·{' '}
            <bdi>{address.city}</bdi> <bdi>{address.postalCode}</bdi>
          </p>
        ) : invoice.buyerVatNumber ? (
          <p className="m-0 mt-0.5 text-orange-ink">{t('No national address on this invoice.')}</p>
        ) : null}
      </div>
      {editable ? (
        <Button variant="secondary" className="min-h-11" onClick={() => setOpened(true)}>
          <Icon name="Pencil" size={14} />
          {t('Edit the buyer’s details')}
        </Button>
      ) : null}
      {editable && (opened || params.get('edit') === 'buyer') ? (
        <BuyerDialog invoice={invoice} invoiceRef={invoiceRef} onClose={close} />
      ) : null}
    </div>
  )
}

function BuyerDialog({ invoice, invoiceRef, onClose }: {
  invoice: BuyerInvoice
  invoiceRef: string
  onClose: () => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  /* An invoice with no address yet starts from the customer's recorded parts,
   * unless it names another company's VAT number. */
  const customer = useCustomerBuyer(invoice.buyerAddress ? null : invoice.customerId).onRecord
  const start: BuyerText = useMemo(() => {
    const own = buyerText(invoice.buyerVatNumber, invoice.buyerAddress)
    const sameBuyer = !own.buyerVatNumber || own.buyerVatNumber === customer.buyerVatNumber
    return !invoice.buyerAddress && sameBuyer ? { ...customer, buyerVatNumber: own.buyerVatNumber } : own
  }, [customer, invoice.buyerAddress, invoice.buyerVatNumber])

  const form = useZodForm({
    schema: useMemo(
      () =>
        z.object(buyerShape).superRefine((values, ctx) => {
          for (const [key, message] of Object.entries(buyerProblems(shownBuyer(values, start)))) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message })
          }
        }),
      [start],
    ),
    initial: UNTYPED_BUYER,
    async onSubmit(values) {
      try {
        await updateInvoice(invoiceRef, buyerInput(shownBuyer(values, start)))
      } catch (error) {
        throw new ServerValidationError({}, refusalText(error, t, rtl))
      }
      await client.invalidateQueries({ queryKey: queryKeys.all('invoices') })
      toast.show({ title: t('Buyer’s details saved'), description: invoice.id })
      onClose()
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      dismissible={!form.pending}
      icon="Building2"
      title="Buyer’s VAT number and address"
      subject={invoice.id}
      description={t('Leave the VAT number empty for an individual.')}
      footer={
        <>
          <Button variant="ghost" className="min-h-11" disabled={form.pending} onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button className="min-h-11" loading={form.pending} onClick={() => form.submit()}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <Form form={{ ...form, values: shownBuyer(form.values, start) }}>
        <FormErrorSummary />
        <Field name="buyerVatNumber" label="VAT registration" kind="vat" />
        <BuyerAddressFields />
      </Form>
    </Modal>
  )
}
