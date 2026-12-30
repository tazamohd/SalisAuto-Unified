import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { CampaignOverview } from '@contract'
import { CAMPAIGN_AUTOMATIONS, type CampaignAutomation } from '@contract/rules/campaigns'
import { Money } from '@/components/ui/Money'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { campaignsApi } from '@/data/repository/apis-campaigns'
import { usePreferences } from '@/providers/PreferencesProvider'
import { repositoryMessage } from '../registry/writes'
import { CAMPAIGNS_KEY, count, Figure, panel } from './campaign-parts'

const LABEL: Record<CampaignAutomation, { title: string; note: string }> = {
  service_due: { title: 'Service due reminder', note: 'When a car’s service is due' },
  booking_reminder: { title: 'Booking reminder', note: 'The day before the booking' },
  win_back: { title: 'Win back inactive customers', note: 'More than 6 months since the last visit' },
}

/** The three campaigns the server sends by itself, once each morning. */
export function Automations({ overview }: { overview: CampaignOverview | undefined }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const flip = useMutation({
    mutationFn: ({ kind, enabled }: { kind: CampaignAutomation; enabled: boolean }) => campaignsApi!.automate(kind, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CAMPAIGNS_KEY }),
    onError: (error) =>
      toast.show({ title: t('The change was not saved'), description: repositoryMessage(error, t, rtl), error: true }),
  })
  const locked = !overview?.mayAutomate

  return (
    <section className={panel} aria-labelledby="campaigns-automated">
      <h2 id="campaigns-automated" className="m-0 text-[16px] font-bold text-heading">{t('Automated campaigns')}</h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {CAMPAIGN_AUTOMATIONS.map((kind) => {
          const row = overview?.automations.find((item) => item.kind === kind)
          const { title, note } = LABEL[kind]
          const enabled = row?.enabled ?? false
          return (
            <li key={kind} className="flex flex-wrap items-center gap-3 border-t border-border py-3">
              <span className="flex min-w-0 flex-[1_1_200px] flex-col">
                <span className="text-[14px] font-semibold text-heading">{t(title)}</span>
                <span className="text-[12px] text-muted">{t(note)}</span>
              </span>
              <span className="flex gap-4">
                <Figure label="Sent">{row ? count(row.sent) : '—'}</Figure>
                <Figure label="Bookings">{row?.booked == null ? '—' : count(row.booked)}</Figure>
                {kind === 'booking_reminder' ? (
                  <Figure label="Did not come">{row?.noShowPercent == null ? '—' : `${row.noShowPercent}%`}</Figure>
                ) : (
                  <Figure label="Revenue">{row?.revenueHalalas == null ? '—' : <Money bare halalas={row.revenueHalalas} />}</Figure>
                )}
              </span>
              <Toggle
                on={enabled}
                label={t(title)}
                disabled={!row || flip.isPending || locked || (!enabled && overview?.channels.length === 0)}
                onToggle={() => flip.mutate({ kind, enabled: !enabled })}
              />
            </li>
          )
        })}
      </ul>
      <span className="text-[12px] text-muted">
        {t('Sent once a day, from 9 AM. The two offers go only to customers who agreed, and never the same one twice in 90 days. Booking reminders go to every customer who has not turned booking messages off.')}
      </span>
      {overview && locked ? (
        <span className="text-[12px] text-muted">
          {t('These campaigns write to customers of every branch, so only someone who sees every branch can switch them.')}
        </span>
      ) : null}
    </section>
  )
}
