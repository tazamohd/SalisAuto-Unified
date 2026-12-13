import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { BackLink } from '@/components/ui/BackLink'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BrandLogo } from '@/components/shell/BrandLogo'

/** Where a screen sits in the first-run chain (Welcome → Language → Region →
 *  Login). `index` is 1-based so the caption reads "Step 2 of 4". */
export interface AuthStep {
  index: number
  of: number
  /** Route of the previous step. Omitted on the first one. */
  back?: string
}

/** The first-run chain, in order: each screen passes its own entry. */
export const FIRST_RUN_STEPS = {
  welcome: { index: 1, of: 4 },
  language: { index: 2, of: 4, back: '/welcome' },
  region: { index: 3, of: 4, back: '/language-selection' },
  login: { index: 4, of: 4, back: '/region-selection' },
} as const satisfies Record<string, AuthStep>

/** Centred frame shared by every unauthenticated screen.
 *
 *  A flat page (MASTER §13: no gradients, no glass) with the floating
 *  language/theme controls, so the ~25 auth screens don't each restate them. */
export function AuthLayout({
  children,
  className,
  /** Some screens (Splash) hide the toggles. */
  controls = true,
  /** Screens in the first-run chain pass their step, which draws the dot
   *  progress row and a direction-aware back link above the content. */
  step,
}: {
  children: ReactNode
  className?: string
  controls?: boolean
  step?: AuthStep
}) {
  return (
    <div className="relative flex min-h-viewport items-center justify-center overflow-hidden bg-page font-ui">
      {controls ? <AuthControls /> : null}
      {/* The auth chain is the one place a full-bleed page has no chrome of its
          own to pad it, so the 16px gutter folds the insets in directly. */}
      <main
        id="main-content"
        className={cn(
          'relative z-[1] w-full animate-fade-up motion-reduce:animate-none',
          'pt-[calc(1rem+var(--safe-top))] pb-[calc(1rem+var(--safe-bottom))]',
          'ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]',
          className
        )}
      >
        {step ? <AuthProgress step={step} /> : null}
        {children}
      </main>
    </div>
  )
}

/** Dots and a back link. The dots are decorative for sighted users and a
 *  "Step 2 of 4" caption for everyone else; `aria-current="step"` marks the
 *  one the screen is on. */
export function AuthProgress({ step }: { step: AuthStep }) {
  const { t } = usePreferences()
  const dots = Array.from({ length: step.of }, (_, at) => at + 1)
  return (
    <div className="mb-4 flex min-h-11 w-full items-center gap-4">
      {step.back ? (
        <span className="inline-flex min-h-11 items-center">
          <BackLink to={step.back} label="Back" />
        </span>
      ) : null}
      <ol aria-label={t('Progress')} className="m-0 flex list-none items-center gap-1.5 p-0" data-testid="auth-progress">
        {dots.map((at) => {
          const state = at < step.index ? 'done' : at === step.index ? 'current' : 'upcoming'
          return (
            <li
              key={at}
              aria-current={state === 'current' ? 'step' : undefined}
              className={cn(
                'h-2 rounded-full transition-all duration-200 motion-reduce:transition-none',
                state === 'current' ? 'w-5 bg-salis-blue' : 'w-2',
                state === 'done' && 'bg-salis-blue/50',
                state === 'upcoming' && 'bg-border'
              )}
            >
              <span className="sr-only">{`${t('Step')} ${at} ${t('of')} ${step.of}`}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Language and theme toggles, pinned to the top inline-end corner. */
export function AuthControls() {
  const { t, theme, toggleTheme, rtl, toggleLanguage } = usePreferences()
  return (
    <div className="absolute end-[calc(1rem+var(--safe-end))] top-[calc(1rem+var(--safe-top))] z-50 flex gap-2">
      <button
        type="button"
        onClick={toggleLanguage}
        aria-label={t('Toggle language')}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded border border-border bg-card px-2.5 font-action text-xs font-medium text-muted transition-all duration-150 hover:bg-tint-blue hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
      >
        <Icon name="Globe" size={14} />
        <span lang={rtl ? 'en' : 'ar'}>{rtl ? 'English' : 'عربي'}</span>
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={t('Toggle theme')}
        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded border border-border bg-card text-muted transition-all duration-150 hover:bg-tint-blue hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
      >
        <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} />
      </button>
    </div>
  )
}

/** The logo, flat: no halo and no drop shadow (MASTER §13). */
export function BrandMark({ width = 176 }: { width?: number }) {
  return <BrandLogo style={{ width }} className="h-auto" />
}
