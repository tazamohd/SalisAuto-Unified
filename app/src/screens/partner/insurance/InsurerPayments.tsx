import { useState } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import type { InsPayments } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel, CrStatRow, useUndoToast } from '@/screens/control-room/parts'
import { useInsActions, useInsPayments } from './data'
import { InsGate, InsHeader, InsRows, InsTabs } from './parts'
import { fill } from './text-insurer'

const money = (halalas: number) => formatHalalas(halalas, { bare: true })

/** «المدفوعات والتسويات» — what the insurer pays the workshops, in batches
 *  after delivery, with a statement per workshop (INSPayments.Web). Three
 *  views: invoices ready to pay, payouts made, recoveries from at-fault
 *  parties. The suggestion turns every ready invoice into one payout. */
export function InsurerPayments() {
  const { t } = usePreferences()
  const payments = useInsPayments()
  const subtitle = t('We pay the workshops in batches after delivery · with a statement for each workshop')
  return (
    <InsGate query={payments} header={<InsHeader title={t('Payments and settlements')} subtitle={subtitle} />}>
      {(data) => (
        <>
          <InsHeader title={t('Payments and settlements')} subtitle={subtitle} />
          <PaymentsBody data={data} />
        </>
      )}
    </InsGate>
  )
}

function PaymentsBody({ data }: { data: InsPayments }) {
  const { t } = usePreferences()
  const say = useUndoToast()
  const { createPayout } = useInsActions()
  const [view, setView] = useState('t0')
  const [dismissed, setDismissed] = useState(false)
  const { suggestion } = data

  const tabs = [
    { id: 't0', label: t('Ready to pay') },
    { id: 't1', label: t('Payouts') },
    { id: 't2', label: t('Recoveries') },
  ]
  const rows = data.rows.filter((r) => r.tags.includes(view))

  const create = async () => {
    try {
      const done = await createPayout.mutateAsync()
      say(fill(t('{code} created · awaiting finance approval'), { code: suggestion.payoutCode }), done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <>
      <InsTabs label={t('View')} tabs={tabs} value={view} onChange={setView} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {!dismissed ? (
            <AiSuggestionCard
              action={suggestion.done ? undefined : { label: t('Create the payout'), onClick: () => void create() }}
              onDismiss={() => setDismissed(true)}
            >
              <span className="flex flex-col gap-1">
                <span>
                  {fill(t('{count} invoices are ready, totalling {total}. Create one payout for {workshops} workshops.'), {
                    count: suggestion.invoices,
                    total: money(suggestion.totalHalalas),
                    workshops: suggestion.workshops,
                  })}
                </span>
                {suggestion.done ? (
                  <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
                    <Icon name="Check" size={16} />
                    {t('Done')}
                  </span>
                ) : null}
              </span>
            </AiSuggestionCard>
          ) : null}

          <CrPanel title={t('Payments and settlements')}>
            <InsRows board="payments" rows={rows} outcomes={data.outcomes} />
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('This month')}>
            <CrStatRow label={t('Paid')} value={money(data.month.paidHalalas)} mono />
            <CrStatRow label={t('Still due')} value={money(data.month.dueHalalas)} mono />
            <CrStatRow label={t('Average days to pay')} value={data.month.avgDaysToPay} mono />
          </CrPanel>
        </div>
      </div>
    </>
  )
}
