import { useState } from 'react'
import { formatHalalas } from '@/components/ui/Money'
import { CrPanel, CrStatRow } from '@/screens/control-room/parts'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSupFinance } from './data-supplier'
import { byFilter, SupColumns, SupPage, SupRows, SupTabs } from './parts-supplier'

/** «الفواتير والمرتجعات» — receivables, returns and payments (SUPFinance.Web).
 *
 *  A reminder to a late workshop and the acceptance of a return (which issues
 *  the credit note) are the two actions; both turn into their outcome in place
 *  with Undo. Money is integer halalas, shown to two decimals. */
export function SupplierPartnerFinance() {
  const { t } = usePreferences()
  const query = useSupFinance()
  const [tab, setTab] = useState('t0')

  const tabs = [
    { id: 't0', label: t('Receivables') },
    { id: 't1', label: t('Returns') },
    { id: 't2', label: t('Payments') },
  ]

  return (
    <SupPage
      query={query}
      labels={{
        title: t('Invoices and returns'),
        titleEn: 'Invoices and returns',
        subtitle: t('Your invoices to workshops, receivables, returns and credit notes'),
      }}
    >
      {(data) => (
        <>
          <SupTabs label={t('View')} tabs={tabs} value={tab} onChange={setTab} />
          <SupColumns
            main={
              <CrPanel title={t('Invoices and returns')}>
                <SupRows rows={byFilter(data.rows, tab)} empty={t('Nothing here for now.')} />
              </CrPanel>
            }
            aside={
              <CrPanel title={t('Total')}>
                <CrStatRow label={t('Amount due')} value={formatHalalas(data.totals.dueHalalas, { bare: true })} mono />
                <CrStatRow label={t('Amount overdue')} value={formatHalalas(data.totals.overdueHalalas, { bare: true })} mono />
                <CrStatRow label={t('Invoices')} value={t('Sent to the authority')} />
              </CrPanel>
            }
          />
        </>
      )}
    </SupPage>
  )
}
