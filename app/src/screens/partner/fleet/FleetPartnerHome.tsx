import { useState } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import type { FltHome } from '@/data/repository/rows-fleet-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrLinkRow, CrPanel, useUndoToast } from '@/screens/control-room/parts'
import { useFltActions, useFltHome } from './data'
import { FltBoundary, FltLines, useFltRun, type FltLine } from './parts'
import { fill, useFltText } from './text-fleet'
import { FLEET_PARTNER_BASE } from './shell'

type HomeFilter = 'all' | 'appr' | 'due' | 'doc'

/** Whole riyals for the budget lines, as the board prints them. */
const riyals = (halalas: number) => Math.trunc(halalas / 100).toLocaleString('en-US')

/** «صباح الخير، وليد» — the fleet company's home (FLTHome.Web): what needs the
 *  manager this morning, the month's budget, and the shortcuts.
 *
 *  The four cards are the page's filter; each queue line carries its one
 *  action, which becomes its outcome in place with a toast and Undo. */
export function FleetPartnerHome() {
  const { t } = usePreferences()
  const home = useFltHome()
  return (
    <FltBoundary query={home} header={<PageHeader title={t('Home')} titleEn="Home" />}>
      {(data) => <HomeBody data={data} />}
    </FltBoundary>
  )
}

function HomeBody({ data }: { data: FltHome }) {
  const { t, rtl } = usePreferences()
  const text = useFltText()
  const say = useUndoToast()
  const { bookDue } = useFltActions()
  const { busy, run } = useFltRun()
  const [filter, setFilter] = useState<HomeFilter>('all')
  const [dismissed, setDismissed] = useState(false)

  const greeting = fill(t('Good morning, {name}'), { name: (rtl ? data.manager.nameAr : data.manager.name).split(/\s+/)[0] ?? '' })

  const cards = [
    { key: 'all' as const, label: t('In workshops'), value: data.counts.inWorkshops },
    { key: 'appr' as const, label: t('Awaiting your approval'), value: data.counts.awaitingApproval, attention: true },
    { key: 'due' as const, label: t('Maintenance due'), value: data.counts.maintenanceDue },
    { key: 'doc' as const, label: t('Documents expiring'), value: data.counts.documentsExpiring, attention: true },
  ]

  const lines: FltLine[] = data.lines
    .filter((l) => filter === 'all' || l.filter === filter)
    .map((l) => {
      const v = data.vehicles.find((x) => x.id === l.vehicleId)
      const workshop = data.workshops.find((w) => w.id === l.workshopId)
      const title = [v ? `${text.model(v.model)} ${v.plate}` : null, workshop ? text.workshopShort(workshop) : null].filter(Boolean).join(' · ')
      return {
        id: l.id,
        title,
        subtitle: text.homeCaption(l.caption),
        chip: { label: text.chip(l.chip), tone: l.tone },
        value: l.amountHalalas === null ? undefined : formatHalalas(l.amountHalalas, { bare: true }),
        action: l.action && l.outcome ? { label: text.action(l.action), outcome: text.outcome(l.outcome) } : undefined,
        done: Boolean(data.outcomes[l.id]),
      }
    })

  const bookAll = async () => {
    try {
      const done = await bookDue.mutateAsync()
      say(fill(t('{count} appointments booked · drivers notified'), { count: data.suggestion.vehicles }), done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const budgetNames = (key: 'maintenance' | 'repairs' | 'tyres') => {
    switch (key) {
      case 'maintenance':
        return t('Maintenance')
      case 'repairs':
        return t('Repairs')
      case 'tyres':
        return t('Tyres')
    }
  }

  const company = rtl ? data.company.nameAr : data.company.name
  const subtitle = fill(t('{company} · {vehicles} vehicles · {workshops} workshops'), {
    company,
    vehicles: data.vehiclesTotal,
    workshops: data.workshopsTotal,
  })

  return (
    <>
      <PageHeader title={greeting} subtitle={subtitle} />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {!dismissed ? (
            <AiSuggestionCard
              action={data.suggestion.done ? undefined : { label: fill(t('Book {count}'), { count: data.suggestion.vehicles }), onClick: () => void bookAll() }}
              onDismiss={() => setDismissed(true)}
            >
              <span className="flex flex-col gap-1">
                <span>
                  {fill(t('{count} vehicles are due for maintenance this week. Book them together at the nearest workshop at the contracted prices.'), {
                    count: data.suggestion.vehicles,
                  })}
                </span>
                {data.suggestion.done ? (
                  <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
                    <Icon name="Check" size={16} />
                    {t('Done')}
                  </span>
                ) : null}
              </span>
            </AiSuggestionCard>
          ) : null}

          <CrPanel title={greeting}>
            <FltLines lines={lines} onRun={(line) => void run(line)} busy={busy} />
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={fill(t('October budget · {amount}'), { amount: riyals(data.budget.monthHalalas) })}>
            {data.budget.lines.map((line) => (
              <div key={line.key} className="flex flex-col gap-1">
                <div className="flex justify-between text-[13px]">
                  <span>{budgetNames(line.key)}</span>
                  <span dir="ltr" className="font-mono">
                    {riyals(line.spentHalalas)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-chip">
                  <div className="h-2 rounded-full bg-salis-blue" style={{ width: `${line.pct}%` }} />
                </div>
              </div>
            ))}
          </CrPanel>

          <CrPanel title={t('Go to')}>
            <CrLinkRow
              to={`${FLEET_PARTNER_BASE}/approvals`}
              title={t('Approvals')}
              caption={fill(t('{count} estimates over the limit'), { count: data.counts.awaitingApproval })}
            />
            <CrLinkRow to={`${FLEET_PARTNER_BASE}/request`} title={t('Request a service')} caption={t('For any vehicle and any workshop')} />
          </CrPanel>
        </div>
      </div>
    </>
  )
}
