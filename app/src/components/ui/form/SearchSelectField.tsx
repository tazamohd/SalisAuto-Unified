import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '../Icon'
import type { FieldOption } from './types'

/** A select with a search/filter input. When the user types, options are filtered.
 *  A native `<select>` sits behind the visual control so it works when JS is
 *  disabled and stays accessible to screen readers. */
export function SearchSelectField({
  id,
  name,
  disabled,
  placeholder,
  options,
  value,
  invalid,
  onBlur,
  onChange,
  describedBy,
}: {
  id: string
  name: string
  disabled?: boolean
  placeholder?: string
  options: readonly FieldOption[]
  value: string
  invalid?: boolean
  onBlur: () => void
  onChange: (value: string) => void
  describedBy?: string
}) {
  const { t } = usePreferences()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return options
    return options.filter((option) => t(option.label).toLowerCase().includes(needle))
  }, [options, search, t])

  // Close on outside click.
  useEffect(() => {
    if (!open) return
    const handler = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        onBlur()
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, onBlur])

  const selectedLabel = options.find((option) => option.value === value)?.label

  return (
    <div ref={containerRef} className="relative">
      {/* Native select for no-JS fallback and screen readers. */}
      <select
        id={id}
        name={name}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className="sr-only"
        tabIndex={-1}
      >
        <option value="">{placeholder ?? t('Select')}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>

      {/* Visual search-select trigger. */}
      <button
        type="button"
        onClick={() => { if (!disabled) setOpen(!open) }}
        disabled={disabled}
        className={cn(
          'flex h-12 w-full cursor-pointer items-center justify-between rounded border bg-inset px-3 font-action text-sm outline-none',
          'transition-all duration-200 ease-salis',
          'focus:border-salis-blue focus:bg-card focus:shadow-[0_0_0_3px_rgba(10,94,215,.15)]',
          'disabled:cursor-not-allowed disabled:opacity-60',
          invalid ? 'border-salis-orange' : 'border-border'
        )}
      >
        <span className={value ? 'text-heading' : 'text-muted'}>
          {selectedLabel ? t(selectedLabel) : (placeholder ?? t('Select'))}
        </span>
        <Icon name="ChevronDown" size={14} className="flex-shrink-0 text-muted" />
      </button>

      {/* Dropdown with a search input and the filtered option list. */}
      {open ? (
        <div className="absolute z-50 mt-1 w-full rounded-lg border border-border bg-card shadow-lg">
          <div className="p-2">
            <input
              type="text"
              aria-label={t('Search...')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('Search...')}
              className="w-full rounded border border-border bg-inset px-3 py-2 text-sm text-heading outline-none focus:border-salis-blue"
              autoFocus
            />
          </div>
          <ul className="max-h-[200px] overflow-y-auto py-1" role="listbox">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted">{t('No results found')}</li>
            ) : (
              filtered.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.value === value}
                    onClick={() => {
                      onChange(option.value)
                      setOpen(false)
                      setSearch('')
                      onBlur()
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center border-none px-3 py-2 text-start text-sm transition-colors',
                      option.value === value
                        ? 'bg-salis-blue/[.08] font-semibold text-salis-blue'
                        : 'bg-transparent text-body hover:bg-inset'
                    )}
                  >
                    {t(option.label)}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
