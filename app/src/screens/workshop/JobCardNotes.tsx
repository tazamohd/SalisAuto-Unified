import { useId, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { JOB_CARD_NOTE_MAX_LENGTH } from '@contract'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/form/Field'
import { EmptyState } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { jobNotesApi, type JobCardNotes as Notes } from '@/data/repository'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { transitionFailureMessage, type JobWorkLine } from './api'
import { isAccessRefusal } from './job-card-access'
import { NOT_RECORDED, SHORT_STAMP, WorkLineLabel, panelState, type PanelRead } from './job-card-detail-parts'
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
  const { t, language } = usePreferences()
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
      {jobNotesApi && !readOnly && can('jobcards', 'e') ? <NoteForm key={jobRef} jobRef={jobRef} /> : null}
      {pending}
      {entries.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {entries.map((entry) => (
            <li key={entry.key} className="flex gap-3 rounded-lg bg-inset p-3">
              <Avatar name={entry.who ?? NOT_RECORDED} size={32} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-label font-semibold text-heading">
                  <bdi>{entry.who ?? NOT_RECORDED}</bdi>
                  {entry.at ? (
                    <span className="font-normal text-muted">
                      {' · '}
                      {formatDate(entry.at, language, SHORT_STAMP)}
                    </span>
                  ) : null}
                </span>
                {entry.line ? (
                  <span className="text-caption text-muted">
                    <WorkLineLabel row={entry.line} />
                  </span>
                ) : null}
                <p className="m-0 whitespace-pre-wrap break-words text-label font-normal leading-6 text-body" dir="auto">
                  {entry.body}
                </p>
              </div>
            </li>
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

function NoteForm({ jobRef }: { jobRef: string }) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const fieldId = useId()
  const messageId = `${fieldId}-message`
  const [body, setBody] = useState('')
  const [empty, setEmpty] = useState(false)

  const add = useMutation({
    mutationFn: (text: string) => jobNotesApi!.add(jobRef, text),
    onSuccess: (notes) => {
      client.setQueryData(['job-notes', jobRef], notes)
      setBody('')
    },
    /* The answer may have been lost after the note was stored. Asking again
     * shows whether it was, before anybody sends it twice. */
    onError: () => client.invalidateQueries({ queryKey: ['job-notes', jobRef] }),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (add.isPending) return
    const text = body.trim()
    setEmpty(!text)
    if (text) add.mutate(text)
  }

  const error = empty
    ? t('Write a note first.')
    : add.isError
      ? t(transitionFailureMessage(add.error, 'The note could not be saved.'))
      : null

  return (
    <form className="flex flex-col gap-2" onSubmit={submit} noValidate>
      <label htmlFor={fieldId} className="sr-only">
        {t('New note')}
      </label>
      <Textarea
        id={fieldId}
        rows={3}
        /* Empty, `auto` reads as left-to-right and puts an Arabic placeholder
         * on the wrong side. */
        dir={body ? 'auto' : undefined}
        maxLength={JOB_CARD_NOTE_MAX_LENGTH}
        placeholder={t('Write a note for the team')}
        value={body}
        readOnly={add.isPending}
        invalid={Boolean(error)}
        aria-describedby={messageId}
        onChange={(event) => {
          setBody(event.target.value)
          setEmpty(false)
          if (add.isError) add.reset()
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role={error ? 'alert' : undefined}>
          <FieldMessage id={messageId} tone={error ? 'error' : 'hint'}>
            {error ?? t('Only workshop staff can read these notes.')}
          </FieldMessage>
        </div>
        <Button type="submit" size="sm" variant="secondary" loading={add.isPending} loadingLabel="Saving...">
          {t('Add note')}
        </Button>
      </div>
    </form>
  )
}
