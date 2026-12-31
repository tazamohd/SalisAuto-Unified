import type { InboxConversation, InboxConversations, InboxFilter } from '@contract'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { cn } from '@/lib/cn'
import { fill } from '@/lib/fill'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CALL_DISPOSITION_LABEL } from '../call-log'
import { CHANNEL_LABEL, When, encodeKey, isMissedCall } from './shared'

const EMPTY: Record<InboxFilter, { title: string; description: string }> = {
  open: { title: 'No open conversations', description: 'Chats, portal messages and calls that need a follow-up appear here.' },
  mine: { title: 'No open conversation is yours', description: 'A conversation is yours once you are the first to reply, or take it over.' },
  closed: { title: 'No closed conversations', description: 'Conversations you close move here.' },
}

export function ConversationList({
  board,
  filter,
  onFilter,
  selectedKey,
  onOpen,
  loading,
  error,
  onRetry,
  demo,
}: {
  board: InboxConversations | undefined
  filter: InboxFilter
  onFilter: (filter: InboxFilter) => void
  selectedKey: string | undefined
  onOpen: (key: string) => void
  loading: boolean
  error: string | undefined
  onRetry: () => void
  demo: boolean
}) {
  const { t } = usePreferences()
  return (
    <Card padded dense className="flex flex-col gap-2.5">
      <Bilingual en="Conversations" as="h2" inline className="m-0 text-base font-bold text-heading" />
      <FilterChips
        label="Filter"
        options={[
          { id: 'open', label: 'Open', count: board?.counts.open },
          { id: 'mine', label: 'Mine', count: board?.counts.mine },
          { id: 'closed', label: 'Closed' },
        ]}
        value={filter}
        onChange={(id) => onFilter(id as InboxFilter)}
      />
      {demo ? (
        <EmptyState
          icon="Inbox"
          title="Conversations are not available in this demo"
          description="They are kept on the workshop's server, which this build is not connected to."
        />
      ) : error !== undefined ? (
        <ErrorState title={t('Could not read the conversations')} description={error} onRetry={onRetry} />
      ) : loading || !board ? (
        <Loading label="Reading conversations…" rows={4} />
      ) : board.rows.length === 0 ? (
        <EmptyState icon="Inbox" {...EMPTY[filter]} />
      ) : (
        <ul aria-label={t('Conversations')} className="m-0 flex list-none flex-col gap-1 p-0">
          {board.rows.map((row) => {
            const key = encodeKey(row)
            return <Row key={key} row={row} active={key === selectedKey} onOpen={() => onOpen(key)} />
          })}
        </ul>
      )}
      {board?.truncated ? <p className="m-0 text-xs text-muted">{t('Only the newest conversations are listed.')}</p> : null}
    </Card>
  )
}

function Row({ row, active, onOpen }: { row: InboxConversation; active: boolean; onOpen: () => void }) {
  const { t } = usePreferences()
  const preview = row.preview || (row.call ? t(CALL_DISPOSITION_LABEL[row.call.disposition as keyof typeof CALL_DISPOSITION_LABEL] ?? 'Other') : '')
  const waiting = row.open && row.awaitingReply
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'flex min-h-[56px] w-full flex-col gap-1 rounded-lg border bg-transparent px-3 py-2.5 text-start',
          'transition-colors duration-200 hover:bg-row-hover',
          'focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-salis-blue',
          active ? 'border-blue-tint-border bg-blue-tint hover:bg-blue-tint' : 'border-transparent',
        )}
      >
        <span className="flex w-full items-center justify-between gap-2">
          <bdi className="min-w-0 truncate text-sm font-semibold text-heading">{row.customerName || row.call?.phone || '—'}</bdi>
          <When at={row.at} />
        </span>
        <span className="flex w-full items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[13px] text-muted">
            {t(isMissedCall(row) ? 'Missed call' : CHANNEL_LABEL[row.channel])} · <bdi>{preview}</bdi>
          </span>
          {row.unread > 0 ? (
            <span className="flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full bg-salis-orange px-1.5 text-[11px] font-semibold text-on-orange">
              <span aria-hidden>{row.unread}</span>
              <span className="sr-only">{fill(t('Unread messages: {count}'), { count: row.unread })}</span>
            </span>
          ) : null}
        </span>
        {waiting || row.ownerId ? (
          <span className="flex flex-wrap items-center gap-2">
            {waiting ? <StatusChip tone="attention">{t('Awaiting reply')}</StatusChip> : null}
            {row.ownerId ? <Owner row={row} /> : null}
          </span>
        ) : null}
      </button>
    </li>
  )
}

/** Whose conversation it is. */
export function Owner({ row }: { row: Pick<InboxConversation, 'mine' | 'ownerName'> }) {
  const { t } = usePreferences()
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted">
      <Icon name="User" size={12} aria-hidden />
      <span className="sr-only">{t('Handled by')}: </span>
      {row.mine ? t('You') : <bdi>{row.ownerName ?? t('A colleague')}</bdi>}
    </span>
  )
}
