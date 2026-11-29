import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { APPROVALS_ROUTE, APPROVALS_SCREEN } from '@/data/design-nav'
import { approvals, type ApprovalQueue } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { DemoBadge } from './DemoBadge'
import { GlobalSearchPalette, useGlobalSearch } from './GlobalSearch'

/** Desktop header bar (Main.dc.html): raised surface, 1px line under it,
 *  16 × 40 padding. The signed-in user and the language switch on the start
 *  side (they moved up from the sidebar footer, in place of the New check-in
 *  action — check-in stays reachable from the Job journey nav link), then the
 *  search, notifications and theme. Below 860px `AppShell` renders the mobile
 *  app bar instead — a different composition, not this one narrowed.
 *
 *  The search field is a button that opens the global palette (⌘K / Ctrl+K
 *  opens the same one): the palette is where typing happens, so a text input
 *  here would take keystrokes it then had to hand over. */
export function Topbar() {
  const { t, rtl, theme, toggleTheme, toggleLanguage } = usePreferences()
  const { canScreen, userName, roleMeta } = useSession()
  const navigate = useNavigate()
  const { open: searchOpen, setOpen: setSearchOpen } = useGlobalSearch()

  return (
    <header className="relative z-[5] flex flex-shrink-0 flex-wrap items-center gap-4 border-b border-border bg-card px-4 py-4 desktop:px-10">
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-salis-blue text-sm font-semibold text-white"
        >
          {initials(userName)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-heading">{userName}</span>
          <Bilingual inline en={roleMeta.label} ar={roleMeta.ar} className="truncate text-xs text-muted" subClassName="text-muted" />
        </span>
      </div>
      <button
        type="button"
        onClick={toggleLanguage}
        lang={rtl ? 'en' : 'ar'}
        className={cn(
          'inline-flex h-11 flex-shrink-0 cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-semibold text-body',
          'transition-colors duration-200 hover:bg-row-hover motion-reduce:transition-none',
          'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
        )}
      >
        <Icon name="Globe" size={18} />
        <span>{rtl ? 'English' : 'عربي'}</span>
      </button>
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-haspopup="dialog"
        className={cn(
          'flex h-11 min-w-0 max-w-[520px] flex-[1_1_320px] cursor-pointer items-center gap-2 rounded-md border border-border bg-inset px-3 text-start text-sm text-muted',
          'transition-colors duration-200 hover:border-border-strong motion-reduce:transition-none',
          'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
        )}
      >
        <Icon name="Search" size={18} className="flex-shrink-0" />
        <span className="truncate">{t('Search job, plate, VIN, customer')}</span>
        <kbd dir="ltr" className="ms-auto hidden rounded border border-border bg-card px-1.5 font-mono text-xs text-muted desktop:inline">
          ⌘K
        </kbd>
      </button>
      <GlobalSearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />

      <div className="flex-1" />
      <DemoBadge />

      {canScreen(APPROVALS_SCREEN) ? <ApprovalsButton onClick={() => navigate(APPROVALS_ROUTE)} /> : null}
      <HeaderIconButton label={t('Notifications')} icon="Bell" onClick={() => navigate('/notification-center')} />
      <HeaderIconButton
        label={t('Toggle theme')}
        icon={theme === 'dark' ? 'Sun' : 'Moon'}
        onClick={toggleTheme}
      />
    </header>
  )
}

/** First letters of the first two words: «خالد العمري» → «خع». The same rule
 *  the sidebar footer's avatar uses, local to each navy/raised surface. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}

/** How often the shell re-reads the approvals queue for its count. The shell
 *  stays mounted across navigation and the app does not refetch on window
 *  focus, and decisions are made on screens that do not invalidate this
 *  query, so without a poll the count would hold whatever it read first.
 *
 *  Three minutes, up from one (live-audit B7, "approvals polled repeatedly"):
 *  the badge is advisory — the inbox itself re-reads on open — and an
 *  approval waiting two extra minutes for its badge costs less than a full
 *  queue read per minute per open tab all day. */
export const APPROVALS_POLL_MS = 180_000

/** Items in the server's approvals queue the caller may decide — the same
 *  query the inbox runs. `0` without a live API: there is no queue to count. */
export function useApprovalsWaiting(): number {
  const queue = useQuery<ApprovalQueue>({
    queryKey: ['approvals', 'queue'],
    queryFn: () => approvals!.list(),
    enabled: Boolean(approvals),
    retry: false,
    refetchInterval: APPROVALS_POLL_MS,
    /* TanStack's default, stated because it is load-bearing here: a tab in
     * the background does not keep polling the queue (live-audit B7). */
    refetchIntervalInBackground: false,
  })
  return queue.data?.rows.filter((row) => row.approval.canApprove).length ?? 0
}

/** The approvals inbox, moved out of the sidebar (Sidebar Redesign, option
 *  B). The orange count is drawn only on a live API, and only while non-zero. */
function ApprovalsButton({ onClick }: { onClick: () => void }) {
  const { t } = usePreferences()
  const waiting = useApprovalsWaiting()
  return (
    <HeaderIconButton
      label={waiting > 0 ? `${t('Approval Inbox')} · ${waiting}` : t('Approval Inbox')}
      icon="Inbox"
      onClick={onClick}
      badge={waiting > 0 ? waiting : undefined}
    />
  )
}

/** 44 × 44 bordered icon control on the raised header. */
function HeaderIconButton({
  label,
  icon,
  onClick,
  badge,
}: {
  label: string
  icon: string
  onClick: () => void
  /** The orange count on the control's top start corner. */
  badge?: number
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'relative inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-body',
        'transition-colors duration-200 hover:bg-row-hover motion-reduce:transition-none',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
      )}
    >
      <Icon name={icon} size={20} />
      {badge ? (
        <span
          aria-hidden
          dir="ltr"
          className="absolute -top-1.5 -start-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-salis-orange px-1 font-mono text-[11px] font-semibold text-on-orange"
        >
          {badge}
        </span>
      ) : null}
    </button>
  )
}
