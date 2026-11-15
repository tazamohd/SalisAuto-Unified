import { useState } from 'react'
import { JOURNAL_TYPE_LABELS } from '@contract'
import { FinanceForm } from '@/components/finance/FinanceForm'
import { FinanceList } from '@/components/finance/FinanceList'
import { Badge } from '@/components/ui/Badge'
import type { Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { useFinanceTerms } from '@/lib/finance-terms'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '@/screens/registry/writes'
import { Field, RecordDrawer } from './RecordDrawer'

type Journal = RowOf<'accountJournals'>
type Account = RowOf<'chartOfAccounts'>

/** Accounting → Configuration → Journals (`/accounting/journals`). */
export function JournalsConfig() {
  const { t } = usePreferences()
  const { term, lang, label } = useFinanceTerms()
  const journals = useCollection('accountJournals', { pageSize: 200 })
  const { data: accounts = [] } = useCollection('chartOfAccounts', { pageSize: 500 })
  const [editing, setEditing] = useState<Journal | null>(null)
  const typeLabel = (type: string) => label(JOURNAL_TYPE_LABELS, type)
  const accountLabel = (id: string | null) => {
    const account = accounts.find((a) => rowId(a) === id)
    return account ? `${account.code} · ${account.name}` : '—'
  }

  if (journals.isError) {
    return <ErrorState description={journals.error?.message} onRetry={() => void journals.refetch()} />
  }

  const columns: Column<Journal>[] = [
    { header: term('code'), cell: (j) => j.code, code: true },
    { header: term('name'), cell: (j) => (lang === 'ar' && j.nameAr ? j.nameAr : j.name) },
    { header: term('type'), cell: (j) => typeLabel(j.type) },
    { header: term('account'), cell: (j) => accountLabel(j.defaultAccountId) },
    {
      header: 'Status',
      cell: (j) =>
        j.active ? (
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Active')}</Badge>
        ) : (
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Archived')}</Badge>
        ),
    },
  ]

  return (
    <>
      <FinanceList
        listId="journals"
        caption="Journals"
        rows={journals.data ?? []}
        loading={journals.isLoading}
        columns={columns}
        rowKey={(j) => rowId(j) ?? j.code}
        searchText={(j) => `${j.code} ${j.name} ${j.nameAr}`}
        filters={[
          { id: 'active', label: t('Active'), group: 'state', test: (j) => j.active },
          { id: 'archived', label: t('Archived'), group: 'state', test: (j) => !j.active },
        ]}
        groupBys={[{ id: 'type', label: term('type'), key: (j) => typeLabel(j.type) }]}
        exportName="journals"
        exportColumns={[
          { header: 'code', value: (j) => j.code },
          { header: 'name', value: (j) => j.name },
          { header: 'name_ar', value: (j) => j.nameAr },
          { header: 'type', value: (j) => j.type },
          { header: 'active', value: (j) => (j.active ? 'true' : 'false') },
        ]}
        onRowClick={setEditing}
      />
      {editing ? <JournalEditor journal={editing} accounts={accounts} typeLabel={typeLabel} onClose={() => setEditing(null)} /> : null}
    </>
  )
}

function JournalEditor({
  journal,
  accounts,
  typeLabel,
  onClose,
}: {
  journal: Journal
  accounts: readonly Account[]
  typeLabel: (type: string) => string
  onClose: () => void
}) {
  const { t } = usePreferences()
  const { term } = useFinanceTerms()
  /* Saving needs `accounting:e`, as the server's registry does; without it
   * (an Auditor) the record opens read-only. */
  const mayEdit = useSession().can('accounting', 'e')
  const update = useUpdate('accountJournals')
  const [name, setName] = useState(journal.name)
  const [nameAr, setNameAr] = useState(journal.nameAr ?? '')
  const [active, setActive] = useState(journal.active)
  const [defaultAccountId, setDefaultAccountId] = useState(journal.defaultAccountId ?? '')

  const save = async () => {
    const id = rowId(journal)
    if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
    await update.mutateAsync({
      id,
      patch: { name, nameAr: nameAr || null, active, defaultAccountId: defaultAccountId || null } as Partial<Journal>,
    })
  }

  return (
    <RecordDrawer open title={`${journal.code} · ${journal.name}`} onClose={onClose} onSave={mayEdit ? save : undefined}>
      <FinanceForm
        title={journal.name}
        subtitle={`${term('journal')} · ${typeLabel(journal.type)}`}
        statuses={['Archived', 'Active']}
        status={active ? 'Active' : 'Archived'}
        pages={[
          {
            id: 'general',
            label: t('Details'),
            content: (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Field label={term('name')}>
                  <Input disabled={!mayEdit} value={name} onChange={(e) => setName(e.target.value)} aria-label={term('name')} />
                </Field>
                <Field label={`${term('name')} (عربي)`}>
                  <Input disabled={!mayEdit} dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} aria-label={`${term('name')} (عربي)`} />
                </Field>
                <Field label={term('account')}>
                  <Select size="md" disabled={!mayEdit} aria-label={term('account')} value={defaultAccountId} onChange={(e) => setDefaultAccountId(e.target.value)}>
                    <option value="">—</option>
                    {accounts.map((a) => (
                      <option key={rowId(a)} value={rowId(a)}>{`${a.code} · ${a.name}`}</option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('Active')}>
                  <Toggle on={active} onToggle={() => setActive((v) => !v)} label={t('Active')} disabled={!mayEdit} />
                </Field>
              </div>
            ),
          },
        ]}
      />
    </RecordDrawer>
  )
}
