import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ACCOUNT_ROLES, accountRoleSettingKey, type AccountRole } from '@contract'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { accountingSettingsApi, RepositoryError } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { useFinanceTerms } from '@/lib/finance-terms'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'
import { ReportGap } from '@/screens/accounting/ReportControls'
import { rowId } from '@/screens/registry/writes'

/** Accounting → Configuration → Default accounts (`/accounting/settings`):
 *  the account each posting role uses. Saving sends only the roles changed;
 *  the server refuses an account that is not a live account of the chart. */
export function DefaultAccountsConfig() {
  const { t, rtl } = usePreferences()
  const { term, lang } = useFinanceTerms()
  const toast = useToast()
  /* PATCH /accounting/settings needs `accounting:e`; without it the roles
   * are shown read-only. */
  const mayEdit = useSession().can('accounting', 'e')
  const client = useQueryClient()
  const { data: accounts = [] } = useCollection('chartOfAccounts', { pageSize: 500 })
  const settings = useQuery({
    queryKey: ['accounting-settings'],
    queryFn: () => accountingSettingsApi!.get(),
    enabled: accountingSettingsApi !== null,
  })
  const [draft, setDraft] = useState<Record<string, string>>({})
  useEffect(() => {
    if (settings.data) setDraft(Object.fromEntries(settings.data.roles.map((r) => [r.role, r.accountId ?? ''])))
  }, [settings.data])

  const save = useMutation({
    mutationFn: (patch: Record<string, string | null>) => accountingSettingsApi!.update(patch),
    onSuccess: (next) => {
      client.setQueryData(['accounting-settings'], next)
      toast.show({ title: t('Saved'), description: term('defaultAccounts') })
    },
    onError: (cause) =>
      toast.show({
        title: t('Could not save'),
        description: cause instanceof RepositoryError ? refusalMessage(cause, rtl) : cause.message,
        error: true,
      }),
  })

  if (accountingSettingsApi === null) {
    return (
      <ReportGap
        icon="Settings"
        title={term('defaultAccounts')}
        collection="GET /accounting/settings"
        detail={t('Default accounts need the live API. Connect the API to see and change them.')}
      />
    )
  }
  if (settings.isLoading) return <Loading label={term('defaultAccounts')} />
  if (settings.isError || !settings.data) {
    return <ErrorState description={settings.error?.message} onRetry={() => void settings.refetch()} />
  }

  const current = settings.data
  const changed = Object.fromEntries(
    current.roles
      .filter((r) => (draft[r.role] ?? '') !== (r.accountId ?? ''))
      .map((r) => [accountRoleSettingKey(r.role as AccountRole), draft[r.role] || null]),
  )

  type Role = (typeof current.roles)[number]
  const roleLabel = (r: Role) => ACCOUNT_ROLES.find((x) => x.role === r.role)?.[lang] ?? (lang === 'ar' ? r.labelAr : r.label)
  const columns: Column<Role>[] = [
    { header: term('type'), cell: roleLabel },
    {
      header: term('account'),
      cell: (r) => (
        <Select
          size="md"
          aria-label={`${term('account')} · ${roleLabel(r)}`}
          disabled={!mayEdit}
          value={draft[r.role] ?? ''}
          onChange={(e) => setDraft((prev) => ({ ...prev, [r.role]: e.target.value }))}
        >
          <option value="">{t('Not mapped')}</option>
          {accounts.map((a) => (
            <option key={rowId(a)} value={rowId(a)}>{`${a.code} · ${a.name}`}</option>
          ))}
        </Select>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <DataTable
        caption="Default accounts"
        columns={columns}
        rows={current.roles}
        rowKey={(r) => r.role}
        empty={<EmptyState icon="Settings" title={t('No account roles are configured')} />}
      />
      {mayEdit ? (
        <div className="flex justify-end">
          <Button onClick={() => save.mutate(changed)} disabled={Object.keys(changed).length === 0 || save.isPending}>
            {t('Save changes')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
