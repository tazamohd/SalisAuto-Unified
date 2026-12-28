import { useQuery } from '@tanstack/react-query'
import type { CustomerNotes as Notes } from '@contract'
import { EmptyState } from '@/components/ui/States'
import { customerRegisterApi } from '@/data/repository/apis-customer-register'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isAccessRefusal } from '@/screens/workshop/job-card-access'
import { panelState } from '@/screens/workshop/job-card-detail-parts'
import { NoteForm, NoteItem } from '@/screens/workshop/staff-notes'

/** The profile's Notes tab: a box to write a note in for whoever may edit the
 *  customer, and every note about them, newest first. For the team alone: the
 *  server shows the customer none. */
export function CustomerNotes({ customerId }: { customerId: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const queryKey = ['customer-notes', customerId]
  const notes = useQuery<Notes>({ queryKey, queryFn: () => customerRegisterApi!.notes(customerId) })
  const refused = isAccessRefusal(notes.error)
  const pending = panelState({
    loading: notes.isLoading,
    denied: refused,
    failure: notes.isError && !refused ? { message: notes.error.message, retry: () => void notes.refetch() } : null,
  })
  const rows = notes.data?.rows ?? []
  const total = notes.data?.total ?? 0

  return (
    <div className="flex flex-col gap-3 py-3">
      {can('customers', 'e') ? (
        <NoteForm key={customerId} queryKey={queryKey} save={(text) => customerRegisterApi!.addNote(customerId, text)} />
      ) : null}
      {pending}
      {rows.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map((note) => (
            <NoteItem key={note.id} who={note.authorName} at={note.createdAt} body={note.body} />
          ))}
        </ul>
      ) : pending ? null : (
        <EmptyState
          icon="MessageSquare"
          title={t('No notes yet')}
          description={t('Notes the team writes about this customer appear here.')}
        />
      )}
      {total > rows.length ? (
        <p className="m-0 text-caption text-muted">
          {t('Showing the newest {shown} of {total} notes.')
            .replace('{shown}', String(rows.length))
            .replace('{total}', String(total))}
        </p>
      ) : null}
    </div>
  )
}
