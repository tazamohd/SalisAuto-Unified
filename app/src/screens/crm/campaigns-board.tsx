import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { CampaignOverview } from '@contract'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { ErrorState } from '@/components/ui/States'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { campaignsApi } from '@/data/repository/apis-campaigns'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Automations } from './campaign-automations'
import { CampaignComposer } from './campaign-composer'
import { CampaignList } from './campaign-list'
import { CAMPAIGNS_KEY, count } from './campaign-parts'

/** Campaigns (BOARD-030), after `Campaigns{,.Dark,.Mobile,.Mobile.Dark}.dc.html`
 *  — `/campaigns` only; the email, SMS and WhatsApp pages keep their tables.
 *
 *  **Nothing is sent from the browser.** A campaign is saved with its time and
 *  the server’s job sends it, asking about consent again right before it
 *  goes. The counts here are the server's, and with no count, or a
 *  count of nobody, there is no send.
 *
 *  A build with no API draws the page with its figures missing. */

/** How soon to read the page again: often while the job has work in hand, once
 *  a minute while a campaign waits for its time, and otherwise not at all. */
const readAgainIn = (overview: CampaignOverview | undefined): number | false => {
  const open = overview?.campaigns.filter(({ status }) => status === 'running' || status === 'scheduled') ?? []
  if (open.length === 0) return false
  const working = open.some(
    ({ status, scheduledAt }) => status === 'running' || (scheduledAt !== null && Date.parse(scheduledAt) <= Date.now()),
  )
  return working ? 10_000 : 60_000
}

function Figures({ figures }: { figures: CampaignOverview['figures'] | undefined }) {
  const { t } = usePreferences()
  const percent = (value: number | null | undefined) => (value == null ? '—' : `${value}%`)
  const tiles = [
    { label: 'Bookings from campaigns', value: figures ? count(figures.bookings) : '—', note: 'Last 90 days', tone: 'text-link' },
    { label: 'Revenue', value: figures ? <Money bare halalas={figures.revenueHalalas} /> : '—', note: 'From campaign bookings' },
    { label: 'Opt-in rate', value: percent(figures?.optInPercent), note: 'Of active customers' },
    { label: 'Opt-outs', value: percent(figures?.optOutPercent), note: 'This month' },
  ]
  return (
    <section aria-label={t('Key figures')} className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-card px-5 py-[18px] max-md:px-3.5 max-md:py-3">
          <span className="text-[13px] font-semibold text-heading">{t(tile.label)}</span>
          <span dir="ltr" className={`truncate font-mono text-[24px] font-semibold rtl:text-end max-md:text-[20px] ${tile.tone ?? 'text-heading'}`}>
            {tile.value}
          </span>
          <span className="text-[12px] text-muted">{t(tile.note)}</span>
        </div>
      ))}
    </section>
  )
}

/** Why nothing will reach a customer from here, when that is so. */
function Notice({ overview }: { overview: CampaignOverview }) {
  const { t } = usePreferences()
  const text = overview.simulated
    ? 'Test mode: messages are recorded here but not sent to customers.'
    : overview.channels.length === 0
      ? 'Messages are not set up for this workshop, so no campaign can be sent yet.'
      : null
  if (!text) return null
  return (
    <p role="status" className="m-0 flex items-start gap-2 rounded-xl border border-border bg-tint-orange px-4 py-3 text-[14px] font-semibold text-orange-ink">
      <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
      {t(text)}
    </p>
  )
}

export function CampaignsBoard() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const overview = useQuery({
    queryKey: CAMPAIGNS_KEY,
    queryFn: () => campaignsApi!.overview(),
    enabled: campaignsApi !== null,
    refetchInterval: (query) => readAgainIn(query.state.data),
  })
  const data = overview.data

  const body = (
    <>
      <Figures figures={data?.figures} />
      {overview.isError ? <ErrorState description={overview.error.message} onRetry={() => void overview.refetch()} /> : null}
      {data ? <Notice overview={data} /> : null}
      <div className="flex flex-wrap items-start gap-6 max-md:gap-3">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4 max-md:basis-full max-md:gap-3">
          {can('crm', 'e') ? <CampaignComposer overview={data} /> : null}
          <CampaignList overview={data} loading={overview.isLoading} />
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4 max-md:basis-full max-md:gap-3">
          <Automations overview={data} />
        </div>
      </div>
    </>
  )

  if (isMobile) return <PhoneBoard title="Campaigns & follow-up">{body}</PhoneBoard>

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/customer-reviews-ratings" className="text-muted no-underline hover:text-salis-blue">{t('Reviews')}</Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">{t('Campaigns')}</span>
      </nav>
      <h1 className="m-0 text-[34px] font-bold leading-10 text-heading">{t('Campaigns & follow-up')}</h1>
      {body}
    </div>
  )
}
