import { useState } from 'react'
import { CUSTOMER_KINDS, PARTNER_KINDS } from '@contract'
import { FinanceForm } from '@/components/finance/FinanceForm'
import { FinanceList } from '@/components/finance/FinanceList'
import type { Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useCollection, type RowOf } from '@/data/useCollection'
import { useFinanceTerms } from '@/lib/finance-terms'
import { usePreferences } from '@/providers/PreferencesProvider'
import { rowId } from '@/screens/registry/writes'
import { RecordDrawer } from './RecordDrawer'

type Partner = RowOf<'partners'>

/** Partners (`/partners`, Odoo `res.partner`): the mirror of every customer
 *  and supplier with its accounting fields. Read here; a partner is edited
 *  through its customer or supplier record, which the server mirrors. Those
 *  records have no route of their own yet, so the view carries no smart
 *  buttons to them rather than buttons that open a list. */
export function PartnersConfig() {
  const { t } = usePreferences()
  const { term, label, lang } = useFinanceTerms()
  const partners = useCollection('partners', { pageSize: 200 })
  const [open, setOpen] = useState<Partner | null>(null)
  const kind = (p: Partner) => label(PARTNER_KINDS, p.kind)

  if (partners.isError) {
    return <ErrorState description={partners.error?.message} onRetry={() => void partners.refetch()} />
  }

  const columns: Column<Partner>[] = [
    { header: term('name'), cell: (p) => (lang === 'ar' && p.nameAr ? p.nameAr : p.name) },
    { header: term('type'), cell: (p) => kind(p) },
    { header: term('reference'), cell: (p) => p.ref ?? '—', code: true },
    { header: 'VAT Number', cell: (p) => p.vatNumber ?? '—', code: true },
    { header: 'Phone', cell: (p) => p.phone ?? '—', code: true },
  ]

  return (
    <>
      <FinanceList
        listId="partners"
        caption="Partners"
        rows={partners.data ?? []}
        loading={partners.isLoading}
        columns={columns}
        rowKey={(p) => rowId(p) ?? p.name}
        searchText={(p) => `${p.name} ${p.nameAr ?? ''} ${p.ref ?? ''} ${p.vatNumber ?? ''}`}
        filters={PARTNER_KINDS.map((k) => ({ id: k.value, label: k[lang], group: 'kind', test: (p: Partner) => p.kind === k.value }))}
        groupBys={[
          { id: 'kind', label: term('type'), key: kind },
          { id: 'customerKind', label: t('Customer'), key: (p) => label(CUSTOMER_KINDS, p.customerKind) },
        ]}
        exportName="partners"
        exportColumns={[
          { header: 'name', value: (p) => p.name },
          { header: 'name_ar', value: (p) => p.nameAr ?? '' },
          { header: 'kind', value: (p) => p.kind },
          { header: 'ref', value: (p) => p.ref ?? '' },
          { header: 'vat', value: (p) => p.vatNumber ?? '' },
        ]}
        onRowClick={setOpen}
      />
      {open ? <PartnerView partner={open} onClose={() => setOpen(null)} /> : null}
    </>
  )
}

function PartnerView({ partner, onClose }: { partner: Partner; onClose: () => void }) {
  const { t } = usePreferences()
  const { term, label, lang } = useFinanceTerms()
  const terms = useCollection('paymentTerms', { pageSize: 200 })
  const paymentTerm = terms.data?.find((p) => rowId(p) === partner.paymentTermId)
  const paymentTermName = partner.paymentTermId
    ? paymentTerm
      ? lang === 'ar' && paymentTerm.nameAr
        ? paymentTerm.nameAr
        : paymentTerm.name
      : terms.isLoading
        ? null
        : t('Not mapped')
    : null
  const row = (name: string, value: string | null | undefined) => (
    <div className="flex justify-between gap-3 border-b border-border py-1.5 text-[13px]">
      <span className="text-muted">{name}</span>
      <span className="text-heading">{value || '—'}</span>
    </div>
  )
  return (
    <RecordDrawer open title={partner.name} onClose={onClose}>
      <FinanceForm
        title={partner.name}
        subtitle={label(PARTNER_KINDS, partner.kind)}
        pages={[
          {
            id: 'contact',
            label: t('Contact'),
            content: (
              <div className="flex flex-col">
                {row(term('reference'), partner.ref)}
                {row(t('Phone'), partner.phone)}
                {row(t('Email'), partner.email)}
                {row(t('VAT Number'), partner.vatNumber)}
              </div>
            ),
          },
          {
            id: 'accounting',
            label: term('tabAccounting'),
            content: (
              <div className="flex flex-col">
                {row(term('paymentTerm'), paymentTermName)}
                {row(t('Credit Limit'), partner.creditLimitHalalas === null ? null : (partner.creditLimitHalalas / 100).toFixed(2))}
              </div>
            ),
          },
        ]}
      />
    </RecordDrawer>
  )
}
