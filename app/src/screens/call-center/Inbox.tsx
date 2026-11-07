import { useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { PlateTag } from '@/components/ui/PlateTag'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { cn } from '@/lib/cn'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useEntity, usePagedCollection } from '@/data/useCollection'
import {
  callCenterApi,
  chatApi,
  RepositoryError,
  type CallLogFollowUps,
  type CallLogRow,
  type ChatThreadDetail,
  type ChatThreadList,
} from '@/data/repository'
import { portalInboxApi, type StaffPortalMessage, type StaffPortalMessageList } from '@/data/repository/apis-inbox'
import { CALL_DIRECTION_LABEL, CALL_DISPOSITION_LABEL, CALL_STATUS_LABEL, localIsoDate } from './call-log'

/* Inbox (Workshop Flow · Inbox.dc.html) — one desk over the conversations the
 * platform already stores, nothing more:
 *
 *   - **chat**   `chat_threads` / `chat_messages` (`server/src/routes/chat.ts`),
 *                gated on `callcenter`. The reply composer writes here.
 *   - **portal** the customer-portal thread (`portal_messages`,
 *                `GET/POST /crm/portal-messages`), gated on `crm`. Grouped one
 *                conversation per customer, the way the portal shows it.
 *   - **call**   `callLogs`, newest first, and the follow-up queue
 *                (`GET /call-center/follow-ups`). A call is a record, not a
 *                thread: it has no composer.
 *
 * WhatsApp and SMS have no inbound store — the messaging transport only sends
 * (`server/src/integrations/messaging.ts`) and the Unifonic webhook only moves
 * delivery states — so those channels get no chip and no row. The screen says
 * so; docs/messaging/inbox-open-questions.md holds what is still undecided.
 *
 * A channel the role cannot read is left out rather than shown failing, and
 * one the server refuses (403) says the role cannot read it. The mobile
 * layout is two screens: `/inbox` is the list, `/inbox/<conversation>` the
 * thread, so the app bar's back arrow returns to the list.
 */

/** No push channel exists; conversations are re-read on this interval. */
const POLL_MS = 15_000
const INBOX_ROUTE = '/inbox'
const KEYS = {
  chat: ['inbox', 'chat'] as const,
  portal: ['inbox', 'portal'] as const,
  followUps: ['inbox', 'follow-ups'] as const,
}

type Channel = 'chat' | 'portal' | 'call'
type ChannelFilter = 'all' | Channel

interface Conversation {
  key: string
  channel: Channel
  customerId: string | null
  customerName: string
  preview: string
  at: string | null
  status: { tone: StatusTone; label: string }
  /** A job card the record itself names — never one inferred from a name. */
  jobCode: string | null
}

const CHANNEL_ICON: Record<Channel, string> = { chat: 'MessageSquare', portal: 'Globe', call: 'Phone' }
const CHANNEL_LABEL: Record<Channel, string> = { chat: 'Chat', portal: 'Portal', call: 'Call' }
const CHANNEL_FAILURE: Record<Channel, string> = {
  chat: 'Could not read chat conversations',
  portal: 'Could not read portal messages',
  call: 'Could not read logged calls',
}

/** Stages and statuses after which a job card is off the floor. */
const CLOSED_STAGES = new Set(['invoiced', 'closed', 'delivered', 'cancelled'])
const CLOSED_STATUSES = new Set(['delivered', 'cancelled', 'completed'])

