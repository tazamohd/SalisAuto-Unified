/** Open, rename and retire a chart-of-accounts account — Phase 1 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  ── What changed, and why it had to ─────────────────────────────────────
 *
 *  This form existed before the collection was writable, and it described an
 *  account the server has never had: five classes spelled `asset`, `liability`,
 *  `equity`, `revenue`, `expense`, and a free-text `parentCode`. The chart
 *  stores `Assets`, `Liabilities`, `Equity`, `Revenue` and `Expense` — those
 *  exact strings are what `DEBIT_POSITIVE` in the posting gateway and the
 *  trial balance's CASE match on — and the parent is an id, not a code. Both
 *  are now taken from the real contract (`accountCreate` / `accountUpdate`), so
 *  the form can no longer submit a class that would place the account on the
 *  wrong side of every report.
 *
 *  **Code and class are frozen once the account exists.** Not a style choice:
 *  `journal_lines` stores `account_code` beside `account_id`, so re-coding an
 *  account strands every line already posted against it, and re-classing one
 *  moves its balance across the trial balance without moving a posting — an
 *  error that still balances. `accountUpdate` does not accept either column and
 *  `drizzle/0147` refuses both on any path, so on edit this form shows them and
 *  explains that the remedy is to retire the account and open a new one.
 *
 *  **Retiring is refused by the server** for an account that carries a
 *  balance, has accounts under it, or has journal lines posted against it. The
 *  refusal arrives as the server's own sentence and is shown as it came: it is
 *  the only party that knows which of the three applies.
 */
import { useMemo } from 'react'
/** Add / Edit Account modal (finance F1-01).
 *
 *  Validates against `accountCreate` from the contract — the schema the server
 *  validates the same body with — so the form cannot send a value the API
 *  refuses. The account type is one of Odoo's 18 technical types, labelled in
 *  the reader's language from the contract's own `ACCOUNT_TYPES`; the
 *  five-class `type` is derived on the server and never sent. An account is
 *  archived (Odoo's "deprecated") rather than deleted once the ledger has used
 *  it; the server refuses that delete in both languages and this modal shows
 *  the server's wording. */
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
  useCollection,
  useCreate,
  useUpdate,
  useDelete,
  useWholeCollection,
  useCreate,
  useDelete,
  useUpdate,
  type RowOf,
} from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ACCOUNT_CODE_MESSAGE, ACCOUNT_CODE_RE } from '@/screens/accounting/ledger-api'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '@/screens/registry/writes'

type Account = RowOf<'chartOfAccounts'>

/** The five classes, spelled as the chart spells them. See the header: these
 *  literals are read by the posting gateway and by every report. */
const ACCOUNT_TYPES = [
  { value: 'Assets', label: 'Assets' },
  { value: 'Liabilities', label: 'Liabilities' },
  { value: 'Equity', label: 'Equity' },
  { value: 'Revenue', label: 'Revenue' },
  { value: 'Expense', label: 'Expense' },
] as const

/** The contract's own account-code rule, from `ledger-api.ts`. */
const CODE = z.string().trim().regex(ACCOUNT_CODE_RE, ACCOUNT_CODE_MESSAGE)

const createForm = z
  .object({
    code: CODE,
    name: z.string().min(1).max(200),
    type: z.enum(['Assets', 'Liabilities', 'Equity', 'Revenue', 'Expense']),
    parentId: z.string().optional(),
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
    code: v.code,
    name: v.name.trim(),
    type: v.type,
    ...(v.parentId ? { parentId: v.parentId } : {}),
    nameAr: blankToNull(v.nameAr),
    accountType: v.accountType,
    groupId: blankToNull(v.groupId),
    reconcile: v.reconcile,
    deprecated: v.deprecated,
    currency: blankToNull(v.currency.toUpperCase()),
    note: blankToNull(v.note),
  }))
  .pipe(accountCreate)

/** Editing takes the name and the parent, and nothing else — the two columns
 *  the ledger has not already read. */
const editForm = z
  .object({
    name: z.string().min(1).max(200),
    parentId: z.string().optional(),
  })
  .transform((v) => ({
    name: v.name.trim(),
    /** An empty selection means "no parent", which is a real change and so is sent as
     *  null rather than omitted. */
    parentId: v.parentId ? v.parentId : null,
  }))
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

  /* The parent is chosen from the organization's own chart, so the form cannot
   * offer an id that does not exist. The account being edited is excluded —
   * the server refuses an account as its own parent, and offering it would be
   * an option whose only outcome is a refusal. */
  const { data: accounts = [] } = useCollection('chartOfAccounts')
  const parentOptions = useMemo(() => {
    const selfId = existingRecord ? rowId(existingRecord) : null
    return accounts
      .filter((account) => rowId(account) !== selfId)
      .map((account) => ({
        value: String(rowId(account) ?? ''),
        label: `${account.code} — ${account.name}`,
      }))
      .filter((option) => option.value)
  }, [accounts, existingRecord])

  const form = useZodForm({
    schema: (editing ? editForm : createForm) as typeof createForm,
    initial: (editing
      ? { name: existingRecord?.name ?? '', parentId: '' }
      : { code: '', name: '', type: '', parentId: '' }) as never,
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
        description: String(values.name ?? ''),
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

  const handleRetire = async () => {
    const id = rowId(existingRecord)
    if (!id) return
    const agreed = await confirm({
      title: t('Retire this account?'),
      description: t(
        'A retired account leaves the chart. The server refuses this for an account that carries a balance, has accounts under it, or has journal lines posted against it.',
      ),
      icon: 'Archive',
      confirmLabel: t('Retire'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
    } catch (cause) {
      toast.show({
        title: t('The account was not retired'),
        /* The server's own sentence: only it knows which of the three
         * conditions refused. */
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      toast.show({ title: t('Delete failed'), description: refusalMessage(cause, rtl), error: true })
      return
    }
    toast.show({ title: t('Account retired'), description: existingRecord?.name ?? '' })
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
              onClick={() => void handleRetire()}
              disabled={busy}
              className={DESTRUCTIVE_BUTTON}
            >
              <Icon name="Archive" size={14} />
              {t('Retire')}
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
        {editing ? (
          <p className="rounded border border-border bg-tint-neutral px-3 py-2 text-[12px] text-muted">
            {t('Code')}{' '}
            <span className="font-mono text-heading" dir="ltr">
              {existingRecord?.code}
            </span>{' '}
            · {t('Class')} <span className="text-heading">{t(String(existingRecord?.type ?? ''))}</span>
            <br />
            {t(
              'Neither can be changed: journal lines already posted against this account reference its code, and its class decides which side of the trial balance its balance sits on. Retire it and open a new account instead.',
            )}
          </p>
        ) : (
          <>
            <Field name="code" label="Account Code" required placeholder="1100" />
            <Field name="type" label="Account Class" kind="select" required options={ACCOUNT_TYPES} />
          </>
        )}
        <Field name="name" label="Account Name" required placeholder={t('Cash on Hand')} />
        <Field
          name="parentId"
          label="Parent Account"
          kind="select"
          options={parentOptions}
          placeholder={t('No parent — a top-level account')}
          hint="For a chart with sub-ledgers"
        />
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
