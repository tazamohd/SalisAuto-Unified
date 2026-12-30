import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { CampaignOverview, CampaignSendRow } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { EmptyState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { campaignsApi } from '@/data/repository/apis-campaigns'
import { usePreferences } from '@/providers/PreferencesProvider'
import { repositoryMessage } from '../registry/writes'
import { CAMPAIGNS_KEY, count, Figure, panel, useSendTime } from './campaign-parts'
import { STATUS_TONE, Tone } from './shared'

/** The latest campaigns scheduled here: when each goes or went, what came of
 *  it, and the way to cancel one that has not begun. */
export function CampaignList({ overview, loading }: { overview: CampaignOverview | undefined; loading: boolean }) {
  const { t } = usePreferences()
  return (
    <section className={panel} aria-labelledby="campaigns-list">
      <h2 id="campaigns-list" className="m-0 text-[16px] font-bold text-heading">{t('Scheduled and sent')}</h2>
      {loading ? (
        <Loading />
      ) : !overview || overview.campaigns.length === 0 ? (
        <EmptyState
          icon="Megaphone"
          title={t('No campaigns yet')}
          description={t('A campaign you schedule appears here, with who booked after it.')}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {overview.campaigns.map((campaign) => (
            <Row key={campaign.id} campaign={campaign} timeZone={overview.timeZone} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Row({ campaign, timeZone }: { campaign: CampaignSendRow; timeZone: string }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const sendTime = useSendTime(timeZone)
  const cancel = useMutation({
    mutationFn: () => campaignsApi!.cancel(campaign.id),
    onSuccess: () => toast.show({ title: t('Campaign cancelled'), description: t('Nothing was sent.') }),
    onError: (error) =>
      toast.show({ title: t('The campaign was not cancelled'), description: repositoryMessage(error, t, rtl), error: true }),
    /* It may have begun meanwhile: either way, show what it is now. */
    onSettled: () => queryClient.invalidateQueries({ queryKey: CAMPAIGNS_KEY }),
  })
  const begun = campaign.status !== 'scheduled' && campaign.status !== 'cancelled'
  return (
    <li className="flex flex-col gap-2 border-t border-border py-3">
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-heading">
          <Icon name={campaign.channel === 'sms' ? 'MessageSquare' : 'MessageCircle'} size={15} className="flex-shrink-0 text-salis-blue" />
          <bdi className="truncate">{campaign.name}</bdi>
        </span>
        <Tone value={campaign.status} palette={STATUS_TONE} />
      </span>
      <span className="text-[12px] text-muted">
        {t(campaign.channel === 'sms' ? 'SMS' : 'WhatsApp')}
        {campaign.scheduledAt ? <> · {sendTime(campaign.scheduledAt)}</> : null}
      </span>
      {begun && !campaign.unavailable ? (
        <span className="flex flex-wrap gap-x-6 gap-y-2">
          <Figure label="Sent">{count(campaign.sent)}</Figure>
          {campaign.waiting > 0 ? <Figure label="Waiting">{count(campaign.waiting)}</Figure> : null}
          {campaign.refused > 0 ? <Figure label="Not confirmed">{count(campaign.refused)}</Figure> : null}
          <Figure label="Bookings">{count(campaign.booked)}</Figure>
          <Figure label="Revenue"><Money bare halalas={campaign.revenueHalalas} /></Figure>
        </span>
      ) : null}
      {campaign.unavailable ? (
        <span className="flex items-start gap-2 text-[13px] font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
          {t('It stopped because this channel is not set up. Customers not yet written to were left out.')}
        </span>
      ) : null}
      {campaign.cancellable ? (
        <Button variant="secondary" className="self-start" loading={cancel.isPending} onClick={() => cancel.mutate()}>
          {t('Cancel campaign')}
        </Button>
      ) : null}
    </li>
  )
}
