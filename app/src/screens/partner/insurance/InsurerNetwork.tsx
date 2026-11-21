import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { formatHalalas } from '@/components/ui/Money'
import type { InsNetwork, InsNetworkFilter } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrPanel, CrStatRow } from '@/screens/control-room/parts'
import { useInsNetwork } from './data'
import { InsWorkshopDrawer } from './InsInviteDrawers'
import { InsGate, InsHeader, InsRows } from './parts'
import { fill, useInsText } from './text-insurer'

const money = (halalas: number) => formatHalalas(halalas, { bare: true })

/** «شبكة الورش» — the approved workshops, how they perform and the prices
 *  agreed with them (INSNetwork.Web). The orange action invites a workshop
 *  from Salis in one step. */
export function InsurerNetwork() {
  const { t } = usePreferences()
  const network = useInsNetwork()
  const subtitle = t('Approved workshops, their performance and the agreed prices · invite a workshop from Salis in one tap')
  return (
    <InsGate query={network} header={<InsHeader title={t('Workshop network')} subtitle={subtitle} />}>
      {(data) => <NetworkBody data={data} subtitle={subtitle} />}
    </InsGate>
  )
}

function NetworkBody({ data, subtitle }: { data: InsNetwork; subtitle: string }) {
  const { t } = usePreferences()
  const text = useInsText()
  const [filter, setFilter] = useState<InsNetworkFilter>('all')
  const [drawerOpen, setDrawerOpen] = useState(false)

  const cards = [
    { key: 'all' as const, label: t('Approved workshops'), value: data.counts.approved },
    { key: 'inv' as const, label: t('Pending invitations'), value: data.counts.pendingInvites },
    { key: 'watch' as const, label: t('Under watch'), value: data.counts.underWatch, attention: true },
  ]
  const rows = data.rows.filter((r) => filter === 'all' || r.tags.includes(filter))
  const { rates } = data

  return (
    <>
      <InsHeader
        title={t('Workshop network')}
        subtitle={subtitle}
        action={
          <Button variant="primary" onClick={() => setDrawerOpen(true)}>
            {t('Invite a workshop')}
          </Button>
        }
      />
      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Workshop network')}>
            <InsRows board="network" rows={rows} outcomes={data.outcomes} />
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Agreed prices')}>
            <CrStatRow label={t('Bodywork hour')} value={money(rates.bodyworkHourHalalas)} mono />
            <CrStatRow label={t('Mechanical hour')} value={money(rates.mechanicalHourHalalas)} mono />
            <CrStatRow label={t('Parts margin')} value={fill(t('Up to {pct}%'), { pct: rates.partsMarginPct })} />
            <CrStatRow label={t('Paint per panel')} value={money(rates.paintPerPanelHalalas)} mono />
          </CrPanel>

          <CrPanel title={t('How a workshop joins')}>
            <p className="m-0 text-sm leading-[1.7] text-body">
              {t('A workshop on Salis accepts the invitation from its claims screen, and its estimates reach you directly with no email or files.')}
            </p>
          </CrPanel>
        </div>
      </div>

      <InsWorkshopDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} defaultName={text.name(data.invited)} />
    </>
  )
}
