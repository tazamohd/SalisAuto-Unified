import { useState } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import type { InsHome, InsHomeFilter } from '@/data/repository/rows-insurer-portal'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrLinkRow, CrPanel, CrStatRow, useUndoToast } from '@/screens/control-room/parts'
import { useInsActions, useInsHome } from './data'
import { InsGate, InsHeader, InsRows } from './parts'
import { INSURER_ROUTES } from './shell'
import { fill, useInsText } from './text-insurer'

/** «لوحة المطالبات» — the claims dashboard (INSHome.Web): every vehicle claim
 *  from the workshop network, the four cards that filter what needs a call,
 *  the bulk suggestion for estimates that match network prices, and the
 *  month's figures beside it. */
export function InsurerHome() {
  const { t, language } = usePreferences()
  const home = useInsHome()
  const lead = t('All vehicle claims from the workshop network in one place')
  const subtitle = home.data
    ? `${lead} · ${formatDate(home.data.date, language, { weekday: 'long', day: 'numeric', month: 'long' })}`
    : lead

  return (
    <InsGate query={home} header={<InsHeader title={t('Claims dashboard')} subtitle={subtitle} />}>
      {(data) => (
        <>
          <InsHeader title={t('Claims dashboard')} subtitle={subtitle} />
          <HomeBody data={data} />
        </>
      )}
    </InsGate>
  )
}

function HomeBody({ data }: { data: InsHome }) {
  const { t } = usePreferences()
  const text = useInsText()
  const say = useUndoToast()
  const { approveSuggested } = useInsActions()
  const [filter, setFilter] = useState<InsHomeFilter>('all')
  const [dismissed, setDismissed] = useState(false)

  const cards = [
    { key: 'all' as const, label: t('Need a decision'), value: data.counts.needsDecision },
    { key: 'new' as const, label: t('New estimates'), value: data.counts.newEstimates },
    { key: 'srv' as const, label: t('Awaiting a surveyor'), value: data.counts.awaitingSurveyor, attention: true },
    { key: 'pay' as const, label: t('Ready to pay'), value: data.counts.readyToPay },
  ]
  const rows = data.rows.filter((r) => filter === 'all' || r.tags.includes(filter))
  const { suggestion } = data

  const approveAll = async () => {
    try {
      const done = await approveSuggested.mutateAsync()
      say(fill(t('{count} estimates approved · workshops notified'), { count: suggestion.count }), done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <>
      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {!dismissed ? (
            <AiSuggestionCard
              action={
                suggestion.done ? undefined : { label: fill(t('Approve {count}'), { count: suggestion.count }), onClick: () => void approveAll() }
              }
              onDismiss={() => setDismissed(true)}
            >
              <span className="flex flex-col gap-1">
                <span>
                  {fill(t('{count} estimates under {limit} match network prices. Approve them automatically and review the rest.'), {
                    count: suggestion.count,
                    limit: (suggestion.thresholdHalalas / 100).toLocaleString('en-US'),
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

          <CrPanel title={t('Claims dashboard')}>
            <InsRows board="home" rows={rows} outcomes={data.outcomes} />
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('This month')}>
            <CrStatRow label={t('Number of claims')} value={data.month.claims} mono />
            <CrStatRow label={t('Average decision time')} value={fill(t('{time} h'), { time: data.month.avgDecisionTime })} />
            <CrStatRow label={t('Average repair cost')} value={formatHalalas(data.month.avgRepairHalalas, { bare: true })} mono />
            <CrStatRow label={t('Saved by review')} value={formatHalalas(data.month.savedByReviewHalalas, { bare: true })} mono />
          </CrPanel>

          <CrPanel title={t('Jump to')}>
            <CrLinkRow to={INSURER_ROUTES.claim} title={data.openClaim.code} caption={text.name({ name: data.openClaim.caption, nameAr: data.openClaim.captionAr })} />
            <CrLinkRow
              to={INSURER_ROUTES.network}
              title={t('Workshop network')}
              caption={fill(t('{count} approved workshops'), { count: data.approvedWorkshops })}
            />
          </CrPanel>
        </div>
      </div>
    </>
  )
}
