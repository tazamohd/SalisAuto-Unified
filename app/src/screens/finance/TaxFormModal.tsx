/** Add / Edit Tax modal (finance F1-06, Odoo `account.tax`).
 *
 *  A tax is what an invoice line names to say how it is taxed: a code, a
 *  bilingual name, whether it applies to sales or purchases, a rate (a percent
 *  of the price, or a fixed amount), the stored e-invoice category and the
 *  accounts its postings go to. The rate is typed as a percentage (`15`) or in
 *  riyals (`2.50`) and stored in basis points or halalas. Validates against
 *  `accountTaxCreate`, the schema the server uses; a tax a document line names
 *  cannot be deleted — archive it instead.
 *
 *  The category is a stored label. Nothing here claims a filing or clearance
 *  with any authority. */
import { z } from 'zod'
import {
  TAX_AMOUNT_TYPES,
  TAX_TREATMENTS,
  TAX_TYPE_USES,
  accountTaxCreate,
} from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCollection, useCreate, useDelete, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '@/screens/registry/writes'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'

type Tax = RowOf<'accountTaxes'>

/** A rate as the form shows it: `1500` bps is `15`, `250` halalas is `2.5`. */
export function rateToText(amountBps: number): string {
  const value = amountBps / 100
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)))
}

/** The typed rate as basis points or halalas; NaN for text that is not a number. */
export function textToRate(text: string): number {
  const clean = text.trim().replace(/,/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN
  return Math.round(Number(clean) * 100)
}

const taxForm = z
  .object({
    code: z.string(),
    name: z.string(),
    nameAr: z.string(),
    typeTaxUse: z.string(),
    amountType: z.string(),
    rate: z.string(),
    treatment: z.string(),
    accountId: z.string(),
    refundAccountId: z.string(),
    priceInclude: z.string(),
    active: z.string(),
  })
  .transform((v) => ({
    code: v.code.trim(),
    name: v.name.trim(),
    nameAr: v.nameAr.trim() ? v.nameAr.trim() : null,
    typeTaxUse: v.typeTaxUse,
    amountType: v.amountType,
    amountBps: textToRate(v.rate),
    treatment: v.treatment,
    accountId: v.accountId ? v.accountId : null,
    refundAccountId: v.refundAccountId ? v.refundAccountId : null,
    priceInclude: v.priceInclude === 'yes',
    active: v.active !== 'no',
  }))
  .pipe(accountTaxCreate as unknown as z.ZodType<z.output<typeof accountTaxCreate>, any>)

type TaxFormValues = z.input<typeof taxForm>

export function TaxFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: Tax
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('accountTaxes')
  const update = useUpdate('accountTaxes')
  const remove = useDelete('accountTaxes')
  const { data: accounts = [] } = useCollection('chartOfAccounts')
  const editing = Boolean(existingRecord)

  const accountOptions = [
    { value: '', label: t('Use the default account') },
    ...accounts
      .filter((a) => a._id && !(a as { deprecated?: boolean }).deprecated)
      .map((a) => ({ value: a._id as string, label: `${a.code} · ${rtl && a.nameAr ? a.nameAr : a.name}` })),
  ]
  const yesNo = [
    { value: 'no', label: t('No') },
    { value: 'yes', label: t('Yes') },
  ]

  const form = useZodForm({
    schema: taxForm,
    initial: {
      code: existingRecord?.code ?? '',
      name: existingRecord?.name ?? '',
      nameAr: existingRecord?.nameAr ?? '',
      typeTaxUse: existingRecord?.typeTaxUse ?? 'sale',
      amountType: existingRecord?.amountType ?? 'percent',
      rate: existingRecord ? rateToText(existingRecord.amountBps) : '15',
      treatment: existingRecord?.treatment ?? 'standard',
      accountId: existingRecord?.accountId ?? '',
      refundAccountId: existingRecord?.refundAccountId ?? '',
      priceInclude: existingRecord?.priceInclude ? 'yes' : 'no',
      active: existingRecord && !existingRecord.active ? 'no' : 'yes',
    } satisfies TaxFormValues,
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Tax>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<Tax>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalMessage(cause, rtl)) : cause
      }
      toast.show({ title: t(editing ? 'Tax updated' : 'Tax added'), description: values.name })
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
      title: t('Delete Tax?'),
      description: `${existingRecord?.code ?? ''} · ${existingRecord?.name ?? ''}`,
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
    toast.show({ title: t('Tax deleted'), description: existingRecord?.name ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Percent'}
      title={t(editing ? 'Edit Tax' : 'Add Tax')}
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
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Tax')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="code" label="Tax Code" required placeholder="VAT15S" />
        <Field name="name" label="Tax Name (English)" required />
        <Field name="nameAr" label="Tax Name (Arabic)" />
        <Field
          name="typeTaxUse"
          label="Applies To"
          kind="select"
          options={TAX_TYPE_USES.map((u) => ({ value: u.value, label: rtl ? u.ar : u.en }))}
        />
        <Field
          name="amountType"
          label="Rate Type"
          kind="select"
          options={TAX_AMOUNT_TYPES.map((u) => ({ value: u.value, label: rtl ? u.ar : u.en }))}
        />
        <Field
          name="rate"
          label="Rate"
          required
          placeholder="15"
          hint="A percentage for a percent tax (15 means 15%), riyals for a fixed amount."
        />
        <Field
          name="treatment"
          label="Tax Category"
          kind="select"
          options={TAX_TREATMENTS.map((u) => ({ value: u.value, label: rtl ? u.ar : u.en }))}
        />
        <Field name="accountId" label="Tax Account" kind="select" options={accountOptions} />
        <Field name="refundAccountId" label="Refund Tax Account" kind="select" options={accountOptions} />
        <Field name="priceInclude" label="Price Includes Tax" kind="select" options={yesNo} />
        <Field name="active" label="Active" kind="select" options={[{ value: 'yes', label: t('Yes') }, { value: 'no', label: t('No') }]} />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Tax')}
        </button>
      </Form>
    </Modal>
  )
}
