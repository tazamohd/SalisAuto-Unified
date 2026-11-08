import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Bilingual } from './Bilingual'

/** An advisory suggestion from the AI layer (master §5).
 *
 *  Blue tint, sparkle, the words «اقتراح فقط · Suggestion only», one action and
 *  Dismiss — never a separate "AI colour". The caption is fixed rather than a
 *  prop: the card exists to say a person still decides, and a screen that could
 *  relabel it could also drop that.
 *
 *  `action` is a single `{ label, onClick }` by type, not a node slot, so a
 *  second action cannot be passed in. Both buttons are 44px and stay in the
 *  blue family (the orange primary belongs to the page, one per view). */
export function AiSuggestionCard({
  children,
  action,
  onDismiss,
  className,
}: {
  /** The suggestion itself. Use `Bilingual` or `t()` inside. */
  children: ReactNode
  /** `label` is an English source string, translated here. */
  action?: { label: string; onClick: () => void }
  onDismiss: () => void
  className?: string
}) {
  const { t } = usePreferences()
  return (
    <section
      aria-label={t('Suggestion only')}
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-blue-tint-border bg-blue-tint p-6 text-blue-ink',
        className,
      )}
    >
      <div className="flex items-center gap-2">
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
          className="flex-shrink-0"
        >
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z M19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z" />
        </svg>
        <Bilingual en="Suggestion only" inline className="text-sm font-semibold" subClassName="text-blue-ink" />
      </div>
      <div className="text-[15px] leading-6">{children}</div>
      <div className="flex flex-wrap gap-2">
        {action ? (
          <button
            type="button"
            onClick={action.onClick}
            className={cn(
              'h-11 rounded border border-salis-blue bg-card px-4 text-sm font-semibold text-blue-ink',
              'transition-colors duration-200 hover:brightness-[.96] active:brightness-[.92]',
              'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
            )}
          >
            {t(action.label)}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          className={cn(
            'h-11 rounded border-0 bg-transparent px-4 text-sm text-blue-ink',
            'transition-colors duration-200 hover:underline',
            'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
          )}
        >
          {t('Dismiss')}
        </button>
      </div>
    </section>
  )
}
