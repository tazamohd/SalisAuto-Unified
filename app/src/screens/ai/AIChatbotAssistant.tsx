import { useCollection } from '@/data/useCollection'
import type { AiConversationRow, AiPromptRow } from '@/data/ai-types'
import { useSession } from '@/providers/SessionProvider'
import { AiPage, ChatConsole } from './ai-shared'
import { useAiStatus } from './useAi'

/** AI Chatbot Assistant.
 *
 *  Was an honest GapCard (BLK-004 bucket C). Now the staff chatbot: its own
 *  recorded conversations (`chatbot_assistant` channel), the published prompts
 *  to run, and a composer that goes through the provider seam — refused with a
 *  503, and said so, while no AI provider is configured. */
export function AIChatbotAssistant() {
  const { can } = useSession()
  const status = useAiStatus()
  const conversations = useCollection('conversations', { filter: { channel: 'chatbot_assistant' }, sort: 'createdAt:desc', pageSize: 50 })
  const prompts = useCollection('aiPrompts', { filter: { status: 'published' }, sort: 'title:asc', pageSize: 50 })

  return (
    <AiPage icon="MessageSquare" title="AI Chatbot Assistant" subtitle="Staff chatbot for quick answers">
      <ChatConsole
        channel="chatbot_assistant"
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
