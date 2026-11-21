import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The second-language line the workshop-flow boards draw beside a title or
 *  label («تسجيل الدخول» over "Sign in to your workshop").
 *
 *  In an Arabic session it shows `text`, the English reading of what is
 *  already on screen. In an English session it shows `ar`, the Arabic reading,
 *  when the call site gives one — the board's paired labels ("تذكرني ·
 *  Remember me") carry both languages whichever way round the session is.
 *  Without `ar` an English session shows nothing, since the line would only
 *  repeat the English already on screen.
 *
 *  Neither line goes through `t()`: each is the other language on purpose,
 *  and the Arabic catalogue is not loaded in an English session. Both are
 *  constants at the call site, not translation keys.
 *
 *  `inline` draws the pair on the same line after a « · », as the boards do
 *  inside a button. Inside a control the line is `aria-hidden`, so the
 *  control's accessible name stays the session's own wording. */
export function EnglishPair({
  text,
  ar,
  inline = false,
  className,
}: {
  text: string
  ar?: string
  inline?: boolean
  className?: string
}) {
  const { rtl } = usePreferences()
  const secondary = rtl ? text : ar
  if (!secondary) return null
  const lang = rtl ? 'en' : 'ar'
  if (inline) {
    return (
      <span aria-hidden="true" className={cn('font-normal', className)}>
        {' · '}
        <span lang={lang} dir={rtl ? 'ltr' : 'rtl'}>
          {secondary}
        </span>
      </span>
    )
  }
  return (
    <span lang={lang} dir={rtl ? 'ltr' : 'rtl'} className={cn('block text-xs font-normal leading-4 text-muted', className)}>
      {secondary}
    </span>
  )
}
