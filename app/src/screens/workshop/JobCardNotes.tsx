import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { jobNotesApi, type JobCardNotes as Notes } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { JobWorkLine } from './api'
import { isAccessRefusal } from './job-card-access'
import { WorkLineLabel, panelState, type PanelRead } from './job-card-detail-parts'
import { NoteForm, NoteItem } from './staff-notes'
import type { JobRow } from './stages'

interface Entry {
  key: string
  who: string | null
  at: string | null
  body: string
  /** The work line a technician left the note on, when it was left on one. */
  line?: JobWorkLine
}

/** The board's technician-notes card: a box to write a note in, and every note
 *  on the card, newest first.
 *
 *  Two kinds of note are one list, because a reader asks "what has been said
 *  about this car", not which table holds it: the notes staff write here
 *  (`GET /jobs/:id/notes`), and the note a technician leaves while marking a
 *  work line done, which names its line.
 *
 *  The board's placeholder says "for the team or customer". These are for the
 *  team alone — the server shows a customer none — and the card says so where
 *  the note is written. The customer is written to with "Update customer". */
export function JobCardNotes({
  job,
  rows,
  read,
  readOnly = false,
}: {
  job: JobRow
  rows: readonly JobWorkLine[]
  /** The read behind `rows`. */
  read: PanelRead
  /** The card on screen was not chosen, so nothing may be written on it. */
  readOnly?: boolean
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const jobRef = job._id ?? job.id
  const notes = useQuery<Notes>({
    queryKey: ['job-notes', jobRef],
    queryFn: () => jobNotesApi!.list(jobRef),
    enabled: jobNotesApi !== null,
  })
  const refused = isAccessRefusal(notes.error)

  const entries: Entry[] = [
    ...(notes.data?.rows ?? []).map((note) => ({
      key: note.id,
      who: note.authorName,
      at: note.createdAt,
      body: note.body,
    })),
    ...rows.flatMap((line) =>
      line.note ? [{ key: `line-${line.lineId}`, who: line.doneByName, at: line.doneAt, body: line.note, line }] : []
    ),
  ].sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))

  /* Either read may fail alone. The notes that did arrive stay on the page
   * under the failure, which asks again for whatever is missing. */
  const failed = notes.isError && !refused
  const pending = panelState({
    loading: notes.isLoading || read.loading,
    denied: read.denied || refused,
    failure:
      failed || read.failure
        ? {
            message: failed ? notes.error.message : read.failure?.message,
            retry: () => {
              if (failed) void notes.refetch()
              read.failure?.retry()
            },
          }
        : null,
  })
  const total = notes.data?.total ?? 0
  const shown = notes.data?.rows.length ?? 0

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Technician notes')}</h2>
      {jobNotesApi && !readOnly && can('jobcards', 'e') ? (
        <NoteForm key={jobRef} queryKey={['job-notes', jobRef]} save={(text) => jobNotesApi!.add(jobRef, text)} />
      ) : null}
      {pending}
      {entries.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {entries.map((entry) => (
            <NoteItem key={entry.key} who={entry.who} at={entry.at} body={entry.body}>
              {entry.line ? <WorkLineLabel row={entry.line} /> : null}
            </NoteItem>
          ))}
        </ul>
      ) : pending ? null : (
        <EmptyState
          icon="MessageSquare"
          title={t('No notes yet')}
          description={t('Notes the team writes on this job card appear here.')}
        />
      )}
      {total > shown ? (
        <p className="m-0 text-caption text-muted">
          {t('Showing the newest {shown} of {total} notes.')
            .replace('{shown}', String(shown))
            .replace('{total}', String(total))}
        </p>
      ) : null}
    </Card>
  )
}
