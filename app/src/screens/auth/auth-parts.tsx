import type { ReactNode } from 'react'
import { BrandWordmark } from '@/components/shell/BrandLogo'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { cn } from '@/lib/cn'

/** The two-column frame the SignIn and VerifyCode boards share
 *  (`SignIn.dc.html`, `VerifyCode.dc.html`): the form on the surface, and a
 *  navy brand panel on the inline-end side. The panel is desktop-only — the
 *  phone boards draw a navy header instead (`AuthPhoneHeader`). */
export function AuthSplit({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-card desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col justify-center gap-5 p-8 desktop:p-12">{children}</div>
      <aside className="hidden min-w-0 flex-col justify-between gap-8 bg-sidebar p-12 text-on-navy desktop:flex">
        {aside}
      </aside>
    </div>
  )
}

/** The brand panel's content. `bullets` are the product's own capabilities —
 *  each is a feature the app ships, not a promise. */
export function AuthAside({
  headline,
  lead,
  bullets,
}: {
  headline?: string
  lead?: string
  bullets?: readonly string[]
}) {
  const { t } = usePreferences()
  return (
    <>
      <span className="flex flex-col gap-1">
        <BrandWordmark size="lg" arabic />
      </span>
      {headline ? (
        <div className="flex flex-col gap-3">
          <h2 className="m-0 font-display text-[28px] font-bold leading-9 text-white">{t(headline)}</h2>
          {lead ? <p className="m-0 text-[15px] leading-6 text-on-navy-idle">{t(lead)}</p> : null}
          {bullets ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {bullets.map((bullet) => (
                <li key={bullet} className="flex items-center gap-2 text-sm text-on-navy">
                  <Icon name="Check" size={16} className="shrink-0 text-salis-bright" aria-hidden />
                  {t(bullet)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <span />
      )}
      <span className="text-xs text-on-navy-idle">{t('© 2026 SALIS AUTO')}</span>
    </>
  )
}

/** The phone boards' navy header: wordmark, then the screen's title and its
 *  English line. Shown only below the desktop line. */
export function AuthPhoneHeader({
  title,
  titleEn,
  className,
}: {
  title: string
  titleEn?: string
  className?: string
}) {
  const { t, rtl } = usePreferences()
  return (
    <header className={cn('flex flex-col gap-3 bg-sidebar px-4 py-5 text-white desktop:hidden', className)}>
      <BrandWordmark size="md" />
      <div className="flex flex-col">
        <h1 className="m-0 text-xl font-bold leading-7 text-white">{t(title)}</h1>
        {titleEn && rtl ? (
          <span lang="en" className="text-xs text-on-navy-idle">
            {titleEn}
          </span>
        ) : null}
      </div>
    </header>
  )
}
