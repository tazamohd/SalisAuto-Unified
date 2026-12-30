import { Link } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { BrandLogo } from '@/components/shell/BrandLogo'
import { AuthProgress, FIRST_RUN_STEPS } from '@/components/shell/AuthLayout'

/** What the product does, in three lines a first-time visitor can scan. */
const VALUES = [
  { icon: 'Wrench', text: 'Every job from check-in to delivery' },
  { icon: 'Receipt', text: 'Estimates, invoices and payments in SAR' },
  { icon: 'Languages', text: 'Arabic and English on any device' },
] as const

/** Product intro, step 1 of the first-run chain. Leads into the language chain
 *  rather than straight to Login, so a first-time visitor sets language and
 *  region before being asked for credentials; a returning user takes the
 *  "Sign in" link underneath. */
export function Welcome() {
  const { t, rtl, toggleLanguage } = usePreferences()
  const isMobile = useIsMobile()

  return (
    <main id="main-content" className="relative flex min-h-viewport items-center justify-center overflow-hidden bg-page font-ui">
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
        <div className="absolute end-0 top-0 h-[800px] w-[800px] rounded-full bg-[radial-gradient(circle,var(--tint-blue),transparent_65%)] blur-[64px]" />
        <div className="absolute bottom-0 start-0 h-[600px] w-[600px] rounded-full bg-[radial-gradient(circle,rgba(249,115,22,.06),transparent_65%)] blur-[64px]" />
      </div>

      <div className="absolute end-4 top-4 z-50">
        <button
          type="button"
          onClick={toggleLanguage}
          lang={rtl ? 'en' : 'ar'}
          className="h-8 cursor-pointer rounded border border-border bg-card px-2.5 font-action text-xs text-muted focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
        >
          {rtl ? 'English' : 'عربي'}
        </button>
      </div>

      <div className={`relative z-[1] flex animate-fade-up motion-reduce:animate-none flex-col items-center text-center ${isMobile ? 'max-w-full gap-4 p-3' : 'max-w-[420px] gap-6 p-4'}`}>
        <AuthProgress step={FIRST_RUN_STEPS.welcome} />
        <BrandLogo className={`h-auto ${isMobile ? 'w-[110px]' : 'w-[140px]'}`} />
        <div>
          <h1 className={`font-display font-black text-heading ${isMobile ? 'text-xl' : 'text-[28px]'}`}>
            {t('Welcome to SALIS AUTO')}
          </h1>
          <p className={`mt-2.5 font-action text-muted ${isMobile ? 'text-sm' : 'text-[15px]'}`}>
            {t('Integrated automotive workshop management system')}
          </p>
        </div>
        <ul className="m-0 flex w-full list-none flex-col gap-2 p-0 text-start">
          {VALUES.map((item) => (
            <li
              key={item.icon}
              className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5"
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-tint-blue text-salis-blue">
                <Icon name={item.icon} size={16} />
              </span>
              <span className="font-action text-[13px] font-medium text-heading">{t(item.text)}</span>
            </li>
          ))}
        </ul>
        <Link
          to="/language-selection"
          className={`box-border inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded bg-salis-gradient font-action font-semibold text-white no-underline shadow-[0_4px_12px_rgba(10,94,215,.25)] hover:text-white hover:no-underline ${isMobile ? 'h-11 text-sm' : 'h-12 text-[15px]'}`}
        >
          {t('Get Started')}
          <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} />
        </Link>
        <p className="font-action text-sm text-muted">
          {t('Already have an account?')}{' '}
          <Link to="/login" className="inline-flex min-h-11 items-center font-semibold">
            {t('Sign in')}
          </Link>
        </p>
      </div>
    </main>
  )
}
