import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { MobileTabBar, MobileTopHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { GlobalSearchPalette } from '@/components/shell/GlobalSearch'
import { Icon } from '@/components/ui/Icon'
import { formatDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  ActiveJobsPanel,
  AppointmentsPanel,
  BaysPanel,
  KpiTiles,
  PipelinePanel,
  ServerFiguresNote,
  useMainDashboard,
} from './main-dashboard-parts'

/** The bottom bar of the workshop flow's root screens, as the phone board
 *  draws it: three destinations and "More", which opens the shell's drawer.
 *  The same three `JobCards` carries. */
export const WORKSHOP_TABS = [
  { to: '/dashboard', icon: 'LayoutGrid', label: 'Home' },
  { to: '/job-cards', icon: 'ClipboardList', label: 'Cards' },
  { to: '/workshop-check-in', icon: 'Plus', label: 'Check in' },
] as const

/** The greeting the board opens with, by the hour on the reader's clock. */
function greeting(t: (source: string) => string, now: Date): string {
  const hour = now.getHours()
  if (hour < 12) return t('Good morning,')
  if (hour < 17) return t('Good afternoon,')
  return t('Good evening,')
}

const LONG_DATE: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }

/** Owner / Super Admin / Test — the workshop at a glance, ported to
 *  `Main.dc.html` (desktop) and `Dashboard.Mobile.dc.html` (phone): the canvas's
 *  only screen whose two compositions carry different stems.
 *
 *  What the boards draw that the data cannot hold, and so is absent rather than
 *  invented (recorded in WAVE-0, *Screens — Main*):
 *   - the daily revenue target and its progress bar — nothing stores a target;
 *   - "oldest 3 h ago" under awaiting approval — an estimate row carries no
 *     sent-at time, only its creation;
 *   - "4 customers notified" under ready for delivery — no read joins a job
 *     card to the notifications sent about it;
 *   - the plate in the active job cards — a job row carries no plate;
 *   - the suggestion card (vehicles with no next service booked, and its
 *     WhatsApp reminder) — no read serves that list;
 *   - the Hijri date beside the Gregorian one — the app prints Gregorian dates
 *     only (`dateLocale`, docs/I18N_RTL.md).
 *
 *  The desktop header strip (search, notifications) is the shell's `Topbar`,
 *  as on every ported screen. */
export function MainDashboard() {
  const isMobile = useIsMobile()
  const data = useMainDashboard()
  return isMobile ? <MainMobile data={data} /> : <MainDesktop data={data} />
}

function Greeting({ compact }: { compact: boolean }) {
  const { t, language } = usePreferences()
  const { userName } = useSession()
  const now = new Date()
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {/* One h1 per page: on a phone the navy header already carries it. */}
      {compact ? (
        <h2 className="m-0 font-display text-title-md text-heading">
          {greeting(t, now)} {userName}
        </h2>
      ) : (
        <h1 className="m-0 font-display text-title-xl text-heading">
          {greeting(t, now)} {userName}
        </h1>
      )}
      {compact ? null : <p className="m-0 text-copy text-muted">{t('Here is the workshop today.')}</p>}
      <p className="m-0 text-caption text-muted">{formatDate(now, language, LONG_DATE)}</p>
    </div>
  )
}

function MainDesktop({ data }: { data: ReturnType<typeof useMainDashboard> }) {
  const { t } = usePreferences()
  const { can } = useSession()
  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Greeting compact={false} />
        {can('jobcards', 'c') ? (
          <Link
            to="/workshop-check-in"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-salis-orange px-5 font-action text-label font-semibold text-on-orange no-underline"
          >
            <Icon name="Plus" size={18} />
            {t('New check-in')}
          </Link>
        ) : null}
      </div>

      {data.live ? null : <ServerFiguresNote />}
      <KpiTiles data={data} />
      <PipelinePanel data={data} />

      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_560px]">
          <ActiveJobsPanel data={data} />
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <BaysPanel data={data} />
        </div>
      </div>

      <AppointmentsPanel data={data} />
    </div>
  )
}

/** `Dashboard.Mobile.dc.html`. `/dashboard` is in `OWNS_MOBILE_CHROME`, so the
 *  shell draws no header and does not scroll `main`; these three are the
 *  column's flex children — navy header, the one scroller, the tab bar. */
function MainMobile({ data }: { data: ReturnType<typeof useMainDashboard> }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const openNav = useMobileNav()
  const [searching, setSearching] = useState(false)
  const iconButton =
    'flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright'
  return (
    <>
      <MobileTopHeader
        title="Dashboard"
        action={
          <span className="ms-auto flex gap-2">
            <button type="button" aria-label={t('Search')} onClick={() => setSearching(true)} className={iconButton}>
              <Icon name="Search" size={20} />
            </button>
            <button
              type="button"
              aria-label={t('Notifications')}
              onClick={() => navigate('/notification-center')}
              className={iconButton}
            >
              <Icon name="Bell" size={20} />
            </button>
          </span>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <Greeting compact />
        {data.live ? null : <ServerFiguresNote />}
        <KpiTiles data={data} compact />
        <PipelinePanel data={data} compact />
        <ActiveJobsPanel data={data} compact />
      </div>

      <MobileTabBar items={WORKSHOP_TABS} onOpenNav={openNav} />
      <GlobalSearchPalette open={searching} onClose={() => setSearching(false)} />
    </>
  )
}
