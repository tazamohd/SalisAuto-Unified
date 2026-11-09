import { memo, type ElementType } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The size steps the Workshop Flow canvas draws a dual label at.
 *
 *  `sm` is the dense one: table headers and chips, where the sub-label has to
 *  fit without pushing the row past its line height. */
type BiLabelSize = 'sm' | 'md' | 'lg' | 'xl'

const PRIMARY: Record<BiLabelSize, string> = {
  sm: 'text-xs font-semibold',
  md: 'text-sm font-semibold',
  lg: 'font-display text-xl font-bold text-heading',
  xl: 'font-display text-[34px] font-bold leading-10 text-heading',
}

const SECONDARY: Record<BiLabelSize, string> = {
  sm: 'text-[11px] text-muted',
  md: 'text-xs text-muted',
  lg: 'text-sm text-muted',
  xl: 'text-[15px] text-muted',
}

/** A label in Arabic and English at once, as every board in the Workshop Flow
 *  canvas draws it.
 *
 *  The canvas settles a question this app had answered the other way. Screens
 *  used to show one language at a time — `t()` returns Arabic in an Arabic
 *  session and the English source otherwise. Every board instead carries both,
 *  the session's language on top and the other beneath it in 11–15px muted:
 *
 *      بطاقات مفتوحة
 *      Open job cards
 *
 *  So the language toggle now changes which of the two leads, not which one
 *  you get. That is why `usePreferences` grew `ar()`: `t()` alone cannot draw
 *  this, because in an English session it hands back the English source for
 *  both halves.
 *
 *  **The source string is a prop, not children.** `label="…"` is a literal
 *  text prop, which is the shape `scripts/lib/i18n-scan.mjs` already scans for
 *  dictionary keys, so `check-i18n` covers every dual label the day it is
 *  written. Passed as children it would be invisible to that gate, and the
 *  port would have quietly dropped Arabic coverage across 75 screens.
 *
 *  The sub-label is `aria-hidden`: it is a translation of the line above it,
 *  not a second fact, and a screen reader that voices both reads every label
 *  on the page twice. It keeps its own `lang` so a reader that *is* asked to
 *  voice it — a user selecting the text — pronounces it correctly. Where a
 *  control needs both languages in its accessible name, as the boards' own
 *  icon-button labels do — the Arabic, a middle dot, then the English — that is
 *  what `useBiLabel().both` returns. */
export const BiLabel = memo(function BiLabel({
  label,
  size = 'md',
  inline,
  as,
  className,
}: {
  /** The English source string — also the dictionary key, as for `t()`. */
  label: string
  size?: BiLabelSize
  /** Put the pair on one line, separated by `·`, for a chip or a control whose
   *  height is fixed at 44px and cannot take a stacked sub-label. */
  inline?: boolean
  as?: ElementType
  className?: string
}) {
  const { primary, secondary, otherLang } = useBiLabel(label)
  const Tag = as ?? 'span'

  if (inline) {
    return (
      <Tag className={cn('inline-flex items-baseline gap-1.5', className)}>
        <span className={PRIMARY[size]}>{primary}</span>
        <span aria-hidden="true" lang={otherLang} className={SECONDARY[size]}>
          · {secondary}
        </span>
      </Tag>
    )
  }

  return (
    <Tag className={cn('flex flex-col', size === 'xl' ? 'gap-1' : 'gap-0.5', className)}>
      <span className={PRIMARY[size]}>{primary}</span>
      <span aria-hidden="true" lang={otherLang} className={SECONDARY[size]}>
        {secondary}
      </span>
    </Tag>
  )
})

/** The two halves of a dual label as plain strings.
 *
 *  For the places a component cannot reach: an `aria-label`, a `title`, a
 *  `<option>`, a document title. `both` is the canvas's own joined form. */
/** The canvas's joined form — `"<primary> · <secondary>"` — without a hook.
 *
 *  For a label built inside a loop, where a hook would break the rules of
 *  hooks: a list of panel titles, a column header per column. Callers that are
 *  not in a loop should use `useBiLabel().both`, which reads the preferences
 *  itself. */
export function biLabelBoth(label: string, rtl: boolean, ar: (source: string) => string): string {
  const arabic = ar(label)
  const primary = rtl ? arabic : label
  const secondary = rtl ? label : arabic
  return primary === secondary ? primary : `${primary} · ${secondary}`
}

export function useBiLabel(label: string): {
  primary: string
  secondary: string
  /** The language the sub-label is in — the opposite of the session's. */
  otherLang: 'ar' | 'en'
  /** `"<primary> · <secondary>"`, for an accessible name that must carry both. */
  both: string
} {
  const { rtl, ar } = usePreferences()
  const arabic = ar(label)
  const primary = rtl ? arabic : label
  const secondary = rtl ? label : arabic
  return {
    primary,
    secondary,
    otherLang: rtl ? 'en' : 'ar',
    // A string with no Arabic yet resolves to itself, and "Open jobs · Open
    // jobs" reads as a bug rather than as a missing translation. `biLabelBoth`
    // collapses that case.
    both: biLabelBoth(label, rtl, ar),
  }
}
