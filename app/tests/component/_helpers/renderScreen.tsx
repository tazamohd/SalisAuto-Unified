import type { ComponentType } from 'react'
import { cleanup, type RenderResult } from '@testing-library/react'
import type { Language, RoleId } from '@/data/types'
import { arabic, renderWithProviders, type HarnessOptions } from '../../helpers/render'

/** One screen, mounted twice: once in English and once in Arabic.
 *
 *  Nothing here is a second provider stack. `../../helpers/render` already
 *  holds the one from `App.tsx` — QueryClient with retries off, preferences,
 *  session, toasts, the modal queue, and a `MemoryRouter` so navigation is
 *  observable — and the repository seam stays in fixture mode unless a test
 *  mocks `@/data/repository` itself. This file adds only what a
 *  screen-at-both-languages test needs on top of it, so a change to the
 *  provider stack stays in one place.
 *
 *  `renderWithProviders` seeds `salis-lang` before the tree mounts, because
 *  PreferencesProvider reads storage in a `useState` initialiser; the provider
 *  then writes `document.documentElement.dir`, which is what `direction()`
 *  reads back. */

export { arabic } from '../../helpers/render'

export interface ScreenOptions extends HarnessOptions {
  /** Props for a screen that does not render bare. */
  props?: Record<string, unknown>
}

/** The two passes every screen test in this suite makes. */
export const LANGUAGES: ReadonlyArray<{ language: Language; dir: 'ltr' | 'rtl'; label: string }> = [
  { language: 'en', dir: 'ltr', label: 'English' },
  { language: 'ar', dir: 'rtl', label: 'Arabic' },
]

/** What the document direction actually is after a render — the provider sets
 *  it, so this is the rendered truth rather than the option that was passed. */
export function direction(): string {
  return document.documentElement.dir
}

/** The page's own heading, whatever level the shell gives it, as text.
 *
 *  A screen header renders its title through `t()`, and several render the
 *  English subtitle beside the Arabic one, so a test asserts that the heading
 *  CONTAINS the title it expects in the language under test rather than
 *  matching the whole accessible name. */
export function headingText(): string {
  const heading =
    document.querySelector('h1') ??
    document.querySelector('[role="heading"][aria-level="1"]') ??
    document.querySelector('h2')
  return (heading?.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/** Mounts `Screen` through the app's provider stack in one language. */
export function renderScreen(Screen: ComponentType<never>, options: ScreenOptions = {}): RenderResult {
  const { props, ...harness } = options
  const Mounted = Screen as ComponentType<Record<string, unknown>>
  return renderWithProviders(<Mounted {...(props ?? {})} />, harness)
}

/** Mounts `Screen` in English, hands the tree to `assert`, unmounts, then does
 *  the same in Arabic — so one `it` covers both directions without either
 *  render seeing the other's DOM.
 *
 *  `assert` is told which language it is looking at, so a test can assert on
 *  source copy in English and on `arabic(source)` in Arabic. */
export async function forEachLanguage(
  Screen: ComponentType<never>,
  assert: (context: {
    language: Language
    dir: 'ltr' | 'rtl'
    label: string
    result: RenderResult
    /** The Arabic rendering of `source`, or `source` itself in English. */
    t: (source: string) => string
  }) => void | Promise<void>,
  options: ScreenOptions = {},
): Promise<void> {
  for (const { language, dir, label } of LANGUAGES) {
    const result = renderScreen(Screen, { ...options, language })
    try {
      await assert({
        language,
        dir,
        label,
        result,
        t: (source: string) => (language === 'ar' ? arabic(source) : source),
      })
    } finally {
      cleanup()
      window.localStorage.clear()
    }
  }
}

/** The role a screen test signs in as when it does not say. Screens read
 *  permissions from the session, so a screen gated to the workshop owner
 *  renders its refusal, not its content, under a narrower role. */
export const OWNER: RoleId = 'owner'
