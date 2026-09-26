import { useCollection } from '@/data/useCollection'
import type { AiConversationRow, AiPromptRow } from '@/data/ai-types'
import { useSession } from '@/providers/SessionProvider'
import { AiPage, ChatConsole } from './ai-shared'
import { useAiStatus } from './useAi'

/** AI Chatbot.
 *
 *  Was an honest GapCard (BLK-004 bucket C). There is no customer-facing chat
 *  channel anywhere in this product — the portal exposes none — so this is the
 *  staff preview of what the customer chatbot would answer: conversations on
 *  the `chatbot_preview` channel, run through the provider seam. With no
 *  provider the send is refused (503) and nothing is recorded; the screen says
 *  so. Nothing a customer typed is ever here. */
export function AIChatbot() {
  const { can } = useSession()
  const status = useAiStatus()
  const conversations = useCollection('conversations', { filter: { channel: 'chatbot_preview' }, sort: 'createdAt:desc', pageSize: 50 })
  const prompts = useCollection('aiPrompts', { filter: { status: 'published' }, sort: 'title:asc', pageSize: 50 })

  return (
    <AiPage icon="Bot" title="AI Chatbot" subtitle="Customer chatbot preview">
      <ChatConsole
        channel="chatbot_preview"
        conversations={(conversations.data ?? []) as readonly AiConversationRow[]}
        loading={conversations.isLoading}
        error={conversations.error}
        onRetry={() => void conversations.refetch()}
        prompts={(prompts.data ?? []) as readonly AiPromptRow[]}
        status={status.data}
        canSend={can('ai', 'c')}
      />
    </AiPage>
  )
}
