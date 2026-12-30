import { useMemo } from 'react'
import { Card } from '@/components/ui/Card'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  useControlRoomHelp,
  useControlRoomSecurity,
  useControlRoomWhatsApp,
  useCrBilling,
  useCrHealth,
  useCrPartners,
  useCrReleases,
  useCrTenantDirectory,
} from './data'
import { CONTROL_ROOM_ROUTED, crDestination, crHref, type CrDestination, type CrKey } from './nav'
import { CrLinkRow, CrPanel } from './parts'
import { fill, useCrHealthText, useCrStaffText } from './text'

/** The hub's three groups, as the design board draws them — «التواصل»,
 *  «المنصة», «الفريق» — with the destinations in the board's order. The board
 *  lists صحة المنصة here even though the phone tab bar carries it. */
const MORE_GROUPS: readonly { key: string; en: string; ar: string; keys: readonly CrKey[] }[] = [
  { key: 'comms', en: 'Communication', ar: 'التواصل', keys: ['comms', 'help', 'whatsapp', 'support'] },
  { key: 'platform', en: 'Platform', ar: 'المنصة', keys: ['tenants', 'billing', 'health', 'releases', 'security', 'analytics', 'partners'] },
  { key: 'team', en: 'Team', ar: 'الفريق', keys: ['staff', 'audit', 'states'] },
]

/** The destinations More lists: the board's three groups, each destination
 *  routed and open to this session — read from the nav table, so a
 *  destination appears here in the same change that routes it. */
export function moreDestinations(canScreen: (screen: string) => boolean): { group: { key: string; en: string; ar: string }; items: { destination: CrDestination; to: string }[] }[] {
  return MORE_GROUPS.map((group) => ({
    group,
    items: group.keys
      .filter((key) => CONTROL_ROOM_ROUTED.has(key))
      .map(crDestination)
      .filter((d) => !d.detail && canScreen(d.screen))
      .flatMap((destination) => {
        const to = crHref(destination.key)
        return to ? [{ destination, to }] : []
      }),
  })).filter((section) => section.items.length > 0)
}

/** «المزيد» — the phone's fifth tab (CRMore.Web / .iOS): every Control Room
 *  section in the board's three groups, each with a line on what it holds.
 *  Where the section's own data is already served, the line carries the live
 *  figure («214 منشأة», «2 بانتظار Meta») computed from the same reads the
 *  section screen makes — never the board's sample numbers; where it is not,
 *  the line keeps its written caption. */
export function CRMore() {
  const { t, rtl } = usePreferences()
  const { canScreen } = useSession()
  const words = useCrStaffText()
  const health = useCrHealthText()
  const sections = useMemo(() => moreDestinations(canScreen), [canScreen])

  const helpQ = useControlRoomHelp()
  const waQ = useControlRoomWhatsApp()
  const tenantsQ = useCrTenantDirectory()
  const billingQ = useCrBilling()
  const healthQ = useCrHealth()
  const releasesQ = useCrReleases()
  const securityQ = useControlRoomSecurity()
  const partnersQ = useCrPartners()

  /** The live figure under a destination, or null where none is served. */
  const live = (key: CrKey): string | null => {
    switch (key) {
      case 'help':
        return helpQ.data
          ? fill(t('{count} articles · {gaps} questions with no article'), { count: helpQ.data.articles.length, gaps: helpQ.data.gaps.length })
          : null
      case 'whatsapp': {
        const pending = waQ.data ? waQ.data.templates.filter((row) => row.status === 'pending').length : 0
        return pending ? fill(t('{count} waiting on Meta'), { count: pending }) : null
      }
      case 'tenants':
        return tenantsQ.data ? fill(t('{count} tenants'), { count: tenantsQ.data.counts.all.toLocaleString('en-US') }) : null
      case 'billing':
        return billingQ.data ? fill(t('Revenue {amount} a month'), { amount: formatHalalas(billingQ.data.summary.mrrHalalas, { bare: true }) }) : null
      case 'health':
        return healthQ.data?.activeIncident ? t('One incident in progress') : null
      case 'releases': {
        const next = releasesQ.data?.releases.find((r) => r.status === 'scheduled' && r.scheduledAt)
        return next?.scheduledAt ? fill(t('Deploy {when}'), { when: health.when(next.scheduledAt) }) : null
      }
      case 'security': {
        const high = securityQ.data ? securityQ.data.alerts.filter((a) => a.level === 'high').length : 0
        return high === 1 ? t('One high alert') : high > 1 ? fill(t('{count} high alerts'), { count: high }) : null
      }
      case 'partners':
        return partnersQ.data ? fill(t('{count} partners'), { count: partnersQ.data.counts.all.toLocaleString('en-US') }) : null
      default:
        return null
    }
  }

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
                  caption={live(destination.key) ?? words.destinationCaption(destination.key)}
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
