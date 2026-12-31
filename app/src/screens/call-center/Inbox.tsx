// Design: project/workshop-flow/Inbox.dc.html
// Design: project/workshop-flow/Inbox.Mobile.dc.html
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import type { InboxConversation, InboxConversations, InboxFilter } from '@contract'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/States'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { inboxApi } from '@/data/repository/apis-inbox'
import { repositoryMessage } from '@/screens/registry/writes'
import { CHANNEL_LABEL, INBOX_ROUTE, KEYS, POLL_MS, decodeKey, encodeKey } from './inbox/shared'
import { ConversationList } from './inbox/ConversationList'
import { ThreadPane } from './inbox/ThreadView'
import { CustomerAside } from './inbox/CustomerAside'
import { FollowUps } from './inbox/FollowUps'

/* Inbox (Workshop Flow · Inbox.dc.html, BOARD-058) — one desk over the
 * conversations the platform stores:
 *
 *   - **chat**   `chat_threads` / `chat_messages`, gated on `callcenter`.
 *                Staff write in it; the customer cannot.
 *   - **portal** the customer-portal thread (`portal_messages`), gated on
 *                `crm`, one conversation per customer. The only channel a
 *                customer writes in, so the only one with unread messages.
 *   - **call**   the call log, gated on `callcenter`. A call is a record, not
 *                a thread: it has no reply box, and it is open while its log
 *                says it needs a follow-up.
 *
 * `GET /inbox/conversations` returns the three as one list the role may read,
 * filtered to open, mine (the reader was the first to reply, or took it over)
 * or closed. A closed portal conversation reopens by itself when the customer
 * writes again.
 *
 * WhatsApp, SMS and email have no inbound store — the messaging transport only
 * sends — so no conversation of theirs exists to list, and the note above the
 * list says so. docs/messaging/inbox-open-questions.md holds what is undecided.
 *
 * The mobile layout is two screens: `/inbox` is the list and
 * `/inbox/<conversation>` the thread, so the app bar's back arrow returns to
 * the list. */

export function Inbox() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { can } = useSession()
  const [filter, setFilter] = useState<InboxFilter>('open')

  const board = useQuery<InboxConversations>({
    queryKey: [...KEYS.list, filter],
    queryFn: () => inboxApi!.conversations(filter),
    enabled: inboxApi !== null,
    refetchInterval: POLL_MS,
  })
  const selected = decodeKey(pathname)
  const readable = selected !== null && can(selected.channel === 'portal' ? 'crm' : 'callcenter', 'v')
  /* Read on its own: the open conversation may be under another filter. */
  const one = useQuery<InboxConversation>({
    queryKey: [...KEYS.one, selected?.key ?? ''],
    queryFn: () => inboxApi!.conversation(selected!.channel, selected!.id),
    enabled: inboxApi !== null && readable,
    refetchInterval: POLL_MS,
    retry: false,
  })
  const current = one.data

  const rows = board.data?.rows ?? []
  const position = selected ? rows.findIndex((row) => encodeKey(row) === selected.key) : -1
  const channel = selected ? t(CHANNEL_LABEL[selected.channel]) : ''
  useMobileAppBar({
    title: selected && isMobile ? current?.customerName ?? current?.call?.phone ?? t('Conversation') : t('Inbox'),
    caption:
      selected && isMobile
        ? position >= 0
          ? `${channel} · ${t('Conversation')} ${position + 1} ${t('of')} ${rows.length}`
          : channel
        : undefined,
  })

  const header = (
    <PageHeader
      title="Inbox"
      titleEn="Inbox"
      breadcrumb={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Inbox' }]}
      subtitle={t('Chat, the customer portal and calls in one place')}
    />
  )
  const list = (
    <ConversationList
      board={board.data}
      filter={filter}
      onFilter={setFilter}
      selectedKey={selected?.key}
      onOpen={(key) => navigate(`${INBOX_ROUTE}/${encodeURIComponent(key)}`)}
      loading={board.isLoading}
      error={board.error && !board.data ? repositoryMessage(board.error, t, rtl) ?? '' : undefined}
      onRetry={() => void board.refetch()}
      demo={inboxApi === null}
    />
  )
  const thread = selected ? (
    <ThreadPane selected={selected} conversation={current} />
  ) : (
    <Card padded className="flex min-h-[320px] items-center justify-center">
      <EmptyState icon="MessagesSquare" title="Choose a conversation" description="Its messages and the customer's car appear here." />
    </Card>
  )
  const aside =
    selected && inboxApi !== null ? (
      <CustomerAside
        key={selected.key}
        customerId={selected.channel === 'portal' ? selected.id : current?.customerId ?? null}
        conversation={current}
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
      <InboundNote />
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
