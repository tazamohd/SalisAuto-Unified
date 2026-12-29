import type { ReactNode } from 'react'
import type { CampaignAudienceGroup } from '@contract/rules/campaigns'
import { localeFor } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What the pieces of the campaigns page share. Private to
 *  `campaigns-board.tsx`; not a screen. */

export const CAMPAIGNS_KEY = ['campaigns', 'overview'] as const

export const panel = 'flex flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4 max-md:px-3.5 max-md:py-3.5'

const NUMBER = new Intl.NumberFormat('en-US')
export const count = (value: number) => NUMBER.format(value)

/** A day and an hour on the workshop's own clock. */
export function useSendTime(timeZone: string | undefined) {
  const { language } = usePreferences()
  const format = new Intl.DateTimeFormat(localeFor(language), {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  })
  return (at: string) => format.format(new Date(at))
}

/** One group of the audience, in the reader's language. */
export function useGroupLabel(make: string | null | undefined) {
  const { t, rtl } = usePreferences()
  return (group: CampaignAudienceGroup): string => {
    switch (group) {
      case 'service_due':
        return t('Due for service')
      case 'not_seen':
        return t('Not in for 6 months')
      case 'make':
        /* The two languages put the make on different sides of the noun. */
        return rtl ? `${t('Owners of')} ${t(make ?? '')}` : `${make ?? ''} ${t('owners')}`
      case 'no_ac_service':
        return t('No A/C service this year')
    }
  }
}

export function Figure({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <span className="flex flex-col text-[12px]">
      <span className="text-muted">{t(label)}</span>
      <span dir="ltr" className="font-mono font-semibold rtl:text-right">{children}</span>
    </span>
  )
}
