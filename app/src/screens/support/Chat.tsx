// Design: project/workshop-flow/Inbox.dc.html
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BoardPage } from '@/components/shell/BoardPage'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { chatApi, RepositoryError, type ChatThreadDetail, type ChatThreadList } from '@/data/repository'
import { CustomerPicker, Note } from '@/screens/marketing/crm-loyalty-ui'
import { StatusChip } from '@/components/ui/StatusChip'

/** Thread status in the design's tones: an open conversation is in progress. */
function ThreadStatus({ status }: { status: 'open' | 'closed' }) {
  const { t } = usePreferences()
  return <StatusChip tone={status === 'open' ? 'progress' : 'neutral'}>{t(status === 'open' ? 'Open' : 'Closed')}</StatusChip>
}

const THREADS_KEY = ['support-chat', 'threads'] as const
/** No push channel exists, so the conversation is re-read on this interval. */
const POLL_MS = 15_000

/** Live Chat (BLK-013 wave 2). Showed an honest `GapCard` naming a `chat`
 *  collection that did not exist.
 *
 *  It now reads `chat_threads` and `chat_messages`
 *  (`server/src/routes/chat.ts`) — a conversation the platform owns, where
 *  every message has a real author (the signed-in user who posted it) and a
 *  server timestamp, and messages are append-only. It deliberately does not
 *  reuse `support_tickets.thread`, which is unvalidated `jsonb` and is shown
 *  on the Support Chat Dashboard only as a count.
 *
 *  **Stated plainly on the screen:**
 *   - There is no real-time transport. The screen polls every 15 seconds.
 *   - Customers cannot write here yet. The server lets a customer read their
 *     own threads through the portal, but the customer role holds no create
 *     grant, so every message is staff-authored.
 *
 *  RBAC: `callcenter` — view `v` (owner, manager, advisor, front desk,
 *  callcenter), start a thread or reply `c` (callcenter), close/reopen `e`. */
