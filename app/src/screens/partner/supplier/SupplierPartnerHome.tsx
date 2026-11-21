import { useState } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import type { SupHome, SupHomeFilterKey } from '@/data/repository/rows-supplier-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrLinkRow, CrPanel, CrStatRow, useUndoToast } from '@/screens/control-room/parts'
import { fill } from '@/screens/control-room/text'
import { useSupActions, useSupHome } from './data-supplier'
import { byFilter, SupColumns, SupPage, SupRows } from './parts-supplier'
import { SUPPLIER_ROUTES } from './shell'
import { useSupText, wholeRiyals } from './text-supplier'

/** «لوحة المورد» — the supplier's day on one page (SUPHome.Web).
 *
 *  The four cards are the page's filter; each queue line carries its one
 *  action, which turns into its outcome in place and raises the toast with
 *  Undo. Beside it: the month's figures and the two screens the day opens. */
export function SupplierPartnerHome() {
  const { t } = usePreferences()
  const query = useSupHome()
  const text = useSupText()
  return (
    <SupPage
      query={query}
      labels={{
        title: t('Supplier dashboard'),
        titleEn: 'Supplier dashboard',
        subtitle: t('Your price requests, orders and receivables today'),
      }}
      subtitleOf={(home) =>
        fill(t('{supplier} · {count} workshops buy from you on SALIS'), {
          supplier: text.name(home.supplier),
          count: home.workshopsBuying,
        })
      }
    >
      {(home) => <HomeBody home={home} />}
    </SupPage>
  )
}

function HomeBody({ home }: { home: SupHome }) {
  const { t } = usePreferences()
  const say = useUndoToast()
  const { orderFromDistributor } = useSupActions()
  const [filter, setFilter] = useState<SupHomeFilterKey>('all')
  const [dismissed, setDismissed] = useState(false)

  const cards = [
    { key: 'all' as const, label: t('Price requests'), value: home.counts.quotes },
    { key: 'po' as const, label: t('Orders to confirm'), value: home.counts.toConfirm, attention: true },
    { key: 'ship' as const, label: t('To deliver today'), value: home.counts.toDeliverToday },
    { key: 'due' as const, label: t('Receivables'), value: wholeRiyals(home.counts.dueHalalas) },
  ]

  const orderShort = async () => {
    try {
      const done = await orderFromDistributor.mutateAsync()
      say(t('Purchase order sent to the distributor'), done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const { suggestion } = home
  return (
    <>
      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />
      <SupColumns
        main={
          <>
            {!dismissed ? (
              <AiSuggestionCard
                action={suggestion.done ? undefined : { label: t('Order from the distributor'), onClick: () => void orderShort() }}
                onDismiss={() => setDismissed(true)}
              >
                <span className="flex flex-col gap-1">
                  <span>
                    {fill(t('{workshops} workshops are asking for the Camry air filter and you have only {stock} pieces. Order {qty} from the distributor.'), {
                      workshops: suggestion.workshops,
                      stock: suggestion.stock,
                      qty: suggestion.orderQty,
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
            <CrPanel title={t('Supplier dashboard')}>
              <SupRows rows={byFilter(home.queue, filter)} empty={t('Nothing here for now.')} />
            </CrPanel>
          </>
        }
        aside={
          <>
            <CrPanel title={t('This month')}>
              <CrStatRow label={t('Sales')} value={formatHalalas(home.month.salesHalalas, { bare: true })} mono />
              <CrStatRow label={t('Price-request win rate')} value={`${home.month.rfqWinPct}%`} mono />
              <CrStatRow label={t('Average response time')} value={fill(t('{minutes} min'), { minutes: home.month.responseMinutes })} />
              <CrStatRow label={t('On-time delivery')} value={`${home.month.onTimePct}%`} mono />
            </CrPanel>
            <CrPanel title={t('Go to')}>
              <CrLinkRow
                to={SUPPLIER_ROUTES.requests}
                title={t('Part requests')}
                caption={fill(t('{count} awaiting a price'), { count: home.awaitingPrice })}
              />
              <CrLinkRow to={SUPPLIER_ROUTES.catalog} title={t('Catalogue')} caption={t('Prices and stock')} />
            </CrPanel>
          </>
        }
      />
    </>
  )
}
