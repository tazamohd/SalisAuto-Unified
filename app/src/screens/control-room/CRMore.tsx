import { useMemo } from 'react'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { CR_DESTINATIONS, CR_GROUPS, CR_TABS, crHref, type CrDestination } from './nav'
import { CrLinkRow, CrPanel } from './parts'
import { useCrStaffText } from './text'

const TAB_KEYS = new Set(CR_TABS.map((tab) => tab.key))

/** The destinations More lists: every list screen the five tabs do not
 *  carry, that is routed and that this session may open — read from the nav
 *  table, so a destination appears here in the same change that routes it. */
export function moreDestinations(canScreen: (screen: string) => boolean): { group: (typeof CR_GROUPS)[number]; items: { destination: CrDestination; to: string }[] }[] {
  return CR_GROUPS.map((group) => ({
    group,
    items: CR_DESTINATIONS.filter((d) => d.group === group.key && !d.detail && !TAB_KEYS.has(d.key) && canScreen(d.screen)).flatMap((destination) => {
      const to = crHref(destination.key)
      return to ? [{ destination, to }] : []
    }),
  })).filter((section) => section.items.length > 0)
}

/** «المزيد» — the phone's fifth tab (CRMore.Web / .iOS): every Control Room
 *  section the tab bar has no room for, in the five groups of the sidebar,
 *  each with a line on what it holds. */
export function CRMore() {
  const { t, rtl } = usePreferences()
  const { canScreen } = useSession()
  const words = useCrStaffText()
  const sections = useMemo(() => moreDestinations(canScreen), [canScreen])

  return (
    <>
      <PageHeader title={t('More')} titleEn="More" subtitle={t('Every section of the Control Room')} />

      {sections.length ? (
        <div className="flex flex-col gap-3 desktop:gap-4">
          {sections.map(({ group, items }) => (
            <CrPanel key={group.key} title={rtl ? group.ar : group.en}>
              {items.map(({ destination, to }) => (
                <CrLinkRow
                  key={destination.key}
                  to={to}
                  title={rtl ? destination.ar : destination.en}
                  caption={words.destinationCaption(destination.key)}
                />
              ))}
            </CrPanel>
          ))}
        </div>
      ) : (
        <Card className="p-4">
          <EmptyState
            icon="Layers"
            title={t('No other sections are open yet')}
            description={t('The sections in the tab bar are everything the Control Room has for you right now.')}
          />
        </Card>
      )}
    </>
  )
}
