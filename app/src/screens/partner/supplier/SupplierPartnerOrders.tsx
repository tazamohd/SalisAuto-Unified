import { useState } from 'react'
import { CrPanel, CrStatRow } from '@/screens/control-room/parts'
import { fill } from '@/screens/control-room/text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSupOrders } from './data-supplier'
import { byFilter, SupColumns, SupPage, SupRows, SupTabs } from './parts-supplier'
import { useSupText } from './text-supplier'

/** «الأوامر والتوصيل» — confirm, prepare and deliver (SUPOrders.Web).
 *
 *  Three views of the same orders; each line's action (confirm, assign a
 *  driver, track) turns into its outcome in place with Undo. */
export function SupplierPartnerOrders() {
  const { t } = usePreferences()
  const text = useSupText()
  const query = useSupOrders()
  const [tab, setTab] = useState('t0')

  const tabs = [
    { id: 't0', label: t('To confirm') },
    { id: 't1', label: t('To prepare and deliver') },
    { id: 't2', label: t('Delivered orders') },
  ]

  return (
    <SupPage
      query={query}
      labels={{
        title: t('Orders and delivery'),
        titleEn: 'Orders and delivery',
        subtitle: t('Confirm, prepare and deliver with proof of delivery'),
      }}
    >
      {(data) => (
        <>
          <SupTabs label={t('View')} tabs={tabs} value={tab} onChange={setTab} />
          <SupColumns
            main={
              <CrPanel title={t('Orders and delivery')}>
                <SupRows rows={byFilter(data.rows, tab)} empty={t('Nothing here for now.')} />
              </CrPanel>
            }
            aside={
              <CrPanel title={t('Today')}>
                <CrStatRow label={t('To deliver')} value={data.today.toDeliver} mono />
                <CrStatRow label={t('Drivers')} value={data.today.drivers.map((d) => text.name(d)).join(' · ')} />
                <CrStatRow
                  label={t('Average delivery time')}
                  value={fill(t('{minutes} min'), { minutes: data.today.avgDeliveryMinutes })}
                />
              </CrPanel>
            }
          />
        </>
      )}
    </SupPage>
  )
}
