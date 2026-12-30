import type { ReactNode } from 'react'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BottomActionBar } from './BottomActionBar'
import { useMobileAppBar } from './MobileAppBar'

/** The page frame every workshop-flow board shares, desktop and phone.
 *
 *  Desktop: the board's breadcrumb, one `h1` with its English line beneath
 *  (`PageHeader`'s `titleEn`, shown in an Arabic session), the subtitle, and
 *  the header actions at the end.
 *
 *  Phone: the shell's navy app bar (`MobileHeader`, drawn by `AppShell`) is
 *  the top of the viewport on every screen, and a board never draws a second
 *  navy header under it. The board tells that bar its title and caption with
 *  `useMobileAppBar`, then renders the compact `PageHeader` — the page's one
 *  `h1` — over its content in the shell's own scroller, then any phone
 *  actions, then an optional `BottomActionBar`, which registers with the shell
 *  so the tab bar steps aside for it. The navigation opener is the app bar's
 *  menu button, so the board draws none.
 *
 *  Everything arrives as English source strings and is translated here —
 *  `title`, the crumb labels, and `subtitle`/`mobileSubtitle` when they are
 *  strings. A node passes through as given, so a subtitle built from record
 *  data (a count, a date) is composed by the caller; the app bar's caption is
 *  a single line of text, so it carries the phone subtitle only when that is a
 *  string, and a node stays under the `h1`.
 *
 *  `ownsChrome={false}` leaves the bottom edge to the surrounding shell: the
 *  board's `actionBar` is not drawn. The portal screens pass it (the
 *  technician's jobs, the fleet portal), as do the checklist and repair-guide
 *  boards, which never had an action bar. In a portal shell, outside
 *  `AppShell`, `useMobileAppBar` does nothing — the portal's own header is the
 *  top of the viewport — so the frame there is the title block and content.
 *
 *  `crumbs` is every crumb but the last; the last is `title` itself. */
export interface BoardCrumb {
  /** English source string; translated here. */
  label: string
  to: string
}

export interface BoardPageProps {
  crumbs: readonly BoardCrumb[]
  /** English source string, translated here; it is also the English line
   *  under the Arabic title. */
  title: string
  /** `title` is record data — a technician's or a part's name — not a
   *  dictionary key: no English line is drawn under it, since the name would
   *  only repeat itself. */
  recordTitle?: boolean
  /** The page's own name in the breadcrumb, where the title is something else
   *  — a greeting. */
  crumbTitle?: string
  /** A string is translated; a node is rendered as given. */
  subtitle?: ReactNode
  /** The phone line, where it differs from `subtitle`. */
  mobileSubtitle?: ReactNode
  /** The parent screen. The shell's app bar owns the phone's back control, so
   *  this is kept for the callers that name it rather than drawn here. */
  backTo: string
  /** Header actions on a wide screen. */
  actions?: ReactNode
  /** Actions stacked at the end of the phone content — a board whose phone
   *  frame keeps its secondary actions under the content. */
  phoneActions?: ReactNode
  /** The phone's one primary action, in a `BottomActionBar`. */
  actionBar?: ReactNode
  /** `false` leaves the bottom edge to the surrounding shell; see the
   *  frame's comment. */
  ownsChrome?: boolean
  children: ReactNode
}

export function BoardPage({
  crumbs,
  title,
  recordTitle = false,
  crumbTitle = title,
  subtitle,
  mobileSubtitle,
  actions,
  phoneActions,
  actionBar,
  ownsChrome = true,
  children,
}: BoardPageProps) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const titleEn = recordTitle ? undefined : title
  const phoneLine = mobileSubtitle ?? subtitle
  useMobileAppBar({
    title: t(title),
    caption: typeof phoneLine === 'string' ? t(phoneLine) : undefined,
  })

  if (isMobile) {
    return (
      <PhoneBoardBody
        title={title}
        titleEn={titleEn}
        subtitle={phoneLine}
        phoneActions={phoneActions}
        actionBar={ownsChrome ? actionBar : undefined}
      >
        {children}
      </PhoneBoardBody>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        breadcrumb={[...crumbs, { label: crumbTitle }]}
        title={title}
        titleEn={titleEn}
        subtitle={subtitle}
        actions={actions}
      />
      {children}
    </div>
  )
}

