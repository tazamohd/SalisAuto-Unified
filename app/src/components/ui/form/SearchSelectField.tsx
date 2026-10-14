import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '../Icon'
import type { FieldOption } from './types'

/** A select with a search/filter input.
 *
 *  Two ways to search. With no `onSearch`, typing filters `options` in the
 *  browser — right for a short, fixed list. With `onSearch`, the typed term
 *  goes to the caller, which asks the server and passes its matches back as
 *  `options`; nothing is filtered here, because a server match may be on a
 *  column the label does not show (a phone number), and because the browser
 *  holds only one page of a paged list — a picker that filters that page
 *  cannot find the record on the next one (DEF-008).
 *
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
  onSearch,
  searching,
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
  onSearch?: (term: string) => void
  searching?: boolean
}) {
  const { t } = usePreferences()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const serverSide = Boolean(onSearch)

  const filtered = useMemo(() => {
    if (serverSide) return options
    const needle = search.trim().toLowerCase()
    if (!needle) return options
    // Both spellings match, so "toyota" still finds تويوتا on an Arabic page.
    return options.filter(
      (option) =>
        t(option.label).toLowerCase().includes(needle) ||
        option.label.toLowerCase().includes(needle)
    )
  }, [options, search, t, serverSide])

  const updateSearch = (term: string) => {
    setSearch(term)
    onSearch?.(term)
  }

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

  const selected = options.find((option) => option.value === value)
  const selectedLabel = selected?.label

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
        <span className={cn('flex min-w-0 items-center gap-2', value ? 'text-heading' : 'text-muted')}>
          {selected?.icon}
          <span className="truncate">
            {selectedLabel ? t(selectedLabel) : (placeholder ?? t('Select'))}
          </span>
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
              onChange={(event) => updateSearch(event.target.value)}
              placeholder={t('Search...')}
              className="w-full rounded border border-border bg-inset px-3 py-2 text-sm text-heading outline-none focus:border-salis-blue"
              autoFocus
            />
          </div>
          <ul className="max-h-[200px] overflow-y-auto py-1" role="listbox" aria-busy={searching || undefined}>
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted">
                {searching ? t('Searching...') : t('No results found')}
              </li>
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
                      updateSearch('')
                      onBlur()
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-2.5 border-none px-3 py-2 text-start text-sm transition-colors',
                      option.value === value
                        ? 'bg-salis-blue/[.08] font-semibold text-salis-blue'
                        : 'bg-transparent text-body hover:bg-inset'
                    )}
                  >
                    {option.icon}
                    <span className="flex min-w-0 flex-col items-start">
                      <span>{t(option.label)}</span>
                      {option.hint ? (
                        <span dir="ltr" className="font-mono text-[11px] font-normal text-muted">
                          {option.hint}
                        </span>
                      ) : null}
                    </span>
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
