import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { JOB_CARD_NOTE_MAX_LENGTH } from '@contract'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/form/Field'
import { Textarea } from '@/components/ui/Textarea'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { transitionFailureMessage } from './api'
import { NOT_RECORDED, SHORT_STAMP } from './job-card-detail-parts'

/** The two halves of a list of staff notes, on a job card and on a customer:
 *  the box to write one in, and one note as written. Not a screen. */

/** One note: who, when, what it is about when that needs saying, and the text. */
export function NoteItem({
  who,
  at,
  body,
  children,
}: {
  who: string | null
  at: string | null
  body: string
  children?: ReactNode
}) {
  const { language } = usePreferences()
  return (
    <li className="flex gap-3 rounded-lg bg-inset p-3">
      <Avatar name={who ?? NOT_RECORDED} size={32} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-label font-semibold text-heading">
          <bdi>{who ?? NOT_RECORDED}</bdi>
          {at ? (
            <span className="font-normal text-muted">
              {' · '}
              {formatDate(at, language, SHORT_STAMP)}
            </span>
          ) : null}
        </span>
        {children ? <span className="text-caption text-muted">{children}</span> : null}
        <p className="m-0 whitespace-pre-wrap break-words text-label font-normal leading-6 text-body" dir="auto">
          {body}
        </p>
      </div>
    </li>
  )
}

/** Writes a note. `save` answers with the notes as they now stand, which are
 *  put in the cache under `queryKey`. */
export function NoteForm<Notes>({ queryKey, save }: { queryKey: QueryKey; save: (text: string) => Promise<Notes> }) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const fieldId = useId()
  const messageId = `${fieldId}-message`
  const [body, setBody] = useState('')
  const [empty, setEmpty] = useState(false)

  const add = useMutation({
    mutationFn: save,
    onSuccess: (notes) => {
      client.setQueryData(queryKey, notes)
      setBody('')
    },
    /* The answer may have been lost after the note was stored. Asking again
     * shows whether it was, before anybody sends it twice. */
    onError: () => client.invalidateQueries({ queryKey }),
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
