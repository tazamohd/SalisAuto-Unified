import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useIsMobile } from '@/lib/useMediaQuery'
import { StatRow } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, parseSar } from '@/components/ui/Money'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { isMessagingUnavailable, sendCampaign } from './campaign-api'
import { rowId } from '../registry/writes'
import { CampaignFormModal } from './CampaignFormModal'
import { CampaignSendModal } from './CampaignSendModal'
import { CampaignsBoard } from './campaigns-board'
import { CustomerSegmentsLive } from './CustomerSegmentsLive'
import { SegmentFormModal } from './SegmentFormModal'
import { segmentsApi } from '@/data/repository'
import { STATUS_TONE, Tone } from './shared'

// ── Campaigns ───────────────────────────────────────────────────────────────
type Campaign = RowOf<'campaigns'>

const CHANNEL_ICON: Record<string, string> = {
  email: 'Mail',
  sms: 'MessageSquare',
  whatsapp: 'MessageCircle',
}

/** Campaign list, filtered by channel. Also backs EmailMarketing,
 *  SMSCampaigns and WhatsAppCampaigns — same data, one channel each. */
const SENDABLE_TYPES = new Set(['sms', 'whatsapp'])

export function Campaigns({ channel }: { channel?: 'email' | 'sms' | 'whatsapp' }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: all = [], isLoading, isError, error, refetch } = useCollection('campaigns')
  const [creating, setCreating] = useState(false)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [sendTarget, setSendTarget] = useState<Campaign | null>(null)

  const campaigns = useMemo(
    () => (channel ? all.filter((c) => c.type === channel) : all),
    [all, channel]
  )

  const mayDispatch = can('crm', 'e')

  /** `POST /crm/campaigns/:id/send`, not a field write: the server hands the
   *  campaign to the messaging transport before it moves the status.
   *  Unconfigured by default (§40) — that refusal is met honestly, never as
   *  a fabricated "Sent". With a `segmentId`, the server resolves that
   *  segment's consent-filtered audience at the moment of sending and answers
   *  with the counts; addresses never pass through this client. */
  const handleSend = async (campaign: Campaign, options: { segmentId?: string; message?: string } = {}) => {
    const id = rowId(campaign)
    if (!id) return
    setSendingId(id)
    try {
      const result = await sendCampaign(id, options)
      await queryClient.invalidateQueries({ queryKey: queryKeys.all('campaigns') })
      /* The provider's own answer when there is one: accepted is an
       * acceptance, never a delivery, and a refusal is said, not hidden. */
      const providerNote =
        result.dispatch && !result.dispatch.mock
          ? ` — ${result.dispatch.accepted} ${t('accepted by the provider')}${result.dispatch.refused ? `, ${result.dispatch.refused} ${t('refused')}` : ''}`
          : ''
      toast.show({
        title: t('Campaign dispatched'),
        description: result.segment
          ? `${t(campaign.name)} — ${result.segment.dispatched} / ${result.segment.matched} ${t('members had consent on this channel')}${providerNote}`
          : `${t(campaign.name)}${providerNote}`,
      })
      setSendTarget(null)
    } catch (cause) {
      if (isMessagingUnavailable(cause)) {
        toast.show({
          title: t('No messaging provider configured'),
          description: cause instanceof Error ? cause.message : t('This deployment has no live SMS/WhatsApp provider.'),
        })
      } else {
        toast.show({
          title: t('Could not dispatch campaign'),
          description: cause instanceof Error ? cause.message : String(cause),
          error: true,
        })
      }
    } finally {
      setSendingId(null)
    }
  }

  const totals = useMemo(() => {
    const reach = campaigns.reduce((sum, c) => sum + c.reach, 0)
    const opens = campaigns.reduce((sum, c) => sum + c.opens, 0)
    const clicks = campaigns.reduce((sum, c) => sum + c.clicks, 0)
    const conversions = campaigns.reduce((sum, c) => sum + c.conversions, 0)
    return { reach, opens, clicks, conversions }
  }, [campaigns])

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  /* `/campaigns` itself is the ported board; the three channel wrappers keep
   * the table below. */
  if (!channel) {
    return (
      <CampaignsBoard
        campaigns={campaigns}
        loading={isLoading}
        mayDispatch={mayDispatch}
        sending={sendingId !== null}
        onSend={(picked, options) => {
          const row = campaigns.find((c) => c.name === picked.name)
          if (row) void handleSend(row, options)
        }}
      />
    )
  }

  const title =
    channel === 'email'
      ? 'Email Marketing'
      : channel === 'sms'
        ? 'SMS Campaigns'
        : channel === 'whatsapp'
          ? 'WhatsApp Campaigns'
          : 'Campaigns'

  const columns: Column<Campaign>[] = [
    {
      header: 'Name',
      cell: (c) => (
        <span className="flex items-center gap-2">
          <Icon name={CHANNEL_ICON[c.type] ?? 'Megaphone'} size={15} className="text-blue-ink" />
          {t(c.name)}
        </span>
      ),
    },
    { header: 'Status', cell: (c) => <Tone value={c.status} palette={STATUS_TONE} /> },
    { header: 'Reach', cell: (c) => <span className="font-mono text-[13px]" dir="ltr">{c.reach.toLocaleString('en-US')}</span> },
    {
      header: 'Open Rate',
      cell: (c) => (
        <span className="font-mono text-[13px]" dir="ltr">
          {c.reach ? `${Math.round((c.opens / c.reach) * 100)}%` : '—'}
        </span>
      ),
    },
    {
      header: 'Click Rate',
      cell: (c) => (
        <span className="font-mono text-[13px]" dir="ltr">
          {c.opens ? `${Math.round((c.clicks / c.opens) * 100)}%` : '—'}
        </span>
      ),
    },
    { header: 'Conversions', cell: (c) => c.conversions },
    { header: 'Spent', cell: (c) => <Money sar={parseSar(c.spent)} /> },
    { header: 'Budget', cell: (c) => <Money sar={parseSar(c.budget)} className="text-muted" /> },
    ...(mayDispatch
      ? [
          {
            header: 'Actions',
            cell: (c: Campaign) =>
              SENDABLE_TYPES.has(c.type) && c.status !== 'completed' ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => (segmentsApi ? setSendTarget(c) : void handleSend(c))}
                  disabled={sendingId === rowId(c)}
                >
                  <Icon name="Send" size={13} className="rtl:-scale-x-100" />
                  {sendingId === rowId(c) ? t('Sending...') : t('Send')}
                </Button>
              ) : null,
          },
        ]
      : []),
  ]

  /* One element for both layouts: with the live API the Send button opens the
   * recipient choice; the fixture build keeps the plain click (nothing to
   * choose from — `segmentsApi` is null there). */
  const sendModal = segmentsApi ? (
    <CampaignSendModal
      open={sendTarget !== null}
      campaignName={sendTarget?.name ?? null}
      channel={sendTarget?.type ?? null}
      sending={sendingId !== null}
      onClose={() => setSendTarget(null)}
      onSend={(options) => {
        if (sendTarget) void handleSend(sendTarget, options)
      }}
    />
  ) : null

  /* The page's one orange action (Campaigns.dc.html): «إنشاء حملة». Sending
   * stays a per-row secondary, so a list of campaigns never shows a column of
   * orange buttons. */
  const header = (
    <PageHeader
      title={title}
      titleEn={title}
      subtitle="Marketing"
      primaryAction={
        can('crm', 'c') ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={16} />
            {t('Create Campaign')}
          </Button>
        ) : null
      }
    />
  )
  const consentNote = (
    <p className="m-0 flex items-start gap-2 text-[13px] text-muted">
      <Icon name="ShieldCheck" size={15} className="mt-0.5 flex-shrink-0 text-blue-ink" />
      {t('A send to a segment reaches only customers with marketing consent on that channel; the send dialog shows how many that is before you confirm.')}
    </p>
  )

  if (isMobile) {
    return (
      <>
        {sendModal}
        <CampaignFormModal open={creating} onClose={() => setCreating(false)} />
        {header}
        {consentNote}
        <StatRow stats={[
          { label: 'Reach', value: totals.reach.toLocaleString('en-US'), caption: 'Recipients', highlight: true },
          { label: 'Conversions', value: totals.conversions, caption: 'Booked' },
        ]} />
        <DataTable
          caption="Marketing campaigns"
          columns={columns}
          rows={campaigns}
          rowKey={(c) => c.name}
          loading={isLoading}
          mobileCard={(c) => (
            <>
              <MobileCardHeader title={t(c.name)} trailing={<Tone value={c.status} palette={STATUS_TONE} />} />
              <MobileCardRow label={t('Reach')}>{c.reach.toLocaleString('en-US')}</MobileCardRow>
              <MobileCardRow label={t('Conversions')}>{c.conversions}</MobileCardRow>
              <MobileCardRow label={t('Spent')}>
                <Money sar={parseSar(c.spent)} className="font-semibold text-heading" />
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Megaphone" title={t('No campaigns yet')} />}
        />
      </>
    )
  }

  return (
    <>
      {header}
      <CampaignFormModal open={creating} onClose={() => setCreating(false)} />
      {sendModal}
      {consentNote}
      <StatRow
        stats={[
          { label: 'Reach', value: totals.reach.toLocaleString('en-US'), caption: 'Recipients', highlight: true },
          {
            label: 'Open Rate',
            value: totals.reach ? `${Math.round((totals.opens / totals.reach) * 100)}%` : '0%',
            caption: 'Opened / reached',
            tone: 'info',
          },
          {
            label: 'Click Rate',
            value: totals.opens ? `${Math.round((totals.clicks / totals.opens) * 100)}%` : '0%',
            caption: 'Clicked / opened',
            tone: 'info',
          },
          { label: 'Conversions', value: totals.conversions, caption: 'Booked' },
        ]}
      />
      <DataTable
        caption="Marketing campaigns"
        columns={columns}
        rows={campaigns}
        rowKey={(c) => c.name}
        loading={isLoading}
        mobileCard={(c) => (
          <>
            <MobileCardHeader title={t(c.name)} trailing={<Tone value={c.status} palette={STATUS_TONE} />} />
            <MobileCardRow label={t('Reach')}>{c.reach.toLocaleString('en-US')}</MobileCardRow>
            <MobileCardRow label={t('Conversions')}>{c.conversions}</MobileCardRow>
            <MobileCardRow label={t('Spent')}>
              <Money sar={parseSar(c.spent)} className="font-semibold text-heading" />
            </MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Megaphone" title={t('No campaigns yet')} />}
      />
    </>
  )
}

export function EmailMarketing() {
  const isMobile = useIsMobile()
  return <div className={isMobile ? 'flex flex-col gap-3' : undefined}><Campaigns channel="email" /></div>
}
export function SMSCampaigns() {
  const isMobile = useIsMobile()
  return <div className={isMobile ? 'flex flex-col gap-3' : undefined}><Campaigns channel="sms" /></div>
}
export function WhatsAppCampaigns() {
  const isMobile = useIsMobile()
  return <div className={isMobile ? 'flex flex-col gap-3' : undefined}><Campaigns channel="whatsapp" /></div>
}

// ── Segments ────────────────────────────────────────────────────────────────
type Segment = RowOf<'segments'>

/** With the API, segments are real: structured criteria the server evaluates
 *  against the organization's customers (V5-SEG). Without it, the read-only
 *  fixture list below is all there is. */
export function CustomerSegments() {
  return segmentsApi ? <CustomerSegmentsLive /> : <LegacyCustomerSegments />
}

function LegacyCustomerSegments() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: segments = [], isLoading, isError, error, refetch } = useCollection('segments')
  const [creating, setCreating] = useState(false)
  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<Segment>[] = [
    { header: 'Name', cell: (s) => t(s.name) },
    { header: 'Customers', cell: (s) => s.count },
    { header: 'Rules', cell: (s) => <span className="font-mono text-xs text-muted">{t(s.rules)}</span> },
    { header: 'Last Updated', cell: (s) => s.lastUpdated },
  ]

  const header = (
    <PageHeader
      title="Customer Segments"
      titleEn="Customer Segments"
      subtitle="CRM"
      primaryAction={
        can('crm', 'c') ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={16} />
            {t('New Segment')}
          </Button>
        ) : null
      }
    />
  )

  if (isMobile) {
    return (
      <>
        {header}
        <SegmentFormModal open={creating} onClose={() => setCreating(false)} />
        <DataTable
          caption="Customer segments"
          columns={columns}
          rows={segments}
          rowKey={(s) => s.name}
          loading={isLoading}
          mobileCard={(s) => (
            <>
              <MobileCardHeader title={t(s.name)} />
              <MobileCardRow label={t('Customers')}>{s.count}</MobileCardRow>
              <MobileCardRow label={t('Rules')}>
                <span className="font-mono text-xs">{t(s.rules)}</span>
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Users" title={t('No segments defined')} />}
        />
      </>
    )
  }

  return (
    <>
      {header}
      <SegmentFormModal open={creating} onClose={() => setCreating(false)} />
      <DataTable
        caption="Customer segments"
        columns={columns}
        rows={segments}
        rowKey={(s) => s.name}
        loading={isLoading}
        mobileCard={(s) => (
          <>
            <MobileCardHeader title={t(s.name)} />
            <MobileCardRow label={t('Customers')}>{s.count}</MobileCardRow>
            <MobileCardRow label={t('Rules')}>
              <span className="font-mono text-xs">{t(s.rules)}</span>
            </MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Users" title={t('No segments defined')} />}
      />
    </>
  )
}
