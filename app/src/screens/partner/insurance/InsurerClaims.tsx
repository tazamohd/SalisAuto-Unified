import { useState } from 'react'
import type { InsClaims, InsClaimsFilter } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrPanel, CrStatRow, CrSwitchRow } from '@/screens/control-room/parts'
import { useInsActions, useInsClaims } from './data'
import { InsGate, InsHeader, InsRows, InsTabs } from './parts'
import { fill, useInsText } from './text-insurer'

/** «المطالبات» — every claim ordered by its deadline (INSClaims.Web): four
 *  views (to review, under repair, completed, rejected), three filter cards,
 *  the deadlines the insurer holds itself to and the automatic-approval
 *  switches. */
export function InsurerClaims() {
  const { t } = usePreferences()
  const claims = useInsClaims()
  const header = (
    <InsHeader title={t('Claims')} subtitle={t('Ordered by deadline · each claim with the workshop photos and the Najm report')} />
  )
  return (
    <InsGate query={claims} header={header}>
      {(data) => (
        <>
          {header}
          <ClaimsBody data={data} />
        </>
      )}
    </InsGate>
  )
}

function ClaimsBody({ data }: { data: InsClaims }) {
  const { t } = usePreferences()
  const text = useInsText()
  const { setAutoRule } = useInsActions()
  const [filter, setFilter] = useState<InsClaimsFilter>('all')
  const [view, setView] = useState('t0')

  const cards = [
    { key: 'all' as const, label: t('Currently open'), value: data.counts.open },
    { key: 'mine' as const, label: t('Mine'), value: data.counts.mine },
    { key: 'due' as const, label: t('Deadline ends today'), value: data.counts.dueToday, attention: true },
  ]
  const tabs = [
    { id: 't0', label: t('To review') },
    { id: 't1', label: t('Under repair') },
    { id: 't2', label: t('Completed claims') },
    { id: 't3', label: t('Rejected claims') },
  ]
  const rows = data.rows.filter((r) => r.tags.includes(view) && (filter === 'all' || r.tags.includes(filter)))

  return (
    <>
      <InsTabs label={t('View')} tabs={tabs} value={view} onChange={setView} />
      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Claims')}>
            <InsRows board="claims" rows={rows} outcomes={data.outcomes} />
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Time limits')}>
            <CrStatRow label={t('Estimate decision')} value={fill(t('{count} hours'), { count: data.deadlines.estimateHours })} />
            <CrStatRow label={t('Survey')} value={t('One business day')} />
            <CrStatRow label={t('Payment after delivery')} value={fill(t('{count} days'), { count: data.deadlines.paymentDays })} />
          </CrPanel>

          <CrPanel title={t('Automatic approval')}>
            {data.autoRules.map((rule) => (
              <CrSwitchRow
                key={rule.key}
                label={text.autoRule(rule.key)}
                on={rule.on}
                onToggle={() => void setAutoRule.mutateAsync({ key: rule.key, on: !rule.on })}
              />
            ))}
          </CrPanel>
        </div>
      </div>
    </>
  )
}
