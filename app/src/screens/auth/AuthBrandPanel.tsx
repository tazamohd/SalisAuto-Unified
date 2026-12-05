import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { BrandLogoOnNavy } from '@/components/shell/BrandLogo'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The product name as the boards set it: Latin, left-to-right in either
 *  language, with the second word in brand blue. A brand name, so it is not
 *  translated. */
const WORD = { first: 'SALIS', second: 'AUTO' } as const

export function Wordmark({ onNavy = false, large = false }: { onNavy?: boolean; large?: boolean }) {
  return (
    <span
      dir="ltr"
      translate="no"
      className={cn(
        'font-display font-bold tracking-[0.04em]',
        large ? 'text-[28px] leading-9' : 'text-xl leading-7',
        onNavy ? 'text-on-navy' : 'text-heading'
      )}
    >
      {WORD.first} <span className={onNavy ? 'text-salis-bright' : 'text-salis-blue'}>{WORD.second}</span>
    </span>
  )
}

/** The navy panel beside the sign-in and verification forms
 *  (`SignIn.dc.html`, `VerifyCode.dc.html`). Desktop only: the Mobile boards
 *  draw the form alone, and a phone or a portrait tablet has no room for it. */
export function AuthBrandPanel({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <aside className="hidden flex-[1_1_480px] flex-col justify-between gap-8 bg-sidebar p-14 text-on-navy desktop:flex">
      <span className="flex flex-col items-center gap-2 text-center">
        <BrandLogoOnNavy className="h-auto w-[240px]" />
        <span className="text-[15px] text-on-navy-muted">{t('SALIS AUTO · Workshop management system')}</span>
      </span>
      <div className="flex max-w-[460px] flex-col gap-6">{children}</div>
      <span className="text-[13px] text-on-navy-muted">
        <span dir="ltr" translate="no">{`© ${new Date().getFullYear()} ${WORD.first} ${WORD.second}`}</span>
        {' · '}
        {t('Riyadh')}
      </span>
    </aside>
  )
}

/** One line of the panel's feature list: a blue disc with a check. */
export function BrandFeature({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <li className="flex items-center gap-3">
      <span
        aria-hidden
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
          muted ? 'border border-navy-line text-on-navy-muted' : 'bg-salis-blue text-white'
        )}
      >
        <Icon name={muted ? 'Info' : 'Check'} size={14} strokeWidth={3} />
      </span>
      <span className="flex flex-col">{children}</span>
    </li>
  )
}
