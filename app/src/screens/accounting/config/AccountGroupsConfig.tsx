import { useState } from 'react'
import { FinanceList } from '@/components/finance/FinanceList'
import { Button } from '@/components/ui/Button'
import type { Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { ErrorState } from '@/components/ui/States'
import { useCollection, type RowOf } from '@/data/useCollection'
import { useFinanceTerms } from '@/lib/finance-terms'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AccountGroupFormModal } from '@/screens/accounting/AccountGroupFormModal'
import { rowId } from '@/screens/registry/writes'

type Group = RowOf<'accountGroups'>

/** Accounting → Configuration → Account groups (`/accounting/account-groups`),
 *  edited through the F1-01 group form the chart of accounts opens. */
export function AccountGroupsConfig() {
  /* New needs `accounting:c` and editing `accounting:e`, as the server's
   * registry does; an Auditor reads the list only. */
  const { can } = useSession()
  const mayCreate = can('accounting', 'c')
  const mayEdit = can('accounting', 'e')
  const { t } = usePreferences()
  const { term, lang } = useFinanceTerms()
  const groups = useCollection('accountGroups', { pageSize: 500 })
  const rows = groups.data ?? []
  const [form, setForm] = useState<{ record?: Group } | null>(null)
  const nameOf = (g: Group | undefined) => (g ? (lang === 'ar' && g.nameAr ? g.nameAr : g.name) : '—')

  if (groups.isError) {
    return <ErrorState description={groups.error?.message} onRetry={() => void groups.refetch()} />
  }

  const columns: Column<Group>[] = [
    { header: term('code'), cell: (g) => `${g.codePrefixStart}–${g.codePrefixEnd}`, code: true },
    { header: term('name'), cell: (g) => nameOf(g) },
    { header: term('accountGroup'), cell: (g) => nameOf(rows.find((p) => rowId(p) === g.parentId)) },
  ]

  return (
    <>
      <FinanceList
        listId="account-groups"
        caption="Account groups"
        rows={rows}
        loading={groups.isLoading}
        columns={columns}
        rowKey={(g) => rowId(g) ?? g.codePrefixStart}
        searchText={(g) => `${g.codePrefixStart} ${g.codePrefixEnd} ${g.name} ${g.nameAr}`}
        groupBys={[{ id: 'parent', label: term('accountGroup'), key: (g) => nameOf(rows.find((p) => rowId(p) === g.parentId)) }]}
        exportName="account-groups"
        exportColumns={[
          { header: 'code_prefix_start', value: (g) => g.codePrefixStart },
          { header: 'code_prefix_end', value: (g) => g.codePrefixEnd },
          { header: 'name', value: (g) => g.name },
          { header: 'name_ar', value: (g) => g.nameAr },
        ]}
        onRowClick={mayEdit ? (record) => setForm({ record }) : undefined}
        actions={
          mayCreate ? (
            <Button size="sm" onClick={() => setForm({})}>
              <Icon name="Plus" size={14} aria-hidden />
              {t('New')}
            </Button>
          ) : undefined
        }
      />
      {form ? <AccountGroupFormModal open existingRecord={form.record} onClose={() => setForm(null)} /> : null}
    </>
  )
}
