import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { isOwnWorkScope } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { isLive } from '@/data/repository'
import { useUpdate, type RowOf } from '@/data/useCollection'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { asPatch } from '@/screens/registry/writes'
import { isRefusal, transitionFailureMessage } from './api'
import { promisedTimeInput, readPromisedTime } from './promised-time'
import type { JobRow } from './stages'

/** A date and time, on this device's clock. A half-typed one reads as empty to
 *  the page, so the field reports it: silence would be "nothing promised". */
export function PromisedTimeField({
  id,
  label,
  value,
  onChange,
  onIncomplete,
  error,
  hint,
  disabled,
}: {
  id: string
  /** Already translated, or a `BiLabel`. */
  label: ReactNode
  value: string
  onChange: (value: string) => void
  onIncomplete: (incomplete: boolean) => void
  /** Already translated. */
  error?: string | null
  /** Already translated. */
  hint?: string
  disabled?: boolean
}) {
  const helpId = `${id}-help`
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-heading">
        {label}
      </label>
      <Input
        id={id}
        type="datetime-local"
        dir="ltr"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          onIncomplete(event.target.validity.badInput)
        }}
        onBlur={(event) => onIncomplete(event.target.validity.badInput)}
        disabled={disabled}
        invalid={Boolean(error)}
        aria-describedby={error || hint ? helpId : undefined}
      />
      {error ? (
        <span id={helpId} className="flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
          {error}
        </span>
      ) : hint ? (
        <span id={helpId} className="text-xs text-muted">
          {hint}
        </span>
      ) : null}
    </div>
  )
}

/** The time the customer was told, on the job card, with the way to change it
 *  after check-in. A person's promise, kept apart from the computed finish
 *  estimate beside it. The change is the card's own versioned PATCH. */
export function PromisedTimeControl({
  job,
  readOnly = false,
}: {
  job: JobRow
  /** The card on screen was not chosen, so nothing may be saved against it. */
  readOnly?: boolean
}) {
  const { t, language } = usePreferences()
  const { can, roleMeta } = useSession()
  const fieldId = useId()
  const update = useUpdate('jobs')
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [incomplete, setIncomplete] = useState(false)
  const [tried, setTried] = useState(false)
  const [failure, setFailure] = useState<{ message: string; refused: boolean } | null>(null)

  /* At check-in the promise is part of the intake, and a closed card's is
   * history. A technician holds the edit grant for the work, not for what the
   * customer was told. The server still decides. */
  const allowed =
    !readOnly &&
    isLive &&
    can('jobcards', 'e') &&
    !isOwnWorkScope(roleMeta.scope) &&
    job.stage !== 'checkin' &&
    job.stage !== 'closed'
  const read = readPromisedTime(value, incomplete)

  function open() {
    setValue(promisedTimeInput(job.promisedAt))
    setIncomplete(false)
    setTried(false)
    setFailure(null)
    setEditing(true)
  }

  function close() {
    setFailure(null)
    setEditing(false)
  }

  /* Opening and closing each remove the button that was pressed, so the
   * keyboard is moved to what took its place. */
  const box = useRef<HTMLDivElement>(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current === editing) return
    wasEditing.current = editing
    box.current?.querySelector<HTMLElement>(editing ? 'input' : 'button')?.focus()
  }, [editing])

  async function store(promisedAt: string | null) {
    setFailure(null)
    try {
      await update.mutateAsync({
        id: job._id ?? job.id,
        patch: asPatch<RowOf<'jobs'>>({ promisedAt }),
        options: job._version === undefined ? undefined : { version: job._version },
      })
      close()
    } catch (cause) {
      setFailure({
        message: t(transitionFailureMessage(cause, 'The promised time could not be saved.')),
        refused: isRefusal(cause),
      })
    }
  }

  return (
    <div ref={box} className="flex flex-col gap-3 rounded-lg border border-border bg-inset p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-xs text-muted">{t('Promised time')}</span>
          <p className="m-0 mt-0.5 text-sm font-semibold text-heading">
            {job.promisedAt ? formatDate(job.promisedAt, language, DATE_TIME) : t('Nothing promised yet')}
          </p>
        </div>
        {allowed && !editing ? (
          <Button size="sm" variant="secondary" onClick={open}>
            <Icon name="Clock" size={14} />
            {t(job.promisedAt ? 'Change promised time' : 'Set promised time')}
          </Button>
        ) : null}
      </div>

      {editing ? (
        <>
          <PromisedTimeField
            id={fieldId}
            label={t('New promised time')}
            value={value}
            onChange={setValue}
            onIncomplete={setIncomplete}
            error={tried && read.error ? t(read.error) : null}
            hint={t('Tell the customer too. Saving does not send them a message.')}
            disabled={update.isPending}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={update.isPending}
              onClick={() => {
                setTried(true)
                if (read.iso) void store(read.iso)
              }}
              disabled={!value && !incomplete}
            >
              {t('Save promised time')}
            </Button>
            {job.promisedAt ? (
              <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => void store(null)}>
                {t('Remove promised time')}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" disabled={update.isPending} onClick={close}>
              {t('Cancel')}
            </Button>
          </div>
        </>
      ) : null}

      {failure ? (
        <p role="alert" className="m-0 flex items-start gap-1.5 text-xs text-orange-ink">
          <Icon name={failure.refused ? 'ShieldAlert' : 'CloudOff'} size={14} className="flex-shrink-0" />
          {failure.message}
        </p>
      ) : null}
    </div>
  )
}
