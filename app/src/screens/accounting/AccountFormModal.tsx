/** Add / Edit Account modal (finance F1-01).
 *
 *  Validates against `accountCreate` from the contract — the schema the server
 *  validates the same body with — so the form cannot send a value the API
 *  refuses. The account type is one of Odoo's 18 technical types, labelled in
 *  the reader's language from the contract's own `ACCOUNT_TYPES`; the
 *  five-class `type` is derived on the server and never sent. An account is
 *  archived (Odoo's "deprecated") rather than deleted once the ledger has used
 *  it; the server refuses that delete in both languages and this modal shows
 *
 *  Phase 1 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md shipped an earlier
 *  version of this modal, against the chart as it was before F1-01: a
 *  five-class `type` select, a free-text parent and the account code frozen on
 *  every edit path. F1-01 replaced all three — the class is derived from
 *  `accountType` by the `chart_of_accounts_sync_class()` trigger, the parent is
 *  chosen as an account group, and a re-code is refused only once journal lines
 *  exist, not unconditionally. The merge that brought F1-01 onto this branch
 *  spliced both files together and left this one unparseable; it is F1-01's
 *  version, and Phase 1's fields are deliberately not back. */
import { z } from 'zod'
import { ACCOUNT_TYPES, accountCreate } from '@contract'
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
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import {
  RepositoryError,
  useWholeCollection,
  useCreate,
  useDelete,
  useUpdate,
  type RowOf,
} from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '@/screens/registry/writes'

type Account = RowOf<'chartOfAccounts'>

const blankToNull = (value: string) => (value.trim() ? value.trim() : null)

const accountForm = z
  .object({
    code: z.string(),
    name: z.string(),
    nameAr: z.string(),
    accountType: z.string(),
    groupId: z.string(),
    reconcile: z.boolean(),
    deprecated: z.boolean(),
    currency: z.string(),
    note: z.string(),
  })
  .transform((v) => ({
    code: v.code.trim(),
    name: v.name.trim(),
    nameAr: blankToNull(v.nameAr),
    accountType: v.accountType,
    groupId: blankToNull(v.groupId),
    reconcile: v.reconcile,
    deprecated: v.deprecated,
    currency: blankToNull(v.currency.toUpperCase()),
    note: blankToNull(v.note),
  }))
  .pipe(accountCreate)

type AccountFormValues = z.input<typeof accountForm>

/** A localized message from a refusal that carries both languages, else its
 *  English message. */
export function refusalMessage(cause: unknown, rtl: boolean): string {
  if (cause instanceof RepositoryError) {
    return (rtl ? cause.messages?.ar : cause.messages?.en) ?? cause.message
  }
  return String(cause)
}

export function AccountFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: Account
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('chartOfAccounts')
  const update = useUpdate('chartOfAccounts')
  const remove = useDelete('chartOfAccounts')
  const { data: groups = [] } = useWholeCollection('accountGroups')
  const editing = Boolean(existingRecord)

  const typeOptions = ACCOUNT_TYPES.map((type) => ({ value: type.value, label: rtl ? type.ar : type.en }))
  const groupOptions = [
    { value: '', label: t('No group') },
    ...groups
      .filter((group) => group._id)
      .map((group) => ({
        value: group._id as string,
        label: `${group.codePrefixStart}–${group.codePrefixEnd} · ${rtl && group.nameAr ? group.nameAr : group.name}`,
      })),
  ]

  const form = useZodForm({
    schema: accountForm,
    initial: {
      code: existingRecord?.code ?? '',
      name: existingRecord?.name ?? '',
      nameAr: existingRecord?.nameAr ?? '',
      accountType: existingRecord?.accountType ?? '',
      groupId: existingRecord?.groupId ?? '',
      reconcile: existingRecord?.reconcile ?? false,
      deprecated: existingRecord?.deprecated ?? false,
      currency: existingRecord?.currency ?? '',
      note: existingRecord?.note ?? '',
    } satisfies AccountFormValues,
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Account>(values) })
        } else {
          const { deprecated: _archived, ...fresh } = values
          await create.mutateAsync({ input: asPatch<Account>(fresh) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalMessage(cause, rtl)) : cause
      }
      toast.show({
        title: t(editing ? 'Account updated' : 'Account added'),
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
      title: t('Delete Account?'),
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
      toast.show({ title: t('Delete failed'), description: refusalMessage(cause, rtl), error: true })
      return
    }
    toast.show({ title: t('Account deleted'), description: existingRecord?.name ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'BookOpen'}
      title={t(editing ? 'Edit Account' : 'Add Account')}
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
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Account')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="code" label="Account Code" required placeholder="1100" />
        <Field name="name" label="Account Name (English)" required placeholder={t('Cash on Hand')} />
        <Field name="nameAr" label="Account Name (Arabic)" />
        <Field name="accountType" label="Account Type" kind="select" required options={typeOptions} />
        <Field name="groupId" label="Account Group" kind="select" options={groupOptions} />
        <Field
          name="currency"
          label="Currency"
          placeholder="SAR"
          hint="Optional. Three letters, e.g. SAR. Leave empty to use the company currency."
        />
        <Field name="note" label="Internal Note" kind="textarea" rows={2} />
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-heading">{t('Allow Reconciliation')}</div>
            <div className="text-xs text-muted">{t('For receivable, payable and bank accounts whose lines are matched.')}</div>
          </div>
          <Toggle
            on={form.values.reconcile}
            onToggle={() => form.setValue('reconcile', !form.values.reconcile)}
            label={t('Allow Reconciliation')}
            disabled={busy}
          />
        </div>
        {editing ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-heading">{t('Archived')}</div>
              <div className="text-xs text-muted">{t('An archived account keeps its history and takes no new postings.')}</div>
            </div>
            <Toggle
              on={form.values.deprecated}
              onToggle={() => form.setValue('deprecated', !form.values.deprecated)}
              label={t('Archived')}
              disabled={busy}
            />
          </div>
        ) : null}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Account')}
        </button>
      </Form>
    </Modal>
  )
}
