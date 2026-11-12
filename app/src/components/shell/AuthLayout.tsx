import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BrandLogo } from '@/components/shell/BrandLogo'

/** Centred frame shared by every unauthenticated screen.
 *
 *  A flat page (MASTER §13: no gradients, no glass) with the floating
 *  language/theme controls, so the ~25 auth screens don't each restate them. */
export function AuthLayout({
  children,
  className,
  /** Some screens (Splash) hide the toggles. */
  controls = true,
}: {
  children: ReactNode
  className?: string
  controls?: boolean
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
        {children}
      </main>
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
        <span>{rtl ? 'English' : 'عربي'}</span>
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