export function Chat() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const canPost = can('callcenter', 'c')
  const [selected, setSelected] = useState('')
  const [composing, setComposing] = useState(false)
  const [filter, setFilter] = useState<'all' | 'open' | 'closed'>('all')

  const threads = useQuery<ChatThreadList>({
    queryKey: THREADS_KEY,
    queryFn: () => chatApi!.threads(),
    enabled: chatApi !== null,
    refetchInterval: POLL_MS,
  })

  const newConversation =
    canPost && chatApi !== null ? (
      <Button
        variant="secondary"
        size={isMobile ? 'lg' : 'md'}
        onClick={() => setComposing((value) => !value)}
        aria-expanded={composing}
      >
        <Icon name="Plus" size={16} /> {t('New Conversation')}
      </Button>
    ) : null

  const frame = (children: ReactNode, mobileSubtitle?: ReactNode) => (
    <BoardPage
      crumbs={[{ label: 'Dashboard', to: '/dashboard' }]}
      title="Inbox"
      subtitle="Conversations with customers"
      mobileSubtitle={mobileSubtitle}
      backTo="/dashboard"
      actions={newConversation}
      phoneActions={newConversation}
    >
      {children}
    </BoardPage>
  )

  /* Without the server there is no conversation to show, and none is
   * invented. The board's list region («المحادثات · Conversations») says so
   * in plain words; the endpoint is not printed for a user to read. */
  if (chatApi === null) {
    return frame(
      <NotAvailable
        title="Conversations"
        reason="Conversations are kept on the workshop's server with their real authors, and this build is not connected to it."
      />
    )
  }

  if (threads.isLoading) {
    return frame(
      <Card className="p-6">
        <Loading label="Reading conversations…" />
      </Card>
    )
  }
  if (threads.error || !threads.data) {
    return frame(
      <Card className="p-6">
        <ErrorState title={t('Could not read conversations')} description={threads.error?.message} onRetry={() => void threads.refetch()} />
      </Card>
    )
  }

  const { rows, summary } = threads.data
  const shownRows = filter === 'all' ? rows : rows.filter((row) => row.status === filter)
  const selectedRow = rows.find((row) => row.id === selected)
  const showList = !isMobile || !selected

  const conversations = (
    <section className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4">
      <h2 className="m-0 flex items-baseline gap-2 text-base font-bold text-heading">
        {t('Conversations')}
        <span dir="ltr" className="font-mono text-xs font-normal text-muted">
          {summary.open + summary.closed}
        </span>
      </h2>
      <ChipGroup label={t('Filter')} className="overflow-x-auto">
        <Chip label={t('All')} selected={filter === 'all'} onToggle={() => setFilter('all')} />
        <Chip label={`${t('Open')} ${summary.open}`} selected={filter === 'open'} onToggle={() => setFilter('open')} />
        <Chip label={`${t('Closed')} ${summary.closed}`} selected={filter === 'closed'} onToggle={() => setFilter('closed')} />
      </ChipGroup>
      {shownRows.length === 0 ? (
        <EmptyState icon="MessageSquare" title={t('No conversations yet')} description={t('Start one with a customer to see it here.')} />
      ) : (
        <ul className="m-0 grid list-none gap-1 p-0">
          {shownRows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => setSelected(row.id)}
                aria-current={selected === row.id ? 'true' : undefined}
                className={cn(
                  'min-h-14 w-full cursor-pointer rounded-md border border-border bg-card px-3 py-2 text-start text-sm transition-colors duration-200 hover:bg-row-hover',
                  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                  selected === row.id && 'border-salis-blue bg-blue-tint hover:bg-blue-tint',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-semibold text-heading">{row.customerName ?? '—'}</span>
                  <ThreadStatus status={row.status} />
                </span>
                <span className="block truncate text-[13px] text-muted">{row.subject}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <NotAvailable level={3} title="WhatsApp, email and calls" reason="Only conversations started on this platform appear here. Messages from WhatsApp, email and calls are not available yet." />
    </section>
  )

  const context = (
    <section className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4">
      <h2 className="m-0 text-base font-bold text-heading">{t('Context')}</h2>
      {selectedRow ? (
        <Link
          to={`/customer-detail?id=${encodeURIComponent(selectedRow.customerId)}`}
          className="flex flex-col gap-0.5 text-heading no-underline"
        >
          <span className="text-sm font-semibold">{selectedRow.customerName ?? '—'}</span>
          <span className="text-xs text-muted">{t('Open the customer profile')}</span>
        </Link>
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('Choose a conversation')}</p>
      )}
      <NotAvailable level={3} title="Pay link and inspection photos" reason="Sending a payment link or inspection photos from a conversation is not available yet." />
    </section>
  )

  const thread = selected ? (
    <ThreadView
      threadId={selected}
      canPost={canPost}
      canEdit={can('callcenter', 'e')}
      primary={!composing}
      onBack={() => setSelected('')}
    />
  ) : !isMobile ? (
    <Card className="p-6">
      <EmptyState icon="MessageSquare" title={t('Choose a conversation')} description={t('Its messages appear here.')} />
    </Card>
  ) : null

  return frame(
    <>
      <Note icon="Clock" title="Not real-time">
        {t('This deployment has no live push channel, so conversations refresh every 15 seconds. Customers can read their own conversations but cannot reply here yet — every message is written by staff.')}
      </Note>
      {composing && canPost ? (
        <NewThread
          onCreated={(id) => {
            setComposing(false)
            setSelected(id)
          }}
        />
      ) : null}
      <div className="flex flex-wrap items-start gap-6">
        {thread ? <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{thread}</div> : null}
        {/* Inbox.Mobile draws the Context panel under the open thread, so it
            shows on every width; on a phone the list gives way to the thread. */}
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          {context}
          {showList ? conversations : null}
        </div>
      </div>
    </>,
    <>{`${summary.open} ${t('Open')}`}</>
  )
}

function NewThread({ onCreated }: { onCreated: (id: string) => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [customerId, setCustomerId] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      const created = await chatApi!.open({ customerId, subject: subject.trim(), body: body.trim() })
      void client.invalidateQueries({ queryKey: ['support-chat'] })
      onCreated(created.id)
    } catch (cause) {
      toast.show({
        title: t('Could not start the conversation'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padded className="grid gap-3">
      <CustomerPicker value={customerId} onChange={setCustomerId} label="Choose a customer" />
      <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t('Subject')} aria-label={t('Subject')} maxLength={200} />
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={4000} placeholder={t('First message')} aria-label={t('First message')} />
      <Button
        variant="primary"
        className="justify-self-start"
        loading={busy}
        disabled={!customerId || !subject.trim() || !body.trim()}
        onClick={() => void submit()}
      >
        <Icon name="Send" size={16} className="rtl:-scale-x-100" /> {t('Start Conversation')}
      </Button>
    </Card>
  )
}

function ThreadView({
  threadId,
  canPost,
  canEdit,
  primary,
  onBack,
}: {
  threadId: string
  canPost: boolean
  canEdit: boolean
  /** False while the new-conversation form is open: its Start is the view's
   *  one orange action then, and Send Reply steps down to secondary. */
  primary: boolean
  onBack: () => void
}) {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  const thread = useQuery<ChatThreadDetail>({
    queryKey: ['support-chat', 'thread', threadId],
    queryFn: () => chatApi!.thread(threadId),
    enabled: chatApi !== null,
    refetchInterval: POLL_MS,
  })

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await work()
      void client.invalidateQueries({ queryKey: ['support-chat'] })
      return true
    } catch (cause) {
      toast.show({
        title: t('That did not go through'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return false
    } finally {
      setBusy(false)
    }
  }

  if (thread.isLoading) {
    return (
      <Card className="p-6"><Loading label="Reading the conversation…" /></Card>
    )
  }
  if (thread.error || !thread.data) {
    return (
      <Card className="p-6">
        <ErrorState title={t('Could not read the conversation')} description={thread.error?.message} onRetry={() => void thread.refetch()} />
      </Card>
    )
  }

  const view = thread.data
  return (
    <Card padded dense className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {isMobile ? (
            <Button variant="ghost" onClick={onBack} aria-label={t('Back to conversations')}>
              <Icon name="ArrowLeft" size={14} className="rtl:rotate-180" /> {t('Conversations')}
            </Button>
          ) : null}
          <h2 className="m-0 font-display text-xl font-bold leading-7 text-heading">{view.subject}</h2>
          <p className="m-0 text-[13px] text-muted">{view.customerName ?? '—'}</p>
        </div>
        <span className="flex items-center gap-2">
          <ThreadStatus status={view.status} />
          {canEdit ? (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void act(() => chatApi!.setStatus(view.id, view.status === 'open' ? 'closed' : 'open'))}
            >
              {view.status === 'open' ? t('Close') : t('Reopen')}
            </Button>
          ) : null}
        </span>
      </div>

      <ol className="grid max-h-[420px] gap-2 overflow-y-auto" aria-label={t('Messages')}>
        {view.messages.map((message) => (
          <li key={message.id} className="rounded-lg border border-blue-tint-border bg-blue-tint px-4 py-3">
            <p className="m-0 flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="font-semibold text-blue-ink">{message.authorName}</span>
              <span dir="ltr" className="font-mono text-xs text-muted">{formatDate(message.createdAt, language, DATE_TIME)}</span>
            </p>
            <p className="m-0 mt-1 whitespace-pre-wrap text-[15px] leading-6 text-body">{message.body}</p>
          </li>
        ))}
      </ol>

      {canPost && view.status === 'open' ? (
        <div className="grid gap-2">
          <Textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} maxLength={4000} placeholder={t('Write a reply')} aria-label={t('Write a reply')} />
          <Button
            variant={primary ? 'primary' : 'secondary'}
            className="justify-self-end"
            loading={busy}
            disabled={!reply.trim()}
            onClick={() => void act(() => chatApi!.reply(view.id, reply.trim())).then((ok) => ok && setReply(''))}
          >
            <Icon name="Send" size={16} className="rtl:-scale-x-100" /> {t('Send Reply')}
          </Button>
        </div>
      ) : view.status === 'closed' ? (
        <p className="m-0 text-[13px] text-muted">{t('This conversation is closed.')}</p>
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('Replying needs the call-centre create permission.')}</p>
      )}
    </Card>
  )
}
