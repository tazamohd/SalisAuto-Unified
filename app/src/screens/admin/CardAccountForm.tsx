import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CARD_ACCOUNT_KEYS, type CardAccountKeys } from '@/data/repository'

/** Why the server refused a save, and the field it named. */
export interface CardFormError {
  field?: string
  message: string
}

const EMPTY: CardAccountKeys = { MOYASAR_SECRET_KEY: '', MOYASAR_PUBLISHABLE_KEY: '', MOYASAR_WEBHOOK_SECRET: '' }

/** The three keys of one Moyasar account, with its name when it is new. Every
 *  field is needed: the server replaces the whole set and returns none of it. */
export function CardAccountForm({
  withName,
  busy,
  error,
  onSave,
  onCancel,
}: {
  withName: boolean
  busy: boolean
  error: CardFormError | null
  onSave: (keys: CardAccountKeys, name: string) => void
  onCancel: () => void
}) {
  const { t } = usePreferences()
  const [name, setName] = useState('')
  const [keys, setKeys] = useState(EMPTY)
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => first.current?.focus(), [])
  const refused = (field: string) => error?.field?.split('.').pop() === field
  const complete = CARD_ACCOUNT_KEYS.every((field) => keys[field].trim()) && (!withName || name.trim().length > 0)
  return (
    <form
      className="flex flex-col gap-2 rounded-lg border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (complete && !busy) onSave(keys, name.trim())
      }}
    >
      {withName ? (
        <label className="flex flex-col gap-1 text-xs text-muted">
          <span className="font-semibold text-heading">{t('Account name')}</span>
          <Input ref={first} dir="auto" invalid={refused('name')} value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
        </label>
      ) : null}
      {CARD_ACCOUNT_KEYS.map((field, index) => (
        <label key={field} className="flex flex-col gap-1 text-xs text-muted">
          {/* The field's own name, as Moyasar issues it. */}
          <span dir="ltr" translate="no" className="self-start font-mono text-body">
            {field}
          </span>
          <Input
            ref={!withName && index === 0 ? first : undefined}
            invalid={refused(field)}
            type="password"
            autoComplete="off"
            dir="ltr"
            value={keys[field]}
            onChange={(event) => setKeys((current) => ({ ...current, [field]: event.target.value }))}
          />
        </label>
      ))}
      <p className="m-0 flex items-start gap-1.5 text-xs text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
        <span>{t('Every field is needed. Keys are sealed on the server and are never shown again.')}</span>
      </p>
      <p role="alert" className="m-0 text-xs font-semibold text-salis-orange-ink empty:hidden">
        {error?.message}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!complete || busy} loading={busy}>
          <Icon name="Save" size={14} aria-hidden />
          {withName ? t('Add account') : t('Save keys')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('Cancel')}
        </Button>
      </div>
    </form>
  )
}
