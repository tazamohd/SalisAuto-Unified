import { useState } from 'react'
import { Link } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { BackLink } from '@/components/ui/BackLink'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ReadField } from '@/components/ui/FieldGrid'
import {
  Field,
  Form,
  FormErrorSummary,
  ServerValidationError,
  SubmitButton,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { MonoId } from '@/components/ui/MonoId'
import { ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, type SupplierRow } from '@/data/repository'
import { usePagedCollection, useRecord, useUpdate } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AccountingMenu } from '../accounting/AccountingMenu'

/** Design: project/finance-flow/PartnerForm.dc.html
 *
 *  One supplier as an Odoo-style partner form: breadcrumb, name and code,
 *  smart buttons, the identity fields, and tabs. It edits the directory row
 *  through the `suppliers` collection (`PATCH /procurement/suppliers/:id`,
 *  gated on `procurement:e` and audited server-side) and counts the bills and
 *  orders against it from the server's own page totals.
 *
 *  The board also draws a VAT number, a commercial registration, a national
 *  address, payment terms, a credit limit, bank accounts with a second-approver
 *  rule, an authorization rail and a chatter. None of them is a column of
 *  `suppliers` (code, names, contact, status), so none is shown: an empty box
 *  labelled IBAN would invite a reader to believe it is recorded somewhere.
 *  The status is the directory's active flag, not a verification, so it is
 *  labelled Active rather than Authorized. */

const supplierForm = z.object({
  name: z.string().trim().min(1, 'Enter the supplier name.').max(200),
  nameAr: z.string().trim().max(200),
  contactName: z.string().trim().max(200),
  contactPhone: z.string().trim().max(32),
  contactEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid email address.').max(254)]),
})

type SupplierFormValues = z.input<typeof supplierForm>

/** The payables account every supplier bill credits (`ACCOUNT.accountsPayable`
 *  in `server/src/accounting/posting.ts`). There is no per-supplier account. */
const ACCOUNTS_PAYABLE_ACCOUNT = '2000'

export function SupplierFormView({ supplierRef, listHref }: { supplierRef: string; listHref: string }) {
  const { t } = usePreferences()
  const record = useRecord('suppliers', supplierRef)
  const back = <BackLink to={listHref} label="Back to suppliers" />

  if (record.isLoading) return <Loading label={t('Loading suppliers...')} />
  if (record.isError) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <ErrorState description={record.error?.message} onRetry={() => record.refetch()} />
      </div>
    )
  }
  if (!record.data) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Alert variant="info" title={t('Supplier not found')}>
          {t('This supplier does not exist or is not in your scope.')}
        </Alert>
      </div>
    )
  }
  /* Keyed on the version, so a saved or reloaded row re-seeds the form. */
  const row = record.data as SupplierRow
  return <SupplierForm key={`${row._id ?? row.id}-${row._version ?? ''}`} supplier={row} listHref={listHref} />
}

