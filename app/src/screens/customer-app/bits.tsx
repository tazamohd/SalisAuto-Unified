import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Small shared pieces for the customer-app screens wired in BLK-013 (pack
 *  AH1). Kept apart from `CustomerApp.tsx` so those screens can graduate into
 *  their own files without touching the ones that stay there. */

/** A plain statement inside the app frame — what this surface cannot do, or
 *  what a figure is and is not. The same treatment `CustomerApp.tsx`'s
 *  `AppNote` uses, so the two read as one app. */
export function AppNotice({ children, icon = 'Info' }: { children: ReactNode; icon?: string }) {
  return (
    <p className="m-0 flex items-start gap-2 rounded-[14px] border border-border bg-inset px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
      <Icon name={icon} size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

/** On a build with no API the live-only accessors are null. Rather than show a
 *  substitute, the screen names the endpoint it would read. */
export function LiveOnlyNotice({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <AppNotice>
      {t('This screen reads live data only, and this build has no API connected:')}{' '}
      <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">
        {endpoint}
      </span>
    </AppNotice>
  )
}

/** Why a request failed, in the customer's terms where the status says it. */
export function failureText(error: unknown, t: (s: string) => string): string | undefined {
  const status = (error as { status?: number } | null)?.status
  if (status === 403) return t('This is only visible to the customer account it belongs to.')
  return (error as { message?: string } | null)?.message
}
