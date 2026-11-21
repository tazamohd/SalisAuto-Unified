import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import type { StatusTone } from '@/components/ui/StatusChip'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { RepositoryError } from '@/data/repository'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import type {
  CrAnnouncementRow,
  CrAudienceKey,
  CrComms,
  CrCommsAction,
  CrCommsChannel,
  CrComponentKey,
} from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useControlRoomComms, useTicketsGroupActions } from './data'
import { CrActionRow, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrText, useCrTicketsText } from './text'

type CommsTab = 'announcements' | 'status' | 'team' | 'templates'

const TABS: readonly CommsTab[] = ['announcements', 'status', 'team', 'templates']

/** The channel sets the announcement drawer offers, in the design's order. */
const CHANNEL_SETS: readonly (readonly CrCommsChannel[])[] = [['in_app', 'whatsapp'], ['in_app'], ['email']]

const numbers = (n: number) => n.toLocaleString('en-US')

/** «مركز التواصل» — the communication centre (CRComms.Web / .iOS): one-to-many
 *  messages from the platform team. Announcements to tenants, the public
 *  status page, the internal team's channels and the shift handover, and the
 *  reply templates the support team uses. One-to-one conversations live in
 *  the tickets.
 *
 *  Each line's action becomes its outcome in place with Undo on the toast;
 *  «إعلان جديد» opens the drawer. Nothing here sends a message to anyone:
 *  the demo store records the announcement and its state, and a live build
 *  shows "not served" until the platform API delivers announcements through
 *  its messaging port. */
