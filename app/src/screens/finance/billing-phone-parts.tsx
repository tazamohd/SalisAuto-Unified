// Design (phone): project/workshop-flow/DailyClose.Mobile.dc.html, Invoices.Mobile.dc.html,
// InvoiceDetail.Mobile.dc.html, RecordPayment.Mobile.dc.html, ReportExport.Mobile.dc.html,
// Receivables.Mobile.dc.html, ReportsHome.Mobile.dc.html, RevenueReport.Mobile.dc.html
import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The phone composition the billing and reporting boards draw: the screen's
 *  own navy sub-header (back chevron, two-line title), ONE scrolling body, and
 *  an optional fixed action bar below the scroll.
 *
 *  Unlike `PhoneFrame` (finance-phone-parts.tsx) the action bar can carry a
 *  secondary control beside the primary, which the daily close needs for
 *  «Save count».
 *
 *  The route must be listed in `OWNS_MOBILE_CHROME` (shell/mobile-chrome.tsx)
 *  or the shell draws its own header above this one. The boards draw no
 *  overflow control; the tablet gate requires a visible menu button on every
 *  app-shell route at a phone width, so the header's action is the shell's
 *  navigation opener. */
export function BillingPhoneFrame({
  backTo,
  title,
  subtitle,
  code,
  primary,
  secondary,
  children,
}: {
  backTo: string
  /** English source string, translated by the header. */
  title: string
  subtitle?: ReactNode
  /** Set the title in the mono face, LTR — an invoice number. */
  code?: boolean
  /** The bar's primary action; the bar is omitted when there is none. */
  primary?: ReactNode
  secondary?: ReactNode
  children: ReactNode
}) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  return (
    <>
      <MobileSubHeader
        backTo={backTo}
        title={title}
        subtitle={subtitle}
        code={code}
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />
      {/* The only scrolling region; `min-h-0` keeps the action bar on screen. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        {children}
      </div>
      {primary ? <MobileActionBar primary={primary} secondary={secondary} /> : null}
    </>
  )
}
