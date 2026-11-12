import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, parseSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, Loading } from '@/components/ui/States'
import { MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { segmentsApi, type SegmentChannel } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { STATUS_TONE, Tone } from './shared'

/** **Ported to `Campaigns{,.Dark,.Mobile,.Mobile.Dark}.dc.html`** — the
 *  `/campaigns` composition only; the three channel wrappers (email, SMS,
 *  WhatsApp) keep their tables, which have boards of their own.
 *
 *  **Consent is read, never written, and never assumed.** The composer asks the
 *  server, per saved segment and per channel, how many members have agreed to
 *  marketing (`GET /crm/customer-segments/:id` → `live.reachable`, the one
 *  consent rule in `server/src/crm/segments.ts`). Nothing on this screen
 *  touches the consent log. A send is offered only with a chosen segment whose
 *  consented count on the campaign's channel is above zero; with a count of
 *  zero, or with no way to know (a build with no API), the button is
 *  `aria-disabled` and the reason is written next to it. "Handled by the
 *  provider" is deliberately not offered here: from this screen it would be a
 *  send whose recipients nobody here has checked.
 *
 *  Absent, and recorded in WAVE-0: scheduling (the send route only sends now),
 *  the revenue / opt-in-rate / opt-out tiles (no column holds revenue; no
 *  aggregate of consent exists), the message-template link and SMS cost
 *  estimate, the on/off switches on "automated campaigns" (a campaign row has
 *  no automation flag), and anything about replies (G-18: no inbound path). */

export interface BoardCampaign {
  name: string
  type: string
  status: string
  reach: number
  opens: number
  clicks: number
  conversions: number
  spent: string
}

const CHANNEL_ICON: Record<string, string> = { email: 'Mail', sms: 'MessageSquare', whatsapp: 'MessageCircle' }
const SENDABLE = new Set(['sms', 'whatsapp'])
const panel = 'flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4 max-md:px-3.5 max-md:py-3.5'
const num = (n: number) => n.toLocaleString('en-US')

export interface CampaignsBoardProps {
  campaigns: readonly BoardCampaign[]
  loading: boolean
  mayDispatch: boolean
  sending: boolean
  onSend: (campaign: BoardCampaign, options: { segmentId: string; message?: string }) => void
}

function Kpis({ campaigns }: { campaigns: readonly BoardCampaign[] }) {
  const { t } = usePreferences()
  const reach = campaigns.reduce((s, c) => s + c.reach, 0)
  const opens = campaigns.reduce((s, c) => s + c.opens, 0)
  const clicks = campaigns.reduce((s, c) => s + c.clicks, 0)
  const booked = campaigns.reduce((s, c) => s + c.conversions, 0)
  const tiles = [
    { label: t('Reach'), value: num(reach), caption: t('Recipients') },
    { label: t('Open Rate'), value: reach ? `${Math.round((opens / reach) * 100)}%` : '—', caption: t('Opened / reached') },
    { label: t('Click Rate'), value: opens ? `${Math.round((clicks / opens) * 100)}%` : '—', caption: t('Clicked / opened') },
    { label: t('Conversions'), value: num(booked), caption: t('Booked') },
  ]
  return (
    <section aria-label={t('Key figures')} className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {tiles.map((k) => (
        <div key={k.label} className="flex flex-col gap-1 rounded-xl border border-border bg-card px-4 py-3.5">
          <span className="text-label text-muted">{k.label}</span>
          <span dir="ltr" className="font-mono text-[28px] font-semibold text-heading">{k.value}</span>
          <span className="text-label text-muted">{k.caption}</span>
        </div>
      ))}
    </section>
  )
}

function Composer({ campaigns, mayDispatch, sending, onSend }: Omit<CampaignsBoardProps, 'loading'>) {
  const { t } = usePreferences()
  const sendable = campaigns.filter((c) => SENDABLE.has(c.type) && c.status !== 'completed')
  const [campaignName, setCampaignName] = useState('')
  const [segmentId, setSegmentId] = useState('')
  const [message, setMessage] = useState('')
  const campaign = sendable.find((c) => c.name === campaignName) ?? null
  const channel = (campaign?.type ?? null) as SegmentChannel | null

  useEffect(() => {
    if (!campaign && sendable[0]) setCampaignName(sendable[0].name)
  }, [campaign, sendable])

  const segments = useQuery({
    queryKey: ['customer-segments'],
    queryFn: () => segmentsApi!.list(),
    enabled: segmentsApi !== null,
  })
  const computed = (segments.data?.rows ?? []).filter((s) => s.criteria !== null)

  const detail = useQuery({
    queryKey: ['customer-segment', segmentId],
    queryFn: () => segmentsApi!.get(segmentId),
    enabled: segmentsApi !== null && segmentId !== '',
  })
  const live = detail.data?.live ?? null
  const matched = live?.count ?? null
  const consented = live && channel ? live.reachable[channel] : null

  /* Allowed only on a count the server gave, above zero. Anything else —
   * nothing chosen, still loading, an error, no API — is not an allowance. */
  const allowed = consented !== null && consented > 0
  const needsMessage = channel === 'sms' && message.trim() === ''
  const blocked = !allowed || needsMessage || sending || !campaign

  let reason: string
  if (segmentsApi === null) reason = t('Consent counts come from the server; this build has none, so nothing can be sent from here.')
  else if (!campaign) reason = t('Create an SMS or WhatsApp campaign first.')
  else if (segmentId === '') reason = t('Choose a saved segment to see who has agreed to receive offers.')
  else if (detail.isLoading) reason = t('Checking consent…')
  else if (detail.isError || consented === null) reason = t("Couldn't load this")
  else if (consented === 0) reason = t('No one in this segment has agreed to marketing on this channel. Nothing will be sent.')
  else if (needsMessage) reason = t('An SMS needs its message text.')
  else reason = t('Only customers who agreed to marketing on this channel are sent to, checked when you send.')

  if (!mayDispatch) return null

  return (
    <section className={panel} aria-labelledby="campaigns-new">
      <h2 id="campaigns-new" className="m-0 text-[16px] font-bold text-heading">{t('Send a campaign')}</h2>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-muted">
        {t('Campaign')}
        <Select size="md" value={campaignName} onChange={(e) => setCampaignName(e.target.value)} aria-label={t('Campaign')}>
          {sendable.map((c) => (
            <option key={c.name} value={c.name}>{t(c.name)}</option>
          ))}
        </Select>
      </label>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-muted">
        {t('Audience')}
        <Select size="md" value={segmentId} onChange={(e) => setSegmentId(e.target.value)} aria-label={t('Audience')}>
          <option value="">{t('Choose a saved segment')}</option>
          {computed.map((s) => (
            <option key={s.id} value={s.id}>{t(s.name)}</option>
          ))}
        </Select>
      </label>
      <dl className="m-0 grid grid-cols-2 gap-3 rounded-lg bg-tint-neutral px-3 py-2.5">
        <div className="flex flex-col">
          <dt className="text-label text-muted">{t('Matching')}</dt>
          <dd dir="ltr" className="m-0 font-mono text-[18px] font-semibold text-heading">{matched === null ? '—' : num(matched)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-label text-muted">{t('Opted in')}</dt>
          <dd dir="ltr" className="m-0 font-mono text-[18px] font-semibold text-heading">{consented === null ? '—' : num(consented)}</dd>
        </div>
      </dl>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-muted">
        {t('Message')}
        <Textarea value={message} maxLength={600} rows={3} onChange={(e) => setMessage(e.target.value)} aria-label={t('Message')} />
      </label>
      <p
        role="status"
        className={cn(
          'm-0 flex items-start gap-2 text-[13px]',
          consented === 0 || (segmentId !== '' && detail.isError) ? 'font-semibold text-salis-orange-ink' : 'text-muted',
        )}
      >
        <Icon name={consented === 0 ? 'AlertTriangle' : 'ShieldCheck'} size={16} className="mt-0.5 flex-shrink-0" />
        {reason}
      </p>
      <Button
        size="lg"
        aria-disabled={blocked}
        /* `Button` keeps its fill under `aria-disabled` on purpose, so the
         * loading look stays orange. A send that is *not allowed* must not
         * look live, so it takes the board's grey (fill, hairline, muted
         * text) — but not while it is sending, where orange is wanted. */
        className={cn(
          blocked && !sending && 'cursor-not-allowed !border-border !bg-tint-neutral !text-muted hover:!bg-tint-neutral',
        )}
        onClick={() => {
          if (blocked || !campaign) return
          onSend(campaign, { segmentId, message: message.trim() || undefined })
        }}
      >
        <Icon name="Send" size={16} />
        {sending ? t('Sending...') : t('Send now')}
      </Button>
    </section>
  )
}

function CampaignList({ campaigns, loading }: { campaigns: readonly BoardCampaign[]; loading: boolean }) {
  const { t } = usePreferences()
  return (
    <section className={panel} aria-labelledby="campaigns-list">
      <h2 id="campaigns-list" className="m-0 text-[16px] font-bold text-heading">{t('Campaigns')}</h2>
      {loading ? (
        <Loading />
      ) : campaigns.length === 0 ? (
        <EmptyState icon="Megaphone" title={t('No campaigns yet')} />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {campaigns.map((c) => (
            <li key={c.name} className="flex flex-col gap-2 border-t border-border py-3">
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-heading">
                  <Icon name={CHANNEL_ICON[c.type] ?? 'Megaphone'} size={15} className="flex-shrink-0 text-salis-blue" />
                  <span className="truncate">{t(c.name)}</span>
                </span>
                <Tone value={c.status} palette={STATUS_TONE} />
              </span>
              <span className="grid grid-cols-3 gap-2 text-[12px]">
                <span className="flex flex-col"><span className="text-muted">{t('Reach')}</span><span dir="ltr" className="font-mono">{num(c.reach)}</span></span>
                <span className="flex flex-col"><span className="text-muted">{t('Conversions')}</span><span dir="ltr" className="font-mono">{num(c.conversions)}</span></span>
                <span className="flex flex-col"><span className="text-muted">{t('Spent')}</span><Money sar={parseSar(c.spent)} /></span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function CampaignsBoard(props: CampaignsBoardProps) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const body = (
    <>
      <Kpis campaigns={props.campaigns} />
      <div className="flex flex-wrap items-start gap-6 max-md:gap-3">
        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4 max-md:gap-3">
          <Composer {...props} />
        </div>
        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4 max-md:gap-3">
          <CampaignList campaigns={props.campaigns} loading={props.loading} />
        </div>
      </div>
    </>
  )

  if (isMobile) {
    return (
      <>
        <MobileSubHeader
          backTo="/dashboard"
          title={t('Campaigns & follow-up')}
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* No overflow control on the phone board; the tablet gate
                   requires a visible menu button on every app-shell route. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : undefined
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">{body}</div>
      </>
    )
  }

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