export function CRComms() {
  const { t } = usePreferences()
  const comms = useControlRoomComms()

  if (comms.isPending) {
    return (
      <>
        <CommsHeader />
        <Card className="p-6">
          <Loading label={t('Reading the communication centre…')} />
        </Card>
      </>
    )
  }

  if (comms.isError) {
    return (
      <>
        <CommsHeader />
        <Card className="p-4">
          {isNotServed(comms.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve the communication centre yet')}
              description={t('Announcements, the status page and the team channels are read from the platform API. Nothing is shown here rather than invented messages.')}
            />
          ) : (
            <ErrorState title={t('Could not read the communication centre')} onRetry={() => void comms.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <CommsBody data={comms.data} />
}

function CommsHeader({ action }: { action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Communication centre')}
      titleEn="Communication centre"
      subtitle={t('Announcements, the status page and the internal team · one-to-one conversations live in tickets')}
      primaryAction={action}
    />
  )
}

interface CommsLine extends Omit<CrActionRowProps, 'action' | 'outcome'> {
  key: string
  action?: { label: string; run: CrCommsAction; result: string }
}

function CommsBody({ data }: { data: CrComms }) {
  const { t, language } = usePreferences()
  const text = useCrText()
  const words = useCrTicketsText()
  const say = useUndoToast()
  const { commsAct, setChannel } = useTicketsGroupActions()
  const [tab, setTab] = useState<CommsTab>('announcements')
  const [drawerOpen, setDrawerOpen] = useState(false)
  /** Outcomes of the actions taken this session, by line. */
  const [done, setDone] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)

  /* An announcement invents a record; only the demo store takes one. */
  const canAnnounce = controlRoomApi.mode === 'demo'
  const when = (iso: string) => formatDate(iso, language, { weekday: 'long', hour: 'numeric', minute: '2-digit' })
  const staffFirst = (id: string) => {
    const member = data.staff.find((s) => s.id === id)
    return member ? text.firstName(member) : ''
  }
  const audienceCount = (key: CrAudienceKey) => data.audiences.find((a) => a.key === key)?.tenants ?? 0
  const channelsLabel = (channels: readonly CrCommsChannel[]) => channels.map(words.commsChannelShort).join(' + ')

  const announcementLine = (a: CrAnnouncementRow): CommsLine => {
    const tone: Record<CrAnnouncementRow['status'], StatusTone> = { draft: 'neutral', scheduled: 'progress', queued: 'progress', active: 'done' }
    const timing =
      a.status === 'draft'
        ? a.proposedAt
          ? fill(t('proposed for {when}'), { when: when(a.proposedAt) })
          : null
        : a.status === 'active'
          ? t('Running')
          : a.sendAt
            ? when(a.sendAt)
            : null
    return {
      key: a.id,
      title: a.title,
      subtitle: [`${words.audience(a.audience)} · ${numbers(audienceCount(a.audience))}`, channelsLabel(a.channels), timing].filter(Boolean).join(' · '),
      chip: { label: words.announcementStatus(a.status), tone: tone[a.status] },
      action:
        a.status === 'draft'
          ? {
              label: t('Schedule'),
              run: { kind: 'schedule', announcementId: a.id },
              result: a.proposedAt ? fill(t('Scheduled · {when}'), { when: when(a.proposedAt) }) : t('Scheduled'),
            }
          : undefined,
    }
  }

  /** The status page writes the public, long form of each component's name. */
  const statusPageName = (key: CrComponentKey): string => {
    switch (key) {
      case 'apps':
        return t('Apps and websites')
      case 'zatca':
        return t('ZATCA link (Fatoora)')
      case 'whatsapp':
        return t('WhatsApp and messages')
      case 'payments':
        return t('Payments')
    }
  }

  const statusLines: CommsLine[] = data.components.map((c) => {
    const affected = c.status !== 'operational'
    return {
      key: `status:${c.key}`,
      title: statusPageName(c.key),
      subtitle: affected
        ? [text.componentState(c), data.statusPage.lastPublishedAt ? fill(t('last update {time}'), { time: text.clock(data.statusPage.lastPublishedAt) }) : null]
            .filter(Boolean)
            .join(' · ')
        : c.key === 'payments'
          ? t('mada · Apple Pay · transfer')
          : c.uptimePct !== null
            ? fill(t('Last 90 days {pct}%'), { pct: c.uptimePct })
            : t('Operational'),
      chip: affected ? { label: t('Affected'), tone: 'hot' } : { label: t('Operational'), tone: 'progress' },
      action: affected
        ? {
            label: t('Publish update'),
            run: { kind: 'publish_status', component: c.key },
            result: fill(t('Status page updated · {count} subscribers'), { count: numbers(data.statusPage.subscribers) }),
          }
        : undefined,
    }
  })

  const handoverTo = staffFirst(data.handover.toId)
  const teamLines: CommsLine[] = [
    ...data.team.map(
      (c): CommsLine => ({
        key: `team:${c.key}`,
        title: words.teamChannel(c.key),
        subtitle: [`${staffFirst(c.lastAuthorId)}: ${c.lastMessage}`, c.unread ? fill(t('{count} new'), { count: c.unread }) : null].filter(Boolean).join(' · '),
        value: c.unread ? String(c.unread) : undefined,
        action: c.unread ? { label: t('Open the channel'), run: { kind: 'mark_read', channel: c.key }, result: t('Channel opened') } : undefined,
      }),
    ),
    {
      key: 'handover',
      title: fill(t('Shift handover {time}'), { time: text.clock(data.handover.at) }),
      subtitle: fill(t('Automatic summary: {incidents} open incident · {tickets} P2 tickets · {deploys} deployment tonight'), {
        incidents: data.handover.incidents,
        tickets: data.handover.p2Tickets,
        deploys: data.handover.deploysTonight,
      }),
      chip: data.handover.sentAt ? { label: t('Sent'), tone: 'done' } : { label: t('Ready'), tone: 'progress' },
      action: data.handover.sentAt
        ? undefined
        : { label: fill(t('Send to {name}'), { name: handoverTo }), run: { kind: 'send_handover' }, result: fill(t('Handover sent to {name}'), { name: handoverTo }) },
    },
  ]

  const templateLines: CommsLine[] = data.templates.map((key) => {
    const label = words.replyTemplate(key)
    return { key: `template:${key}`, title: label.title, subtitle: label.caption }
  })

  const lines: Record<CommsTab, CommsLine[]> = {
    announcements: data.announcements.map(announcementLine),
    status: statusLines,
    team: teamLines,
    templates: templateLines,
  }
  const tabLabel = (key: CommsTab) =>
    key === 'announcements' ? t('Announcements') : key === 'status' ? t('Status page') : key === 'team' ? t('Internal team') : t('Templates')

  const run = async (line: CommsLine) => {
    if (!line.action) return
    const { run: action, result } = line.action
    setBusy(line.key)
    try {
      const undone = await commsAct.mutateAsync(action)
      setDone((d) => ({ ...d, [line.key]: result }))
      say(`${line.title} · ${result}`, async () => {
        await undone.undo()
        setDone((d) => {
          const next = { ...d }
          delete next[line.key]
          return next
        })
      })
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const flipChannel = async (key: CrCommsChannel, enabled: boolean) => {
    try {
      const undone = await setChannel.mutateAsync({ key, enabled })
      say(`${words.commsChannel(key)} · ${enabled ? t('On') : t('Off')}`, undone.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const newAnnouncement = canAnnounce ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="Plus" size={18} />
      {t('New announcement')}
    </Button>
  ) : undefined

  return (
    <>
      <CommsHeader action={newAnnouncement ? <span className="hidden desktop:inline-flex">{newAnnouncement}</span> : undefined} />

      <Tabs variant="pill" value={tab} onChange={(id) => setTab(id as CommsTab)} className="flex flex-col gap-4 desktop:gap-5">
        <TabList label={t('View')}>
          {TABS.map((key) => (
            <Tab key={key} id={key}>
              {tabLabel(key)}
            </Tab>
          ))}
        </TabList>

        <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
            {TABS.map((key) => (
              <TabPanel key={key} id={key}>
                <CrPanel title={t('Communication centre')}>
                  {lines[key].length ? (
                    lines[key].map(({ key: lineKey, action, ...row }) => (
                      <CrActionRow
                        key={lineKey}
                        {...row}
                        outcome={done[lineKey]}
                        action={action ? { label: action.label, busy: busy === lineKey, onClick: () => void run({ key: lineKey, action, ...row }) } : undefined}
                      />
                    ))
                  ) : (
                    <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
                  )}
                </CrPanel>
              </TabPanel>
            ))}
          </div>

          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
            <CrPanel title={t('Reach')}>
              <CrStatRow label={t('Owners')} value={numbers(data.reach.owners)} mono />
              <CrStatRow label={t('Users')} value={numbers(data.reach.users)} mono />
              <CrStatRow label={t('Status page subscribers')} value={numbers(data.reach.statusSubscribers)} mono />
            </CrPanel>

            <CrPanel title={t('Channels')}>
              {data.channels.map((c) => (
                <div key={c.key} className="flex min-h-14 items-center gap-2.5 border-t border-border">
                  <span className="min-w-0 flex-1 text-sm font-semibold text-heading">{words.commsChannel(c.key)}</span>
                  <Toggle on={c.enabled} label={words.commsChannel(c.key)} onToggle={() => void flipChannel(c.key, !c.enabled)} />
                </div>
              ))}
            </CrPanel>
          </div>
        </div>
      </Tabs>

      {newAnnouncement ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('New announcement')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {canAnnounce ? <AnnouncementDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} data={data} /> : null}
    </>
  )
}

/** «إعلان جديد»: audience, channel, message, now or later. */
function AnnouncementDrawer({ open, onClose, data }: { open: boolean; onClose: () => void; data: CrComms }) {
  const { t, language } = usePreferences()
  const words = useCrTicketsText()
  const say = useUndoToast()
  const { announce } = useTicketsGroupActions()
  const [audience, setAudience] = useState<CrAudienceKey>(data.activeIncident ? 'incident_affected' : 'all')
  const [channelSet, setChannelSet] = useState(0)
  /* During an incident the drawer opens with the recovery update drafted, as
   * the design prepares it; otherwise it starts empty. */
  const [message, setMessage] = useState(() =>
    data.activeIncident ? t('Update: invoice submission to ZATCA is back to normal. All held invoices have been sent.') : '',
  )
  const [later, setLater] = useState(false)
  const [sendAt, setSendAt] = useState('')
  const [error, setError] = useState<string | null>(null)

  const audiences = data.audiences.filter((a) => a.tenants > 0)
  const channels = CHANNEL_SETS[channelSet]
  const channelsLabel = (set: readonly CrCommsChannel[]) => set.map(words.commsChannelShort).join(' + ')

  const reset = () => {
    setMessage('')
    setLater(false)
    setSendAt('')
    setError(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!message.trim()) return setError(t('Write the announcement first.'))
    if (later && !sendAt) return setError(t('Choose when it goes out.'))
    setError(null)
    try {
      const created = await announce.mutateAsync({
        audience,
        channels: [...channels],
        message,
        sendAt: later ? new Date(sendAt).toISOString() : null,
      })
      say(
        later
          ? fill(t('Announcement scheduled for {count} tenants · {when}'), {
              count: numbers(created.tenants),
              when: formatDate(created.announcement.sendAt ?? sendAt, language, { weekday: 'long', hour: 'numeric', minute: '2-digit' }),
            })
          : fill(t('Announcement queued for {count} tenants · {channels}'), { count: numbers(created.tenants), channels: channelsLabel(channels) }),
        created.undo,
      )
      reset()
      onClose()
    } catch (cause) {
      setError(
        cause instanceof RepositoryError && cause.field === 'channels'
          ? t('One of the chosen channels is switched off. Switch it on under Channels, or choose another.')
          : cause instanceof RepositoryError && cause.field === 'sendAt'
            ? t('Choose a time that is still to come.')
            : t('The announcement was not added. Try again.'),
      )
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('New announcement')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <span className="text-[13px] font-semibold text-heading">{t('Audience')}</span>
        <ChipGroup label={t('Audience')}>
          {audiences.map((a) => (
            <Chip key={a.key} label={`${words.audience(a.key)} · ${numbers(a.tenants)}`} selected={audience === a.key} onToggle={() => setAudience(a.key)} />
          ))}
        </ChipGroup>

        <span className="text-[13px] font-semibold text-heading">{t('Channel')}</span>
        <ChipGroup label={t('Channel')}>
          {CHANNEL_SETS.map((set, index) => (
            <Chip key={set.join('+')} label={channelsLabel(set)} selected={channelSet === index} onToggle={() => setChannelSet(index)} />
          ))}
        </ChipGroup>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('The message')}</span>
          <Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} invalid={error !== null && !message.trim()} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Sending')}</span>
        <ChipGroup label={t('Sending')}>
          <Chip label={t('Now')} selected={!later} onToggle={() => setLater(false)} />
          <Chip label={t('Schedule')} selected={later} onToggle={() => setLater(true)} />
        </ChipGroup>

        {later ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-heading">{t('Goes out at')}</span>
            <Input type="datetime-local" value={sendAt} onChange={(e) => setSendAt(e.target.value)} />
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={announce.isPending} className="mt-2 w-full">
          {later ? t('Schedule') : t('Send')}
        </Button>
      </form>
    </Drawer>
  )
}
