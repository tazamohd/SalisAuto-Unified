import type { ReactNode } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useMobileAppBar } from './MobileAppBar'
import { MobilePageHeader } from './MobileShell'

/** The phone frame for a screen whose desktop half is a `BoardPage`: the
 *  shell's app bar is told the page's name, the page draws `MobilePageHeader`
 *  as its one `h1`, and the content stacks in the shell's own scroller. Render
 *  it only in a screen's phone branch. */
export function PhoneAppPage({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: string
  /** English source string; translated here. */
  title: string
  /** A string is translated and is also the app bar's caption; a node is drawn
   *  as given under the `h1`. It wraps rather than truncating. */
  subtitle?: ReactNode
  children: ReactNode
}) {
  const { t } = usePreferences()
  const caption = typeof subtitle === 'string' ? t(subtitle) : undefined
  useMobileAppBar({ title: t(title), caption })
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <MobilePageHeader
        icon={icon}
        title={title}
        subtitle={subtitle ? <span className="block whitespace-normal">{caption ?? subtitle}</span> : undefined}
      />
      {children}
    </div>
  )
}
