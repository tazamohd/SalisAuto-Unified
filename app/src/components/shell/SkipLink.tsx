import { usePreferences } from '@/providers/PreferencesProvider'

/** The first tab stop of every shell: jumps past the navigation to `<main>`.
 *
 *  Hidden with `not-focus:sr-only` rather than `sr-only focus:not-sr-only`.
 *  The undo half of that pair also sets `position: static` and drops the
 *  padding, so on focus the link joined the page layout — in the operational
 *  shell, a bare strip the height of the window that pushed the sidebar
 *  aside. Here the focused link keeps its own `fixed` position and floats
 *  over the page. */
export function SkipLink() {
  const { t } = usePreferences()
  return (
    <a
      href="#main-content"
      className="not-focus:sr-only fixed start-4 top-2 z-[100] inline-flex min-h-[44px] min-w-[44px] items-center rounded-md bg-salis-blue px-5 py-2.5 text-sm font-semibold text-white focus:outline focus:outline-[3px] focus:outline-offset-2 focus:outline-salis-bright"
    >
      {t('Skip to main content')}
    </a>
  )
}
