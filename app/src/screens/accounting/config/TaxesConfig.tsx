import { useState } from 'react'
import { TAX_TREATMENTS, TAX_TYPE_USES } from '@contract'
import { FinanceList } from '@/components/finance/FinanceList'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { ErrorState } from '@/components/ui/States'
import { useCollection, type RowOf } from '@/data/useCollection'
import { useFinanceTerms } from '@/lib/finance-terms'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { TaxFormModal, rateToText } from '@/screens/finance/TaxFormModal'
import { rowId } from '@/screens/registry/writes'

type Tax = RowOf<'accountTaxes'>

/** Accounting → Configuration → Taxes (`/accounting/taxes`). Creating and
 *  editing go through the F1-06 tax form, the same one Tax Management opens. */
export function TaxesConfig() {
  /* New needs `accounting:c` and editing `accounting:e`, as the server's
   * registry does; an Auditor reads the list only. */
  const { can } = useSession()
  const mayCreate = can('accounting', 'c')
  const mayEdit = can('accounting', 'e')
  const { t } = usePreferences()
  const { term, label, lang } = useFinanceTerms()
  const taxes = useCollection('accountTaxes', { pageSize: 200 })
  const [form, setForm] = useState<{ record?: Tax } | null>(null)

  if (taxes.isError) {
    return <ErrorState description={taxes.error?.message} onRetry={() => void taxes.refetch()} />
  }

  const amount = (tax: Tax) => (tax.amountType === 'percent' ? `${rateToText(tax.amountBps)} %` : `${(tax.amountBps / 100).toFixed(2)}`)
  const columns: Column<Tax>[] = [
    { header: term('code'), cell: (x) => x.code, code: true },
    { header: term('name'), cell: (x) => (lang === 'ar' && x.nameAr ? x.nameAr : x.name) },
    { header: term('type'), cell: (x) => label(TAX_TYPE_USES, x.typeTaxUse) },
    { header: 'Value', cell: (x) => amount(x), code: true },
    { header: term('account'), cell: (x) => x.accountCode ?? '—', code: true },
    {
      header: 'Status',
      cell: (x) =>
        x.active ? (
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Active')}</Badge>
        ) : (
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Archived')}</Badge>
        ),
    },
  ]

  return (
    <>
      <FinanceList
        listId="taxes"
        caption="Taxes"
        rows={taxes.data ?? []}
        loading={taxes.isLoading}
        columns={columns}
        rowKey={(x) => rowId(x) ?? x.code}
        searchText={(x) => `${x.code} ${x.name} ${x.nameAr ?? ''}`}
        filters={[
          ...TAX_TYPE_USES.map((use) => ({ id: use.value, label: use[lang], group: 'use', test: (x: Tax) => x.typeTaxUse === use.value })),
          { id: 'archived', label: t('Archived'), test: (x: Tax) => !x.active },
        ]}
        groupBys={[
          { id: 'use', label: term('type'), key: (x) => label(TAX_TYPE_USES, x.typeTaxUse) },
          { id: 'treatment', label: term('tax'), key: (x) => label(TAX_TREATMENTS, x.treatment) },
        ]}
        exportName="taxes"
        exportColumns={[
          { header: 'code', value: (x) => x.code },
          { header: 'name', value: (x) => x.name },
          { header: 'name_ar', value: (x) => x.nameAr ?? '' },
          { header: 'type_tax_use', value: (x) => x.typeTaxUse },
          { header: 'amount_type', value: (x) => x.amountType },
          { header: 'amount_bps', value: (x) => x.amountBps },
          { header: 'treatment', value: (x) => x.treatment },
          { header: 'account', value: (x) => x.accountCode ?? '' },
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
      {form ? <TaxFormModal open existingRecord={form.record} onClose={() => setForm(null)} /> : null}
    </>
  )
}
