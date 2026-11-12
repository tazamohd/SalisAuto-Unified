import { useCallback, type ElementType } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** An Arabic/English pair. `en` is the dictionary key. */
export interface BilingualText {
  ar: string
  en: string
}

/** Resolve an English key to its pair.
 *
 *  `ar` is `t(en)`, which is only Arabic while the session reads Arabic: the
 *  dictionary is a lazy chunk an English session never downloads. So in
 *  English the pair comes back with `ar === en`, and `Bilingual` drops the
 *  repeated line rather than printing the same word twice. Pass `ar`
 *  explicitly where the design names the Arabic — a nav label, a tab — and it
 *  wins in both languages. */
export function useBilingual(): (en: string, ar?: string) => BilingualText {
  const { t } = usePreferences()
  return useCallback((en: string, ar?: string) => ({ ar: ar ?? t(en), en }), [t])
}

type Size = 'sm' | 'md'

/** Primary line sizes. The English line is always 12 px (MASTER §3: caption,
 *  English sub-label) — 12 is the floor for anything a user must read. */
const PRIMARY: Record<Size, string> = {
  sm: 'text-[13px] font-semibold leading-5',
  md: 'text-sm font-semibold leading-5',
}

/** Arabic first, English under or after it in muted (MASTER §1, §3).
 *
 *  - **stacked** (default): Arabic on the first line, English 12 px under it —
 *    nav items, table headers, KPI labels.
 *  - **inline**: `ar · en` on one line — headings and action labels.
 *
 *  The line order follows the reading language: an Arabic session leads with
 *  Arabic, an English one with English. Each line carries its own `lang`, so a
 *  screen reader switches voice instead of reading Arabic in an English one.
 *  The secondary line is `muted` by default; on a coloured ground (the navy
 *  sidebar, an active blue item) pass `subClassName` to keep it legible. */
export function Bilingual({
  en,
  ar,
  as,
  inline = false,
  size = 'md',
  className,
  subClassName,
}: {
  en: string
  /** Defaults to `t(en)`. */
  ar?: string
  as?: ElementType
  inline?: boolean
  size?: Size
  className?: string
  subClassName?: string
}) {
  const { rtl } = usePreferences()
  const pair = useBilingual()(en, ar)
  const Tag = as ?? 'span'
  const [primary, secondary] = rtl
    ? [{ text: pair.ar, lang: 'ar' }, { text: pair.en, lang: 'en' }]
    : [{ text: pair.en, lang: 'en' }, { text: pair.ar, lang: 'ar' }]
  const showSecondary = secondary.text !== primary.text

  if (inline) {
    return (
      <Tag className={cn('min-w-0', className)}>
        <span lang={primary.lang}>{primary.text}</span>
        {showSecondary ? (
          <span lang={secondary.lang} className={cn('font-normal text-muted', subClassName)}>
            {' · '}
            {secondary.text}
          </span>
        ) : null}
      </Tag>
    )
  }

  return (
    <Tag className={cn('flex min-w-0 flex-col', className)}>
      <span lang={primary.lang} className={cn('truncate', PRIMARY[size])}>
        {primary.text}
      </span>
      {showSecondary ? (
        <span lang={secondary.lang} className={cn('truncate text-xs font-normal leading-4 text-muted', subClassName)}>
          {secondary.text}
        </span>
      ) : null}
    </Tag>
  )
}