const CALL_TONE: Record<CallLogRow['status'], StatusTone> = {
  logged: 'neutral',
  follow_up_required: 'attention',
  resolved: 'done',
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

function isForbidden(cause: unknown): boolean {
  return cause instanceof RepositoryError && cause.code === 'forbidden'
}

function encodeKey(channel: Channel, id: string): string {
  return `${channel}:${id}`
}

function decodeKey(pathname: string): { channel: Channel; id: string; key: string } | null {
  if (!pathname.startsWith(`${INBOX_ROUTE}/`)) return null
  const key = decodeURIComponent(pathname.slice(INBOX_ROUTE.length + 1))
  const split = key.indexOf(':')
  if (split < 1) return null
  const channel = key.slice(0, split)
  if (channel !== 'chat' && channel !== 'portal' && channel !== 'call') return null
  return { channel, id: key.slice(split + 1), key }
}

function newestFirst(a: Conversation, b: Conversation): number {
  return (b.at ?? '').localeCompare(a.at ?? '')
}

/** Portal messages arrive flat, newest first; the portal shows one thread per
 *  customer, so the Inbox does too. The newest message decides the preview and
 *  whether the customer is waiting on us. */
function portalConversations(list: StaffPortalMessageList | undefined): Conversation[] {
  const byCustomer = new Map<string, StaffPortalMessage>()
  for (const message of list?.messages ?? []) {
    if (!byCustomer.has(message.customerId)) byCustomer.set(message.customerId, message)
  }
  return [...byCustomer.values()].map((latest) => ({
    key: encodeKey('portal', latest.customerId),
    channel: 'portal',
    customerId: latest.customerId,
    customerName: latest.customerName ?? '—',
    preview: latest.body,
    at: latest.createdAt,
    status:
      latest.authorKind === 'customer'
        ? { tone: 'attention', label: 'Awaiting reply' }
        : { tone: 'neutral', label: 'Replied' },
    jobCode: latest.jobCode,
  }))
}

export function Inbox() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { can } = useSession()
  const [filter, setFilter] = useState<ChannelFilter>('all')

  const canChat = can('callcenter', 'v')
  const canPortal = can('crm', 'v')

  const chat = useQuery<ChatThreadList>({
    queryKey: KEYS.chat,
    queryFn: () => chatApi!.threads(),
    enabled: chatApi !== null && canChat,
    refetchInterval: POLL_MS,
  })
  const portal = useQuery<StaffPortalMessageList>({
    queryKey: KEYS.portal,
    queryFn: () => portalInboxApi!.messages(),
    enabled: portalInboxApi !== null && canPortal,
    refetchInterval: POLL_MS,
    retry: (count, error) => !isForbidden(error) && count < 2,
  })
  const calls = usePagedCollection('callLogs', { pageSize: 25, sort: 'startedAt:desc' }, { enabled: canChat })

  const conversations = useMemo(() => {
    const out: Conversation[] = []
    for (const row of chat.data?.rows ?? []) {
      out.push({
        key: encodeKey('chat', row.id),
        channel: 'chat',
        customerId: row.customerId,
        customerName: row.customerName ?? '—',
        preview: row.subject,
        at: row.lastMessageAt ?? row.createdAt,
        status: row.status === 'open' ? { tone: 'progress', label: 'Open' } : { tone: 'neutral', label: 'Closed' },
        jobCode: null,
      })
    }
    out.push(...portalConversations(portal.data))
    for (const row of calls.data?.rows ?? []) {
      if (!row._id) continue
      out.push({
        key: encodeKey('call', row._id),
        channel: 'call',
        customerId: row.customerId,
        customerName: row.customerName || row.phone,
        preview: row.notes || t(CALL_DISPOSITION_LABEL[row.disposition] ?? 'Other'),
        at: row.startedAt,
        status: { tone: CALL_TONE[row.status] ?? 'neutral', label: CALL_STATUS_LABEL[row.status] ?? row.status },
        jobCode: row.jobCode || null,
      })
    }
    return out.sort(newestFirst)
  }, [chat.data, portal.data, calls.data, t])

  const counts: Record<Channel, number> = { chat: 0, portal: 0, call: 0 }
  for (const conversation of conversations) counts[conversation.channel] += 1
  const visible = filter === 'all' ? conversations : conversations.filter((c) => c.channel === filter)

  const selected = decodeKey(pathname)
  const current = selected ? conversations.find((c) => c.key === selected.key) : undefined
  const open = (key: string) => navigate(`${INBOX_ROUTE}/${encodeURIComponent(key)}`)

  const position = selected ? conversations.findIndex((c) => c.key === selected.key) : -1
  useMobileAppBar({
    title: selected && isMobile ? current?.customerName ?? t('Conversation') : undefined,
    caption:
      selected && isMobile
        ? position >= 0
          ? `${t(CHANNEL_LABEL[selected.channel])} · ${t('Conversation')} ${position + 1} ${t('of')} ${conversations.length}`
          : t(CHANNEL_LABEL[selected.channel])
        : undefined,
  })

  const channels: { id: ChannelFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'All', count: conversations.length },
  ]
  if (canChat) channels.push({ id: 'chat', label: 'Chat', count: counts.chat })
  if (canPortal) channels.push({ id: 'portal', label: 'Portal', count: counts.portal })
  if (canChat) channels.push({ id: 'call', label: 'Calls', count: counts.call })

  const noLiveSource = chatApi === null && portalInboxApi === null && callCenterApi === null
  const waiting = conversations.filter((c) => c.status.tone === 'attention').length

  const header = (
    <PageHeader
      title="Inbox"
      titleEn="Inbox"
      breadcrumb={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Inbox' }]}
      subtitle={
        <>
          {t('Chat, the customer portal and calls in one place')} ·{' '}
          <span dir="ltr" className="font-mono">{conversations.length}</span> {t('conversations')} ·{' '}
          <span dir="ltr" className="font-mono">{waiting}</span> {t('waiting on us')}
        </>
      }
    />
  )

  const list = (
    <ConversationList
      conversations={visible}
      selectedKey={selected?.key}
      onOpen={open}
      loading={chat.isLoading || portal.isLoading || calls.isLoading}
      noLiveSource={noLiveSource}
      failures={[
        chat.error ? { channel: 'chat' as const, error: chat.error, retry: () => void chat.refetch() } : null,
        portal.error && !isForbidden(portal.error)
          ? { channel: 'portal' as const, error: portal.error, retry: () => void portal.refetch() }
          : null,
        calls.error ? { channel: 'call' as const, error: calls.error, retry: () => void calls.refetch() } : null,
      ].filter((f): f is NonNullable<typeof f> => f !== null)}
      portalRefused={isForbidden(portal.error)}
    />
  )

  const thread = selected ? (
    <ThreadPane selected={selected} conversation={current} callRow={calls.data?.rows.find((r) => r._id === selected.id)} />
  ) : (
    <Card padded className="flex min-h-[320px] items-center justify-center">
      <EmptyState icon="MessagesSquare" title="Choose a conversation" description="Its messages and the customer's car appear here." />
    </Card>
  )

  const aside = selected ? (
    <CustomerAside
      customerId={current?.customerId ?? (selected.channel === 'portal' ? selected.id : null)}
      customerName={current?.customerName ?? ''}
      jobCode={current?.jobCode ?? null}
    />
  ) : null

  if (isMobile) {
    return (
      <div className="flex flex-col gap-3">
        {selected ? (
          <>
            {thread}
            {aside}
          </>
        ) : (
          <>
            {header}
            <InboundNote />
            <FilterChips label="Channel" options={channels} value={filter} onChange={(id) => setFilter(id as ChannelFilter)} />
            {list}
            <FollowUps />
          </>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips label="Channel" options={channels} value={filter} onChange={(id) => setFilter(id as ChannelFilter)} />
        {selected ? (
          <Link
            to={INBOX_ROUTE}
            className="inline-flex h-11 items-center gap-1.5 rounded px-3 text-sm font-semibold text-link hover:bg-blue-tint focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          >
            <Icon name={rtl ? 'ArrowRight' : 'ArrowLeft'} size={16} />
            {t('All conversations')}
          </Link>
        ) : null}
      </div>
      <InboundNote />
      {/* Inbox.dc.html: the thread leads; the side column holds the context
          card above the conversation list. */}
      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_520px]">{thread}</div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          {aside}
          {list}
        </div>
      </div>
      <FollowUps />
    </div>
  )
}

/** What the Inbox cannot show, said once at the top rather than left for the
 *  user to discover by looking for a WhatsApp message that never arrives. */
function InboundNote() {
  const { t } = usePreferences()
  return (
    <p className="m-0 flex items-start gap-2 rounded-lg border border-border bg-chip px-4 py-3 text-[13px] leading-5 text-body">
      <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-blue-ink" />
      <span>
        {t(
          'Customer replies by WhatsApp or SMS are not received by this system yet, so those channels do not appear here. Conversations refresh every 15 seconds.',
        )}
      </span>
    </p>
  )
}

function ChannelChip({ channel }: { channel: Channel }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone="neutral" icon={<Icon name={CHANNEL_ICON[channel]} size={12} />}>
      {t(CHANNEL_LABEL[channel])}
    </StatusChip>
  )
}

function When({ at }: { at: string | null }) {
  const { language } = usePreferences()
  if (!at) return null
  return (
    <span dir="ltr" className="whitespace-nowrap font-mono text-xs text-muted">
      {formatDate(at, language, DATE_TIME)}
    </span>
  )
}

function ConversationList({
  conversations,
  selectedKey,
  onOpen,
  loading,
  noLiveSource,
  failures,
  portalRefused,
}: {
  conversations: readonly Conversation[]
  selectedKey: string | undefined
  onOpen: (key: string) => void
  loading: boolean
  noLiveSource: boolean
  failures: readonly { channel: Channel; error: unknown; retry: () => void }[]
  portalRefused: boolean
}) {
  const { t } = usePreferences()
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-4 py-3">
        <Bilingual en="Conversations" as="h2" className="m-0 text-heading" />
      </div>
      {failures.map((failure) => (
        <div key={failure.channel} className="border-b border-border">
          <ErrorState
            title={t(CHANNEL_FAILURE[failure.channel])}
            description={messageOf(failure.error)}
            onRetry={failure.retry}
          />
        </div>
      ))}
      {portalRefused ? (
        <p className="m-0 border-b border-border px-4 py-3 text-xs text-muted">
          {t('Portal messages are read with the CRM permission, which your role does not hold.')}
        </p>
      ) : null}
      {loading ? (
        <Loading label="Reading conversations…" rows={4} />
      ) : conversations.length === 0 ? (
        noLiveSource ? (
          <EmptyState
            icon="Inbox"
            title="The inbox reads from the live API"
            description="Conversations are stored on the server with their real authors. This build has no API, so none is shown rather than an invented one."
          />
        ) : (
          <EmptyState icon="Inbox" title="No conversations yet" description="Chats, portal messages and logged calls appear here." />
        )
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {conversations.map((conversation) => {
            const active = conversation.key === selectedKey
            return (
              <li key={conversation.key} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  onClick={() => onOpen(conversation.key)}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'flex min-h-[64px] w-full flex-col gap-1 border-0 bg-transparent px-4 py-3 text-start',
                    'transition-colors duration-200 hover:bg-row-hover',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-salis-blue',
                    active && 'bg-blue-tint hover:bg-blue-tint',
                  )}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-heading">{conversation.customerName}</span>
                    <When at={conversation.at} />
                  </span>
                  <span className="block w-full truncate text-[13px] text-muted">{conversation.preview}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <ChannelChip channel={conversation.channel} />
                    <StatusChip tone={conversation.status.tone}>{t(conversation.status.label)}</StatusChip>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function ThreadPane({
  selected,
  conversation,
  callRow,
}: {
  selected: { channel: Channel; id: string }
  conversation: Conversation | undefined
  callRow: CallLogRow | undefined
}) {
  if (selected.channel === 'chat') return <ChatThread threadId={selected.id} />
  if (selected.channel === 'portal') return <PortalThread customerId={selected.id} customerName={conversation?.customerName ?? ''} />
  return <CallRecord row={callRow} />
}

function ThreadShell({
  title,
  channel,
  status,
  actions,
  children,
  composer,
}: {
  title: string
  channel: Channel
  status?: ReactNode
  actions?: ReactNode
  children: ReactNode
  composer?: ReactNode
}) {
  return (
    <Card className="flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="m-0 truncate font-display text-xl font-bold leading-7 text-heading">{title}</h2>
          <span className="flex flex-wrap items-center gap-1.5">
            <ChannelChip channel={channel} />
            {status}
          </span>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className="px-5 py-4">{children}</div>
      {composer ? <div className="border-t border-border px-5 py-4">{composer}</div> : null}
    </Card>
  )
}

function MessageList({
  messages,
}: {
  messages: readonly { id: string; mine: boolean; author: string; body: string; at: string | null }[]
}) {
  const { t } = usePreferences()
  if (messages.length === 0) {
    return <p className="m-0 text-sm text-muted">{t('No messages in this conversation yet.')}</p>
  }
  return (
    <ol
      role="log"
      aria-label={t('Messages')}
      className="m-0 flex max-h-[480px] min-h-[260px] list-none flex-col gap-2 overflow-y-auto rounded-lg bg-page p-3"
    >
      {messages.map((message) => (
        <li
          key={message.id}
          className={cn(
            'flex max-w-[78%] flex-col gap-1 rounded-lg border px-3 py-2.5',
            message.mine ? 'self-end border-blue-tint-border bg-blue-tint' : 'self-start border-border bg-card',
          )}
        >
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span className={cn('text-[13px] font-semibold', message.mine ? 'text-blue-ink' : 'text-heading')}>
              {message.author}
            </span>
            <When at={message.at} />
          </span>
          <p className="m-0 whitespace-pre-wrap text-[15px] leading-6 text-body">{message.body}</p>
        </li>
      ))}
    </ol>
  )
}

/** The reply box. Send is blue-filled as Inbox.dc.html draws it: a reply is
 *  routine work, and the Inbox keeps orange for the unread/awaiting marks. */
function Composer({
  onSend,
  disabledReason,
}: {
  onSend: (body: string) => Promise<boolean>
  disabledReason: string | null
}) {
  const { t } = usePreferences()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  if (disabledReason) {
    return <p className="m-0 text-[13px] text-muted">{t(disabledReason)}</p>
  }
  const send = async () => {
    setBusy(true)
    const ok = await onSend(body.trim())
    setBusy(false)
    if (ok) setBody('')
  }
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="inbox-reply" className="text-sm font-semibold text-heading">
        <Bilingual en="Message" inline />
      </label>
      <div className="flex items-end gap-2">
        <Textarea
          id="inbox-reply"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          maxLength={4000}
          placeholder={t('Write a reply…')}
          className="min-w-0 flex-1"
        />
        <Button
          variant="secondary"
          loading={busy}
          disabled={!body.trim()}
          onClick={() => void send()}
          className="h-12 border-salis-blue bg-salis-blue text-white hover:border-salis-blue hover:bg-salis-blue hover:brightness-[.96] disabled:border-border disabled:bg-chip disabled:text-muted"
        >
          <Icon name="Send" size={16} className="rtl:-scale-x-100" />
          {t('Send reply')}
        </Button>
      </div>
    </div>
  )
}

function useWrite() {
  const { t } = usePreferences()
  const toast = useToast()
  return async (work: () => Promise<unknown>, after: () => void, done?: string) => {
    try {
      await work()
      after()
      if (done) toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({ title: t('That did not go through'), description: messageOf(cause), error: true })
      return false
    }
  }
}

function ChatThread({ threadId }: { threadId: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const write = useWrite()
  const [busy, setBusy] = useState(false)
  const thread = useQuery<ChatThreadDetail>({
    queryKey: ['inbox', 'chat-thread', threadId],
    queryFn: () => chatApi!.thread(threadId),
    enabled: chatApi !== null,
    refetchInterval: POLL_MS,
  })
  const refresh = () => void client.invalidateQueries({ queryKey: ['inbox'] })

  if (chatApi === null) {
    return (
      <Card padded>
        <EmptyState icon="MessageSquare" title="Chat needs the live API" description="This build has no API, so no conversation is shown." />
      </Card>
    )
  }
  if (thread.isLoading) return <Card><Loading label="Reading the conversation…" rows={3} /></Card>
  if (thread.error || !thread.data) {
    return (
      <Card>
        <ErrorState title={t('Could not read the conversation')} description={thread.error ? messageOf(thread.error) : undefined} onRetry={() => void thread.refetch()} />
      </Card>
    )
  }
  const view = thread.data
  const toggle = async () => {
    setBusy(true)
    await write(() => chatApi!.setStatus(view.id, view.status === 'open' ? 'closed' : 'open'), refresh)
    setBusy(false)
  }
  return (
    <ThreadShell
      title={view.customerName ?? '—'}
      channel="chat"
      status={
        <>
          <StatusChip tone={view.status === 'open' ? 'progress' : 'neutral'}>{t(view.status === 'open' ? 'Open' : 'Closed')}</StatusChip>
          <span className="text-[13px] text-muted">{view.subject}</span>
        </>
      }
      actions={
        can('callcenter', 'e') ? (
          <Button variant="secondary" loading={busy} onClick={() => void toggle()}>
            {t(view.status === 'open' ? 'Close conversation' : 'Reopen conversation')}
          </Button>
        ) : null
      }
      composer={
        <Composer
          disabledReason={
            !can('callcenter', 'c')
              ? 'Replying needs the call-centre create permission.'
              : view.status === 'closed'
                ? 'This conversation is closed; reopen it to reply.'
                : null
          }
          onSend={(body) => write(() => chatApi!.reply(view.id, body), refresh, 'Reply sent')}
        />
      }
    >
      <MessageList
        messages={view.messages.map((m) => ({
          id: m.id,
          mine: m.authorRole !== 'customer',
          author: m.authorName,
          body: m.body,
          at: m.createdAt,
        }))}
      />
    </ThreadShell>
  )
}

function PortalThread({ customerId, customerName }: { customerId: string; customerName: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const write = useWrite()
  const thread = useQuery<StaffPortalMessageList>({
    queryKey: ['inbox', 'portal-thread', customerId],
    queryFn: () => portalInboxApi!.messages(customerId),
    enabled: portalInboxApi !== null && can('crm', 'v'),
    refetchInterval: POLL_MS,
  })
  const refresh = () => void client.invalidateQueries({ queryKey: ['inbox'] })

  if (portalInboxApi === null || !can('crm', 'v')) {
    return (
      <Card padded>
        <EmptyState icon="Globe" title="Portal messages are not available" description="They are read from the live API with the CRM permission." />
      </Card>
    )
  }
  if (thread.isLoading) return <Card><Loading label="Reading the conversation…" rows={3} /></Card>
  if (thread.error || !thread.data) {
    return (
      <Card>
        <ErrorState title={t('Could not read the conversation')} description={thread.error ? messageOf(thread.error) : undefined} onRetry={() => void thread.refetch()} />
      </Card>
    )
  }
  const messages = [...thread.data.messages].reverse()
  const latest = thread.data.messages[0]
  const waiting = latest?.authorKind === 'customer'
  return (
    <ThreadShell
      title={latest?.customerName ?? (customerName || '—')}
      channel="portal"
      status={<StatusChip tone={waiting ? 'attention' : 'neutral'}>{t(waiting ? 'Awaiting reply' : 'Replied')}</StatusChip>}
      composer={
        <Composer
          disabledReason={can('crm', 'c') ? null : 'Replying in the portal needs the CRM create permission.'}
          onSend={(body) =>
            write(
              () =>
                portalInboxApi!.reply({
                  body,
                  customerId,
                  ...(latest?.feedbackId ? { feedbackId: latest.feedbackId } : {}),
                  ...(latest?.jobCardId ? { jobCardId: latest.jobCardId } : {}),
                }),
              refresh,
              'Reply sent',
            )
          }
        />
      }
    >
      {thread.data.truncated ? (
        <p className="mb-3 mt-0 text-xs text-muted">{t('Only the newest messages are shown.')}</p>
      ) : null}
      <MessageList
        messages={messages.map((m) => ({
          id: m.id,
          mine: m.authorKind === 'staff',
          author: m.authorName,
          body: m.body,
          at: m.createdAt,
        }))}
      />
    </ThreadShell>
  )
}

function CallRecord({ row }: { row: CallLogRow | undefined }) {
  const { t } = usePreferences()
  if (!row) {
    return (
      <Card padded>
        <EmptyState icon="PhoneOff" title="This call is not in the recent list" description="Open the call log to find older calls." />
        <div className="flex justify-center">
          <Link to="/call-center/logs" className="text-sm font-semibold text-link">
            {t('View call logs')}
          </Link>
        </div>
      </Card>
    )
  }
  const facts: { en: string; value: ReactNode }[] = [
    { en: 'Direction', value: t(CALL_DIRECTION_LABEL[row.direction]) },
    { en: 'Disposition', value: t(CALL_DISPOSITION_LABEL[row.disposition]) },
    { en: 'Phone', value: <span dir="ltr" className="font-mono">{row.phone}</span> },
    { en: 'Started', value: <When at={row.startedAt} /> },
    {
      en: 'Duration',
      value: row.durationSeconds === null ? '—' : <span dir="ltr" className="font-mono">{Math.round(row.durationSeconds / 60)} min</span>,
    },
    { en: 'Agent', value: row.agentName || '—' },
  ]
  if (row.followUpDue) facts.push({ en: 'Follow-up due', value: <span dir="ltr" className="font-mono">{row.followUpDue}</span> })
  return (
    <ThreadShell
      title={row.customerName || row.phone}
      channel="call"
      status={
        <>
          <StatusChip tone={CALL_TONE[row.status]}>{t(CALL_STATUS_LABEL[row.status])}</StatusChip>
          <MonoId id={row.code} />
        </>
      }
      actions={
        <Link
          to="/call-center"
          className="inline-flex h-11 items-center gap-1.5 rounded border border-border bg-card px-4 text-sm font-semibold text-body hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
        >
          <Icon name="PhoneCall" size={16} />
          {t('Log a call')}
        </Link>
      }
    >
      <dl className="m-0 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
        {facts.map((fact) => (
          <div key={fact.en} className="flex flex-col gap-1">
            <dt>
              <Bilingual en={fact.en} size="sm" className="text-muted" />
            </dt>
            <dd className="m-0 text-sm font-semibold text-heading">{fact.value}</dd>
          </div>
        ))}
      </dl>
      {row.notes ? <p className="mb-0 mt-4 whitespace-pre-wrap text-[15px] leading-6 text-body">{row.notes}</p> : null}
    </ThreadShell>
  )
}

interface VehicleLike {
  _id?: string
  plate?: string
  make?: string
  customerId?: string | null
}

interface JobLike {
  _id?: string
  id?: string
  cust?: string
  veh?: string
  stage?: string | null
  st?: string
}

/** Who the customer is and what of theirs is in the workshop. Vehicles are
 *  read by `customerId`, an exact link. A job card is shown when the record
 *  names it; otherwise open cards are found by the customer's name — the jobs
 *  collection carries no customer id — and labelled as a name match for the
 *  advisor to confirm. */
function CustomerAside({
  customerId,
  customerName,
  jobCode,
}: {
  customerId: string | null
  customerName: string
  jobCode: string | null
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const customer = useEntity('customers', customerId ?? undefined)
  const name = customer.data?.name ?? customerName
  const vehicles = useCollection(
    'vehicles',
    { filter: { customerId: customerId ?? '' }, pageSize: 10 },
    { enabled: Boolean(customerId) && can('vehicles', 'v') },
  )
  const jobs = useCollection('jobs', { q: name, pageSize: 20 }, { enabled: !jobCode && Boolean(name) && can('jobcards', 'v') })
  const ownVehicles = ((vehicles.data ?? []) as readonly VehicleLike[]).filter((v) => !v.customerId || v.customerId === customerId)
  const openJobs = ((jobs.data ?? []) as readonly JobLike[]).filter(
    (j) => j.cust === name && !CLOSED_STAGES.has(j.stage ?? '') && !CLOSED_STATUSES.has(j.st ?? ''),
  )

  const phone = customer.data?.phone
  const jobLinks: { code: string; vehicle?: string }[] = jobCode
    ? [{ code: jobCode }]
    : openJobs.slice(0, 3).flatMap((job) => (job.id ? [{ code: job.id, vehicle: job.veh }] : []))

  return (
    <Card padded dense className="flex flex-col gap-3">
      <Bilingual en="Context" as="h2" inline className="m-0 text-base font-bold text-heading" />
      {customerId ? (
        customer.isLoading ? (
          <Loading inline label="Loading…" />
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link
              to={`/customer-detail?name=${encodeURIComponent(name)}`}
              className="flex min-w-0 flex-col gap-0.5 text-body no-underline hover:underline"
            >
              <span className="truncate text-sm font-semibold text-heading">{name || '—'}</span>
              {phone ? (
                <span dir="ltr" className="self-start font-mono text-xs text-muted">
                  {phone}
                </span>
              ) : null}
            </Link>
            {phone ? (
              <a
                href={`tel:${phone.replace(/\s+/g, '')}`}
                className="inline-flex h-11 items-center gap-2 rounded border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
              >
                <Icon name="Phone" size={16} />
                {t('Call')}
              </a>
            ) : null}
          </div>
        )
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('This record is not linked to a customer.')}</p>
      )}

      {jobLinks.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {jobLinks.map((job) => (
            <li key={job.code}>
              <Link
                to={`/job-card-detail?id=${encodeURIComponent(job.code)}`}
                className="flex flex-col gap-0.5 rounded-md bg-blue-tint px-3 py-2.5 text-body no-underline hover:brightness-[.96]"
              >
                <span dir="ltr" className="self-start font-mono text-[13px] font-semibold text-blue-ink">
                  {job.code}
                </span>
                {job.vehicle ? <span className="text-xs">{job.vehicle}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : jobs.isLoading ? (
        <Loading inline label="Loading…" />
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('No open job card found for this customer.')}</p>
      )}
      {!jobCode && jobLinks.length > 0 ? (
        <p className="m-0 text-xs text-muted">{t('Matched by customer name — confirm before acting.')}</p>
      ) : null}

      {customerId ? (
        vehicles.isLoading ? null : vehicles.error ? (
          <p role="alert" className="m-0 text-[13px] text-orange-ink">{t('Could not load the vehicles.')}</p>
        ) : ownVehicles.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('No vehicle on file for this customer.')}</p>
        ) : (
          <ul aria-label={t('Vehicles')} className="m-0 flex list-none flex-col gap-2 p-0">
            {ownVehicles.map((vehicle) => (
              <li key={vehicle._id ?? vehicle.plate} className="flex flex-wrap items-center gap-2">
                {vehicle.plate ? <PlateTag plate={vehicle.plate} /> : null}
                <span className="text-[13px] text-body">{vehicle.make}</span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  )
}

/** Today's follow-up queue from the call log, read-only here: resolving and
 *  rescheduling stay on the Agent Console, which owns the form for them. */
function FollowUps() {
  const { t } = usePreferences()
  const { can } = useSession()
  const [today] = useState(() => localIsoDate())
  const queue = useQuery<CallLogFollowUps, RepositoryError>({
    queryKey: [...KEYS.followUps, today],
    queryFn: () => callCenterApi!.followUps(today),
    enabled: callCenterApi !== null && can('callcenter', 'v'),
  })
  if (!can('callcenter', 'v')) return null

  let body: ReactNode
  if (callCenterApi === null) {
    body = <p className="m-0 text-[13px] text-muted">{t('The follow-up queue is read from the live API. This demo build has none to show.')}</p>
  } else if (queue.isLoading) {
    body = <Loading label="Loading follow-ups…" rows={3} />
  } else if (queue.error || !queue.data) {
    body = (
      <ErrorState
        title={t('Could not load the follow-up queue')}
        description={queue.error?.message}
        onRetry={() => void queue.refetch()}
      />
    )
  } else if (queue.data.rows.length === 0) {
    body = <EmptyState icon="CalendarCheck" title="No follow-ups due today" description="Calls marked as needing a follow-up appear here on the day they are due." />
  } else {
    const data = queue.data
    body = (
      <ul className="m-0 flex list-none flex-col p-0">
        {data.rows.map((row) => {
          const overdue = row.followUpDue !== null && row.followUpDue < data.on
          return (
            <li key={row._id ?? row.code} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-b-0">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold text-heading">{row.customerName || row.phone}</span>
                <span dir="ltr" className="self-start font-mono text-xs text-muted">{row.phone}</span>
              </span>
              <span className="flex items-center gap-2">
                <MonoId id={row.code} />
                <StatusChip tone={overdue ? 'attention' : 'progress'}>{t(overdue ? 'Overdue' : 'Due today')}</StatusChip>
                <span dir="ltr" className="font-mono text-xs text-muted">{row.followUpDue}</span>
              </span>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <Card padded className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Bilingual en="Follow-ups due" as="h2" className="m-0 text-heading" />
        {queue.data ? (
          <span className="text-[13px] text-muted">
            <span dir="ltr" className="font-mono">{queue.data.overdue}</span> {t('overdue')} ·{' '}
            <span dir="ltr" className="font-mono">{queue.data.dueToday}</span> {t('due today')}
          </span>
        ) : null}
      </div>
      {queue.data?.truncated ? (
        <p className="m-0 text-xs text-muted">{t('The oldest follow-ups are listed first and more are due than fit here. The counts above include them all.')}</p>
      ) : null}
      {body}
      <Link to="/call-center" className="self-start text-sm font-semibold text-link">
        {t('Work follow-ups in the Agent Console')}
      </Link>
    </Card>
  )
}
