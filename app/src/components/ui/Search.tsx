import { useId } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

export interface SearchProps {
  value: string
  onChange: (value: string) => void
  /** Already-translated hint text inside the field. */
  placeholder?: string
  /** English source for the field's name, translated here and rendered as a
   *  visually hidden `<label>` (master §5: visible labels, never
   *  placeholder-only — the search box is the one field whose label is the
   *  magnifier, so its words live off-screen for assistive tech). Falls back
   *  to the placeholder, then to "Search". */
  label?: string
  className?: string
  /** 13px text instead of 14, for dense toolbars. The height stays 44px —
   *  the touch-target floor does not shrink with the type. */
  compact?: boolean
}

/** The 44px inset search field from the Workshop Flow toolbars and header. */
export function Search({ value, onChange, placeholder, label, className, compact }: SearchProps) {
  const { t } = usePreferences()
  const id = useId()
  const name = label ? t(label) : (placeholder ?? t('Search'))
  return (
    <span
      className={cn(
        'relative flex h-11 items-center gap-2 rounded border border-border bg-inset px-3 text-muted',
        'transition-colors duration-200 focus-within:border-salis-blue focus-within:bg-card',
        /* Drawn inside the border: a toolbar's card clips an outside ring. */
        'focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[-3px] focus-within:outline-salis-blue dark:focus-within:outline-salis-bright',
        className,
      )}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="pointer-events-none flex-shrink-0"
      >
        <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M21 21l-4.3-4.3" />
      </svg>
      <label htmlFor={id} className="sr-only">
        {name}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? t('Search...')}
        className={cn(
          'h-full min-w-0 flex-1 border-0 bg-transparent text-heading outline-none placeholder:text-muted',
          compact ? 'text-[13px]' : 'text-sm',
        )}
      />
    </span>
  )
}
