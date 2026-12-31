/** The "Accounting" card of a customer or supplier (finance F1-05).
 *
 *  Reads and writes the counterparty's partner (`GET` / `PATCH /partners/:id`,
 *  Odoo's `res.partner`) by the `partnerId` the customers and suppliers
 *  presenters carry. The customer's or supplier's own name, phone and e-mail
 *  stay on its own form — the partner copies them — so this card holds only
 *  what accounting needs: identification (VAT and CR numbers, the Saudi
 *  National Address), the receivable or payable account the partner's
 *  documents post to, its payment term, the customer's kind and credit limit,
 *  the vendor's bank and IBAN. A guarded field is absent for a role that is
 *  not given it, read-only for one that may not set it, and never named in a
 *  save by either (`partner-access.ts`).
 *
 *  Validated against the contract's `partnerUpdate`, the schema the server
 *  checks the same body with. The VAT number, CR number and address are stored
 *  identifiers, checked by shape only. */
import { z } from 'zod'
import { CUSTOMER_KINDS, partnerUpdate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Field, Form, FormErrorSummary, useZodForm } from '@/components/ui/Form'
import { Loading } from '@/components/ui/States'
import { typedHalalas } from '@/screens/finance/money'
import { useToast } from '@/components/ui/Toast'
import { MAX_PAGE_SIZE, RepositoryError, useCollection, useRecord, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'
import { usePartnerFieldAccess } from './partner-access'
import { NoWritesNotice, asPatch, serverFieldError } from './writes'

type Partner = RowOf<'partners'>
type Side = 'customer' | 'supplier'

const blankToNull = (value: string) => (value.trim() ? value.trim() : null)

const ADDRESS_KEYS = [
  'buildingNumber',
  'street',
  'streetAr',
  'district',
  'districtAr',
  'city',
  'cityAr',
  'postalCode',
  'additionalNumber',
  'unitNumber',
  'shortAddress',
] as const

const cardForm = z
  .object({
    customerKind: z.string(),
    receivableAccountId: z.string(),
    paymentTermId: z.string(),
    creditLimit: z.string().refine((text) => !text.trim() || typedHalalas(text) !== null, {
      message: 'Enter an amount such as 450 or 450.00, or leave it empty.',
    }),
    payableAccountId: z.string(),
    supplierPaymentTermId: z.string(),
    bankName: z.string(),
    iban: z.string(),
    vatNumber: z.string(),
    crNumber: z.string(),
    ...Object.fromEntries(ADDRESS_KEYS.map((key) => [key, z.string()])),
  } as Record<string, z.ZodString>)
  .transform((v) => ({
    customerKind: v.customerKind || undefined,
    receivableAccountId: blankToNull(v.receivableAccountId ?? ''),
    paymentTermId: blankToNull(v.paymentTermId ?? ''),
    creditLimitHalalas: typedHalalas(v.creditLimit ?? ''),
    payableAccountId: blankToNull(v.payableAccountId ?? ''),
    supplierPaymentTermId: blankToNull(v.supplierPaymentTermId ?? ''),
    bankName: blankToNull(v.bankName ?? ''),
    iban: blankToNull(v.iban ?? ''),
    vatNumber: blankToNull(v.vatNumber ?? ''),
    crNumber: blankToNull(v.crNumber ?? ''),
    ...Object.fromEntries(ADDRESS_KEYS.map((key) => [key, blankToNull(v[key] ?? '')])),
  }))
  .pipe(partnerUpdate as unknown as z.ZodType<z.output<typeof partnerUpdate>, any>)

const SIDE_FIELDS: Record<Side, readonly string[]> = {
  customer: ['customerKind', 'receivableAccountId', 'paymentTermId', 'creditLimitHalalas'],
  supplier: ['payableAccountId', 'supplierPaymentTermId', 'bankName', 'iban'],
}
const SHARED_FIELDS = ['vatNumber', 'crNumber', ...ADDRESS_KEYS] as const

function initialOf(partner: Partner | undefined): Record<string, string> {
  const text = (value: string | null | undefined) => value ?? ''
  return {
    customerKind: partner?.customerKind ?? 'individual',
    receivableAccountId: text(partner?.receivableAccountId),
    paymentTermId: text(partner?.paymentTermId),
    creditLimit: partner?.creditLimitHalalas == null ? '' : String(partner.creditLimitHalalas / 100),
    payableAccountId: text(partner?.payableAccountId),
    supplierPaymentTermId: text(partner?.supplierPaymentTermId),
    bankName: text(partner?.bankName),
    iban: text(partner?.iban),
    vatNumber: text(partner?.vatNumber),
    crNumber: text(partner?.crNumber),
    ...Object.fromEntries(ADDRESS_KEYS.map((key) => [key, text(partner?.[key])])),
  }
}

export function PartnerAccountingCard({ partnerId, side }: { partnerId: string | null | undefined; side: Side }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const record = useRecord('partners', partnerId ?? undefined)
  const partner = record.data as Partner | undefined

  if (!partnerId) {
    return <p className="text-[13px] text-muted">{t('No accounting record is linked yet.')}</p>
  }
  if (record.isLoading) return <Loading label={t('Loading accounting details...')} />
  if (!partner) {
    return <p className="text-[13px] text-muted">{t('The accounting record could not be loaded.')}</p>
  }
  /* Keyed by version, so a save (or another person's) re-seeds the form. */
  return (
    <PartnerAccountingForm
      key={`${partner._id ?? partnerId}:${partner._version ?? 0}`}
      partner={partner}
      partnerId={partnerId}
      side={side}
      editable={can(side === 'customer' ? 'customers' : 'procurement', 'e')}
    />
  )
}

function PartnerAccountingForm({
  partner,
  partnerId,
  side,
  editable,
}: {
  partner: Partner
  partnerId: string
  side: Side
  editable: boolean
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const update = useUpdate('partners')
  const access = usePartnerFieldAccess()
  const seesAccounting = access.sees('accounting')
  const accountType = side === 'customer' ? 'asset_receivable' : 'liability_payable'
  /* The chart and the terms are accounting's, and so are the fields they fill. */
  const accounts = useCollection(
    'chartOfAccounts',
    { filter: { accountType, deprecated: false }, pageSize: MAX_PAGE_SIZE },
    { enabled: seesAccounting },
  )
  const terms = useCollection('paymentTerms', { pageSize: MAX_PAGE_SIZE }, { enabled: seesAccounting })

  const accountOptions = [
    { value: '', label: side === 'customer' ? 'Default receivable for this customer kind' : 'Default payable' },
    ...(accounts.data ?? [])
      .filter((account) => account._id)
      .map((account) => ({
        value: account._id as string,
        label: `${account.code} · ${rtl && account.nameAr ? account.nameAr : account.name}`,
      })),
  ]
  const termOptions = [
    { value: '', label: 'Immediate payment' },
    ...(terms.data ?? [])
      .filter((term) => term._id && term.active)
      .map((term) => ({ value: term._id as string, label: rtl && term.nameAr ? term.nameAr : term.name })),
  ]
  const kindOptions = CUSTOMER_KINDS.map((kind) => ({ value: kind.value, label: rtl ? kind.ar : kind.en }))

  const sent = new Set<string>([...SIDE_FIELDS[side], ...SHARED_FIELDS].filter(access.setsField))
  const initial = initialOf(partner)
  /* What the record holds, in the body's own terms, so only a field the
   * person changed is sent: a value the field rules hide from this role (an
   * IBAN arrives null) is never overwritten by the blank it shows as. */
  const stored = cardForm.safeParse(initial)
  const form = useZodForm({
    schema: cardForm,
    initial,
    async onSubmit(values) {
      const before = (stored.success ? stored.data : {}) as Record<string, unknown>
      const patch = Object.fromEntries(
        Object.entries(values).filter(
          ([key, value]) => sent.has(key) && JSON.stringify(value ?? null) !== JSON.stringify(before[key] ?? null),
        ),
      )
      if (Object.keys(patch).length === 0) return
      try {
        await update.mutateAsync({ id: partnerId, patch: asPatch<Partner>(patch) })
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalMessage(cause, rtl)) : cause
      }
      toast.show({ title: t('Accounting details saved'), description: partner.name })
    },
  })

  const readOnly = !editable
  const lockedUnless = (group: Parameters<typeof access.sets>[0]) => readOnly || !access.sets(group)
  const setsBank = side === 'supplier' && (editable ? access.sets('bank') : access.setsBankAlone)
  const busy = form.pending

  return (
    <Form form={form}>
      <NoWritesNotice />
      <FormErrorSummary />
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {side === 'customer' ? (
          <>
            <Field name="customerKind" label="Customer Kind" kind="select" options={kindOptions} readOnly={lockedUnless('customerKind')} />
            {seesAccounting ? (
              <>
                <Field
                  name="receivableAccountId"
                  label="Receivable Account"
                  kind="searchselect"
                  options={accountOptions}
                  readOnly={lockedUnless('accounting')}
                  hint="Corporate, insurer and fleet customers post to the corporate receivable unless an account is chosen."
                />
                <Field name="paymentTermId" label="Payment Term" kind="select" options={termOptions} readOnly={lockedUnless('accounting')} />
                <Field name="creditLimit" label="Credit Limit" kind="currency" readOnly={lockedUnless('accounting')} hint="Leave empty for no limit." />
              </>
            ) : null}
          </>
        ) : (
          <>
            {seesAccounting ? (
              <>
                <Field
                  name="payableAccountId"
                  label="Payable Account"
                  kind="searchselect"
                  options={accountOptions}
                  readOnly={lockedUnless('accounting')}
                />
                <Field
                  name="supplierPaymentTermId"
                  label="Payment Term"
                  kind="select"
                  options={termOptions}
                  readOnly={lockedUnless('accounting')}
                />
              </>
            ) : null}
            <Field name="bankName" label="Bank Name" readOnly={!setsBank} />
            <Field name="iban" label="IBAN" placeholder="SA00 0000 0000 0000 0000 0000" readOnly={!setsBank} />
          </>
        )}
        {access.sees('registration') ? (
          <>
            <Field
              name="vatNumber"
              label="VAT Number"
              kind="vat"
              readOnly={lockedUnless('registration')}
              hint="15 digits, starting and ending with 3."
            />
            <Field name="crNumber" label="CR Number" readOnly={lockedUnless('registration')} hint="10 digits." />
          </>
        ) : null}
      </div>

      <div className="mt-2 text-[13px] font-semibold text-heading">{t('National Address')}</div>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field name="buildingNumber" label="Building Number" readOnly={readOnly} />
        <Field name="additionalNumber" label="Additional Number" readOnly={readOnly} />
        <Field name="street" label="Street (English)" readOnly={readOnly} />
        <Field name="streetAr" label="Street (Arabic)" readOnly={readOnly} />
        <Field name="district" label="District (English)" readOnly={readOnly} />
        <Field name="districtAr" label="District (Arabic)" readOnly={readOnly} />
        <Field name="city" label="City (English)" readOnly={readOnly} />
        <Field name="cityAr" label="City (Arabic)" readOnly={readOnly} />
        <Field name="postalCode" label="Postal Code" readOnly={readOnly} />
        <Field name="unitNumber" label="Unit Number" readOnly={readOnly} />
        <Field name="shortAddress" label="Short Address" placeholder="RRRD2929" readOnly={readOnly} />
      </div>

      {editable || setsBank ? (
        <div className="flex justify-end">
          <Button onClick={() => form.submit()} disabled={busy || !form.dirty}>
            {busy ? t('Saving...') : t('Save Accounting Details')}
          </Button>
        </div>
      ) : null}
    </Form>
  )
}
