import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CHANNEL_FAILURE, ChannelChip, When, type Channel, type Conversation } from './shared'
import { refusalText } from '@/lib/refusal-text'

export function ConversationList({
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
  const { t, rtl } = usePreferences()
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-4 py-3">
        <Bilingual en="Conversations" as="h2" className="m-0 text-heading" />
      </div>
      {failures.map((failure) => (
        <div key={failure.channel} className="border-b border-border">
          <ErrorState
            title={t(CHANNEL_FAILURE[failure.channel])}
            description={refusalText(failure.error, t, rtl)}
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