export interface PhoneBoardProps {
  /** English source string, translated here — or record data with
   *  `recordTitle`. The app bar and the `h1` both show it. */
  title: string
  recordTitle?: boolean
  /** Under the `h1`. A string is translated and is also the app bar's
   *  caption; a node is rendered as given under the `h1` only. */
  subtitle?: ReactNode
  /** Set the `h1` in the mono face, LTR — a job id, an invoice number, a
   *  plate. Implies `recordTitle`. */
  code?: boolean
  /** Controls beside the `h1` — a call link, a shortcut the old phone
   *  sub-header carried. Each needs its own translated label. */
  titleAction?: ReactNode
  /** Actions stacked at the end of the content. */
  phoneActions?: ReactNode
  /** The screen's one primary action, in a `BottomActionBar`. */
  actionBar?: ReactNode
  /** Controls before the primary in the action bar — 52px icon buttons,
   *  each with its own translated label. */
  actionBarSecondary?: ReactNode
  children: ReactNode
}

/** The phone half of a screen that is not built on `BoardPage` but has the
 *  same shape: the title and caption go to the shell's app bar, the compact
 *  `PageHeader` is the page's one `h1`, the content follows in the shell's
 *  scroller, and the primary action sits in a `BottomActionBar`. Render it
 *  only in a screen's phone branch; the desktop branch keeps its own header. */
export function PhoneBoard({ title, recordTitle = false, code = false, subtitle, ...rest }: PhoneBoardProps) {
  const { t } = usePreferences()
  const record = recordTitle || code
  useMobileAppBar({
    /* The bar shows what the `h1` shows: `PageHeader` passes a record title
     * through `t()` as well (a fixture name the dictionary knows comes out in
     * Arabic), and only the mono code `h1` draws it untouched. */
    title: code ? title : t(title),
    caption: typeof subtitle === 'string' ? t(subtitle) : undefined,
  })
  return (
    <PhoneBoardBody
      title={title}
      titleEn={record ? undefined : title}
      code={code}
      subtitle={subtitle}
      {...rest}
    />
  )
}

function PhoneBoardBody({
  title,
  titleEn,
  code = false,
  subtitle,
  titleAction,
  phoneActions,
  actionBar,
  actionBarSecondary,
  children,
}: {
  title: string
  titleEn?: string
  code?: boolean
  subtitle?: ReactNode
  titleAction?: ReactNode
  phoneActions?: ReactNode
  actionBar?: ReactNode
  actionBarSecondary?: ReactNode
  children: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-4">
      {code ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 dir="ltr" className="m-0 truncate text-start font-mono text-2xl font-semibold leading-8 text-heading">
              {title}
            </h1>
            {subtitle ? (
              <p className="m-0 text-[15px] leading-6 text-muted">{typeof subtitle === 'string' ? t(subtitle) : subtitle}</p>
            ) : null}
          </div>
          {titleAction}
        </div>
      ) : (
        <PageHeader title={title} titleEn={titleEn} subtitle={subtitle} actions={titleAction} variant="compact" />
      )}
      {children}
      {phoneActions ? <div className="flex flex-col gap-2">{phoneActions}</div> : null}
      {actionBar ? (
        <BottomActionBar>
          {actionBarSecondary}
          <div className="flex min-w-0 flex-1 flex-col">{actionBar}</div>
        </BottomActionBar>
      ) : null}
    </div>
  )
}

/** A board's bordered link-as-button, for the actions slot: 44px tall. */
export const BOARD_LINK_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-[14px] font-semibold text-heading no-underline hover:border-salis-blue'

/** A 44px icon-only control for `PhoneBoard`'s `titleAction`, on the page
 *  surface rather than on navy. Give it a translated `aria-label`. */
export const PHONE_ICON_BUTTON =
  'inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-heading no-underline hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