function SupplierForm({ supplier, listHref }: { supplier: SupplierRow; listHref: string }) {
  const { t, rtl } = usePreferences()
  const { can, canScreen } = useSession()
  const toast = useToast()
  const update = useUpdate('suppliers')
  const mayEdit = can('procurement', 'e')
  const id = supplier._id ?? supplier.id
  const [statusBusy, setStatusBusy] = useState(false)

  const bills = usePagedCollection(
    'supplierBills',
    { pageSize: 1, filter: { supplierId: supplier._id ?? '' } },
    { enabled: Boolean(supplier._id) && can('accounting', 'v') },
  )
  const orders = usePagedCollection(
    'purchaseOrders',
    { pageSize: 1, filter: { supplierId: supplier._id ?? '' } },
    { enabled: Boolean(supplier._id) && can('procurement', 'v') },
  )

  const save = (patch: Record<string, unknown>) =>
    update.mutateAsync({
      id,
      patch: patch as Partial<SupplierRow>,
      options: supplier._version === undefined ? undefined : { version: supplier._version },
    })

  const form = useZodForm({
    schema: supplierForm,
    initial: {
      name: supplier.name,
      nameAr: supplier.nameAr ?? '',
      contactName: supplier.contact ?? '',
      contactPhone: supplier.contactPhone ?? '',
      contactEmail: supplier.contactEmail ?? '',
    } satisfies SupplierFormValues,
    async onSubmit(values) {
      try {
        /* The write schema names the contact `contactName`; the read shape
         * presents it as `contact`. */
        await save({
          name: values.name,
          nameAr: values.nameAr,
          contactName: values.contactName,
          contactPhone: values.contactPhone,
          contactEmail: values.contactEmail,
        })
      } catch (cause) {
        if (cause instanceof RepositoryError) {
          if (cause.field) throw new ServerValidationError({ [cause.field]: cause.message })
          throw new Error(cause.message)
        }
        throw cause
      }
      toast.show({ title: t('Supplier updated'), description: values.name })
      form.reset()
    },
  })
  useUnsavedChangesGuard(form.dirty && !form.pending)

  async function toggleStatus() {
    if (form.dirty) return
    const next = supplier.status === 'active' ? 'inactive' : 'active'
    setStatusBusy(true)
    try {
      await save({ status: next })
      toast.show({ title: t(next === 'active' ? 'Supplier reactivated' : 'Supplier deactivated'), description: supplier.name })
    } catch (cause) {
      toast.show({
        title: t('Could not change the supplier status'),
        description: cause instanceof Error ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setStatusBusy(false)
    }
  }

  const active = supplier.status === 'active'
  const displayName = rtl && supplier.nameAr ? supplier.nameAr : supplier.name
  const otherName = rtl ? supplier.name : supplier.nameAr
  const count = (page: { total: number; totalIsLowerBound?: boolean } | undefined) =>
    page ? `${page.total}${page.totalIsLowerBound ? '+' : ''}` : '—'

  const smart = [
    can('accounting', 'v') && canScreen('Accounts-Payable')
      ? { label: t('Vendor bills'), value: count(bills.data?.page), to: '/accounts-payable' }
      : null,
    can('procurement', 'v') ? { label: t('Purchases'), value: count(orders.data?.page), to: '/purchase-order' } : null,
  ].filter((item): item is { label: string; value: string; to: string } => item !== null)

  return (
    <div className="flex flex-col gap-4">
      {canScreen('Accounts-Payable') ? <AccountingMenu active="vendors" /> : null}
      <Breadcrumbs separator="slash" items={[{ label: 'Suppliers', to: listHref }, { label: displayName }]} />

      <Form form={form}>
        <div className="flex flex-col gap-4">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="m-0 font-display text-2xl font-bold text-heading">
                {displayName}
                {otherName ? (
                  <span lang={rtl ? 'en' : 'ar'} className="block text-sm font-normal text-muted">
                    {otherName}
                  </span>
                ) : null}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <MonoId id={supplier.code} className="text-[13px]" />
                <StatusChip tone="progress">{t('Vendor')}</StatusChip>
                <StatusChip tone={active ? 'progress' : 'attention'}>{t(active ? 'Active' : 'Inactive')}</StatusChip>
              </div>
            </div>
            {mayEdit ? (
              <div className="flex flex-wrap gap-2">
                {/* Disabled while the form has unsaved edits: the status write
                  * bumps the row's version, which re-seeds the form and would
                  * drop them. Save (or undo) the edits first. */}
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => void toggleStatus()}
                  loading={statusBusy}
                  disabled={form.pending || form.dirty}
                  title={form.dirty ? t('Save your changes before changing the supplier status.') : undefined}
                >
                  {t(active ? 'Deactivate supplier' : 'Reactivate supplier')}
                </Button>
                <SubmitButton label="Save" />
              </div>
            ) : null}
          </header>

          {smart.length ? (
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {smart.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="flex min-h-13 flex-col justify-center rounded-lg border border-border bg-card px-3.5 py-1.5 text-[13px] font-semibold text-heading no-underline hover:bg-blue-tint focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                  >
                    {item.label}
                    <span className="font-mono font-medium" dir="ltr">
                      {item.value}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <Card padded className="flex flex-col gap-4">
            <FormErrorSummary />
            {mayEdit ? (
              <div className="grid grid-cols-1 gap-x-7 gap-y-3 sm:grid-cols-2">
                <Field name="name" label="Supplier Name" required />
                <Field name="nameAr" label="Arabic Name" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-x-7 gap-y-3 sm:grid-cols-2">
                <ReadField label={t('Supplier Name')} value={supplier.name} emphasis />
                <ReadField label={t('Arabic Name')} value={supplier.nameAr ?? '—'} />
              </div>
            )}

            <Tabs defaultTab="contacts">
              <TabList label="Supplier tabs">
                <Tab id="contacts">{t('Contacts')}</Tab>
                <Tab id="accounting">{t('Accounting')}</Tab>
              </TabList>
              <TabPanel id="contacts" className="pt-4">
                {mayEdit ? (
                  <div className="grid grid-cols-1 gap-x-7 gap-y-3 sm:grid-cols-2">
                    <Field name="contactName" label="Contact Person" />
                    <Field name="contactPhone" label="Phone" />
                    <Field name="contactEmail" label="Email" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-x-7 gap-y-3 sm:grid-cols-2">
                    <ReadField label={t('Contact Person')} value={supplier.contact ?? '—'} />
                    <ReadField label={t('Phone')} value={supplier.contactPhone ?? '—'} code />
                    <ReadField label={t('Email')} value={supplier.contactEmail ?? '—'} code />
                  </div>
                )}
              </TabPanel>
              <TabPanel id="accounting" className="pt-4">
                <div className="grid grid-cols-1 gap-x-7 gap-y-3 sm:grid-cols-2">
                  <ReadField label={t('Payable account')} value={ACCOUNTS_PAYABLE_ACCOUNT} code />
                </div>
                <p className="m-0 mt-2 text-xs text-muted">
                  {t('Every supplier bill credits this account when it is posted.')}
                </p>
              </TabPanel>
            </Tabs>
          </Card>
        </div>
      </Form>
    </div>
  )
}
