import { useEffect, useRef } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** One refused field: the control's `id` and the message to link to it. */
export interface ValidationIssue {
  fieldId: string
  /** Display text, already in the reading language — callers pass `t(…)`,
   *  often combined with the field's label, which no dictionary key covers. */
  message: string
}

function WarningGlyph() {
  return (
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
      <path d="M12 8v5 M12 17h.01 M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </svg>
  )
}

/** The heading's count, said the way each language says it.
 *
 *  Arabic number agreement is not "n + plural": one and two have their own
 *  forms («خطأ واحد», «خطآن»), 3–10 take the plural, 11 and up the singular.
 *  Each form is its own dictionary key so the translation layer, not string
 *  surgery here, owns the wording. The numeral is never inside a translated
 *  string, so no language has to reorder around it. */
function useCountHeading(count: number): { before: string; number: string | null; after: string } {
  const { t, rtl } = usePreferences()
  if (count === 1) return { before: t('There is 1 thing to fix'), number: null, after: '' }
  if (count === 2) return { before: t('There are 2 things to fix'), number: null, after: '' }
  const category = new Intl.PluralRules(rtl ? 'ar' : 'en').select(count)
  const noun = rtl && category !== 'few' ? t('things to fix, 11 or more') : t('things to fix')
  return { before: t('There are'), number: String(count), after: noun }
}

/** The error summary at the top of a refused form (MASTER §6, "Screen
 *  states" board §4): 2 px orange border on orange tint, orange-ink text, a
 *  warning glyph and «يوجد n أخطاء · n things to fix», then one link per
 *  refused field, pointing at `#fieldId`.
 *
 *  It is `role="alert"` with `tabIndex={-1}` and takes focus when it mounts,
 *  so a keyboard or screen-reader user lands on the list of what to fix rather
 *  than wherever the submit button was. A host that already moves focus to
 *  the first refused field (`<Form>` does) passes `focusOnMount={false}` —
 *  two components pulling focus on the same submit is a race, not a feature.
 *
 *  Following a link focuses the control as well as scrolling to it; a bare
 *  fragment jump only scrolls in most browsers. */
export function ValidationSummary({
  issues,
  count,
  title,
  focusOnMount = true,
  className,
}: {
  issues: readonly ValidationIssue[]
  /** How many things are wrong, when that is more than there are links —
   *  some refusals have no field to point at. Defaults to `issues.length`. */
  count?: number
  /** Replaces the count heading, e.g. a server's form-level refusal. English
   *  source string. */
  title?: string
  focusOnMount?: boolean
  className?: string
}) {
  const { t } = usePreferences()
  const ref = useRef<HTMLDivElement>(null)
  const heading = useCountHeading(count ?? issues.length)

  useEffect(() => {
    if (focusOnMount) ref.current?.focus()
  }, [focusOnMount])

  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className={cn(
        'flex flex-col gap-2 rounded-lg border-2 border-salis-orange bg-orange-tint p-4 text-orange-ink',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        className
      )}
    >
      <p className="m-0 flex items-center gap-2 text-[15px] font-bold">
        <WarningGlyph />
        {title ? (
          t(title)
        ) : (
          <span>
            {heading.before}
            {heading.number ? (
              <>
                {' '}
                <span dir="ltr" className="font-mono">
                  {heading.number}
                </span>{' '}
                {heading.after}
              </>
            ) : null}
          </span>
        )}
      </p>
      {issues.length ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {issues.map((issue) => (
            <li key={issue.fieldId}>
              <a
                href={`#${issue.fieldId}`}
                onClick={(event) => {
                  const target = document.getElementById(issue.fieldId)
                  if (!target) return
                  event.preventDefault()
                  target.focus()
                  target.scrollIntoView?.({ block: 'center' })
                }}
                className="text-sm text-orange-ink underline underline-offset-2"
              >
                {issue.message}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
