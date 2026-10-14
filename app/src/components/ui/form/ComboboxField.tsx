import { useState } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Input } from '../Input'
import type { FieldOption } from './types'

/** A text field that suggests records as you type — the ARIA combobox pattern.
 *
 *  Unlike `searchselect` the typed text *is* the value: the suggestions help
 *  find an existing record, but a name that matches none is still accepted (an
 *  invoice to a walk-in is a real invoice). Choosing a suggestion sets the text
 *  to its label and tells the caller which record it was, through `onPick`.
 *
 *  The suggestions are whatever the caller passes as `options` — with
 *  `onSearch`, the server's answer for the typed term. Focus stays in the text
 *  field; arrow keys move the highlighted suggestion, Enter takes it, Escape
 *  closes the list. */
export function ComboboxField({
  id,
  name,
  disabled,
  readOnly,
  required,
  placeholder,
  options,
  value,
  invalid,
  onBlur,
  onChange,
  onPick,
  describedBy,
  onSearch,
  searching,
}: {
  id: string
  name: string
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  placeholder?: string
  options: readonly FieldOption[]
  value: string
  invalid?: boolean
  onBlur: () => void
  onChange: (value: string) => void
  onPick: (option: FieldOption) => void
  describedBy?: string
  onSearch?: (term: string) => void
  searching?: boolean
}) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = `${id}-listbox`
  const shown = open && !disabled && !readOnly
  const optionId = (index: number) => `${id}-option-${index}`

  const type = (text: string) => {
    onChange(text)
    onSearch?.(text)
    setOpen(true)
    setActive(-1)
  }

  const choose = (option: FieldOption) => {
    onPick(option)
    setOpen(false)
    setActive(-1)
  }

  return (
    <div className="relative">
      <Input
        id={id}
        name={name}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown && active >= 0 ? optionId(active) : undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        placeholder={placeholder}
        value={value}
        invalid={invalid}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false)
          onBlur()
        }}
        onChange={(event) => type(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
            setActive((i) => Math.min(i + 1, options.length - 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (event.key === 'Enter' && shown && active >= 0 && options[active]) {
            // Take the suggestion, not the form's submit.
            event.preventDefault()
            choose(options[active])
          } else if (event.key === 'Escape' && shown) {
            event.preventDefault()
            setOpen(false)
          }
        }}
      />
      {shown && (options.length > 0 || searching) ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={t('Suggestions')}
          aria-busy={searching || undefined}
          className="absolute z-50 mt-1 max-h-[240px] w-full overflow-y-auto rounded-lg border border-border bg-card py-1 shadow-lg"
        >
          {options.length === 0 ? (
            <li role="presentation" className="px-3 py-2 text-sm text-muted">
              {t('Searching...')}
            </li>
          ) : (
            options.map((option, index) => (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                tabIndex={-1}
                aria-selected={index === active}
                // Keeps focus (and the open list) in the field until the click lands.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm',
                  index === active ? 'bg-salis-blue/[.08] text-salis-blue' : 'text-body hover:bg-inset'
                )}
              >
                {option.icon}
                <span className="flex min-w-0 flex-col">
                  <span>{t(option.label)}</span>
                  {option.hint ? (
                    <span dir="ltr" className="font-mono text-[11px] text-muted">
                      {option.hint}
                    </span>
                  ) : null}
                </span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
