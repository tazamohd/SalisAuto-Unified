import { useState } from 'react'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tab, TabList, Tabs } from '@/components/ui/Tabs'
import type { FltBilling } from '@/data/repository/rows-fleet-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel, CrStatRow } from '@/screens/control-room/parts'
import { useFltBilling } from './data'
import { FltBoundary, FltLines, useFltRun, type FltLine } from './parts'
import { fill, useFltText } from './text-fleet'

type BillingTab = 'statements' | 'contracts' | 'centers'

/** «الفواتير والعقود» — the monthly statement of each workshop, the contracts
 *  and their prices, and the cost centres (FLTBilling.Web). */
export function FleetPartnerBilling() {
  const { t } = usePreferences()
  const billing = useFltBilling()
  return (
    <FltBoundary query={billing} header={<PageHeader title={t('Invoices & contracts')} titleEn="Invoices & contracts" />}>
      {(data) => <BillingBody data={data} />}
    </FltBoundary>
  )
}

function BillingBody({ data }: { data: FltBilling }) {
  const { t } = usePreferences()
  const text = useFltText()
  const { busy, run } = useFltRun()
  const [tab, setTab] = useState<BillingTab>('statements')
  const workshop = (id: string) => data.workshops.find((w) => w.id === id)

  const statements: FltLine[] = data.statements.map((s) => {
    const w = workshop(s.workshopId)
    return {
      id: s.id,
      title: `${w ? text.workshopName(w) : ''} · ${text.month(s.month)}`,
      subtitle: text.statementCaption(s.caption),
      chip: { label: text.chip(s.chip), tone: s.tone },
      value: formatHalalas(s.amountHalalas, { bare: true }),
      action: s.action && s.outcome ? { label: text.action(s.action), outcome: text.outcome(s.outcome) } : undefined,
      done: Boolean(data.outcomes[s.id]),
    }
  })

  const contracts: FltLine[] = data.contracts.map((c) => {
    const w = workshop(c.workshopId)
    const name = w ? text.workshopName(w) : ''
    return {
      id: c.id,
      title: c.caption === 'nukhba_terms' ? `${name} · ${t('Jeddah')}` : name,
      subtitle: text.contractCaption(c.caption),
      chip: { label: text.chip(c.chip), tone: c.tone },
      action: c.action && c.outcome ? { label: text.action(c.action), outcome: text.outcome(c.outcome) } : undefined,
      done: Boolean(data.outcomes[c.id]),
    }
  })

  const centers: FltLine[] = data.costCenters.map((c) => ({
    id: c.id,
    title: text.costCenter(c.label),
    subtitle: fill(t('{count} vehicles'), { count: c.vehicles }),
    value: formatHalalas(c.amountHalalas, { bare: true }),
    done: false,
  }))

  const lines = tab === 'statements' ? statements : tab === 'contracts' ? contracts : centers

  return (
    <>
      <PageHeader
        title={t('Invoices & contracts')}
        titleEn="Invoices & contracts"
        subtitle={t('A monthly statement for each workshop · contracts and prices · cost centres')}
      />

      <Tabs variant="pill" value={tab} onChange={(id) => setTab(id as BillingTab)}>
        <TabList label="View">
          <Tab id="statements">{t('Statements')}</Tab>
          <Tab id="contracts">{t('Contracts')}</Tab>
          <Tab id="centers">{t('Cost centres')}</Tab>
        </TabList>
      </Tabs>

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Invoices & contracts')}>
            <FltLines lines={lines} onRun={(line) => void run(line)} busy={busy} />
          </CrPanel>
        </div>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('This month')}>
            <CrStatRow label={t('Amount due')} value={formatHalalas(data.month.dueHalalas, { bare: true })} mono />
            <CrStatRow label={t('Paid')} value={formatHalalas(data.month.paidHalalas, { bare: true })} mono />
            <CrStatRow label={t('Remaining budget')} value={formatHalalas(data.month.remainingBudgetHalalas, { bare: true })} mono />
          </CrPanel>
        </div>
      </div>
    </>
  )
}
