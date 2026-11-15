import { useState } from 'react'
import { PAYMENT_TERM_VALUE_TYPES } from '@contract'
import { FinanceForm } from '@/components/finance/FinanceForm'
import { FinanceList } from '@/components/finance/FinanceList'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { ErrorState } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { useFinanceTerms } from '@/lib/finance-terms'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '@/screens/registry/writes'
import { Field, RecordDrawer } from './RecordDrawer'

type Term = RowOf<'paymentTerms'>
type TermLine = Term['lines'][number]

/** Accounting → Configuration → Payment terms (`/accounting/payment-terms`). */
export function PaymentTermsConfig() {
  const { t } = usePreferences()
  const { term, lang } = useFinanceTerms()
  const terms = useCollection('paymentTerms', { pageSize: 200 })
  const [editing, setEditing] = useState<Term | null>(null)

  if (terms.isError) {
    return <ErrorState description={terms.error?.message} onRetry={() => void terms.refetch()} />
  }

  const columns: Column<Term>[] = [
    { header: term('name'), cell: (p) => (lang === 'ar' && p.nameAr ? p.nameAr : p.name) },
    { header: 'Lines', cell: (p) => p.lines.length, code: true },
    { header: 'Days', cell: (p) => Math.max(0, ...p.lines.map((l) => l.days)), code: true },
    {
      header: 'Status',
      cell: (p) =>
        p.active ? (
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Active')}</Badge>
        ) : (
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Archived')}</Badge>
        ),
    },
  ]

  return (
    <>
      <FinanceList
        listId="payment-terms"
        caption="Payment Terms"
        rows={terms.data ?? []}
        loading={terms.isLoading}
        columns={columns}
        rowKey={(p) => rowId(p) ?? p.name}
        searchText={(p) => `${p.name} ${p.nameAr}`}
        filters={[
          { id: 'active', label: t('Active'), group: 'state', test: (p) => p.active },
          { id: 'archived', label: t('Archived'), group: 'state', test: (p) => !p.active },
        ]}
        exportName="payment-terms"
        exportColumns={[
          { header: 'name', value: (p) => p.name },
          { header: 'name_ar', value: (p) => p.nameAr },
          { header: 'lines', value: (p) => p.lines.length },
          { header: 'active', value: (p) => (p.active ? 'true' : 'false') },
        ]}
        onRowClick={setEditing}
      />
      {editing ? <PaymentTermEditor paymentTerm={editing} onClose={() => setEditing(null)} /> : null}
    </>
  )
}

function PaymentTermEditor({ paymentTerm, onClose }: { paymentTerm: Term; onClose: () => void }) {
  const { t } = usePreferences()
  const { term, label } = useFinanceTerms()
  /* Saving needs `accounting:e`, as the server's registry does; without it
   * (an Auditor) the record opens read-only. */
  const mayEdit = useSession().can('accounting', 'e')
  const update = useUpdate('paymentTerms')
  const [name, setName] = useState(paymentTerm.name)
  const [nameAr, setNameAr] = useState(paymentTerm.nameAr ?? '')
  const [active, setActive] = useState(paymentTerm.active)

  const save = async () => {
    const id = rowId(paymentTerm)
    if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
    await update.mutateAsync({ id, patch: { name, nameAr, active } as Partial<Term> })
  }

  const lineColumns: Column<TermLine & { index: number }>[] = [
    { header: term('type'), cell: (l) => label(PAYMENT_TERM_VALUE_TYPES, l.valueType) },
    {
      header: 'Value',
      cell: (l) => (l.valueType === 'percent' ? `${l.percent ?? 0} %` : l.valueType === 'fixed' ? ((l.valueHalalas ?? 0) / 100).toFixed(2) : '—'),
      code: true,
    },
    { header: 'Days', cell: (l) => l.days, code: true },
    { header: 'End of month', cell: (l) => (l.endOfMonth ? '✓' : '—') },
  ]

  return (
    <RecordDrawer open title={paymentTerm.name} onClose={onClose} onSave={mayEdit ? save : undefined}>
      <FinanceForm
        title={paymentTerm.name}
        subtitle={term('paymentTerm')}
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
                <Field label={t('Active')}>
                  <Toggle on={active} onToggle={() => setActive((v) => !v)} label={t('Active')} disabled={!mayEdit} />
                </Field>
              </div>
            ),
          },
          {
            id: 'lines',
            label: t('Lines'),
            content: (
              <DataTable
                caption="Payment term lines"
                columns={lineColumns}
                rows={paymentTerm.lines.map((l, index) => ({ ...l, index }))}
                rowKey={(l) => String(l.index)}
              />
            ),
          },
        ]}
      />
    </RecordDrawer>
  )
}
