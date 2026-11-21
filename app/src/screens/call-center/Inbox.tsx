// Design: project/workshop-flow/Inbox.dc.html
// Design: project/workshop-flow/Inbox.Mobile.dc.html
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/States'
import { FilterChips } from '@/components/ui/Tabs'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection } from '@/data/useCollection'
import { callCenterApi, chatApi, type ChatThreadList } from '@/data/repository'
import { portalInboxApi, type StaffPortalMessage, type StaffPortalMessageList } from '@/data/repository/apis-inbox'
import { CALL_DISPOSITION_LABEL, CALL_STATUS_LABEL } from './call-log'
import {
  CALL_TONE,
  CHANNEL_LABEL,
  INBOX_ROUTE,
  KEYS,
  POLL_MS,
  decodeKey,
  encodeKey,
  isForbidden,
  newestFirst,
  type Channel,
  type ChannelFilter,
  type Conversation,
} from './inbox/shared'
import { ConversationList } from './inbox/ConversationList'
import { ThreadPane } from './inbox/ThreadView'
import { CustomerAside } from './inbox/CustomerAside'
import { FollowUps } from './inbox/FollowUps'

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
 * WhatsApp, SMS and email have no inbound store — the messaging transport
 * only sends (`server/src/integrations/messaging.ts`), the Unifonic webhook
 * only moves delivery states, and `integrations/email.ts` is transactional
 * SMTP out with no mailbox read back — so those channels get no chip and no
 * row. The boards draw all three, an email conversation among their five
 * («بريد · أمر الشراء لعرض الفحمات مرفق»); the screen names what it cannot
 * receive instead, and docs/messaging/inbox-open-questions.md holds what is
 * still undecided.
 *
 * A channel the role cannot read is left out rather than shown failing, and
 * one the server refuses (403) says the role cannot read it. The mobile
 * layout is two screens: `/inbox` is the list, `/inbox/<conversation>` the
 * thread, so the app bar's back arrow returns to the list.
 *
 * **Four regions of the boards are not drawn, and none is faked** (read back
 * against both boards 2026-11-21; the omitted customer facts are reasoned at
 * their place in `inbox/CustomerAside.tsx`):
 *
 *   1. **The unread count on each conversation row** («{{ c.un }}»). Nothing
 *      stores a per-staff read state: a chat thread carries `status` and
 *      `lastMessageAt`, a portal message carries `authorKind`, and neither
 *      says whether this user has seen it. A badge counting messages would
 *      read as "unread" and mean "exists". The row carries the status chip
 *      instead — «Awaiting reply» when the customer spoke last — which is the
 *      same question answered from data that exists.
 *   2. **The «مميز» tag** beside the customer's name. There is no tier, grade
 *      or VIP flag on a customer; `type` is individual / company / fleet, a
 *      different fact, and promoting it to a badge would invent a loyalty
 *      scheme.
 *   3. **«إرسال رابط الدفع · Pay link» and «إرسال صور الفحص · Photos».** No
 *      payment-link path exists anywhere in the contract, the server or the
 *      integrations, and nothing sends inspection photos to a customer. Both
 *      would be buttons that do nothing, at the moment an advisor has promised
 *      a customer something.
 *   4. **The three quick replies** that fill the draft. They are literals on
 *      the board, and this product has no message-template store to read them
 *      from — `/templates` is document templates (invoice and quote layouts),
 *      gated on `admin`, which this screen's roles do not hold. Hard-coding
 *      them would ship three unverifiable promises as one-tap buttons, one of
 *      which («سأرسل رابط الدفع الآن») names the pay link that does not exist.
 *      *Owner question in WAVE-0: add a tenant-editable, bilingual reply
 *      template store for the inbox?*
 */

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
          'Customer replies by WhatsApp, SMS or email are not received by this system yet, so those channels do not appear here. Conversations refresh every 15 seconds.',
        )}
      </span>
    </p>
  )
}

